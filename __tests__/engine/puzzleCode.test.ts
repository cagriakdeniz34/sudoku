import {
  CODE_ALPHABET,
  CODE_ERROR_TEXT,
  GENERATOR_VERSION,
  compactCode,
  decodeCode,
  encodeCode,
  formatCodeInput,
  mulberry32,
  normalizeCode,
  type CodeData,
  type Difficulty,
} from '../../src/engine';

const DIFFS: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];
const rng = mulberry32(2026);
const randomData = (): CodeData => ({
  version: 1 + Math.floor(rng() * 7),
  difficulty: DIFFS[Math.floor(rng() * 4)],
  seed: Math.floor(rng() * 2 ** 32),
});

describe('bulmaca kodu biçimi (Faz 9.2)', () => {
  it('9 karakter, üçerli gruplar, yalnızca Crockford alfabesi (I, L, O, U yok)', () => {
    expect(CODE_ALPHABET).toHaveLength(32);
    for (const c of 'ILOU') expect(CODE_ALPHABET).not.toContain(c);
    for (let k = 0; k < 200; k++) {
      const code = encodeCode(randomData());
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}$/);
    }
  });

  it('gidiş-dönüş: encode → decode aynı veriyi verir', () => {
    for (let k = 0; k < 2000; k++) {
      const data = randomData();
      const code = encodeCode(data);
      const r = decodeCode(code, 7);
      expect(r).toEqual({ ok: true, data, code });
    }
    // Uç değerler.
    for (const seed of [0, 1, 2 ** 31, 2 ** 32 - 1]) {
      for (const difficulty of DIFFS) {
        const data = { version: 1, difficulty, seed };
        expect(decodeCode(encodeCode(data), 1)).toMatchObject({ ok: true, data });
      }
    }
  });

  it('her tek karakter hatası sağlama tarafından yakalanır (tüm konumlar, tüm değerler)', () => {
    for (let k = 0; k < 60; k++) {
      const raw = compactCode(encodeCode(randomData()));
      for (let pos = 0; pos < raw.length; pos++) {
        for (const ch of CODE_ALPHABET) {
          if (ch === raw[pos]) continue;
          const typo = raw.slice(0, pos) + ch + raw.slice(pos + 1);
          const r = decodeCode(typo, 7);
          expect(r.ok).toBe(false);
        }
      }
    }
  });

  it('yan yana iki karakterin yer değiştirmesi de (farklıysa) yakalanır', () => {
    for (let k = 0; k < 300; k++) {
      const raw = compactCode(encodeCode(randomData()));
      for (let pos = 0; pos < raw.length - 1; pos++) {
        if (raw[pos] === raw[pos + 1]) continue;
        const swapped = raw.slice(0, pos) + raw[pos + 1] + raw[pos] + raw.slice(pos + 2);
        expect(decodeCode(swapped, 7).ok).toBe(false);
      }
    }
  });

  it('tolerans: küçük harf, boşluk, eksik/fazla tire, O→0, I/L→1', () => {
    const data: CodeData = { version: 1, difficulty: 'zor', seed: 123456789 };
    const code = encodeCode(data); // 60X-DWT-5D5
    const variants = [
      code.toLowerCase(),
      compactCode(code),
      ` ${code.replace(/-/g, ' ')} `,
      '60-XDW-T5D5',
      code.replace('0', 'O'),
      code.replace('0', 'o'),
    ];
    for (const v of variants) expect(decodeCode(v, 1)).toEqual({ ok: true, data, code });
    expect(normalizeCode('il-Lo O')).toBe('1110' + '0');
  });

  it('hata türleri: biçim, sağlama, daha yeni sürüm', () => {
    expect(decodeCode('', 1)).toEqual({ ok: false, error: 'gecersiz' });
    expect(decodeCode('ABC-DEF', 1)).toEqual({ ok: false, error: 'gecersiz' });
    expect(decodeCode('ABC-DEF-GHJK', 1)).toEqual({ ok: false, error: 'gecersiz' });
    expect(decodeCode('60X-DWT-5DU', 1)).toEqual({ ok: false, error: 'gecersiz' }); // U yok
    expect(decodeCode('60X-DWT-5D6', 1)).toEqual({ ok: false, error: 'saglama' });
    const newer = encodeCode({ version: 2, difficulty: 'orta', seed: 42 });
    expect(decodeCode(newer, 1)).toEqual({ ok: false, error: 'surum' });
    expect(decodeCode(newer, 2).ok).toBe(true);
    expect(CODE_ERROR_TEXT.surum).toBe(
      'Bu kod uygulamanın daha yeni bir sürümünden. Uygulamayı güncelle.',
    );
  });

  it('sürüm 0 geçersiz sayılır; encode geçersiz sürümü reddeder', () => {
    // Sürüm 0'lı bir kodu elle kur: veri = seed, sağlama = veri mod 251.
    let n = 42 * 256 + (42 % 251);
    let raw = '';
    for (let i = 0; i < 9; i++) {
      raw = CODE_ALPHABET[n % 32] + raw;
      n = Math.floor(n / 32);
    }
    expect(decodeCode(raw, 7)).toEqual({ ok: false, error: 'gecersiz' });
    expect(() => encodeCode({ version: 0, difficulty: 'kolay', seed: 1 })).toThrow();
    expect(() => encodeCode({ version: 8, difficulty: 'kolay', seed: 1 })).toThrow();
  });

  it('bugünkü sürüm desteklenen en yüksek sürüm', () => {
    const code = encodeCode({ version: GENERATOR_VERSION, difficulty: 'kolay', seed: 5 });
    expect(decodeCode(code, GENERATOR_VERSION).ok).toBe(true);
  });

  it('yazarken maske: büyük harf, geçersiz karakterler atılır, en fazla 9, tireler eklenir', () => {
    expect(formatCodeInput('k')).toBe('K');
    expect(formatCodeInput('k7m')).toBe('K7M');
    expect(formatCodeInput('k7m2')).toBe('K7M-2');
    expect(formatCodeInput('k7m2qx4ab')).toBe('K7M-2QX-4AB');
    expect(formatCodeInput('K7M-2QX-4AB-99')).toBe('K7M-2QX-4AB');
    expect(formatCodeInput('k7u!m o')).toBe('K7M-0');
  });
});
