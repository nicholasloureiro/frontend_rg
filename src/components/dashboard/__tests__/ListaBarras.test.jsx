import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ListaBarras from "../ListaBarras";

describe("ListaBarras", () => {
  const linhas = [
    { rotulo: "Preço", valor: 5, textoValor: "5 · 41,7%" },
    { rotulo: "Não tinha modelo", valor: 3, textoValor: "3 · 25,0%" },
  ];
  it("mostra rótulo e valor como texto e marca o topo", () => {
    const { container } = render(<ListaBarras linhas={linhas} destaque={0} />);
    expect(screen.getByText("Preço")).toBeInTheDocument();
    expect(screen.getByText("3 · 25,0%")).toBeInTheDocument();
    const itens = container.querySelectorAll("li");
    expect(itens[0]).toHaveAttribute("data-destaque", "true");
    expect(itens[1]).not.toHaveAttribute("data-destaque");
    expect(container.querySelector(".barras__trilho")).toHaveAttribute("aria-hidden", "true");
  });
  it("sem destaque quando empata", () => {
    const { container } = render(<ListaBarras linhas={linhas} destaque={-1} />);
    expect(container.querySelector("[data-destaque]")).toBeNull();
  });
  it("linha clicável vira botão com nome acessível", () => {
    const onClick = vi.fn();
    render(
      <ListaBarras
        linhas={[{ rotulo: "Indicação", valor: 4, fundo: 6, textoValor: "4 de 6", textoAcessivel: "4 fechados de 6", onClick }]}
        rotuloAcao="Filtrar por canal"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por canal Indicação: 4 fechados de 6" }));
    expect(onClick).toHaveBeenCalled();
  });
});
