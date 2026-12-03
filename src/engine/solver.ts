import { PEERS } from './constants';
import { type Rng, shuffle } from './rng';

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
  if (!isConsistent(g)) return 0;
  // Bölüm 5.4 notu: satır/sütun/kutu bit maskeleriyle sayım (üretimdeki en sıcak döngü).
  const rows = new Int32Array(9);
  const cols = new Int32Array(9);
  const boxes = new Int32Array(9);
  const empty: number[] = [];
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (v) {
      const m = 1 << v;
      rows[ROW_OF[i]] |= m;
      cols[COL_OF[i]] |= m;
      boxes[BOX_OF[i]] |= m;
    } else {
      empty.push(i);
    }
  }
  return countMasks(g, empty, empty.length, rows, cols, boxes, limit);
}

const ROW_OF = Array.from({ length: 81 }, (_, i) => (i / 9) | 0);
const COL_OF = Array.from({ length: 81 }, (_, i) => i % 9);
const BOX_OF = Array.from(
  { length: 81 },
  (_, i) => ((ROW_OF[i] / 3) | 0) * 3 + ((COL_OF[i] / 3) | 0),
);
const FULL = 0x3fe;

function bitCount(m: number): number {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
}

/** `empty[0..n)` boş hücreler; MRV ile seçilen hücre sona taşınarak işlenir. */
function countMasks(
  g: number[],
  empty: number[],
  n: number,
  rows: Int32Array,
  cols: Int32Array,
  boxes: Int32Array,
  limit: number,
): number {
  if (n === 0) return 1;
  let bestK = -1;
  let bestMask = 0;
  let bestCount = 10;
  for (let k = 0; k < n; k++) {
    const i = empty[k];
    const mask = FULL & ~(rows[ROW_OF[i]] | cols[COL_OF[i]] | boxes[BOX_OF[i]]);
    const c = bitCount(mask);
    if (c === 0) return 0;
    if (c < bestCount) {
      bestCount = c;
      bestK = k;
      bestMask = mask;
      if (c === 1) break;
    }
  }
  const i = empty[bestK];
  empty[bestK] = empty[n - 1];
  empty[n - 1] = i;
  const r = ROW_OF[i];
  const c = COL_OF[i];
  const b = BOX_OF[i];
  let total = 0;
  for (let d = 1; d <= 9 && total < limit; d++) {
    const m = 1 << d;
    if (!(bestMask & m)) continue;
    g[i] = d;
    rows[r] |= m;
    cols[c] |= m;
    boxes[b] |= m;
    total += countMasks(g, empty, n - 1, rows, cols, boxes, limit - total);
    rows[r] &= ~m;
    cols[c] &= ~m;
    boxes[b] &= ~m;
  }
  g[i] = 0;
  empty[n - 1] = empty[bestK];
  empty[bestK] = i;
  return total;
}

/** Bulmacanın (ilk bulunan) çözümünü döner; çözüm yoksa null. Girdiyi değiştirmez. */
export function solve(puzzle: number[]): number[] | null {
  if (!isConsistent(puzzle)) return null;
  const g = puzzle.slice();
  const ok = fillRandom(g, () => 0); // deterministik
  return ok ? g : null;
}
