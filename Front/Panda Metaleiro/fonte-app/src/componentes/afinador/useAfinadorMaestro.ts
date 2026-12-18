import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Transport } from "../../api/kubb/.kubb/client";
import { getApiV1NotasIdVizinhas } from "../../api/kubb/clients/getApiV1NotasIdVizinhas";
import { getApiV1NotasPorFrequencia } from "../../api/kubb/clients/getApiV1NotasPorFrequencia";
import type { NotaPorFrequenciaDto } from "../../api/kubb/types/NotaPorFrequenciaDto";
import type { NotasVizinhasDto } from "../../api/kubb/types/NotasVizinhasDto";
import {
  ControladorCancelamentoMaestro,
  criarClienteMaestro,
  ehIdNotaValido,
  normalizarReferenciaMaestro,
} from "../../api/maestro/cliente";
import {
  MaestroError,
  ehAbortError,
  normalizarErroMaestro,
} from "../../api/maestro/erros";
import { useMaestroConfigStore } from "../../api/maestro/useMaestroSessao";
import { criarTransportSimuladoMaestro } from "../../modulos/mochila/abas/maestro/transportSimuladoMaestro";

export interface OpcoesUseAfinadorMaestro {
  ativo: boolean;
  hzDetectado: number | null;
  referenciaHz: number;
  modoSimulado?: boolean;
  transport?: Transport;
  throttleMs?: number;
}

export function useAfinadorMaestro(opcoes: OpcoesUseAfinadorMaestro) {
  const {
    ativo,
    hzDetectado,
    referenciaHz,
    modoSimulado = true,
    transport,
    throttleMs = 250,
  } = opcoes;

  const baseURL = useMaestroConfigStore((s) => s.baseURL);
  const transportEfetivo = useMemo(
    () => transport ?? (modoSimulado ? criarTransportSimuladoMaestro() : undefined),
    [transport, modoSimulado],
  );
  const cliente = useMemo(
    () => criarClienteMaestro({ baseURL, transport: transportEfetivo }),
    [baseURL, transportEfetivo],
  );

  const canceladorRef = useRef(new ControladorCancelamentoMaestro());
  const ultimoEnvioRef = useRef(0);

  const [leituraMaestro, setLeituraMaestro] = useState<NotaPorFrequenciaDto | null>(null);
  const [vizinhas, setVizinhas] = useState<NotasVizinhasDto | null>(null);
  const [consultando, setConsultando] = useState(false);
  const [erroMaestro, setErroMaestro] = useState<MaestroError | null>(null);

  useEffect(() => {
    const cancelador = canceladorRef.current;
    return () => cancelador.cancelarTodos();
  }, []);

  const consultarFrequencia = useCallback(
    async (hz: number): Promise<NotaPorFrequenciaDto | null> => {
      if (!Number.isFinite(hz) || hz <= 0) return null;

      const signal = canceladorRef.current.iniciar("n15-por-frequencia");
      setConsultando(true);
      setErroMaestro(null);

      try {
        const ref = normalizarReferenciaMaestro(referenciaHz);
        const resp = await getApiV1NotasPorFrequencia({
          client: cliente,
          signal,
          query: { hz, referenciaHz: ref },
        });
        if (signal.aborted) return null;
        if (typeof resp.data === "string") {
          throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." });
        }
        setLeituraMaestro(resp.data);
        return resp.data;
      } catch (erro) {
        if (ehAbortError(erro) || signal.aborted) return null;
        setErroMaestro(normalizarErroMaestro(erro));
        return null;
      } finally {
        if (!signal.aborted) setConsultando(false);
      }
    },
    [cliente, referenciaHz],
  );

  const consultarVizinhas = useCallback(
    async (quantidade = 2): Promise<NotasVizinhasDto | null> => {
      const id = leituraMaestro ? Number(leituraMaestro.notaPrincipal.id) : null;
      if (!ehIdNotaValido(id)) return null;

      const signal = canceladorRef.current.iniciar("n12-vizinhas");
      setErroMaestro(null);
      try {
        const ref = normalizarReferenciaMaestro(referenciaHz);
        const resp = await getApiV1NotasIdVizinhas({
          client: cliente,
          signal,
          path: { id },
          query: { quantidade, referenciaHz: ref },
        });
        if (signal.aborted) return null;
        if (typeof resp.data === "string") {
          throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." });
        }
        setVizinhas(resp.data);
        return resp.data;
      } catch (erro) {
        if (ehAbortError(erro) || signal.aborted) return null;
        setErroMaestro(normalizarErroMaestro(erro));
        return null;
      }
    },
    [cliente, leituraMaestro, referenciaHz],
  );

  useEffect(() => {
    if (!ativo) {
      canceladorRef.current.cancelarTodos();
      return;
    }
    if (hzDetectado === null || !Number.isFinite(hzDetectado) || hzDetectado <= 0) return;

    const agora = Date.now();
    if (agora - ultimoEnvioRef.current < throttleMs) return;
    ultimoEnvioRef.current = agora;

    void consultarFrequencia(hzDetectado);
  }, [ativo, hzDetectado, throttleMs, consultarFrequencia]);

  const limpar = useCallback(() => {
    canceladorRef.current.cancelarTodos();
    setLeituraMaestro(null);
    setVizinhas(null);
    setErroMaestro(null);
  }, []);

  return {
    leituraMaestro,
    vizinhas,
    consultando,
    erroMaestro,
    consultarFrequenciaManual: consultarFrequencia,
    consultarVizinhas,
    limpar,
  };
}
