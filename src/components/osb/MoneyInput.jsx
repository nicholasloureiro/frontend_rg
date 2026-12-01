import { moneyField } from "../../utils/moneyField";

// Free-typed money: "150", "150,5", "R$ 1.234,56" all parse through
// money.toNumber; the value is only reformatted on blur so typing never jumps.
export default function MoneyInput({ id, value, onChange, disabled, invalid, describedBy, label, ...rest }) {
  return (
    <div className="osb-money">
      <span className="osb-money__prefix" aria-hidden="true">
        R$
      </span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className={`osb-input osb-money__input${invalid ? " is-invalid" : ""}`}
        value={value}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          if (String(value).trim() !== "") onChange(moneyField(value));
        }}
        {...rest}
      />
    </div>
  );
}
