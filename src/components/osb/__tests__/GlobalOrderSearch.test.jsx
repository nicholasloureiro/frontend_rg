import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GlobalOrderSearch from "../GlobalOrderSearch";

const results = [
  { id: 12, phase: "AGUARDANDO_RETIRADA", is_late: false, client: { id: 1, name: "maria silva" }, order_date: "2026-11-20", event_name: "Formatura UFU", event_date: "2026-12-12" },
  { id: 15, phase: "CANCELADA", is_late: false, client: { id: 2, name: "joão silva" }, order_date: "2026-11-02", event_name: null, event_date: null },
];

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

const setup = (search = vi.fn().mockResolvedValue({ results, count: 2 })) => {
  const onSelect = vi.fn();
  const onGoToTab = vi.fn();
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(<GlobalOrderSearch search={search} onSelect={onSelect} onGoToTab={onGoToTab} />);
  return { user, onSelect, onGoToTab, search, input: screen.getByRole("combobox", { name: "Buscar OS" }) };
};

describe("GlobalOrderSearch", () => {
  it("always-visible input; asks for 3 letters; searches after the debounce", async () => {
    const { user, input, search } = setup();
    expect(input).toHaveAttribute("placeholder", "Buscar por cliente, CPF ou nº da OS");
    await user.type(input, "si");
    await act(async () => vi.advanceTimersByTime(400));
    expect(screen.getByText("Digite ao menos 3 letras ou o nº da OS.")).toBeInTheDocument();
    expect(search).not.toHaveBeenCalled();
    await user.type(input, "lva");
    await act(async () => vi.advanceTimersByTime(400));
    expect(search).toHaveBeenCalledTimes(1);
    expect(search.mock.calls[0][0]).toBe("silva");
    const list = screen.getByRole("listbox", { name: "Ordens de serviço encontradas" });
    expect(within(list).getByText("OS #12 · Maria Silva")).toBeInTheDocument();
    expect(within(list).getByText("Aguardando retirada")).toBeInTheDocument();
    expect(within(list).getByText("Cancelada")).toBeInTheDocument();
    expect(within(list).getByText("Formatura Ufu · Evento 12/12/2026")).toBeInTheDocument();
    expect(within(list).getByText("Sem evento · Atendimento 02/11/2026")).toBeInTheDocument();
    expect(input).not.toBeDisabled();
  });

  it("a single digit searches (OS number)", async () => {
    const { user, input, search } = setup();
    await user.type(input, "#1");
    await act(async () => vi.advanceTimersByTime(400));
    expect(search.mock.calls[0][0]).toBe("1");
  });

  it("arrows + Enter select; Esc closes the list", async () => {
    const { user, input, onSelect } = setup();
    await user.type(input, "silva");
    await act(async () => vi.advanceTimersByTime(400));
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith(results[1]);
    await user.type(input, "x");
    await act(async () => vi.advanceTimersByTime(400));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("closes when focus leaves the search; a click on a result still selects", async () => {
    const { user, input, onSelect } = setup();
    await user.type(input, "silva");
    await act(async () => vi.advanceTimersByTime(400));
    await user.click(screen.getAllByRole("option")[0]);
    expect(onSelect).toHaveBeenCalledWith(results[0]);
    await user.type(input, "x");
    await act(async () => vi.advanceTimersByTime(400));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.click(document.body);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("phase chips go to the tab", async () => {
    const { user, input, onGoToTab } = setup();
    await user.type(input, "silva");
    await act(async () => vi.advanceTimersByTime(400));
    await user.click(screen.getByRole("button", { name: "Aguardando retirada (1)" }));
    // The term goes along so the tab can show just those orders.
    expect(onGoToTab).toHaveBeenCalledWith("AGUARDANDO_RETIRADA", "silva");
  });

  it("ignores a stale response that arrives after a newer one", async () => {
    let resolveOld;
    const search = vi.fn((q) =>
      q === "silva"
        ? new Promise((res) => {
            resolveOld = res;
          })
        : Promise.resolve({ results: [results[1]], count: 1 })
    );
    const { user, input } = setup(search);
    await user.type(input, "silva");
    await act(async () => vi.advanceTimersByTime(400));
    await user.clear(input);
    await user.type(input, "joão");
    await act(async () => vi.advanceTimersByTime(400));
    await act(async () => resolveOld({ results: [results[0]], count: 1 }));
    expect(screen.queryByText("OS #12 · Maria Silva")).not.toBeInTheDocument();
    expect(screen.getByText("OS #15 · João Silva")).toBeInTheDocument();
  });
});
