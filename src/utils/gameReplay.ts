import { analyzePuzzle, type PuzzleAnalysis } from '../engine';
import type { GameState } from '../store/gameStore';

/**
 * Faz 10 — hamle kaydını baştan oynatır: hangi hücre ne zaman doğru yerleşti, hangisine ipucu
 * kullanıldı, hangisinde hata yapıldı. Analiz raporu ve yetenek profili bunu kullanır.
 */

export interface CellReplay {
  /** Hücre son kez doğru rakamı aldığı an (ms); oyun sonunda doğru değilse null. */
  correctAt: number | null;
  /** Doğru rakam ipucuyla mı geldi. */
  byHint: boolean;
  /** Bu hücreye yazılan yanlış rakam sayısı. */
  mistakes: number;
  /** Doğru rakam otomatik bitirmeyle mi geldi (oyuncu yerleştirmedi). */
  auto: boolean;
}

export interface ProgressPoint {
  t: number;
  /** O ana kadar doğru dolan (başta boş olan) hücre sayısı. */
  count: number;
}

export interface Stall {
  from: number;
  to: number;
  /** Duraksamanın sonunda doğru yerleşen hücre (oyun yerleştirmeden bittiyse null). */
  cell: number | null;
}

export interface Replay {
  cells: CellReplay[];
  series: ProgressPoint[];
  /** Başta boş olan hücre sayısı. */
  empties: number;
  /** Oyunun toplam süresi (ms). */
  total: number;
}

type ReplayInput = Pick<GameState, 'puzzle' | 'solution' | 'moves' | 'elapsedMs'>;

export function replayGame(game: ReplayInput): Replay {
  const cells: CellReplay[] = Array.from({ length: 81 }, () => ({
    correctAt: null,
    byHint: false,
    mistakes: 0,
    auto: false,
  }));
  const empty = game.puzzle.map((v) => v === 0);
  let count = 0;
  const series: ProgressPoint[] = [{ t: 0, count: 0 }];
  const setCorrect = (cell: number, ok: boolean, t: number, hint: boolean) => {
    const c = cells[cell];
    const was = c.correctAt !== null;
    if (ok && !was) count++;
    if (!ok && was) count--;
    c.correctAt = ok ? t : null;
    c.byHint = ok && hint;
    c.auto = false;
    if (ok !== was) series.push({ t, count });
  };
  for (const m of game.moves) {
    if (m.cell < 0 || !empty[m.cell]) continue;
    switch (m.kind) {
      case 'yaz':
        if (m.correct) setCorrect(m.cell, true, m.t, false);
        else {
          cells[m.cell].mistakes++;
          setCorrect(m.cell, false, m.t, false);
        }
        break;
      case 'ipucu':
        setCorrect(m.cell, !!m.correct, m.t, true);
        break;
      case 'sil':
        setCorrect(m.cell, false, m.t, false);
        break;
      case 'geri':
        setCorrect(m.cell, !!m.correct, m.t, false);
        break;
      case 'oto':
        setCorrect(m.cell, true, m.t, false);
        cells[m.cell].auto = true;
        break;
      case 'not':
        break;
    }
  }
  const total = Math.max(game.elapsedMs, series[series.length - 1].t);
  return { cells, series, empties: empty.filter(Boolean).length, total };
}

/**
 * Doğru yerleşen hücreler zaman sırasıyla ve her birinin bekleme süresi (bir önceki doğru
 * yerleştirmeden bu yana geçen süre).
 */
export function placementWaits(replay: Replay): { cell: number; at: number; wait: number }[] {
  const placed = replay.cells
    .map((c, cell) => ({ cell, at: c.correctAt }))
    .filter((p): p is { cell: number; at: number } => p.at !== null)
    .sort((a, b) => a.at - b.at || a.cell - b.cell);
  let prev = 0;
  return placed.map((p) => {
    const wait = p.at - prev;
    prev = p.at;
    return { ...p, wait };
  });
}

/** En uzun duraksama: iki doğru yerleştirme (veya başlangıç/bitiş) arasındaki en uzun aralık. */
export function longestStall(replay: Replay): Stall | null {
  const waits = placementWaits(replay);
  let best: Stall | null = null;
  let prev = 0;
  for (const w of waits) {
    if (!best || w.wait > best.to - best.from) best = { from: prev, to: w.at, cell: w.cell };
    prev = w.at;
  }
  // Oyun son yerleştirmeden sonra da sürdüyse (kaybetme, yarım bırakılan hücreler).
  if (replay.total - prev > (best ? best.to - best.from : 0)) {
    best = { from: prev, to: replay.total, cell: null };
  }
  return best && best.to > best.from ? best : null;
}

/** Bulmaca analizi bellekte tutulur (aynı bulmaca için sonuç sayfası ve profil). */
const cache = new Map<string, PuzzleAnalysis>();

export function analysisFor(puzzle: number[]): PuzzleAnalysis {
  const key = puzzle.join('');
  let a = cache.get(key);
  if (!a) {
    a = analyzePuzzle(puzzle);
    cache.set(key, a);
    if (cache.size > 4) cache.delete(cache.keys().next().value!);
  }
  return a;
}
