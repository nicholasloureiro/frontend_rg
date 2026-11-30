import { useId } from "react";
import { partnershipTypeOptions } from "../../utils/partnership";
import "./osb.css";

const typeLabel = (type) => partnershipTypeOptions(type).find((o) => o.value === type)?.label || "Parceria";

// Admin-only switch. Attendants still see that an OS is a partnership (it
// explains a R$ 0,00 total) but cannot change it.
export default function PartnershipToggle({ value, onChange, isAdmin }) {
  const id = useId();
  const { isPartnership, partnershipType } = value || {};

  if (!isAdmin) {
    if (!isPartnership) return null;
    return (
      <p className="osb-notice">
        OS de parceria ({typeLabel(partnershipType)}). Só o administrador pode alterar.
      </p>
    );
  }

  const options = partnershipTypeOptions(partnershipType);
  return (
    <fieldset className="osb-group osb-partnership">
      <legend>Parceria</legend>
      <label className="osb-check" htmlFor={`${id}-on`}>
        <input
          id={`${id}-on`}
          type="checkbox"
          role="switch"
          checked={Boolean(isPartnership)}
          aria-describedby={`${id}-help`}
          onChange={(e) =>
            onChange({
              isPartnership: e.target.checked,
              partnershipType: e.target.checked ? partnershipType || "PARCERIA" : "",
            })
          }
        />
        OS de parceria
      </label>
      <p id={`${id}-help`} className="osb-muted">
        OS de parceria pode ter valor R$ 0,00 (só administrador).
      </p>
      {isPartnership && (
        <div className="osb-radios" role="radiogroup" aria-label="Tipo de parceria">
          {options.map((o) => (
            <label key={o.value} className={`osb-radio${o.disabled ? " is-disabled" : ""}`}>
              <input
                type="radio"
                name={`${id}-type`}
                value={o.value}
                checked={partnershipType === o.value}
                disabled={o.disabled}
                onChange={() => onChange({ isPartnership: true, partnershipType: o.value })}
              />
              {o.label}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
