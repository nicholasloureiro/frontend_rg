import { useRef } from "react";
import { useSelector } from "react-redux";
import ZonaHoje from "./ZonaHoje";
import ZonaResultados from "./ZonaResultados";
import { IconeAtualizar } from "./icones";
import { useDashboardData } from "../../hooks/useDashboard";
import { useFiltrosPainel } from "../../hooks/useFiltrosPainel";
import { formatTimeBR } from "../../utils/dateTime";
import "../../styles/Painel.css";

const hora = (d) => (d ? formatTimeBR(d.toISOString()) : null);

export function PainelView({ filtros, alterar, hoje, painel, mostrarFinanceiro = false }) {
  const raiz = useRef(null);
  const { data, status, error, atualizadoEm, motivo, refetch } = painel;
  const carregando = status === "carregando";
  const atualizando = status === "atualizando";
  const estadoResultados = carregando ? "carregando" : atualizando ? "atualizando" : "pronto";
  // Filters do not touch zone 1, so it only dims on a manual or automatic refresh.
  const estadoHoje = carregando ? "carregando" : atualizando && motivo !== "filtro" ? "atualizando" : "pronto";
  const semDados = status === "erro";

  return (
    <div className="dash" ref={raiz}>
      <div className="dash__corpo">
        <div className="dash__topo">
          {atualizadoEm && <span className="dash__atualizado">Atualizado às {hora(atualizadoEm)}</span>}
          <button
            type="button"
            className={`dash-botao-icone ${atualizando && motivo === "manual" ? "dash-girando" : ""}`}
            aria-label="Atualizar painel"
            title="Atualizar painel"
            onClick={refetch}
          >
            <IconeAtualizar />
          </button>
        </div>
        <ZonaHoje data={data} estado={estadoHoje} hoje={hoje} erro={semDados} onTentar={refetch} />
        <hr className="dash__divisor" />
        <ZonaResultados
          data={data}
          estado={estadoResultados}
          filtros={filtros}
          hoje={hoje}
          alterar={alterar}
          erro={semDados}
          erroComDados={Boolean(error && data)}
          atualizadoEm={hora(atualizadoEm)}
          onTentar={refetch}
          raiz={raiz}
          mostrarFinanceiro={mostrarFinanceiro}
        />
      </div>
    </div>
  );
}

export default function Painel() {
  const { filtros, alterar, hoje } = useFiltrosPainel();
  const painel = useDashboardData(filtros);
  const ehAdmin = useSelector((s) => s.user?.user?.person?.person_type?.type === "ADMINISTRADOR");
  return <PainelView filtros={filtros} alterar={alterar} hoje={hoje} painel={painel} mostrarFinanceiro={ehAdmin} />;
}
