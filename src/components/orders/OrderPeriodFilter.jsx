import React, { memo, useEffect, useState } from "react";
import PropTypes from "prop-types";
import InputDate from "../InputDate";
import Button from "../Button";
import { parseLocalDate } from "../../utils/dateTime";

const toIsoDay = (date) => {
  if (!date) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// Picking two dates should not refetch twice; the period applies on "Aplicar".
const OrderPeriodFilter = ({ de, ate, onApply }) => {
  const [draft, setDraft] = useState({ de, ate });

  useEffect(() => setDraft({ de, ate }), [de, ate]);

  return (
    <div className="search-panel mt-3">
      <div className="date-filters">
        <div className="date-field">
          <label>Data inicial</label>
          <InputDate
            selectedDate={parseLocalDate(draft.de)}
            onDateChange={(date) => setDraft((d) => ({ ...d, de: toIsoDay(date) }))}
            placeholderText="dd/mm/aaaa"
          />
        </div>
        <div className="date-field">
          <label>Data final</label>
          <InputDate
            selectedDate={parseLocalDate(draft.ate)}
            onDateChange={(date) => setDraft((d) => ({ ...d, ate: toIsoDay(date) }))}
            placeholderText="dd/mm/aaaa"
          />
        </div>
      </div>
      <div className="search-actions">
        <Button
          variant="light"
          text="Limpar período"
          iconName="x-circle"
          iconPosition="left"
          onClick={() => {
            setDraft({ de: null, ate: null });
            onApply({ de: null, ate: null });
          }}
        />
        <Button variant="primary" text="Aplicar período" iconName="check2" iconPosition="left" onClick={() => onApply(draft)} />
      </div>
    </div>
  );
};

OrderPeriodFilter.propTypes = {
  de: PropTypes.string,
  ate: PropTypes.string,
  onApply: PropTypes.func.isRequired,
};

export default memo(OrderPeriodFilter);
