import { describe, it, expect } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useDashboardData } from "../useDashboard";

describe("useDashboardData", () => {
  it("guarda os filtros que geraram os dados quando a troca de filtro falha", async () => {
    const hoje = { dataInicio: "2026-11-30", dataFim: "2026-11-30" };
    const mes = { dataInicio: "2026-11-01", dataFim: "2026-11-30" };
    const carregar = (f) => (f === hoje ? Promise.resolve({ kpis: { total_recebido: 1 } }) : Promise.reject(new Error("500")));
    const { result, rerender } = renderHook(({ f }) => useDashboardData(f, { carregar }), { initialProps: { f: hoje } });
    await waitFor(() => expect(result.current.status).toBe("pronto"));
    expect(result.current.filtrosDados).toBe(hoje);
    rerender({ f: mes });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.data).toEqual({ kpis: { total_recebido: 1 } });
    expect(result.current.filtrosDados).toBe(hoje);
  });
});
