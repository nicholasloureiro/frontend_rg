import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OsbDialog from "../OsbDialog";

function Harness({ onClose = () => {} }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      {open && (
        <OsbDialog
          title="Teste"
          onClose={() => {
            onClose();
            setOpen(false);
          }}
          footer={<button type="button">Confirmar</button>}
        >
          <input aria-label="Primeiro" />
          <input aria-label="Combo" onKeyDown={(e) => e.key === "Escape" && e.preventDefault()} />
        </OsbDialog>
      )}
    </>
  );
}

describe("OsbDialog", () => {
  it("focuses the first field, keeps Tab inside and returns focus on close", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Abrir" }));
    expect(screen.getByLabelText("Primeiro")).toHaveFocus();

    await user.tab(); // Combo
    await user.tab(); // Confirmar
    expect(screen.getByRole("button", { name: "Confirmar" })).toHaveFocus();
    await user.tab(); // wraps to the first focusable (Fechar)
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Confirmar" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir" })).toHaveFocus();
  });

  it("Esc handled by a field inside (preventDefault) does not close the dialog", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Harness onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Abrir" }));
    await user.click(screen.getByLabelText("Combo"));
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByLabelText("Primeiro"));
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
