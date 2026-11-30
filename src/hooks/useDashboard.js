import { useCallback, useEffect, useRef, useState } from 'react';
import { dashboardService } from '../services/dashboardService';

const CINCO_MINUTOS = 5 * 60 * 1000;

const foiCancelada = (err) =>
  err?.name === 'CanceledError' || err?.name === 'AbortError' || err?.code === 'ERR_CANCELED';

/**
 * Painel data with stale-while-refresh: the previous response stays on screen
 * while a new one loads, so a filter change never unmounts the page and a
 * failed request never turns real numbers into zeros.
 *
 * status: 'carregando' (no data yet) | 'atualizando' | 'pronto' | 'erro' (no data at all)
 * motivo: why the current request runs — 'filtro' | 'manual' | 'auto'
 */
export function useDashboardData(filtros, { carregar = dashboardService.getDashboardData } = {}) {
  const [data, setData] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [error, setError] = useState(null);
  const [atualizadoEm, setAtualizadoEm] = useState(null);
  const [motivo, setMotivo] = useState('filtro');

  // A slow old response must not overwrite a newer one: only the latest
  // sequence number may commit, and the previous request is aborted.
  const seq = useRef(0);
  const controller = useRef(null);
  const filtrosRef = useRef(filtros);
  filtrosRef.current = filtros;
  const carregarRef = useRef(carregar);
  carregarRef.current = carregar;

  const buscar = useCallback(async (porque) => {
    const meu = ++seq.current;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setMotivo(porque);
    setCarregando(true);
    try {
      const resposta = await carregarRef.current(filtrosRef.current, { signal: ctrl.signal });
      if (meu !== seq.current) return;
      setData(resposta && typeof resposta === 'object' ? resposta : null);
      setError(null);
      setAtualizadoEm(new Date());
    } catch (err) {
      if (meu !== seq.current || foiCancelada(err)) return;
      setError(err || new Error('Falha ao carregar o painel'));
    } finally {
      if (meu === seq.current) setCarregando(false);
    }
  }, []);

  const chave = JSON.stringify(filtros);
  useEffect(() => {
    buscar('filtro');
  }, [chave, buscar]);

  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') buscar('auto');
    };
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') buscar('auto');
    }, CINCO_MINUTOS);
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [buscar]);

  const refetch = useCallback(() => buscar('manual'), [buscar]);

  let status = 'pronto';
  if (!data && carregando) status = 'carregando';
  else if (!data && error) status = 'erro';
  else if (carregando) status = 'atualizando';

  return { data, status, error, atualizadoEm, motivo, refetch };
}

export default useDashboardData;
