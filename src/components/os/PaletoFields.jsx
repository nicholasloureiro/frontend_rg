import React from "react";
import { BrandField, CheckLabel, ColorField, ExtrasField, SelectField } from "./fields";
import { MANGA_OPTIONS, PALETO_OPTIONS } from "./itemOptions";

const PaletoFields = ({ item, label, onChange, options }) => (
  <div className="os-item-grid">
    <SelectField
      label="Número"
      value={item.numero}
      onChange={(numero) => onChange({ numero })}
      options={PALETO_OPTIONS}
      placeholder="Selecione o número"
    />
    <ColorField value={item.cor} onChange={(cor) => onChange({ cor })} options={options} />
    <SelectField
      label="Manga"
      value={item.manga}
      onChange={(manga) => onChange({ manga })}
      options={MANGA_OPTIONS}
      placeholder="Selecione a medida da manga"
    />
    <div className="form-group">
      <CheckLabel checked={item.ajusteAtivo} onChange={(ajusteAtivo) => onChange({ ajusteAtivo })}>
        Ajuste (cm)
      </CheckLabel>
      <input
        type="number"
        value={item.ajuste}
        onChange={(e) => onChange({ ajuste: e.target.value })}
        placeholder="Ajuste em centímetros"
        aria-label={`Ajuste em centímetros — ${label}`}
        disabled={!item.ajusteAtivo}
      />
    </div>
    <BrandField value={item.marca} onChange={(marca) => onChange({ marca })} options={options} />
    <ExtrasField value={item.extras} onChange={(extras) => onChange({ extras })} itemName={label} />
  </div>
);

export default PaletoFields;
