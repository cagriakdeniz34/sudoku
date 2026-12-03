import { seedFromString, seededPuzzle, type Difficulty, type Puzzle } from '../engine';

/**
 * Faz 9.6 — haftalık turnuva. Her ISO haftasında herkes için aynı bulmaca (zorluk sabit Zor).
 * Hafta, yerel tarihe göre pazartesi başlar, pazar 23:59'da biter.
 */

export const WEEKLY_DIFFICULTY: Difficulty = 'zor';

const DAY_MS = 86400000;
const pad = (n: number) => String(n).padStart(2, '0');

/** Yerel tarihin ISO haftası: "2026-W49". */
export function isoWeekKey(d: Date = new Date()): string {
  // Takvim günüyle UTC'de hesaplanır (yaz saati geçişleri etkilemez).
  const day = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const weekday = (new Date(day).getUTCDay() + 6) % 7; // pazartesi = 0
  const thursday = new Date(day + (3 - weekday) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const firstThursday = Date.UTC(year, 0, 4);
  const fw = (new Date(firstThursday).getUTCDay() + 6) % 7;
  const week1Monday = firstThursday - fw * DAY_MS;
  const week = Math.floor((thursday.getTime() - week1Monday) / (7 * DAY_MS)) + 1;
  return `${year}-W${pad(week)}`;
}

/** "2026-W49" geçerli bir ISO hafta anahtarı mı. */
export function isWeekKey(key: unknown): key is string {
  if (typeof key !== 'string') return false;
  const m = /^(\d{4})-W(\d{2})$/.exec(key);
  if (!m) return false;
  const year = Number(m[1]);
  const week = Number(m[2]);
  // Yılın son haftası: 28 Aralık her zaman son ISO haftasındadır.
  const last = Number(isoWeekKey(new Date(year, 11, 28)).slice(6));
  return week >= 1 && week <= last;
}

/** Haftanın tohumu: seedFromString("hafta-2026-W49"). */
export const weeklySeed = (weekKey: string): number => seedFromString(`hafta-${weekKey}`);

/** O haftanın bulmacası (belirlenimci). */
export const weeklyPuzzle = (weekKey: string): Puzzle =>
  seededPuzzle(WEEKLY_DIFFICULTY, weeklySeed(weekKey));

/** Haftanın bitmesine kalan tam gün (bugün pazar ise 0). */
export function daysLeftInWeek(d: Date = new Date()): number {
  return 6 - ((d.getDay() + 6) % 7);
}

/** Menüdeki kalan süre metni. */
export function weekDeadlineText(d: Date = new Date()): string {
  const left = daysLeftInWeek(d);
  if (left === 0) return 'Bugün 23:59’a kadar';
  return `Pazar 23:59’a kadar · ${left} gün`;
}
