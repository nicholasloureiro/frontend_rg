import React, { memo, useEffect, useState } from "react";
import PropTypes from "prop-types";

// Typing used to set state on the 2.5k-line list and re-render every row per
// keystroke. The text lives here; the list only hears about it on submit
// (Enter or "Buscar").
const OrderSearchBox = ({ value, onSubmit }) => {
  const [text, setText] = useState(value);

  // Back/forward or "Limpar filtros" change the URL underneath.
  useEffect(() => setText(value), [value]);

  const submit = (event) => {
    event.preventDefault();
    onSubmit(text.trim());
  };

  return (
    <form className="order-search" role="search" onSubmit={submit}>
      <label htmlFor="ordens-busca" className="visually-hidden">
        Buscar OS
      </label>
      <i className="bi bi-search order-search-icon" aria-hidden="true"></i>
      <input
        id="ordens-busca"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Buscar por nome, telefone, CPF, evento ou nº da OS"
        autoComplete="off"
        enterKeyHint="search"
      />
      {value && (
        <button
          type="button"
          className="order-search-clear"
          onClick={() => {
            setText("");
            onSubmit("");
          }}
          aria-label="Limpar busca"
        >
          <i className="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      )}
      <button type="submit" className="order-search-submit">
        Buscar
      </button>
    </form>
  );
};

OrderSearchBox.propTypes = {
  value: PropTypes.string.isRequired,
  onSubmit: PropTypes.func.isRequired,
};

export default memo(OrderSearchBox);
