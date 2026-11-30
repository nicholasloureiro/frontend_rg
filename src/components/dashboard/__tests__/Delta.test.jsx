import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Delta from "../Delta";
import { calcularDelta } from "../lib/comparativo";

describe("Delta", () => {
  it("diz acima no nome acessível", () => {
    render(<Delta delta={calcularDelta(118.2, 100)} rotulo="vs média das últimas 4 segundas" />);
    // Read as real (visually hidden) text: an aria-label on a role-less span is ignored by screen readers.
    expect(screen.getByText("18,2% acima, comparado com média das últimas 4 segundas")).toBeInTheDocument();
    expect(document.querySelector("[aria-label]")).toBeNull();
  });
  it("diz abaixo no nome acessível", () => {
    render(<Delta delta={calcularDelta(96, 100)} rotulo="vs 7 dias anteriores" />);
    expect(screen.getByText(/4,0% abaixo/)).toBeInTheDocument();
  });
  it("base zero mostra o texto explícito", () => {
    render(<Delta delta={calcularDelta(5, 0)} rotulo="vs 7 dias anteriores" />);
    expect(screen.getByText("sem base de comparação")).toBeInTheDocument();
  });
  it("sem comparativo não desenha nada", () => {
    const { container } = render(<Delta delta={null} rotulo={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
