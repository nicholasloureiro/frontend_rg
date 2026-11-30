import { useEffect, useRef, useState } from "react";
import GrupoRadio from "./GrupoRadio";
import PainelFiltros from "./PainelFiltros";
import { CAMPOS, opcoesDosFiltros } from "./lib/filtros";
import { PRESETS, presetDoPeriodo, resolverPeriodo, rotuloPeriodo } from "./lib/periodo";
import { abreviarNome } from "./lib/nomes";

function PopoverPeriodo({ filtros, onAplicar, onFechar }) {
  const [de, setDe] = useState(filtros.dataInicio);
  const [ate, setAte] = useState(filtros.dataFim);
  const primeiro = useRef(null);
  useEffect(() => primeiro.current?.focus(), []);
  const aplicar = (e) => {
    e.preventDefault();
    if (!de && !ate) return;
    let a = de || ate;
    let b = ate || de;
    if (a > b) [a, b] = [b, a];
    onAplicar({ dataInicio: a, dataFim: b });
  };
  return (
    <form
      id="painel-periodo"
      className="filtros__painel filtros__painel--periodo"
      onSubmit={aplicar}
      onKeyDown={(e) => {
        if (e.key === "Escape") onFechar();
      }}
      aria-label="Escolher período"
    >
      <label className="filtros__campo">
        De
        <input ref={primeiro} type="date" value={de} onChange={(e) => setDe(e.target.value)} />
      </label>
      <label className="filtros__campo">
        Até
        <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
      </label>
      <div className="filtros__painel-acoes">
        <button type="submit" className="filtros__aplicar">
          Aplicar período
        </button>
        <button type="button" className="dash-link" onClick={onFechar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function BarraFiltros({ filtros, hoje, disponiveis, alterar, atualizando }) {
  const [painel, setPainel] = useState(null); // null | "filtros" | "periodo"
  const botaoFiltros = useRef(null);
  const botaoPeriodo = useRef(null);
  const opcoes = opcoesDosFiltros(disponiveis);
  const preset = presetDoPeriodo(filtros, hoje);

  const fechar = () => {
    const voltar = painel === "periodo" ? botaoPeriodo : botaoFiltros;
    setPainel(null);
    voltar.current?.focus();
  };

  const ativos = CAMPOS.filter(([chave]) => filtros[chave]);
  const rotuloDe = (chave, grupo) => {
    const valor = filtros[chave];
    const op = opcoes[grupo].find((o) => o.valor === String(valor));
    return op ? op.rotulo : String(valor);
  };

  const opcoesPreset = PRESETS.map((p) => ({ valor: p.id, rotulo: p.rotulo }));

  return (
    <div className="filtros">
      <div className="filtros__linha">
        <div className="filtros__presets">
          <GrupoRadio
            rotulo="Período dos resultados"
            opcoes={opcoesPreset}
            valor={preset}
            onChange={(id) => {
              setPainel(null);
              alterar(resolverPeriodo(id, hoje));
            }}
          />
          <button
            ref={botaoPeriodo}
            type="button"
            className="dash-pilula"
            aria-expanded={painel === "periodo" || preset === "custom"}
            aria-controls="painel-periodo"
            onClick={() => setPainel((p) => (p === "periodo" ? null : "periodo"))}
          >
            {preset === "custom" ? rotuloPeriodo(filtros, hoje) : "Período…"}
          </button>
        </div>
        <div className="filtros__acoes">
          <button
            ref={botaoFiltros}
            type="button"
            className="dash-pilula"
            aria-expanded={painel === "filtros"}
            aria-controls="painel-filtros"
            onClick={() => setPainel((p) => (p === "filtros" ? null : "filtros"))}
          >
            {ativos.length > 0 ? `Filtros · ${ativos.length}` : "Filtros"}
          </button>
          {ativos.map(([chave, rotulo, grupo]) => {
            const completo = rotuloDe(chave, grupo);
            const curto = chave === "atendente" ? abreviarNome(completo) : completo;
            return (
              <span key={chave} className="filtros__chip">
                {rotulo}: {curto}
                <button
                  type="button"
                  aria-label={`Remover filtro ${rotulo}: ${completo}`}
                  onClick={() => alterar({ [chave]: null })}
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      </div>
      {painel === "periodo" && (
        <PopoverPeriodo
          filtros={filtros}
          onFechar={fechar}
          onAplicar={(p) => {
            alterar(p);
            setPainel(null);
            botaoPeriodo.current?.focus();
          }}
        />
      )}
      {painel === "filtros" && (
        <PainelFiltros
          id="painel-filtros"
          filtros={filtros}
          opcoes={opcoes}
          onChange={alterar}
          onLimpar={() => alterar({ atendente: null, tipoCliente: null, formaPagamento: null, canalOrigem: null })}
          onFechar={fechar}
        />
      )}
      <div className={`dash-progresso ${atualizando ? "dash-progresso--ativo" : ""}`} aria-hidden="true" />
      {ativos.length > 0 && <p className="filtros__nota">Agenda e OS de hoje não são filtradas.</p>}
    </div>
  );
}
