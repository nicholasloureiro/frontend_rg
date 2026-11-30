const Pager = ({ page, totalPages, count, onChange, noun = "registros" }) => {
  if (!totalPages || totalPages <= 1) {
    return count ? <div className="adm-pager">{count} {noun}</div> : null;
  }
  return (
    <nav className="adm-pager" aria-label="Paginação">
      <span>
        Página {page} de {totalPages} · {count} {noun}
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
