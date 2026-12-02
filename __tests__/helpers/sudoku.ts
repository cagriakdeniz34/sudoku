import { UNITS } from '../../src/engine/constants';

/** 81 karakterlik metni tabloya çevirir ('0' veya '.' = boş). */
export function parse(s: string): number[] {
  return [...s].map((ch) => (ch === '.' ? 0 : Number(ch)));
}

/** Tam ve geçerli bir çözüm mü: her birimde 1–9 birer kez. */
export function isValidSolution(g: number[]): boolean {
  if (g.length !== 81) return false;
  return UNITS.every((unit) => {
    const seen = new Set(unit.map((i) => g[i]));
    return seen.size === 9 && [...seen].every((d) => d >= 1 && d <= 9);
  });
}
