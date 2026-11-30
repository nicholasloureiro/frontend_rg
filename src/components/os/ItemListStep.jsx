import React, { useEffect, useRef } from "react";
import { itemLabel, suitSourceFor } from "../../utils/osItems";
import PaletoFields from "./PaletoFields";
import CamisaFields from "./CamisaFields";
import CalcaFields from "./CalcaFields";
import "./OsItems.css";

const TYPES = {
  paleto: {
    Fields: PaletoFields,
    empty: "Nenhum paletó nesta OS.",
    add: "Adicionar paletó",
    addMore: "Adicionar mais um paletó",
  },
  camisa: {
    Fields: CamisaFields,
    empty: "Nenhuma camisa nesta OS.",
    add: "Adicionar camisa",
    addMore: "Adicionar mais uma camisa",
  },
  calca: {
    Fields: CalcaFields,
    empty: "Nenhuma calça nesta OS.",
    add: "Adicionar calça",
    addMore: "Adicionar mais uma calça",
  },
};

// One wizard step for a suit piece (paletó, camisa or calça): one card per
// piece, numbered in order, plus add/remove. State lives in itemsReducer.
const ItemListStep = ({ tipo, title, items, dispatch, showVenda = false, options }) => {
  const { Fields, empty, add, addMore } = TYPES[tipo];
  const list = items.filter((i) => i.tipo === tipo);

  // Move focus to the card just added so the attendant sees where it went
  // and a screen reader announces "Paletó 2".
  const headingRefs = useRef({});
  const previousCount = useRef(list.length);
  useEffect(() => {
    if (list.length > previousCount.current) {
      headingRefs.current[list[list.length - 1].uid]?.focus?.();
    }
    previousCount.current = list.length;
  }, [list]);

  return (
    <div className="step-content">
      <h3>{title}</h3>
      {list.length === 0 && <p className="os-items-empty">{empty}</p>}
      {list.map((item) => {
        const label = itemLabel(item, items);
        const headingId = `${item.uid}-titulo`;
        const update = (changes) => dispatch({ type: "update", uid: item.uid, changes });
        const source = tipo === "calca" ? suitSourceFor(items, item) : null;
        return (
          <section key={item.uid} className="os-item-card" aria-labelledby={headingId}>
            <div className="os-item-card-header">
              <h4
                id={headingId}
                tabIndex={-1}
                ref={(el) => {
                  headingRefs.current[item.uid] = el;
                }}
              >
                {label}
              </h4>
              <button
                type="button"
                className="os-item-remove"
                onClick={() => dispatch({ type: "remove", uid: item.uid })}
                aria-label={`Remover ${label}`}
              >
                <i className="bi bi-trash" aria-hidden="true"></i> Remover
              </button>
            </div>
            {showVenda && (
              <label className="os-item-venda">
                <input
                  type="checkbox"
                  checked={item.venda}
                  onChange={(e) => update({ venda: e.target.checked })}
                />
                Vendido (não volta para a loja)
              </label>
            )}
            <Fields
              item={item}
              label={label}
              onChange={update}
              options={options}
              paletoLabel={source ? itemLabel(source, items) : null}
              onCopyFromPaleto={() => dispatch({ type: "copyFromPaleto", uid: item.uid })}
            />
          </section>
        );
      })}
      <button
        type="button"
        className="os-item-add"
        onClick={() => dispatch({ type: "add", tipo })}
      >
        <i className="bi bi-plus-lg" aria-hidden="true"></i> {list.length ? addMore : add}
      </button>
    </div>
  );
};

export default ItemListStep;
