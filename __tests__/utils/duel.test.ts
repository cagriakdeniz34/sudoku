import {
  MAX_NAME,
  WEB_URL,
  betterResult,
  codeShareText,
  compareDuel,
  inviteText,
  parseDuelParams,
  puzzleLink,
  rematchText,
  sanitizeName,
  weeklyShareText,
} from '../../src/utils/duel';

const ME = { timeMs: 252_400, mistakes: 0, hints: 0 };

describe('düello bağlantısı ve metinleri (Faz 9.5)', () => {
  it('davet metni belgedeki biçimde; bağlantı tiresiz kod, saniye, hata, ipucu ve URL kodlu ad taşır', () => {
    expect(inviteText('zor', 'K7M-2QX-4AB', ME, 'Çağrı')).toBe(
      [
        'Sudoku düellosu ⚔️',
        'Zor · K7M-2QX-4AB',
        'Çağrı: 4:12 · 0 hata · 0 ipucu',
        'Beni geçebilir misin?',
        `${WEB_URL}?p=K7M2QX4AB&t=252&m=0&h=0&n=%C3%87a%C4%9Fr%C4%B1`,
      ].join('\n'),
    );
  });

  it('adsız davet: satır "Sonucum", bağlantıda n yok', () => {
    const text = inviteText('kolay', 'K7M-2QX-4AB', ME, null);
    expect(text).toContain('Sonucum: 4:12');
    expect(text).not.toContain('&n=');
  });

  it('kod, rövanş ve haftalık metinleri', () => {
    expect(codeShareText('uzman', 'K7M-2QX-4AB')).toContain(`${WEB_URL}?p=K7M2QX4AB`);
    const r = rematchText('orta', 'K7M-2QX-4AB', ME, 'Ali', {
      name: 'Çağrı',
      timeMs: 300_000,
      mistakes: 1,
      hints: 0,
    });
    expect(r.split('\n')).toEqual([
      'Sudoku düellosu ⚔️ Rövanş',
      'Orta · K7M-2QX-4AB',
      'Ali: 4:12 · 0 hata · 0 ipucu',
      'Çağrı: 5:00 · 1 hata · 0 ipucu',
      'Rövanş ister misin?',
      `${WEB_URL}?p=K7M2QX4AB&t=252&m=0&h=0&n=Ali`,
    ]);
    expect(
      weeklyShareText(
        '2026-W49',
        'K7M-2QX-4AB',
        { timeMs: 408_000, mistakes: 1, hints: 0 },
        'Çağrı',
      )
        .split('\n')
        .slice(0, 2),
    ).toEqual(['Haftalık Sudoku · 2026-W49 🏆', 'Çağrı: 6:48 · 1 hata · 0 ipucu']);
  });

  it('parametreler: t zorunlu, m/h yoksa 0, ad temizlenir; bozuksa null', () => {
    expect(parseDuelParams({ t: '252', m: '0', h: '1', n: 'Çağrı' })).toEqual({
      name: 'Çağrı',
      timeMs: 252_000,
      mistakes: 0,
      hints: 1,
    });
    expect(parseDuelParams({ t: '60' })).toEqual({
      name: null,
      timeMs: 60_000,
      mistakes: 0,
      hints: 0,
    });
    expect(parseDuelParams({ t: ['90', '1'] })?.timeMs).toBe(90_000);
    expect(parseDuelParams({})).toBeNull();
    expect(parseDuelParams({ t: '0' })).toBeNull();
    expect(parseDuelParams({ t: '-5' })).toBeNull();
    expect(parseDuelParams({ t: '12.5' })).toBeNull();
    expect(parseDuelParams({ t: '100', m: 'x' })).toBeNull();
    expect(parseDuelParams({ t: '99999999' })).toBeNull();
  });

  it('takma ad: en fazla 16 karakter, kontrol karakterleri ve fazla boşluk atılır', () => {
    expect(sanitizeName('  Çağrı   Akdeniz  ')).toBe('Çağrı Akdeniz');
    expect(sanitizeName('a\u0000b\nc')).toBe('abc');
    expect(sanitizeName('x'.repeat(40))).toHaveLength(MAX_NAME);
    expect(sanitizeName('   ')).toBeNull();
    expect(sanitizeName(5)).toBeNull();
    expect(puzzleLink('K7M-2QX-4AB', ME, '   ')).not.toContain('&n=');
  });

  it('sıralama: hata sınırını aşan kaybeder, sonra az ipucu, sonra kısa süre (saniye)', () => {
    const opp = { name: null, timeMs: 252_000, mistakes: 2, hints: 1 };
    expect(compareDuel({ ...ME, won: false }, opp)).toBe('kaybettin');
    expect(compareDuel({ ...ME, hints: 0, timeMs: 999_000, won: true }, opp)).toBe('kazandin');
    expect(compareDuel({ ...ME, hints: 2, timeMs: 1_000, won: true }, opp)).toBe('kaybettin');
    expect(compareDuel({ ...ME, hints: 1, timeMs: 251_000, won: true }, opp)).toBe('kazandin');
    expect(compareDuel({ ...ME, hints: 1, timeMs: 252_999, won: true }, opp)).toBe('berabere');
    expect(compareDuel({ ...ME, hints: 1, timeMs: 253_000, won: true }, opp)).toBe('kaybettin');
    // Hata sayısı (sınır aşılmadıkça) sıralamayı etkilemez.
    expect(compareDuel({ timeMs: 100_000, mistakes: 5, hints: 1, won: true }, opp)).toBe(
      'kazandin',
    );
  });

  it('haftalık en iyi: az ipucu, sonra kısa süre, sonra az hata', () => {
    const a = { timeMs: 400_000, mistakes: 0, hints: 0 };
    expect(betterResult(a, { ...a, hints: 1, timeMs: 1_000 })).toBe(true);
    expect(betterResult(a, { ...a, timeMs: 300_000 })).toBe(false);
    expect(betterResult(a, { ...a, mistakes: 1 })).toBe(true);
    expect(betterResult(a, a)).toBe(false);
  });
});
