import { countSolutions, generate, grade, mulberry32, seedFromString } from '../../src/engine';
import { hasDaily, prepareDaily, resetDailyCache, takeDaily } from '../../src/store/dailyCache';
import { applyDaily, dailyStreakNow, emptyStats } from '../../src/store/statsStore';
import {
  dailyDifficulty,
  dailyPuzzle,
  localDateKey,
  parseDateKey,
  previousDateKey,
} from '../../src/utils/daily';

afterEach(() => resetDailyCache());

describe('tarih anahtarları', () => {
  it('yerel tarih, ay ve yıl dönümleri', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDateKey(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
    expect(previousDateKey('2026-03-01')).toBe('2026-02-28');
    expect(previousDateKey('2028-03-01')).toBe('2028-02-29');
    expect(previousDateKey('2027-01-01')).toBe('2026-12-31');
    // Yaz saati geçişi (Avrupa: mart ve ekimin son pazarı) gün atlatmaz.
    expect(previousDateKey('2026-03-30')).toBe('2026-03-29');
    expect(previousDateKey('2026-10-26')).toBe('2026-10-25');
  });

  it('geçersiz anahtarlar reddedilir', () => {
    expect(parseDateKey('2026-02-30')).toBeNull();
    expect(parseDateKey('2026-2-3')).toBeNull();
    expect(parseDateKey('bozuk')).toBeNull();
    expect(parseDateKey('2026-12-03')).not.toBeNull();
  });
});

describe('günlük bulmaca (Bölüm 13)', () => {
  it('zorluk haftanın gününe göre döner', () => {
    // 2026-11-30 pazartesi.
    const week = ['30', '01', '02', '03', '04', '05', '06'].map((d, k) =>
      dailyDifficulty(k === 0 ? `2026-11-${d}` : `2026-12-${d}`),
    );
    expect(week).toEqual(['kolay', 'orta', 'orta', 'zor', 'orta', 'zor', 'uzman']);
  });

  it('tohum tarihten gelir: aynı tarih → aynı bulmaca; farklı tarih → farklı', () => {
    const a = dailyPuzzle('2026-12-01');
    const b = dailyPuzzle('2026-12-01');
    expect(b).toEqual(a);
    expect(a).toEqual(
      generate('orta', mulberry32(seedFromString('sudoku-2026-12-01')), { symmetric: true }),
    );
    expect(dailyPuzzle('2026-12-02').puzzle).not.toEqual(a.puzzle);
  });

  it.each(['2026-11-30', '2026-12-01', '2026-12-03'])(
    '%s: tek çözümlü ve günün zorluğunda',
    (key) => {
      const p = dailyPuzzle(key);
      expect(countSolutions(p.puzzle)).toBe(1);
      expect(p.difficulty).toBe(dailyDifficulty(key));
      expect(grade(p.puzzle).difficulty).toBe(dailyDifficulty(key));
    },
  );

  it('arka planda dilimlenerek hazırlanan bulmaca anında üretilenle aynıdır', async () => {
    const key = '2026-12-03';
    await prepareDaily(key);
    expect(hasDaily(key)).toBe(true);
    const sliced = takeDaily(key);
    resetDailyCache();
    expect(takeDaily(key)).toEqual(sliced);
    expect(sliced).toEqual(dailyPuzzle(key));
  });

  it('hazırlık sürerken istenirse hemen üretilir; sonuç aynı, iş iptal edilir', async () => {
    const key = '2026-12-01';
    const job = prepareDaily(key);
    const now = takeDaily(key);
    await job;
    expect(takeDaily(key)).toBe(now);
  });
});

describe('günlük seri', () => {
  const empty = emptyStats().daily;

  it('art arda günler seriyi artırır; boşluk sıfırlar; en iyi seri korunur', () => {
    let d = applyDaily(empty, '2026-11-28');
    d = applyDaily(d, '2026-11-29');
    d = applyDaily(d, '2026-11-30');
    expect(d).toMatchObject({ currentStreak: 3, bestStreak: 3 });
    d = applyDaily(d, '2026-12-02');
    expect(d).toMatchObject({ currentStreak: 1, bestStreak: 3 });
    expect(d.completedDates).toEqual(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-02']);
  });

  it('aynı gün iki kez çözmek bir şey değiştirmez; ay dönümünde seri sürer', () => {
    let d = applyDaily(empty, '2026-11-30');
    expect(applyDaily(d, '2026-11-30')).toBe(d);
    d = applyDaily(d, '2026-12-01');
    expect(d.currentStreak).toBe(2);
  });

  it('gösterilen seri: son tamamlama bugün veya dün değilse 0', () => {
    const d = applyDaily(applyDaily(empty, '2026-12-01'), '2026-12-02');
    expect(dailyStreakNow(d, '2026-12-02')).toBe(2);
    expect(dailyStreakNow(d, '2026-12-03')).toBe(2);
    expect(dailyStreakNow(d, '2026-12-04')).toBe(0);
    expect(dailyStreakNow(empty, '2026-12-04')).toBe(0);
  });
});
