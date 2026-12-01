import { describe, it, expect } from "vitest";
import { decideRefuseOrCancel, netPaid } from "../refusal";

describe("netPaid", () => {
  it("prefers the detail's pago_total, then advance_payment from list rows", () => {
    expect(netPaid({ ordem_servico: { pagamento: { pago_total: 150 } }, advance_payment: "0.00" })).toBe(150);
    expect(netPaid({ pagamento: { pago_total: "80.50" } })).toBe(80.5);
    expect(netPaid({ valor_pago: "10,00" })).toBe(10);
    expect(netPaid({ advance_payment: "150.00" })).toBe(150);
    expect(netPaid({})).toBe(0);
    expect(netPaid(null)).toBe(0);
  });
});

describe("decideRefuseOrCancel", () => {
  it("routes unpaid orders to refusal", () => {
    expect(decideRefuseOrCancel({ advance_payment: "0.00" })).toBe("recusar");
    expect(decideRefuseOrCancel({})).toBe("recusar");
  });

  it("routes orders with net paid > 0 to cancellation (backend answers 400 to refuse)", () => {
    expect(decideRefuseOrCancel({ advance_payment: "0.01" })).toBe("cancelar");
    expect(decideRefuseOrCancel({ ordem_servico: { pagamento: { pago_total: 280.5 } } })).toBe("cancelar");
  });

  it("com a roupa na rua (aguardando devolução / atrasada) é sempre cancelamento: refuse/ não aceita essa fase", () => {
    expect(decideRefuseOrCancel({ advance_payment: "0.00" }, "AGUARDANDO_DEVOLUCAO")).toBe("cancelar");
    expect(decideRefuseOrCancel({ advance_payment: "0.00" }, "ATRASADO")).toBe("cancelar");
    expect(decideRefuseOrCancel({ advance_payment: "0.00" }, "PENDENTE")).toBe("recusar");
  });

  it("an estorno that zeroed the net paid goes back to refusal", () => {
    expect(decideRefuseOrCancel({ ordem_servico: { pagamento: { pago_total: 0 } }, advance_payment: "100.00" })).toBe("recusar");
  });
});
