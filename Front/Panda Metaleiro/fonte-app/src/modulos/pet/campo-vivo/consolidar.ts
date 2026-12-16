import { descreverCampo, type Rascunho } from "./esquemas";

export function consolidar(rascunho: Rascunho) {
  return rascunho.campos.flatMap(({ id, valor }, indice) => {
    const texto = valor.replace(/\r\n?/g, "\n").trim();
    return texto ? [{ id, titulo: descreverCampo(rascunho.modo, id, indice).titulo, texto }] : [];
  });
}

export type Blocos = ReturnType<typeof consolidar>;

export function emTexto(blocos: Blocos) {
  return blocos.map(({ titulo, texto }) => `${titulo}\n${texto}`).join("\n\n");
}
