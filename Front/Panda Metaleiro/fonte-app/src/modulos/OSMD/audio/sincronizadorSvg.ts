import type { EstadoReproducao, TimelinePartitura } from "./tipos";

export const CLASSE_NOTA_DESTACADA = "osmd-nota-destacada";

export function limparDestaqueSvg(container: HTMLElement | null): void {
  if (!container) return;
  container.querySelectorAll(`.${CLASSE_NOTA_DESTACADA}`).forEach((el) => {
    el.classList.remove(CLASSE_NOTA_DESTACADA);
  });
}

function obterTemposAtaque(
  timeline: TimelinePartitura,
  partesMutadas: readonly string[],
): number[] {
  const mutadas = new Set(partesMutadas);
  const ataques: number[] = [];

  for (const ev of timeline.eventos) {
    if (mutadas.has(ev.parteId)) continue;
    const ultimo = ataques[ataques.length - 1];
    if (ultimo === undefined || Math.abs(ev.inicioBatidas - ultimo) > 1e-3) {
      ataques.push(ev.inicioBatidas);
    }
  }

  return ataques;
}

function agruparNotasSvgPorColuna(elementos: Element[]): Element[][] {
  if (elementos.length === 0) return [];

  const rects = elementos.map((el) => el.getBoundingClientRect());
  const temLayoutReal = rects.some((r) => r.width > 0 || r.left !== 0 || r.top !== 0);
  if (!temLayoutReal) {
    return elementos.map((el) => [el]);
  }

  const ordenados = elementos
    .map((el, idx) => ({ el, rect: rects[idx] }))
    .sort((a, b) => a.rect.left - b.rect.left);

  const grupos: Element[][] = [];
  let xAtual = -Infinity;

  for (const item of ordenados) {
    if (grupos.length === 0 || Math.abs(item.rect.left - xAtual) > 2) {
      grupos.push([item.el]);
      xAtual = item.rect.left;
    } else {
      grupos[grupos.length - 1].push(item.el);
    }
  }

  return grupos;
}

export function aplicarDestaqueSvg(
  container: HTMLElement | null,
  params: {
    timeline: TimelinePartitura | null;
    estado: EstadoReproducao;
    batidaAtual: number;
    partesMutadas: readonly string[];
  },
): number {
  limparDestaqueSvg(container);

  const { timeline, estado, batidaAtual, partesMutadas } = params;
  if (!container || !timeline || estado !== "tocando") return 0;

  const ataques = obterTemposAtaque(timeline, partesMutadas);
  if (ataques.length === 0) return 0;

  let indiceAtaque = 0;
  for (let i = 0; i < ataques.length; i += 1) {
    if (ataques[i] <= batidaAtual + 0.02) indiceAtaque = i;
    else break;
  }

  const elementos = Array.from(
    container.querySelectorAll("[data-partitura-renderer] svg .vf-stavenote, svg .vf-stavenote"),
  );
  if (elementos.length === 0) return 0;

  const grupos = agruparNotasSvgPorColuna(elementos);
  const grupoAlvo = grupos[Math.min(indiceAtaque, grupos.length - 1)] ?? [];

  for (const el of grupoAlvo) {
    el.classList.add(CLASSE_NOTA_DESTACADA);
  }

  return grupoAlvo.length;
}
