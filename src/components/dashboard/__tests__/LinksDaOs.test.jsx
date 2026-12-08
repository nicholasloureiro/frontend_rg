import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import AgendaHoje from "../AgendaHoje";
import OsDoDia from "../OsDoDia";

const comRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe("links do painel mostram o card na aba da OS", () => {
  const status = {
    em_atraso: { retiradas: 1, devolucoes: 1 },
    hoje: { provas: 1, retiradas: 0, devolucoes: 1 },
    itens_em_atraso: [
      { id: 31, cliente: "Carla Souza", tipo: "devolucao", data_prevista: "2026-12-01", dias_atraso: 6, atendente: "" },
      { id: 32, cliente: "Davi Lima", tipo: "retirada", data_prevista: "2026-12-04", dias_atraso: 3, atendente: "" },
    ],
    itens_hoje: [
      { id: 40, cliente: "Eva Reis", tipo: "devolucao", atendente: "" },
      { id: 41, cliente: "Fabio Melo", tipo: "prova", atendente: "" },
    ],
  };

  it("atrasos: devolução em Atrasadas, retirada em Aguardando retirada", () => {
    comRouter(<AgendaHoje status={status} estado="ok" hoje="2026-12-07" />);
    expect(screen.getByRole("link", { name: /Mostrar a OS 31 na aba Atrasadas/ })).toHaveAttribute(
      "href",
      "/ordens?aba=ATRASADO&os=31"
    );
    expect(screen.getByRole("link", { name: /Mostrar a OS 32 na aba Aguardando retirada/ })).toHaveAttribute(
      "href",
      "/ordens?aba=AGUARDANDO_RETIRADA&os=32"
    );
  });

  it("hoje: devolução em Aguardando devolução, prova em Em produção", async () => {
    comRouter(<AgendaHoje status={status} estado="ok" hoje="2026-12-07" />);
    await userEvent.click(screen.getByRole("button", { name: "Ver os 2 de hoje" }));
    expect(screen.getByRole("link", { name: /Mostrar a OS 40 na aba Aguardando devolução/ })).toHaveAttribute(
      "href",
      "/ordens?aba=AGUARDANDO_DEVOLUCAO&os=40"
    );
    expect(screen.getByRole("link", { name: /Mostrar a OS 41 na aba Em produção/ })).toHaveAttribute(
      "href",
      "/ordens?aba=EM_PRODUCAO&os=41"
    );
  });

  it("OS do dia: a fase da linha é a aba", () => {
    comRouter(
      <OsDoDia
        os={{ pendentes: [{ id: 50, client_name: "Gil", total_value: 100, employee_name: "" }], total_do_dia: 1 }}
        estado="ok"
      />
    );
    expect(screen.getByRole("link", { name: /Mostrar OS 50/ })).toHaveAttribute("href", "/ordens?os=50");
  });
});
