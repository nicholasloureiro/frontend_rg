import { countLabel } from "../../utils/adminFormat";

const Pager = ({ page, totalPages, count, onChange, noun = "registros", nounOne = "registro" }) => {
  if (!totalPages || totalPages <= 1) {
    return count ? <div className="adm-pager">{countLabel(count, nounOne, noun)}</div> : null;
  }
  return (
    <nav className="adm-pager" aria-label="Paginação">
      <span>
        Página {page} de {totalPages} · {countLabel(count, nounOne, noun)}
      </span>
      <div className="adm-pager-buttons">
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Anterior
        </button>
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Próxima
        </button>
      </div>
    </nav>
  );
};

export default Pager;
