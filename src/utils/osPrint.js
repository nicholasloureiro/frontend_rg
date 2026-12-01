import { capitalizeText } from "./capitalizeText";
import { orderToForm, orderToItems } from "./osMappers";
import { previewPaymentRows } from "./osPreview";

// Printing from the list renders the same OsPrintPreview the OS page shows,
// fed straight from GET service-orders/<id>/ (nothing typed, so the recorded
// payments are what goes on paper).

export const brandNameLookup = (brands) => (brandId) => {
  if (brandId === null || brandId === undefined || brandId === "" || !Array.isArray(brands)) return "";
  const brand = brands.find((b) => String(b.id) === String(brandId));
  return brand ? capitalizeText(brand.description) : "";
};

export function orderPrintProps(order, brands) {
  const form = orderToForm(order);
  return {
    orderId: order.id,
    form,
    items: orderToItems(order),
    payments: previewPaymentRows({
      sinalForms: form.sinalForms,
      paymentDetails: order.ordem_servico?.pagamento?.payment_details,
      readOnly: true,
    }),
    brandName: brandNameLookup(brands),
    // The version the OS was signed under; null makes the caller fetch the current one.
    contract: order.contrato || null,
    refusal: order.data_recusa
      ? {
          reason: order.justification_reason || "",
          justification: order.justification_refusal || "",
        }
      : null,
  };
}
