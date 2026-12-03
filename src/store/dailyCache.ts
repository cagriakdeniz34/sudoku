import type { Puzzle } from '../engine';
import { dailyDifficulty, dailySeed } from '../utils/daily';
import {
  hasSeeded,
  prepareSeeded,
  resetSeededCache,
  scheduleSeeded,
  takeSeeded,
} from './seededCache';

/**
 * Günün bulmacası belirlenimci olduğu için önceden, arka planda ve arayüzü kilitlemeden
 * hazırlanır (bkz. seededCache). Oyuncu hazır olmadan basarsa kalan kısım hemen tamamlanır.
 */

/** O günün bulmacası hazır mı (testler için). */
export const hasDaily = (key: string): boolean => hasSeeded(dailyDifficulty(key), dailySeed(key));

export async function prepareDaily(key: string): Promise<void> {
  await prepareSeeded(dailyDifficulty(key), dailySeed(key));
}

/** Ana menü açılınca kısa bir gecikmeyle bugünün bulmacasını hazırlamaya başlar. */
export function scheduleDaily(key: string): void {
  scheduleSeeded(dailyDifficulty(key), dailySeed(key));
}

/** O günün bulmacasını verir: hazırsa anında, değilse hemen üretir (sonuç aynıdır). */
export function takeDaily(key: string): Puzzle {
  return takeSeeded(dailyDifficulty(key), dailySeed(key));
}

/** Testler için. */
export function resetDailyCache(): void {
  resetSeededCache();
}
