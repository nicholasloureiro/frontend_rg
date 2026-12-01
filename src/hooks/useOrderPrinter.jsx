import React, { useCallback, useEffect, useRef, useState } from "react";
import OsPrintPreview from "../components/os/OsPrintPreview";
import { serviceOrderService } from "../services/serviceOrderService";
import { productService } from "../services/productService";
import { orderPrintProps } from "../utils/osPrint";
import { generateOsPdf } from "../utils/osPdf";
import { getCurrentContract } from "../services/contractService";

// Brands only turn ids into names on paper; one request per session is enough.
let brandsCache = null;
async function loadBrands() {
  if (brandsCache) return brandsCache;
  try {
    const data = await productService.buscarMarcas();
    brandsCache = Array.isArray(data) ? data : [];
    return brandsCache;
  } catch {
    return [];
  }
}

// Prints an OS from the list without opening it: fetches the detail, renders
// the same OsPrintPreview off-screen and hands it to generateOsPdf. Jobs run
// one at a time because there is a single off-screen host.
export function useOrderPrinter() {
  const [job, setJob] = useState(null);
  const hostRef = useRef(null);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    if (!job) return;
    let active = true;
    (async () => {
      try {
        const element = hostRef.current?.querySelector("#os-preview");
        job.resolve(await generateOsPdf(element, { orderId: job.props.orderId }));
      } catch (error) {
        job.reject(error);
      } finally {
        if (active) setJob(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [job]);

  const printOrder = useCallback((orderId) => {
    const run = async () => {
      const [order, brands] = await Promise.all([
        serviceOrderService.getServiceOrderById(orderId),
        loadBrands(),
      ]);
      const props = orderPrintProps(order, brands);
      // Orders saved before contract versions existed print the current text.
      // Without any text the paper would go out with no clauses: fail instead.
      if (!props.contract) props.contract = await getCurrentContract();
      return new Promise((resolve, reject) => setJob({ props, resolve, reject }));
    };
    const next = queue.current.then(run, run);
    queue.current = next.catch(() => {});
    return next;
  }, []);

  const printHost = job ? (
    <div ref={hostRef} className="os-print-host" aria-hidden="true">
      <OsPrintPreview {...job.props} />
    </div>
  ) : null;

  return { printOrder, printHost };
}
