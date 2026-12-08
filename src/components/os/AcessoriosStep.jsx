import React from "react";
import CustomSelect from "../CustomSelect";
import { ACCESSORIES } from "../../utils/osItems";
import { CheckLabel } from "./fields";
import { CINTO_OPTIONS, SAPATO_OPTIONS } from "./itemOptions";
import { ACCESSORY_TEXT_LIMITS } from "../../utils/saveFeedback";
import "./OsItems.css";

// Fields shown under each accessory, in form order. Cinto's comprimento and
// sapato's número both travel as `numero`.
const COR = { field: "cor", kind: "color" };
const MARCA = { field: "marca", kind: "brand" };
const descricao = (placeholder, ariaLabel) => ({
  field: "descricao",
  kind: "text",
  placeholder,
  ariaLabel,
});
const FIELDS = {
  suspensorio: [COR, descricao("Descrição", "Descrição do suspensório")],
  passante: [COR, descricao("Descrição", "Descrição do passante")],
  lenco: [COR, descricao("Descrição", "Descrição do lenço")],
  gravata: [COR, descricao("Descrição (lisa, riscada, etc.)", "Descrição da gravata")],
  cinto: [
    COR,
    { field: "numero", kind: "select", options: CINTO_OPTIONS, placeholder: "Selecione o comprimento", name: "Comprimento" },
    MARCA,
    descricao("Descrição", "Descrição do cinto"),
  ],
  sapato: [
    COR,
    MARCA,
    { field: "numero", kind: "select", options: SAPATO_OPTIONS, placeholder: "Selecione o número", name: "Número" },
    descricao("Descrição do sapato", "Descrição do sapato"),
  ],
  meia: [COR, descricao("Descrição", "Descrição da meia")],
  colete: [COR, descricao("Descrição do colete", "Descrição do colete")],
};

function renderField(spec, item, update, options, accessoryLabel) {
  const value = item?.[spec.field] ?? "";
  const disabled = !item;
  const set = (v) => update({ [spec.field]: v });
  switch (spec.kind) {
    case "color":
      return (
        <CustomSelect
          key={spec.field}
          value={value}
          onChange={set}
          options={options.colorOptions}
          placeholder="Selecione a cor"
          ariaLabel={`Cor — ${accessoryLabel}`}
          disabled={disabled || options.loadingColors}
        />
      );
    case "brand":
      return (
        <CustomSelect
          key={spec.field}
          value={value}
          onChange={set}
          options={options.brandOptions}
          placeholder="Selecione uma marca"
          ariaLabel={`Marca — ${accessoryLabel}`}
          disabled={disabled || options.loadingBrands}
        />
      );
    case "select":
      return (
        <CustomSelect
          key={spec.field}
          value={value}
          onChange={set}
          options={spec.options}
          placeholder={spec.placeholder}
          ariaLabel={`${spec.name} — ${accessoryLabel}`}
          disabled={disabled}
        />
      );
    default:
      return (
        <input
          key={spec.field}
          type="text"
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder={spec.placeholder}
          aria-label={spec.ariaLabel}
          maxLength={ACCESSORY_TEXT_LIMITS[spec.field]}
          disabled={disabled}
        />
      );
  }
}

const AcessoriosStep = ({ items, dispatch, showVenda = false, options }) => (
  <div className="step-content">
    <h3>Acessórios</h3>
    <div className="form-grid">
      {ACCESSORIES.map(({ key, label }) => {
        const item = items.find((i) => i.tipo === key);
        const update = (changes) => item && dispatch({ type: "update", uid: item.uid, changes });
        return (
          <div className="form-group" key={key}>
            <CheckLabel
              checked={!!item}
              onChange={(on) => dispatch({ type: "toggleType", tipo: key, on })}
            >
              {label}
            </CheckLabel>
            {key === "passante" && (
              <CheckLabel
                checked={!!item?.extensor}
                onChange={(extensor) => update({ extensor })}
                disabled={!item}
              >
                Extensor
              </CheckLabel>
            )}
            {FIELDS[key].map((spec) => renderField(spec, item, update, options, label))}
            {showVenda && item && (
              <label className="os-item-venda">
                <input
                  type="checkbox"
                  checked={item.venda}
                  onChange={(e) => update({ venda: e.target.checked })}
                  aria-label={`${label} vendido`}
                />
                Vendido
              </label>
            )}
          </div>
        );
      })}
    </div>
  </div>
);

export default AcessoriosStep;
