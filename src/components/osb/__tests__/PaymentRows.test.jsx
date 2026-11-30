import { describe, it, expect, vi, beforeEach } from "vitest";
import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PaymentRows from "../PaymentRows";
import * as service from "../../../services/osExtrasService";
import { initialPaymentRows, toApiPayments } from "../../../utils/paymentRows";
import { formatCurrency as fmt } from "../../../utils/format";

vi.mock("../../../services/osExtrasService", () => ({ getClientVouchers: vi.fn() }));

const brl = (n) => fmt(n).replace(/\s/g, " ");

function Harness({ restante = 404.5, clientId = 77 }) {
  const [rows, setRows] = useState(() => initialPaymentRows(restante));
  return (
    <>
      <PaymentRows rows={rows} onChange={setRows} restante={restante} clientId={clientId} clientName="Maria" />
      <pre data-testid="api">{JSON.stringify(toApiPayments(rows))}</pre>
    </>
  );
}

const api = () => JSON.parse(screen.getByTestId("api").textContent);

beforeEach(() => {
  vi.mocked(service.getClientVouchers).mockReset().mockResolvedValue([
    { id: 3, code: "V-0003", balance: "100.00", expires_at: "2027-06-01" },
    { id: 4, code: "V-0004", balance: "50.00", expires_at: "2020-01-01" },
  ]);
});

describe("PaymentRows", () => {
  it("prefills the remaining amount and shows Restante / Informado / Falta", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByLabelText("Valor")).toHaveValue("404,50");
    expect(screen.getByText("Conta fechada")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Valor"));
    await user.type(screen.getByLabelText("Valor"), "304,50");
    expect(screen.getByText(`Informado ${brl(304.5)}`)).toBeInTheDocument();
    expect(screen.getByText(`Falta ${brl(100)}`)).toBeInTheDocument();
  });

  it("Parcelas appear only for crédito, 1x–12x", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.selectOptions(screen.getByLabelText("Forma"), "pix");
    expect(screen.queryByLabelText("Parcelas")).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Forma"), "credito");
    const parcelas = screen.getByLabelText("Parcelas");
    expect(within(parcelas).getAllByRole("option")).toHaveLength(12);
    await user.selectOptions(parcelas, "3");
    expect(api()).toEqual([{ amount: 404.5, forma_pagamento: "credito", parcelas: 3 }]);
  });

  it("second row starts with what is missing and can be removed", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.clear(screen.getByLabelText("Valor"));
    await user.type(screen.getByLabelText("Valor"), "200");
    await user.click(screen.getByRole("button", { name: "+ Adicionar outra forma de pagamento" }));
    const second = screen.getByRole("group", { name: "Pagamento 2" });
    expect(within(second).getByLabelText("Valor")).toHaveValue("204,50");
    await user.click(screen.getByRole("button", { name: "Remover pagamento 2" }));
    expect(screen.queryByRole("group", { name: "Pagamento 2" })).not.toBeInTheDocument();
  });

  it("Voucher opens the client's vouchers; expired disabled; pick caps at the balance", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.selectOptions(screen.getByLabelText("Forma"), "voucher");
    const dialog = await screen.findByRole("dialog", { name: "Vouchers de Maria" });
    expect(service.getClientVouchers).toHaveBeenCalledWith(77);
    const expired = await within(dialog).findByRole("button", { name: /V-0004.*expirado/ });
    expect(expired).toBeDisabled();
    expect(within(dialog).getByText("Válido até 01/06/2027")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /Usar voucher V-0003/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Valor")).toHaveValue("100,00");
    expect(api()).toEqual([{ amount: 100, forma_pagamento: "voucher", voucher_id: 3 }]);

    await user.clear(screen.getByLabelText("Valor"));
    await user.type(screen.getByLabelText("Valor"), "150");
    expect(screen.getByText(`O voucher V-0003 tem saldo de ${brl(100)}.`)).toBeInTheDocument();
  });
});
