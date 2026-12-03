import { generateSteps, mulberry32, type Puzzle } from '../engine';
import { DAILY_SYMMETRIC, dailyDifficulty, dailyPuzzle, dailySeed } from '../utils/daily';

/**
 * Günün bulmacası belirlenimci olduğu için önceden, arka planda ve arayüzü kilitlemeden
 * (küçük zaman dilimlerinde) üretilip bellekte tutulur. Oyuncu "Günlük bulmaca"ya hazır olmadan
 * basarsa kalan kısım hemen tamamlanır; sonuç her iki yolda da aynıdır.
 */

const SLICE_MS = 6;
const SLICE_GAP_MS = 16;
const START_DELAY_MS = 600;

let ready: { key: string; puzzle: Puzzle } | null = null;
let job: { key: string; cancelled: boolean } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const nextTick = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** O günün bulmacası hazır mı (testler için). */
export const hasDaily = (key: string): boolean => ready?.key === key;

/** Bulmacayı dilimler halinde hazırlar; aynı gün için zaten hazırsa veya hazırlanıyorsa bir şey yapmaz. */
export async function prepareDaily(key: string): Promise<void> {
  if (hasDaily(key) || job?.key === key) return;
  if (job) job.cancelled = true;
  const mine = { key, cancelled: false };
  job = mine;
  const it = generateSteps(dailyDifficulty(key), mulberry32(dailySeed(key)), {
    symmetric: DAILY_SYMMETRIC,
  });
  try {
    for (;;) {
      const start = Date.now();
      while (Date.now() - start < SLICE_MS) {
        const r = it.next();
        if (r.done) {
          if (!mine.cancelled) ready = { key, puzzle: r.value };
          return;
        }
      }
      await nextTick(SLICE_GAP_MS);
      if (mine.cancelled || hasDaily(key)) return;
    }
  } finally {
    if (job === mine) job = null;
  }
}

/** Ana menü açılınca kısa bir gecikmeyle bugünün bulmacasını hazırlamaya başlar. */
export function scheduleDaily(key: string): void {
  if (hasDaily(key)) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void prepareDaily(key);
  }, START_DELAY_MS);
}

/** O günün bulmacasını verir: hazırsa anında, değilse hemen üretir (sonuç aynıdır). */
export function takeDaily(key: string): Puzzle {
  if (ready?.key === key) return ready.puzzle;
  if (job) job.cancelled = true;
  const puzzle = dailyPuzzle(key);
  ready = { key, puzzle };
  return puzzle;
}

/** Testler için. */
export function resetDailyCache(): void {
  ready = null;
  if (job) job.cancelled = true;
  job = null;
  if (timer) clearTimeout(timer);
  timer = null;
}
