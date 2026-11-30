import { describe, it, expect } from "vitest";
import { partnershipPayload, partnershipTypeOptions, partnershipFromOrder } from "../partnership";

describe("partnershipPayload", () => {
  it("non-admins never send partnership fields (the backend only accepts them from admins)", () => {
    expect(partnershipPayload({ isPartnership: true, partnershipType: "LINK" }, false)).toEqual({});
  });

  it("admin turning it off clears the type", () => {
    expect(partnershipPayload({ isPartnership: false, partnershipType: "LINK" }, true)).toEqual({
      is_partnership: false,
      partnership_type: "",
    });
  });

  it("admin turning it on sends the type, PARCERIA by default", () => {
    expect(partnershipPayload({ isPartnership: true, partnershipType: "LINK" }, true)).toEqual({
      is_partnership: true,
      partnership_type: "LINK",
    });
    expect(partnershipPayload({ isPartnership: true, partnershipType: "" }, true)).toEqual({
      is_partnership: true,
      partnership_type: "PARCERIA",
    });
  });

  it("a legacy VOUCHER type is left untouched instead of resent", () => {
    expect(partnershipPayload({ isPartnership: true, partnershipType: "VOUCHER" }, true)).toEqual({
      is_partnership: true,
    });
  });
});

describe("partnershipTypeOptions / partnershipFromOrder", () => {
  it("offers Parceria and Link; Voucher (legado) only when the OS has it, disabled", () => {
    expect(partnershipTypeOptions("PARCERIA")).toEqual([
      { value: "PARCERIA", label: "Parceria", disabled: false },
      { value: "LINK", label: "Link", disabled: false },
    ]);
    expect(partnershipTypeOptions("voucher")).toContainEqual({ value: "VOUCHER", label: "Voucher (legado)", disabled: true });
  });

  it("reads the detail response", () => {
    expect(partnershipFromOrder({ ordem_servico: { is_partnership: true, partnership_type: "link" } })).toEqual({
      isPartnership: true,
      partnershipType: "LINK",
    });
    expect(partnershipFromOrder({})).toEqual({ isPartnership: false, partnershipType: "" });
  });
});
