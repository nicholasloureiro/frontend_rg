import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PartnershipToggle from "../PartnershipToggle";
import { partnershipPayload } from "../../../utils/partnership";

function Harness({ initial = { isPartnership: false, partnershipType: "" }, isAdmin = true }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <PartnershipToggle value={value} onChange={setValue} isAdmin={isAdmin} />
      <pre data-testid="payload">{JSON.stringify(partnershipPayload(value, isAdmin))}</pre>
    </>
  );
}
const payload = () => JSON.parse(screen.getByTestId("payload").textContent);

describe("PartnershipToggle", () => {
  it("admin turns it on (Parceria by default) and switches to Link", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText("OS de parceria pode ter valor R$ 0,00 (só administrador).")).toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: "OS de parceria" }));
    expect(screen.getByRole("radio", { name: "Parceria" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Link" }));
    expect(payload()).toEqual({ is_partnership: true, partnership_type: "LINK" });
    await user.click(screen.getByRole("switch", { name: "OS de parceria" }));
    expect(payload()).toEqual({ is_partnership: false, partnership_type: "" });
  });

  it("legacy VOUCHER shows as disabled 'Voucher (legado)'", () => {
    render(<Harness initial={{ isPartnership: true, partnershipType: "VOUCHER" }} />);
    const legacy = screen.getByRole("radio", { name: "Voucher (legado)" });
    expect(legacy).toBeDisabled();
    expect(legacy).toBeChecked();
  });

  it("hidden for attendants; a partnership OS is only described", () => {
    const { unmount } = render(<Harness isAdmin={false} />);
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByText(/parceria/i)).not.toBeInTheDocument();
    unmount();
    render(<Harness isAdmin={false} initial={{ isPartnership: true, partnershipType: "LINK" }} />);
    expect(screen.getByText("OS de parceria (Link). Só o administrador pode alterar.")).toBeInTheDocument();
    expect(payload()).toEqual({});
  });
});
