import React from "react";
import CustomSelect from "../CustomSelect";
import { ITEM_TEXT_LIMITS } from "../../utils/saveFeedback";

// Small building blocks shared by the item cards, so every card lays out and
// labels its fields the same way.

export const Field = ({ label, full = false, children }) => (
  <div className={`form-group${full ? " full-width" : ""}`}>
    <label>{label}</label>
    {children}
  </div>
);

export const SelectField = ({ label, value, onChange, options, placeholder, disabled, ariaLabel }) => (
  <Field label={label}>
    <CustomSelect
      ariaLabel={ariaLabel || label}
      value={value}
      onChange={onChange}
      options={options}
      placeholder={placeholder}
      disabled={disabled}
    />
  </Field>
);

export const ColorField = ({ value, onChange, options, disabled }) => (
  <SelectField
    label="Cor"
    value={value}
    onChange={onChange}
    options={options.colorOptions}
    placeholder="Selecione a cor"
    disabled={disabled || options.loadingColors}
  />
);

export const BrandField = ({ value, onChange, options, disabled }) => (
  <SelectField
    label="Marca"
    value={value}
    onChange={onChange}
    options={options.brandOptions}
    placeholder="Selecione uma marca"
    disabled={disabled || options.loadingBrands}
  />
);

export const ExtrasField = ({ value, onChange, itemName }) => (
  <Field label="Extras" full>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Observações extras"
      aria-label={`Extras — ${itemName}`}
      maxLength={ITEM_TEXT_LIMITS.extras}
    />
  </Field>
);

// Checkbox that enables its value: unticking keeps the typed value but the
// payload leaves it out.
export const CheckLabel = ({ checked, onChange, disabled, children }) => (
  <label style={{ display: "flex", alignItems: "center" }}>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      disabled={disabled}
      style={{ marginRight: "8px" }}
    />
    {children}
  </label>
);
