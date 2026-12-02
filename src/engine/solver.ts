import { PEERS } from './constants';
import { Rng, shuffle } from './rng';

/** Hücre i için komşularla çakışmayan adaylar. */
export function candidates(g: number[], i: number): number[] {
  let mask = 0;
  for (const p of PEERS[i]) mask |= 1 << g[p];
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (!(mask & (1 << d))) out.push(d);
  return out;
}

/** Dolu hücrelerden hiçbiri bir komşusuyla çakışmıyorsa (ve tüm değerler 0..9 ise) true. */
export function isConsistent(g: number[]): boolean {
  if (g.length !== 81) return false;
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (!Number.isInteger(v) || v < 0 || v > 9) return false;
    if (v === 0) continue;
    for (const p of PEERS[i]) if (g[p] === v) return false;
  }
  return true;
}

/** En az adaylı boş hücreyi bulur. i = -1: tablo dolu, i = -2: çıkmaz (adaysız hücre var). */
function pickCell(g: number[]): { i: number; c: number[] } {
  let best = -1;
  let bestC: number[] | null = null;
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    const c = candidates(g, i);
    if (c.length === 0) return { i: -2, c: [] };
    if (!bestC || c.length < bestC.length) {
      best = i;
      bestC = c;
      if (c.length === 1) break;
    }
  }
  return { i: best, c: bestC ?? [] };
}

/** Tabloyu yerinde rastgele doldurur. Başarılıysa true. */
export function fillRandom(g: number[], rng: Rng): boolean {
  const { i, c } = pickCell(g);
  if (i === -1) return true;
  if (i === -2) return false;
  for (const d of shuffle(c, rng)) {
    g[i] = d;
    if (fillRandom(g, rng)) return true;
  }
  g[i] = 0;
  return false;
}

/** Çözüm sayısını `limit`e kadar sayar. Tabloyu değiştirmez (yerinde geri alır). */
export function countSolutions(g: number[], limit = 2): number {
  return isConsistent(g) ? count(g, limit) : 0;
}

function count(g: number[], limit: number): number {
  const { i, c } = pickCell(g);
  if (i === -1) return 1;
  if (i === -2) return 0;
  let n = 0;
  for (const d of c) {
    g[i] = d;
    n += count(g, limit - n);
    if (n >= limit) break;
  }
  g[i] = 0;
  return n;
}

/** Bulmacanın (ilk bulunan) çözümünü döner; çözüm yoksa null. Girdiyi değiştirmez. */
export function solve(puzzle: number[]): number[] | null {
  if (!isConsistent(puzzle)) return null;
  const g = puzzle.slice();
  const ok = fillRandom(g, () => 0); // deterministik
  return ok ? g : null;
}
