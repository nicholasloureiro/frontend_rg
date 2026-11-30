import React from "react";
import { BrandField, ColorField, ExtrasField, SelectField } from "./fields";
import { CAMISA_OPTIONS, MANGA_OPTIONS } from "./itemOptions";

const CamisaFields = ({ item, label, onChange, options }) => (
  <div className="os-item-grid">
    <SelectField
      label="Número"
      value={item.numero}
      onChange={(numero) => onChange({ numero })}
      options={CAMISA_OPTIONS}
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
    <BrandField value={item.marca} onChange={(marca) => onChange({ marca })} options={options} />
    <ExtrasField value={item.extras} onChange={(extras) => onChange({ extras })} itemName={label} />
  </div>
);

export default CamisaFields;
