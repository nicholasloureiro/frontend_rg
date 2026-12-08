import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OsContractView from "../OsContractView";
import fixture from "../../../utils/__tests__/fixtures/aluguel-completo.json";

vi.mock("../../../services/osExtrasService", () => ({ getCurrentContract: vi.fn() }));

const admin = { person: { person_type: { type: "ADMINISTRADOR" } } };
const attendant = { person: { person_type: { type: "ATENDENTE" } } };
const v1 = {
  id: 1,
  version: 1,
  title: "CONTRATO DE LOCAÇÃO",
  clauses: [{ titulo: "CLÁUSULA 3a – DO CANCELAMENTO E DESISTÊNCIA", texto: "Em caso de desistência:\nI – primeira linha\nII – segunda linha" }],
  declarations: ["Declaro que li e concordo com todas as cláusulas deste contrato."],
};
const v2 = { ...v1, id: 2, version: 2 };

const order = {
  ...fixture,
  contrato: v1,
  ordem_servico: {
    ...fixture.ordem_servico,
    pagamento: {
      ...fixture.ordem_servico.pagamento,
      payment_details: [
        { id: "a1", tipo: "sinal", amount: 150, forma_pagamento: "credito", parcelas: 3, data: "2026-11-20T14:03:00-03:00" },
      ],
    },
  },
};

describe("OsContractView", () => {
  it("renders header, items by 'Paletó 1', payment 'Crédito 3x' and the clause text", async () => {
    const load = vi.fn();
    render(<OsContractView order={order} user={attendant} onEdit={() => {}} loadCurrentContract={load} />);
    expect(screen.getByRole("heading", { level: 1, name: "Contrato — OS #1201 · João Da Silva" })).toBeInTheDocument();
    expect(screen.getByText("Paletó 1")).toBeInTheDocument();
    expect(screen.getByText(/Nº 50 · Cor Preto · Manga 62 · lapela de cetim/)).toBeInTheDocument();
    expect(screen.getByText("Sinal · Crédito 3x")).toBeInTheDocument();
    expect(screen.getByText("529.982.247-25")).toBeInTheDocument();
    const text = screen.getByRole("region", { name: "Texto do contrato" });
    expect(within(text).getByText(/I – primeira linha/)).toBeInTheDocument();
    expect(within(text).getByText(/Assinatura:/)).toBeInTheDocument();
    // Staff with the OS's own contract do not need the current one.
    expect(load).not.toHaveBeenCalled();
  });

  it("Imprimir and Editar call back with the step", async () => {
    const onPrint = vi.fn();
    const onEdit = vi.fn();
    render(<OsContractView order={order} user={attendant} onPrint={onPrint} onEdit={onEdit} loadCurrentContract={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await userEvent.click(screen.getByRole("button", { name: "Editar pagamento" }));
    expect(onPrint).toHaveBeenCalled();
    expect(onEdit).toHaveBeenCalledWith("pagamento");
  });

  it("finalized OS: staff can print but not edit", () => {
    render(<OsContractView order={{ ...order, data_finalizado: "2026-12-16" }} user={attendant} onEdit={() => {}} loadCurrentContract={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Imprimir" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Editar/ })).not.toBeInTheDocument();
    expect(screen.getByText("OS finalizada: só o administrador pode editar.")).toBeInTheDocument();
  });

  it("admin sees the upgrade offer when the OS uses an older version", async () => {
    const onUpgrade = vi.fn();
    render(
      <OsContractView order={{ ...order, phase: "FINALIZADO" }} user={admin} onEdit={() => {}} onUpgradeContract={onUpgrade} loadCurrentContract={vi.fn().mockResolvedValue(v2)} />
    );
    expect(screen.getByRole("button", { name: "Editar cliente" })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Atualizar para a versão atual" }));
    expect(screen.getByText(/Contrato versão 1 — a versão atual é a 2/)).toBeInTheDocument();
    expect(onUpgrade).toHaveBeenCalledWith(v2);
  });

  it("falls back to contracts/current/ when the OS has no contrato", async () => {
    const load = vi.fn().mockResolvedValue(v2);
    render(<OsContractView order={{ ...order, contrato: undefined }} user={attendant} loadCurrentContract={load} />);
    expect(await screen.findByText("CONTRATO DE LOCAÇÃO")).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Atualizar para a versão atual" })).not.toBeInTheDocument();
  });

  it("names the order's own contract version and its cancellation fine", () => {
    const legacy = { ...v1, id: 7, version: 0, title: "CONTRATO DE LOCAÇÃO (anterior)", multa_cancelamento_percentual: 30 };
    render(<OsContractView order={{ ...order, contrato: legacy }} user={attendant} />);
    const info = screen.getByLabelText("Versão do contrato");
    expect(info).toHaveTextContent("CONTRATO DE LOCAÇÃO (anterior)");
    expect(info).toHaveTextContent("Multa por desistência a menos de 30 dias da retirada: 30% do valor total.");
    expect(screen.queryByText(/50%/)).toBeNull();
  });

  it("current version as fallback says the OS has no version of its own", async () => {
    const load = vi.fn().mockResolvedValue({ ...v2, multa_cancelamento_percentual: 50 });
    render(<OsContractView order={{ ...order, contrato: undefined }} user={attendant} loadCurrentContract={load} />);
    const info = await screen.findByLabelText("Versão do contrato");
    expect(info).toHaveTextContent("Contrato versão 2 · CONTRATO DE LOCAÇÃO (versão vigente; esta OS ainda não tem versão gravada)");
    expect(info).toHaveTextContent("50% do valor total");
  });

  it("an older backend without the percent shows only the version", () => {
    render(<OsContractView order={order} user={attendant} />);
    const info = screen.getByLabelText("Versão do contrato");
    expect(info).toHaveTextContent("Contrato versão 1 · CONTRATO DE LOCAÇÃO");
    expect(info).not.toHaveTextContent("Multa");
  });

  it("'Enviar no WhatsApp' passes the contract on screen and is busy while the PDF is built", async () => {
    let finish;
    const onShare = vi.fn(() => new Promise((resolve) => (finish = resolve)));
    render(<OsContractView order={order} user={attendant} onShare={onShare} loadCurrentContract={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Enviar no WhatsApp" }));
    expect(onShare).toHaveBeenCalledWith(v1);
    expect(screen.getByRole("button", { name: "Gerando PDF…" })).toBeDisabled();
    finish();
    expect(await screen.findByRole("button", { name: "Enviar no WhatsApp" })).toBeEnabled();
  });

  it("without the contract text there is nothing to send yet", () => {
    render(<OsContractView order={{ ...order, contrato: undefined }} user={attendant} onShare={vi.fn()} loadCurrentContract={() => new Promise(() => {})} />);
    expect(screen.getByRole("button", { name: "Enviar no WhatsApp" })).toBeDisabled();
  });

  it("no onShare, no button", () => {
    render(<OsContractView order={order} user={attendant} loadCurrentContract={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Enviar no WhatsApp" })).toBeNull();
  });
});
