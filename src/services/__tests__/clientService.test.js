import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "../api";
import { clientService } from "../clientService";

// register/ only creates now: an edit sent there made a second person with the
// typed CPF. Editing goes to clients/<id>/update/, which never changes the CPF.

vi.mock("../api", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

beforeEach(() => {
  vi.mocked(api.post).mockReset();
  vi.mocked(api.put).mockReset();
});

describe("clientService.atualizar", () => {
  it("edita pelo id em clients/<id>/update/, nunca pelo register/", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { success: true } });
    await clientService.atualizar(77, { nome: "CLIENTE" });
    expect(api.put).toHaveBeenCalledWith("/api/v1/clients/77/update/", { nome: "CLIENTE" });
    expect(api.post).not.toHaveBeenCalled();
  });
});
