import { useEffect, useState, useSyncExternalStore } from "react";
import { SessaoAudio } from "./SessaoAudio";

export function useSessaoAudio() {
  const [sessao] = useState(() => new SessaoAudio());
  useEffect(() => sessao.encerrar, [sessao]);
  return sessao;
}

export function useEstadoAudio(sessao: SessaoAudio) {
  return useSyncExternalStore(sessao.assinar, sessao.estadoAtual);
}
