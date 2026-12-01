import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useState } from "react";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EventPicker from "../EventPicker";

const events = [
  { id: 1, name: "Formatura antiga", event_date: "2020-05-01", status: "FINALIZADO" },
  { id: 2, name: "Casamento Silva", event_date: "2099-12-12", status: "AGENDADO" },
];

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

function Harness({ search, initial = null, onChangeSpy = () => {} }) {
  const [value, setValue] = useState(initial);
  return (
    <EventPicker
      value={value}
      search={search}
      onChange={(ev) => {
        onChangeSpy(ev);
        setValue(ev);
      }}
    />
  );
}

describe("EventPicker", () => {
  it("debounced search, upcoming first, pick reports the event", async () => {
    const search = vi.fn().mockResolvedValue(events);
    const spy = vi.fn();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Harness search={search} onChangeSpy={spy} />);
    await user.type(screen.getByRole("combobox", { name: "Evento" }), "sil");
    await act(async () => vi.advanceTimersByTime(400));
    expect(search).toHaveBeenLastCalledWith("sil", expect.objectContaining({ includeFinalized: false }));
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveTextContent("Casamento Silva · 12/12/2099");
    expect(options[1]).toHaveTextContent("Já passou");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(spy).toHaveBeenCalledWith(events[1]);
    expect(screen.getByText("Casamento Silva · 12/12/2099")).toBeInTheDocument();
  });

  it("include finalized toggles the query param", async () => {
    const search = vi.fn().mockResolvedValue([]);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Harness search={search} />);
    await user.click(screen.getByLabelText("Incluir eventos finalizados"));
    await user.click(screen.getByRole("combobox", { name: "Evento" }));
    await act(async () => vi.advanceTimersByTime(400));
    expect(search).toHaveBeenLastCalledWith("", expect.objectContaining({ includeFinalized: true }));
    expect(screen.getByText("Nenhum evento encontrado.")).toBeInTheDocument();
  });

  it("past event warns; Desvincular sends null", async () => {
    const spy = vi.fn();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Harness search={vi.fn().mockResolvedValue([])} initial={events[0]} onChangeSpy={spy} />);
    expect(screen.getByText("A data deste evento já passou (01/05/2020). Confira se é o evento certo.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Desvincular" }));
    expect(spy).toHaveBeenCalledWith(null);
    expect(screen.queryByText(/já passou/)).not.toBeInTheDocument();
  });

  it("embeds in a form that owns the label: outside label, error state, no finalized toggle", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const spy = vi.fn();
    render(
      <>
        <label htmlFor="event_id">Evento da triagem</label>
        <EventPicker
          inputId="event_id"
          label={null}
          invalid
          allowFinalized={false}
          clearLabel="Remover"
          value={events[1]}
          onChange={spy}
          search={vi.fn().mockResolvedValue([])}
        />
      </>
    );
    const input = screen.getByRole("combobox", { name: "Evento da triagem" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByLabelText("Incluir eventos finalizados")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remover" }));
    expect(spy).toHaveBeenCalledWith(null);
  });
});
