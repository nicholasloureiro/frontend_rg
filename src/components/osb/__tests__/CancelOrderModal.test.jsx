import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CancelOrderModal from "../CancelOrderModal";
import * as service from "../../../services/osExtrasService";
import { formatCurrency as fmt } from "../../../utils/format";

// Testing Library collapses the non-breaking space that toLocaleString puts
// after "R$"; the expected strings need the same.
const formatCurrency = (n) => fmt(n).replace(/\s/g, " ");

vi.mock("../../../services/osExtrasService", () => ({
  getCancelPreview: vi.fn(),
  getOrderContract: vi.fn(),
  getReasons: vi.fn(),
  cancelOrder: vi.fn(),
}));

const preview = {
  valor_pago: "280.50",
  total_value: "561.00",
  retirada_date: "2026-12-12",
  dias_ate_retirada: 12,
  multa_percentual: 50,
  multa_sugerida: "140.25",
  voucher_sugerido: "140.25",
  voucher_expira_em: "2027-11-30",
};

const reasons = [
  { id: 1, name: "CANCELAMENTO DO EVENTO", is_active: true },
  { id: 2, name: "DESISTÊNCIA", is_active: true },
];

function setup(props = {}) {
  const onCancelled = vi.fn();
  const onClose = vi.fn();
  render(
    <CancelOrderModal open orderId={12} clientName="Maria Souza" isAdmin={false} onCancelled={onCancelled} onClose={onClose} {...props} />
  );
  return { onCancelled, onClose, user: userEvent.setup() };
}

beforeEach(() => {
  vi.mocked(service.getCancelPreview).mockReset().mockResolvedValue(preview);
  vi.mocked(service.getReasons).mockReset().mockResolvedValue(reasons);
  vi.mocked(service.getOrderContract).mockReset().mockResolvedValue(null);
  vi.mocked(service.cancelOrder).mockReset().mockResolvedValue({ success: true, phase: "CANCELADA" });
});

describe("CancelOrderModal", () => {
  it("shows paid value, days, clause 3 and the suggested voucher with expiry", async () => {
    setup();
    expect(await screen.findByText("Faltam 12 dias para a retirada (menos de 30)")).toBeInTheDocument();
    expect(screen.getByText(formatCurrency(280.5))).toBeInTheDocument();
    expect(screen.getByText(/desistência com menos de 30 dias da retirada retém multa de 50%/i)).toBeInTheDocument();
    expect(screen.getByText("válido até 30/11/2027")).toBeInTheDocument();
    expect(screen.getByText("Multa sugerida (50%)")).toBeInTheDocument();
    expect(service.getReasons).toHaveBeenCalledWith("CANCELAMENTO");
    expect(screen.getByRole("dialog", { name: "Cancelar OS #12 · Maria Souza" })).toBeInTheDocument();
  });

  it("legacy order: the rule and the clause come from the order's own contract (30%), not a fixed 50%", async () => {
    vi.mocked(service.getCancelPreview).mockResolvedValue({ ...preview, multa_percentual: 30, multa_sugerida: "168.30", voucher_sugerido: "112.20", contrato_versao: 0 });
    vi.mocked(service.getOrderContract).mockResolvedValue({
      id: 1,
      version: 0,
      title: "CONTRATO DE LOCAÇÃO (anterior)",
      multa_cancelamento_percentual: 30,
      clauses: [{ titulo: "3", texto: "Cancelamento: taxa de 30% quando o cliente desiste com menos de 30 dias." }],
    });
    const { user } = setup();
    expect(
      await screen.findByText(
        "CONTRATO DE LOCAÇÃO (anterior): desistência com menos de 30 dias da retirada retém multa de 30% do valor total; o restante vira crédito."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Multa sugerida (30%)")).toBeInTheDocument();
    expect(screen.queryByText(/50%/)).toBeNull();
    await user.click(screen.getByText("Ler a cláusula do contrato"));
    expect(screen.getByText(/taxa de 30% quando o cliente desiste/)).toBeVisible();
    expect(service.getOrderContract).toHaveBeenCalledWith(12);
  });

  it("focus moves from the loading state into the form", async () => {
    setup();
    await screen.findByLabelText("Valor do voucher");
    const dialog = screen.getByRole("dialog");
    expect(dialog).not.toHaveFocus();
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(["SELECT", "TEXTAREA", "INPUT"]).toContain(document.activeElement.tagName);
  });

  it("attendant: voucher and estorno disabled with the reason, confirm states the outcome", async () => {
    const { user, onCancelled } = setup();
    const voucher = await screen.findByLabelText("Valor do voucher");
    expect(voucher).toBeDisabled();
    expect(voucher).toHaveValue("140,25");
    expect(screen.getByLabelText("Valor do estorno")).toBeDisabled();
    expect(
      screen.getByText("Valor calculado pelo contrato da OS. Só o administrador pode alterar ou dispensar o voucher.")
    ).toBeInTheDocument();
    // The attendant cannot drop the credit and keep everything that was paid.
    expect(screen.getByLabelText("Gerar voucher")).toBeChecked();
    expect(screen.getByLabelText("Gerar voucher")).toBeDisabled();

    const confirm = screen.getByRole("button", { name: `Cancelar OS #12 e gerar voucher de ${fmt(140.25)}` });
    await user.click(confirm);
    expect(await screen.findByText("Escolha o motivo do cancelamento.")).toBeInTheDocument();
    expect(service.cancelOrder).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByLabelText("Motivo"), "2");
    await user.click(confirm);
    await waitFor(() =>
      expect(service.cancelOrder).toHaveBeenCalledWith(12, { reason_id: 2, generate_voucher: true, voucher_amount: 140.25 })
    );
    expect(onCancelled).toHaveBeenCalledWith({ success: true, phase: "CANCELADA" });
  });

  it("admin edits the voucher within 0..paid − estorno and sends the estorno", async () => {
    const { user } = setup({ isAdmin: true });
    const voucher = await screen.findByLabelText("Valor do voucher");
    await user.selectOptions(screen.getByLabelText("Motivo"), "1");
    await user.type(screen.getByLabelText("Valor do estorno"), "100");
    await user.selectOptions(screen.getByLabelText("Forma do estorno"), "pix");
    // Clause-3 default follows the estorno: it comes out of the credit, the fine stays.
    expect(voucher).toHaveValue("40,25");
    expect(screen.getByText(formatCurrency(140.25), { selector: "strong" })).toBeInTheDocument();
    await user.clear(voucher);
    await user.type(voucher, "200");
    expect(screen.getByText(`O voucher pode ser no máximo ${formatCurrency(180.5)} (pago menos estorno).`)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Cancelar OS #12/ }));
    expect(service.cancelOrder).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: `Usar o valor sugerido (${fmt(40.25)})` }));
    expect(voucher).toHaveValue("40,25");
    await user.clear(voucher);
    await user.type(voucher, "150");
    await user.click(screen.getByRole("button", { name: `Cancelar OS #12 e gerar voucher de ${fmt(150)}` }));
    await waitFor(() =>
      expect(service.cancelOrder).toHaveBeenCalledWith(12, {
        reason_id: 1,
        generate_voucher: true,
        voucher_amount: 150,
        estorno: { amount: 100, forma_pagamento: "pix" },
      })
    );
    expect(screen.getByText(formatCurrency(30.5))).toBeInTheDocument();
  });

  it("server error stays inline and keeps the input", async () => {
    vi.mocked(service.cancelOrder).mockRejectedValue({ response: { status: 400, data: { error: "OS já cancelada." } } });
    const { user, onCancelled } = setup();
    await user.selectOptions(await screen.findByLabelText("Motivo"), "2");
    await user.type(screen.getByLabelText("Justificativa (opcional)"), "mudou de cidade");
    await user.click(screen.getByRole("button", { name: /Cancelar OS #12/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("OS já cancelada.");
    expect(screen.getByLabelText("Justificativa (opcional)")).toHaveValue("mudou de cidade");
    expect(onCancelled).not.toHaveBeenCalled();
  });

  it("without cancel-preview: manual entry, attendant leaves the voucher to the backend rule", async () => {
    vi.mocked(service.getCancelPreview).mockResolvedValue(null);
    const { user } = setup({ fallbackPaid: "300.00" });
    expect(await screen.findByText(/Não foi possível calcular a sugestão/)).toBeInTheDocument();
    expect(screen.queryByText(/Multa sugerida/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Valor do voucher")).toHaveValue("300,00");
    await user.selectOptions(screen.getByLabelText("Motivo"), "2");
    await user.click(screen.getByRole("button", { name: `Cancelar OS #12 e gerar voucher de ${fmt(300)}` }));
    await waitFor(() => expect(service.cancelOrder).toHaveBeenCalledWith(12, { reason_id: 2, generate_voucher: true }));
  });

  it("admin: unchecking 'Gerar voucher' cancels without voucher; Esc closes", async () => {
    const { user, onClose } = setup({ isAdmin: true });
    await user.click(await screen.findByLabelText("Gerar voucher"));
    expect(screen.getByRole("button", { name: "Cancelar OS #12" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Valor do voucher")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
