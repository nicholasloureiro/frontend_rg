import { prepareBarList } from "../../utils/barList";

// Horizontal bar list (dashboard-design.md §6.4): no axis, no legend; the
// printed value is the axis, the bar itself is decoration for screen readers.
const BarList = ({ rows, keepOrder = false, formatValue = (v) => v, ariaLabel }) => {
  const list = prepareBarList(rows, { keepOrder });
  return (
    <ul className="adm-bars" aria-label={ariaLabel}>
      {list.map((r) => (
        <li key={r.key ?? r.label} className={`adm-bar-row ${r.accent ? "is-accent" : ""}`} title={r.title || undefined}>
          <span className="adm-bar-label">{r.label}</span>
          <span className="adm-bar-track" aria-hidden="true">
            <span className="adm-bar-fill" style={{ display: "block", width: `${Math.max(r.pct, r.value > 0 ? 1 : 0)}%` }} />
          </span>
          <span className="adm-bar-value">{formatValue(r.value)}</span>
        </li>
      ))}
    </ul>
  );
};

export default BarList;
