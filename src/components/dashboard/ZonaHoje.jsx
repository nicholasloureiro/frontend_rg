import AgendaHoje from "./AgendaHoje";
import OsDoDia from "./OsDoDia";
import EstadoErro from "./EstadoErro";
import { formatDataSemana } from "./lib/formatos";

/** Zone 1: never filtered; always "as of today". */
export default function ZonaHoje({ data, estado, hoje, erro, onTentar }) {
  return (
    <section className="dash__zona" aria-labelledby="zona-hoje">
      <h2 id="zona-hoje" className="dash__zona-titulo">
        Hoje na loja · {formatDataSemana(hoje)}
      </h2>
      {erro ? (
        <EstadoErro mensagem="Não foi possível carregar o painel." onTentar={onTentar} />
      ) : (
        <div className="dash__grade">
          <AgendaHoje status={data?.status} estado={estado} hoje={hoje} />
          <OsDoDia os={data?.os_do_dia} estado={estado} />
        </div>
      )}
    </section>
  );
}
