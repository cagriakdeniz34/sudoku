import { generate, mulberry32, seedFromString, type Difficulty, type Puzzle } from '../engine';

/**
 * Bölüm 13 — günlük bulmaca. Her gün herkes için aynı bulmaca: tohum yerel tarihten gelir ve
 * üretim ayarlardan bağımsızdır (simetri sabit), böylece iki cihaz aynı gün aynı bulmacayı açar.
 */

/** Günlük bulmaca her zaman simetrik üretilir (oyuncunun simetri ayarı etkilemez). */
export const DAILY_SYMMETRIC = true;

const pad = (n: number) => String(n).padStart(2, '0');

/** Yerel tarih anahtarı: "2026-12-03". */
export function localDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "2026-12-03" → yerel gece yarısı Date (geçersizse null). */
export function parseDateKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return localDateKey(d) === key ? d : null;
}

/** Bir önceki günün anahtarı (yaz saati geçişlerinde de doğru: takvim günüyle hesaplanır). */
export function previousDateKey(key: string): string {
  const d = parseDateKey(key)!;
  return localDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
}

/** Haftanın gününe göre zorluk: Pzt kolay, Sal orta, Çar orta, Per zor, Cum orta, Cmt zor, Paz uzman. */
const BY_WEEKDAY: Difficulty[] = ['uzman', 'kolay', 'orta', 'orta', 'zor', 'orta', 'zor'];

export function dailyDifficulty(key: string): Difficulty {
  return BY_WEEKDAY[parseDateKey(key)!.getDay()];
}

export const dailySeed = (key: string): number => seedFromString(`sudoku-${key}`);

/** O günün bulmacası (belirlenimci). Uzman gününde birkaç yüz ms sürebilir; bkz. dailyCache. */
export function dailyPuzzle(key: string): Puzzle {
  return generate(dailyDifficulty(key), mulberry32(dailySeed(key)), {
    symmetric: DAILY_SYMMETRIC,
  });
}
