import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { ConflitoDeRevisao } from "../../../persistencia/contratos";
import { useRepositorio } from "../../../persistencia/contexto";

export function usePersistenciaMochila<T>(
  chave: string,
  schema: z.ZodType<T>,
  inicial: T,
) {
  const repositorio = useRepositorio();
  const [valor, setValor] = useState<T>(inicial);
  const [carregando, setCarregando] = useState(true);
  const [statusTexto, setStatusTexto] = useState("Carregando dados salvos...");
  const revisaoRef = useRef(0);
  const filaRef = useRef<Promise<void>>(Promise.resolve());
  const ativoRef = useRef(true);

  useEffect(() => {
    ativoRef.current = true;
    repositorio
      .ler(chave, schema)
      .then((registro) => {
        if (!ativoRef.current) return;
        if (registro?.dados) {
          revisaoRef.current = registro.revisao;
          setValor(registro.dados);
          setStatusTexto("Salvo no navegador (IndexedDB).");
        } else {
          revisaoRef.current = registro?.revisao ?? 0;
          setStatusTexto("Pronto — alterações salvas automaticamente no navegador.");
        }
      })
      .catch(() => {
        if (ativoRef.current) {
          setStatusTexto("Armazenamento local indisponível; mantendo apenas em memória.");
        }
      })
      .finally(() => {
        if (ativoRef.current) setCarregando(false);
      });

    return () => {
      ativoRef.current = false;
    };
  }, [chave, repositorio, schema]);

  const atualizar = useCallback(
    (proximoOuFn: T | ((anterior: T) => T)) => {
      setValor((anterior) => {
        const proximo =
          typeof proximoOuFn === "function"
            ? (proximoOuFn as (prev: T) => T)(anterior)
            : proximoOuFn;

        filaRef.current = filaRef.current
          .then(async () => {
            try {
              const salvo = await repositorio.gravar(chave, schema, proximo, revisaoRef.current);
              revisaoRef.current = salvo.revisao;
              if (ativoRef.current) setStatusTexto("Salvo no navegador (IndexedDB).");
            } catch (erro) {
              if (erro instanceof ConflitoDeRevisao) {
                const atual = await repositorio.ler(chave, schema);
                const revAtual = atual?.revisao ?? 0;
                const salvo = await repositorio.gravar(chave, schema, proximo, revAtual);
                revisaoRef.current = salvo.revisao;
                if (ativoRef.current) setStatusTexto("Salvo no navegador (IndexedDB).");
              } else if (ativoRef.current) {
                setStatusTexto("Não foi possível gravar no IndexedDB.");
              }
            }
          })
          .catch(() => {
            if (ativoRef.current) {
              setStatusTexto("Não foi possível gravar no IndexedDB.");
            }
          });

        return proximo;
      });
    },
    [chave, repositorio, schema],
  );

  return { valor, atualizar, carregando, statusTexto } as const;
}
