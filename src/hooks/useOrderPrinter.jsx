import { useCallback, useRef } from "react";
import { serviceOrderService } from "../services/serviceOrderService";
import { productService } from "../services/productService";
import { orderPrintProps } from "../utils/osPrint";
import { saveContractPdf } from "../utils/contractPdf";
import { getCurrentContract } from "../services/contractService";

// Brands only turn ids into names on paper; one request per session is enough.
let brandsCache = null;
export async function loadBrands() {
  if (brandsCache) return brandsCache;
  try {
    const data = await productService.buscarMarcas();
    brandsCache = Array.isArray(data) ? data : [];
    return brandsCache;
  } catch {
    return [];
  }
}

// What the contract PDF needs for an order fetched from the API.
export async function loadOrderPrintProps(orderOrId) {
  const [order, brands] = await Promise.all([
    typeof orderOrId === "object" ? orderOrId : serviceOrderService.getServiceOrderById(orderOrId),
    loadBrands(),
  ]);
  const props = orderPrintProps(order, brands);
  // Orders saved before contract versions existed print the current text.
  // Without any text the paper would go out with no clauses: fail instead.
  if (!props.contract) props.contract = await getCurrentContract();
  return props;
}

// Prints an OS from the list without opening it. Jobs run one at a time: a
// bulk print would otherwise rasterise every order at once.
export function useOrderPrinter() {
  const queue = useRef(Promise.resolve());

  const printOrder = useCallback((orderId) => {
    const run = async () => saveContractPdf(await loadOrderPrintProps(orderId));
    const next = queue.current.then(run, run);
    queue.current = next.catch(() => {});
    return next;
  }, []);

  // The PDF now renders its own off-screen copy (utils/contractPdf), so there
  // is nothing to mount; printHost stays in the API because the list renders it.
  return { printOrder, printHost: null };
}
