import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PainelView } from "../Painel";

vi.mock("@nivo/line", () => ({ ResponsiveLine: () => null }));

const HOJE = "2026-11-30";
const filtros = { dataInicio: HOJE, dataFim: HOJE, atendente: null, tipoCliente: null, formaPagamento: null, canalOrigem: null };
const data = {
  kpis: { total_recebido: 3240, total_vendido: 4100, total_atendimentos: 14, atendimentos_fechados: 8, taxa_conversao: 57.1 },
  status: { em_atraso: { retiradas: 0, devolucoes: 0 }, hoje: { provas: 1, retiradas: 0, devolucoes: 0 } },
  os_do_dia: { pendentes: [], total_do_dia: 0 },
  filtros_disponiveis: { atendentes: [] },
};

const montar = (painel) =>
  render(
    <MemoryRouter>
      <PainelView filtros={filtros} alterar={() => {}} hoje={HOJE} painel={{ motivo: "filtro", refetch: () => {}, error: null, atualizadoEm: new Date(), ...painel }} />
    </MemoryRouter>,
  );

describe("Painel", () => {
  it("mantém a linha de filtros e os números enquanto atualiza", () => {
    montar({ data, status: "atualizando" });
    expect(screen.getByRole("radiogroup", { name: "Período dos resultados" })).toBeInTheDocument();
    expect(screen.getByText(/^R\$\s3\.240,00$/)).toBeInTheDocument();
  });
  it("erro com dados anteriores mostra o aviso e mantém os números", () => {
    montar({ data, status: "pronto", error: new Error("rede") });
    expect(screen.getByRole("alert")).toHaveTextContent(/Não foi possível atualizar. Mostrando dados das/);
    expect(screen.getByText(/^R\$\s3\.240,00$/)).toBeInTheDocument();
  });
  it("erro sem dados nunca mostra zeros", () => {
    montar({ data: null, status: "erro", error: new Error("rede"), atualizadoEm: null });
    expect(screen.getAllByText("Não foi possível carregar o painel.")).toHaveLength(2);
    expect(screen.queryByText(/R\$\s0,00/)).toBeNull();
  });
  it("erro após trocar o filtro rotula os números com a seleção que os gerou", () => {
    const mes = { ...filtros, dataInicio: "2026-11-01", atendente: "7" };
    render(
      <MemoryRouter>
        <PainelView
          filtros={mes}
          alterar={() => {}}
          hoje={HOJE}
          painel={{
            data: { ...data, comparativo: { tipo: "media_mesmo_dia_semana", dias_base: 4, kpis: { total_recebido: 2741 } } },
            filtrosDados: filtros,
            status: "pronto",
            error: new Error("500"),
            motivo: "filtro",
            refetch: () => {},
            atualizadoEm: new Date(),
          }}
        />
      </MemoryRouter>,
    );
    const alerta = screen.getByRole("alert");
    expect(alerta).toHaveTextContent(/Os números abaixo são de Hoje, sem filtros/);
    // Label and comparison come from the selection that produced the data (Hoje, a Monday).
    expect(screen.queryByText(/Recebido · Este mês/)).toBeNull();
    expect(screen.getByText(/vs média das últimas 4 segundas/)).toBeInTheDocument();
  });
  it("blocos parciais da agenda e das OS não viram zeros", () => {
    montar({
      data: { ...data, status: { em_atraso: {}, hoje: {}, proximos_10_dias: {} }, os_do_dia: {} },
      status: "pronto",
    });
    expect(screen.queryByText("Nada em atraso")).toBeNull();
    expect(screen.queryByText(/Próximos 10 dias/)).toBeNull();
    expect(screen.queryByText("Nenhuma OS aberta hoje")).toBeNull();
    expect(screen.getByText("OS de hoje indisponíveis")).toBeInTheDocument();
  });
});
