import { describe, it, expect } from "vitest";
import { prepareBarList } from "../barList";
import { countLabel } from "../adminFormat";

describe("prepareBarList com valor faltando", () => {
  it("marca a linha sem quantidade como indisponível em vez de desenhar 0", () => {
    const list = prepareBarList([{ label: "out/26", value: 3 }, { label: "nov/26", value: undefined }], { keepOrder: true });
    expect(list[1]).toMatchObject({ label: "nov/26", value: null, missing: true, pct: 0, accent: false });
    expect(list[0]).toMatchObject({ value: 3, pct: 100, accent: true });
  });

  it("zero de verdade continua zero", () => {
    const list = prepareBarList([{ label: "a", value: 0 }, { label: "b", value: "2" }]);
    expect(list.find((r) => r.label === "a")).toMatchObject({ value: 0, missing: false });
  });
});

describe("countLabel", () => {
  it("usa singular para 1", () => {
    expect(countLabel(1, "voucher", "vouchers")).toBe("1 voucher");
    expect(countLabel(40, "voucher", "vouchers")).toBe("40 vouchers");
    expect(countLabel(0, "registro", "registros")).toBe("0 registros");
  });
});
