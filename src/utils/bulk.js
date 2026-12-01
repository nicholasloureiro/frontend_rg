import { toNumber } from "./money";

// Bulk actions reuse the single-order endpoints. A small pool keeps the
// server (and the 10 s axios timeout) from being hit by 100 requests at once,
// and one failure never stops the rest.
export async function runBulk(ids, fn, { concurrency = 3 } = {}) {
  const outcome = new Array(ids.length);
  let next = 0;

  const worker = async () => {
    while (next < ids.length) {
      const index = next++;
      const id = ids[index];
      try {
        await fn(id);
        outcome[index] = { id, ok: true };
      } catch (error) {
        outcome[index] = { id, ok: false, error };
      }
    }
  };

  const size = Math.max(1, Math.min(concurrency, ids.length));
  await Promise.all(Array.from({ length: ids.length ? size : 0 }, worker));

  return {
    ok: outcome.filter((o) => o.ok).map((o) => o.id),
    failed: outcome.filter((o) => !o.ok).map(({ id, error }) => ({ id, error })),
  };
}

// Receiving the remaining payment needs amounts and methods per order, so
// only fully paid orders can be picked up in bulk.
export function splitPickupEligible(orders) {
  const eligible = [];
  const skipped = [];
  for (const order of orders || []) {
    (toNumber(order.remaining_payment) <= 0 ? eligible : skipped).push(order);
  }
  return { eligible, skipped };
}

const osList = (items) => items.map((o) => `OS #${o.id}`).join(", ");

export function bulkSummary(result, { skipped = [] } = {}) {
  const title = `${result.ok.length} concluídas / ${result.failed.length} falharam`;
  const parts = [];
  if (result.failed.length) parts.push(`Não deu certo: ${osList(result.failed)}.`);
  if (skipped.length) {
    parts.push(
      `Puladas (têm saldo a receber): ${osList(skipped)} — abra individualmente para receber o restante.`
    );
  }
  const icon = result.failed.length ? "warning" : skipped.length ? "info" : "success";
  return { icon, title, text: parts.join(" ") };
}
