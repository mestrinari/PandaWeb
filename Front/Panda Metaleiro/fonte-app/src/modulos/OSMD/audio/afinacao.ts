export const REFERENCIA_HZ_PADRAO = 440;
export const REFERENCIA_HZ_MIN = 420;
export const REFERENCIA_HZ_MAX = 460;

const SEMITONS_POR_STEP: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export function normalizarReferenciaHz(hz: number): number {
  if (!Number.isFinite(hz)) return REFERENCIA_HZ_PADRAO;
  return Math.min(REFERENCIA_HZ_MAX, Math.max(REFERENCIA_HZ_MIN, hz));
}

export function midiParaFrequencia(
  midi: number,
  referenciaHz = REFERENCIA_HZ_PADRAO,
): number {
  const ref = normalizarReferenciaHz(referenciaHz);
  return ref * 2 ** ((midi - 69) / 12);
}

export function pitchParaMidi(step: string, alter: number, oitava: number): number {
  const base = SEMITONS_POR_STEP[step.trim().toUpperCase()] ?? 0;
  const midi = (Math.trunc(oitava) + 1) * 12 + base + Math.trunc(alter);
  return Math.max(0, Math.min(127, midi));
}

export function formatarCifraPitch(step: string, alter: number): string {
  const letra = step.trim().toUpperCase() || "C";
  const acidentes = Math.trunc(alter);
  if (acidentes > 0) return `${letra}${"#".repeat(acidentes)}`;
  if (acidentes < 0) return `${letra}${"b".repeat(-acidentes)}`;
  return letra;
}
