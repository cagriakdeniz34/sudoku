import { compactCode, type Difficulty } from '../engine';
import { DIFFICULTY_LABELS, formatTime } from './format';

/**
 * Faz 9.5 — düello. Bir arkadaş kodlu bir bulmacayı çözer, sonucunu bağlantıyla paylaşır;
 * bağlantıyı açan aynı bulmacayı oynar ve sonuçlar karşılaştırılır.
 *
 * HİLE KORUMASI YOK VE OLMAYACAK: Bu arkadaşlar arasında bir oyundur. Bağlantıdaki süre, hata
 * ve ipucu sayıları düz metindir; değiştirilebilir. Sunucu da imza da yoktur, bilerek.
 */

/** Web sürümünün adresi; paylaşılan bağlantılar buraya gider (app.json → experiments.baseUrl). */
export const WEB_URL = 'https://cagriakdeniz34.github.io/sudoku/';
export const MAX_NAME = 16;

/** Bağlantıyla gelen rakip sonucu. */
export interface DuelOpponent {
  name: string | null;
  timeMs: number;
  mistakes: number;
  hints: number;
}

/** Bir oyuncunun sonucu (karşılaştırma ve paylaşım için). */
export interface DuelResult {
  timeMs: number;
  mistakes: number;
  hints: number;
}

export type DuelOutcome = 'kazandin' | 'kaybettin' | 'berabere';

/** Takma adı temizler: kontrol karakterleri atılır, boşluklar sadeleşir, en fazla 16 karakter. */
export function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = Array.from(
    raw
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, MAX_NAME)
    .join('')
    .trim();
  return s ? s : null;
}

const first = (v: string | string[] | undefined): string | undefined =>
  Array.isArray(v) ? v[0] : v;

const count = (v: string | undefined, max: number): number | null => {
  if (v === undefined || !/^\d{1,7}$/.test(v)) return null;
  const n = Number(v);
  return n <= max ? n : null;
};

/**
 * Bağlantı parametrelerinden rakip sonucu: t (saniye) zorunlu, m (hata) ve h (ipucu) yoksa 0,
 * n (takma ad) isteğe bağlı. Geçersizse null (düellosuz kodlu oyun olarak açılır).
 */
export function parseDuelParams(
  params: Record<string, string | string[] | undefined>,
): DuelOpponent | null {
  const t = count(first(params.t), 359999); // en fazla 99:59:59
  if (t === null || t === 0) return null;
  const m = first(params.m) === undefined ? 0 : count(first(params.m), 999);
  const h = first(params.h) === undefined ? 0 : count(first(params.h), 99);
  if (m === null || h === null) return null;
  return { name: sanitizeName(first(params.n)), timeMs: t * 1000, mistakes: m, hints: h };
}

/** Saniyeye yuvarlanmış süre: karşılaştırma ve bağlantı aynı birimi kullanır. */
export const seconds = (ms: number): number => Math.floor(ms / 1000);

/** Bulmaca bağlantısı; sonuç verilirse düello parametreleri eklenir. */
export function puzzleLink(code: string, result?: DuelResult, name?: string | null): string {
  let url = `${WEB_URL}?p=${compactCode(code)}`;
  if (result) {
    url += `&t=${seconds(result.timeMs)}&m=${result.mistakes}&h=${result.hints}`;
    const n = sanitizeName(name);
    if (n) url += `&n=${encodeURIComponent(n)}`;
  }
  return url;
}

/** "4:12 · 0 hata · 0 ipucu" */
export const resultLine = (r: DuelResult): string =>
  `${formatTime(seconds(r.timeMs) * 1000)} · ${r.mistakes} hata · ${r.hints} ipucu`;

const who = (name: string | null | undefined, fallback: string) => sanitizeName(name) ?? fallback;

/** Düello daveti (belge 9.5'teki biçim). */
export function inviteText(
  difficulty: Difficulty,
  code: string,
  me: DuelResult,
  name: string | null,
): string {
  return [
    'Sudoku düellosu ⚔️',
    `${DIFFICULTY_LABELS[difficulty]} · ${code}`,
    `${who(name, 'Sonucum')}: ${resultLine(me)}`,
    'Beni geçebilir misin?',
    puzzleLink(code, me, name),
  ].join('\n');
}

/** Rövanş: karşılaştırma kartı; bağlantı paylaşanın sonucunu taşır. */
export function rematchText(
  difficulty: Difficulty,
  code: string,
  me: DuelResult,
  name: string | null,
  opponent: DuelOpponent,
): string {
  return [
    'Sudoku düellosu ⚔️ Rövanş',
    `${DIFFICULTY_LABELS[difficulty]} · ${code}`,
    `${who(name, 'Ben')}: ${resultLine(me)}`,
    `${who(opponent.name, 'Rakip')}: ${resultLine(opponent)}`,
    'Rövanş ister misin?',
    puzzleLink(code, me, name),
  ].join('\n');
}

/** Kodu (düellosuz) paylaşma metni. */
export const codeShareText = (difficulty: Difficulty, code: string): string =>
  [
    'Bu Sudoku bulmacasını dene 🧩',
    `${DIFFICULTY_LABELS[difficulty]} · ${code}`,
    puzzleLink(code),
  ].join('\n');

/** Haftalık turnuva sonuç kartı (belge 9.6). */
export function weeklyShareText(
  weekKey: string,
  code: string,
  best: DuelResult,
  name: string | null,
): string {
  return [
    `Haftalık Sudoku · ${weekKey} 🏆`,
    `${who(name, 'Sonucum')}: ${resultLine(best)}`,
    puzzleLink(code, best, name),
  ].join('\n');
}

/**
 * Sıralama (belge 9.5): önce hata sınırını aşmamak (kaybeden geride), sonra daha az ipucu,
 * sonra daha kısa süre (saniye). Rakip yalnızca kazandığı oyunu paylaşabildiği için hep
 * "aşmamış" sayılır.
 */
export function compareDuel(
  me: DuelResult & { won: boolean },
  opponent: DuelOpponent,
): DuelOutcome {
  if (!me.won) return 'kaybettin';
  if (me.hints !== opponent.hints) return me.hints < opponent.hints ? 'kazandin' : 'kaybettin';
  const a = seconds(me.timeMs);
  const b = seconds(opponent.timeMs);
  if (a !== b) return a < b ? 'kazandin' : 'kaybettin';
  return 'berabere';
}

/** İki sonuçtan daha iyisi (haftalık en iyi sonuç için; aynı sıralama). */
export function betterResult(a: DuelResult, b: DuelResult): boolean {
  if (a.hints !== b.hints) return a.hints < b.hints;
  if (seconds(a.timeMs) !== seconds(b.timeMs)) return seconds(a.timeMs) < seconds(b.timeMs);
  return a.mistakes < b.mistakes;
}

export const OUTCOME_TEXT: Record<DuelOutcome, string> = {
  kazandin: 'Kazandın!',
  kaybettin: 'Rakip kazandı',
  berabere: 'Berabere',
};
