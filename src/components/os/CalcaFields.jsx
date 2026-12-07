import React from "react";
import { BrandField, CheckLabel, ColorField, ExtrasField, SelectField } from "./fields";
import CustomSelect from "../CustomSelect";
import {
  AJUSTE_COMPRIMENTO_OPTIONS,
  AJUSTE_COS_OPTIONS,
  CALCA_OPTIONS,
  CINTURA_OPTIONS,
  PERNA_OPTIONS,
} from "./itemOptions";

// `paletoLabel` names the paletó this calça copies from ("Paletó 1"), or is
// null when the OS has no paletó yet.
const CalcaFields = ({ item, label, onChange, options, paletoLabel, onCopyFromPaleto }) => (
  <div className="os-item-grid">
    {paletoLabel && (
      <div className="form-group full-width os-item-replicate">
        <button
          type="button"
          className="os-item-link"
          onClick={onCopyFromPaleto}
          aria-label={`Usar cor e marca do ${paletoLabel} na ${label}`}
        >
          <i className="bi bi-arrow-repeat" aria-hidden="true"></i> Usar cor e marca do paletó
        </button>
        {item.seguePaleto && (
          <small className="os-item-hint">Cor e marca acompanham o {paletoLabel}.</small>
        )}
      </div>
    )}
    <SelectField
      label="Número"
      value={item.numero}
      onChange={(numero) => onChange({ numero })}
      options={CALCA_OPTIONS}
      placeholder="Selecione o número"
    />
    <ColorField value={item.cor} onChange={(cor) => onChange({ cor })} options={options} />
    <SelectField
      label="Cós"
      value={item.cintura}
      onChange={(cintura) => onChange({ cintura })}
      options={CINTURA_OPTIONS}
      placeholder="Selecione o cós"
    />
    <div className="form-group">
      <CheckLabel
        checked={item.ajusteCinturaAtivo}
        onChange={(ajusteCinturaAtivo) => onChange({ ajusteCinturaAtivo })}
      >
        Ajuste do Cós
      </CheckLabel>
      <CustomSelect
        value={item.ajusteCintura}
        onChange={(ajusteCintura) => onChange({ ajusteCintura })}
        options={AJUSTE_COS_OPTIONS}
        placeholder="Selecione o ajuste"
        ariaLabel="Ajuste do cós"
        disabled={!item.ajusteCinturaAtivo}
      />
    </div>
    <SelectField
      label="Comprimento"
      value={item.perna}
      onChange={(perna) => onChange({ perna })}
      options={PERNA_OPTIONS}
      placeholder="Selecione o comprimento"
    />
    <div className="form-group">
      <CheckLabel
        checked={item.ajusteComprimentoAtivo}
        onChange={(ajusteComprimentoAtivo) => onChange({ ajusteComprimentoAtivo })}
      >
        Ajuste do Comprimento
      </CheckLabel>
      <CustomSelect
        value={item.ajusteComprimento}
        onChange={(ajusteComprimento) => onChange({ ajusteComprimento })}
        options={AJUSTE_COMPRIMENTO_OPTIONS}
        placeholder="Selecione o ajuste"
        ariaLabel="Ajuste do comprimento"
        disabled={!item.ajusteComprimentoAtivo}
      />
    </div>
    <BrandField value={item.marca} onChange={(marca) => onChange({ marca })} options={options} />
    <ExtrasField value={item.extras} onChange={(extras) => onChange({ extras })} itemName={label} />
  </div>
);

export default CalcaFields;
