import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RefusalReasonSelect from "../RefusalReasonSelect";
import * as service from "../../../services/osExtrasService";

vi.mock("../../../services/osExtrasService", () => ({ getRefusalReasons: vi.fn() }));

const reasons = [
  { id: 5, name: "PREÇO" },
  { id: 6, name: "SÓ PESQUISANDO" },
];

beforeEach(() => {
  vi.mocked(service.getRefusalReasons).mockReset().mockResolvedValue(reasons);
});

describe("RefusalReasonSelect", () => {
  it("lists the RECUSA reasons and reports id + reason", async () => {
    const onChange = vi.fn();
    render(<RefusalReasonSelect value="" onChange={onChange} />);
    const select = screen.getByLabelText("Motivo da recusa");
    expect(await screen.findByRole("option", { name: "PREÇO" })).toBeInTheDocument();
    await userEvent.selectOptions(select, "6");
    expect(onChange).toHaveBeenCalledWith(6, reasons[1]);
  });

  it("shows the error next to the field", async () => {
    render(<RefusalReasonSelect value="" onChange={() => {}} error="Escolha o motivo da recusa." />);
    await screen.findByRole("option", { name: "PREÇO" });
    expect(screen.getByLabelText("Motivo da recusa")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Escolha o motivo da recusa.")).toBeInTheDocument();
  });

  it("load failure offers a retry", async () => {
    vi.mocked(service.getRefusalReasons).mockRejectedValueOnce(new Error("rede"));
    render(<RefusalReasonSelect value="" onChange={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("option", { name: "SÓ PESQUISANDO" })).toBeInTheDocument();
    expect(service.getRefusalReasons).toHaveBeenCalledTimes(2);
  });
});
