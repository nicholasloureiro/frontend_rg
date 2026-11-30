export default function EstadoErro({ mensagem, onTentar, alerta = false }) {
  return (
    <div className="dash-erro" role={alerta ? "alert" : undefined}>
      <span>{mensagem}</span>
      {onTentar && (
        <button type="button" onClick={onTentar}>
          Tentar novamente
        </button>
      )}
    </div>
  );
}
