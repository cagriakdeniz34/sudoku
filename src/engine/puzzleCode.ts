import type { Difficulty } from './grader';

/**
 * Bulmaca kodu (Faz 9.2). 9 karakterlik Crockford Base32 (I, L, O, U yok), okunabilirlik için
 * üçerli gruplar: `K7M-2QX-4AB`.
 *
 * 45 bit, en anlamlı bitten başlayarak:
 *   sürüm 3 · zorluk 2 · tohum 32 · sağlama 8
 *
 * Sağlama = ilk 37 bitin (sayı olarak) 251'e göre kalanı. 251 asal ve 32'den büyük olduğu için
 * tek bir karakterin değişmesi (veri bitlerinde 32^k·δ, |δ| < 32 kadar fark) ya da sağlama
 * bitlerinin değişmesi her zaman yakalanır. Belgedeki 8 karakter / 3 bit sağlama bunu
 * sağlayamadığı için kullanıcı kararıyla 9 karakter seçildi.
 */

export const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CODE_LENGTH = 9;
const CHECK_MOD = 251;
const DIFFICULTY_BITS: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];

export interface CodeData {
  version: number;
  difficulty: Difficulty;
  /** 32 bitlik mulberry32 tohumu. */
  seed: number;
}

export type CodeError = 'gecersiz' | 'saglama' | 'surum';

export type DecodeResult =
  { ok: true; data: CodeData; code: string } | { ok: false; error: CodeError };

/** 37 bitlik veri (sayı olarak; 2^53'ün altında). */
const dataValue = ({ version, difficulty, seed }: CodeData): number =>
  version * 2 ** 34 + DIFFICULTY_BITS.indexOf(difficulty) * 2 ** 32 + (seed >>> 0);

/** Kodu okunur biçime çevirir: "K7M2QX4AB" → "K7M-2QX-4AB". */
export const formatCode = (raw: string): string => raw.match(/.{1,3}/g)?.join('-') ?? raw;

/** Kodu bağlantıdaki biçime çevirir (tiresiz). */
export const compactCode = (code: string): string => code.replace(/-/g, '');

export function encodeCode(data: CodeData): string {
  if (!Number.isInteger(data.version) || data.version < 1 || data.version > 7) {
    throw new Error(`Geçersiz sürüm: ${data.version}`);
  }
  if (!DIFFICULTY_BITS.includes(data.difficulty)) throw new Error('Geçersiz zorluk');
  const value = dataValue(data);
  let n = value * 256 + (value % CHECK_MOD);
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    out = CODE_ALPHABET[n % 32] + out;
    n = Math.floor(n / 32);
  }
  return formatCode(out);
}

/**
 * Yazılan metni karakterlere indirger: küçük harf, boşluk ve tireler tolere edilir;
 * karıştırılan harfler düzeltilir (O → 0, I/L → 1).
 */
export function normalizeCode(text: string): string {
  return text
    .toUpperCase()
    .replace(/[\s\-_.]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

/**
 * Kodu çözer. Sıra: biçim → sağlama → sürüm (yanlış yazılmış bir kod "uygulamayı güncelle"
 * demesin diye sürüm en son denetlenir).
 */
export function decodeCode(text: string, maxVersion: number): DecodeResult {
  const s = normalizeCode(text);
  if (s.length !== CODE_LENGTH) return { ok: false, error: 'gecersiz' };
  let n = 0;
  for (const ch of s) {
    const v = CODE_ALPHABET.indexOf(ch);
    if (v < 0) return { ok: false, error: 'gecersiz' };
    n = n * 32 + v;
  }
  const check = n % 256;
  const value = Math.floor(n / 256);
  if (value % CHECK_MOD !== check) return { ok: false, error: 'saglama' };
  const version = Math.floor(value / 2 ** 34);
  const difficulty = DIFFICULTY_BITS[Math.floor(value / 2 ** 32) % 4];
  const seed = value % 2 ** 32;
  if (version < 1) return { ok: false, error: 'gecersiz' };
  if (version > maxVersion) return { ok: false, error: 'surum' };
  return { ok: true, data: { version, difficulty, seed }, code: formatCode(s) };
}

/**
 * Yazarken maske: geçerli karakterler büyük harfe çevrilir (karıştırılanlar düzeltilir),
 * geçersizler atılır, en fazla 9 karakter, üçerli gruplar arasına tire: "K7M-2QX-4AB".
 */
export function formatCodeInput(text: string): string {
  const chars = Array.from(normalizeCode(text))
    .filter((c) => CODE_ALPHABET.includes(c))
    .slice(0, CODE_LENGTH)
    .join('');
  return formatCode(chars);
}

/** Hata türünün oyuncuya gösterilecek metni. */
export const CODE_ERROR_TEXT: Record<CodeError, string> = {
  gecersiz: 'Kod geçersiz. 9 karakter olmalı, ör. K7M-2QX-4AB.',
  saglama: 'Kod hatalı yazılmış. Karakterleri kontrol et.',
  surum: 'Bu kod uygulamanın daha yeni bir sürümünden. Uygulamayı güncelle.',
};
