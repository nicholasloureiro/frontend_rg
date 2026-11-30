import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { todaySaoPaulo } from '../utils/dateTime';
import { queryParaFiltros, periodoParaQuery } from '../components/dashboard/lib/periodo';

// Filters live in the URL so reloading or coming back from an OS keeps the view.
export function useFiltrosPainel() {
  const [params, setParams] = useSearchParams();
  const hoje = todaySaoPaulo();
  const chave = params.toString();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- chave is the serialized params
  const filtros = useMemo(() => queryParaFiltros(params, hoje), [chave, hoje]);

  const alterar = useCallback(
    (mudancas) => {
      const atual = queryParaFiltros(params, hoje);
      setParams(periodoParaQuery({ ...atual, ...mudancas }, hoje), { replace: true });
    },
    [params, setParams, hoje],
  );

  return { filtros, alterar, hoje };
}

export default useFiltrosPainel;
