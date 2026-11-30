import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ContractText from "../contractText";

// The wiring stage swaps contractText.js to src/components/contract/ContractText.jsx,
// whose only data prop is `contract`. The fallback must take the same prop, or
// the swap silently renders nothing.
describe("contractText (fallback)", () => {
  it("renders title, clauses and declarations from a single contract prop", () => {
    render(
      <ContractText
        contract={{
          title: "CONTRATO DE LOCAÇÃO",
          clauses: [{ titulo: "CLÁUSULA 1a", texto: "linha 1\nlinha 2" }],
          declarations: ["Declaro que li o contrato."],
        }}
      />
    );
    expect(screen.getByText("CONTRATO DE LOCAÇÃO")).toBeInTheDocument();
    expect(screen.getByText("CLÁUSULA 1a")).toBeInTheDocument();
    expect(screen.getByText("Declaro que li o contrato.")).toBeInTheDocument();
  });

  it("renders nothing without a contract", () => {
    const { container } = render(<ContractText contract={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
