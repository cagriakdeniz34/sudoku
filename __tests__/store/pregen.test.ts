import AsyncStorage from '@react-native-async-storage/async-storage';

import { countSolutions, grade, seededPuzzle } from '../../src/engine';
import { KEYS } from '../../src/storage/persist';
import {
  PREGEN_DIFFICULTIES,
  fillPregen,
  generateNow,
  hasPregen,
  loadPregen,
  resetPregen,
  takePuzzle,
} from '../../src/store/pregen';

beforeEach(async () => {
  await AsyncStorage.clear();
  resetPregen();
});

afterEach(() => resetPregen());

describe('önceden üretim önbelleği (Bölüm 5.7)', () => {
  it('her zorluk için bir bulmaca üretir, kaydeder; alınınca önbellekten çıkar', async () => {
    await fillPregen(true);
    for (const d of PREGEN_DIFFICULTIES) expect(hasPregen(d, true)).toBe(true);
    const stored = JSON.parse((await AsyncStorage.getItem(KEYS.pregen))!);
    expect(Object.keys(stored).sort()).toEqual([...PREGEN_DIFFICULTIES].sort());

    const cached = stored.uzman.puzzle.puzzle as number[];
    const { puzzle: p, seed } = takePuzzle('uzman', true);
    expect(p.puzzle).toEqual(cached);
    // Simetrik önbellek girdisi tohumlu yolla aynı: bulmaca kodundan yeniden üretilebilir.
    expect(seed).toBe(stored.uzman.seed);
    expect(seededPuzzle('uzman', seed!).puzzle).toEqual(cached);
    expect(p.difficulty).toBe('uzman');
    expect(hasPregen('uzman', true)).toBe(false);
    expect(countSolutions(p.puzzle.slice(), 2)).toBe(1);
    expect(grade(p.puzzle).solved).toBe(true);
  }, 30_000);

  it("uygulama yeniden açılınca önbellek AsyncStorage'dan yüklenir", async () => {
    await fillPregen(true);
    const stored = JSON.parse((await AsyncStorage.getItem(KEYS.pregen))!);
    resetPregen();
    expect(hasPregen('kolay', true)).toBe(false);
    await loadPregen();
    expect(hasPregen('kolay', true)).toBe(true);
    expect(takePuzzle('kolay', true).puzzle.puzzle).toEqual(stored.kolay.puzzle.puzzle);
  }, 30_000);

  it('simetri ayarı farklıysa önbellek kullanılmaz, anında üretilir', async () => {
    await fillPregen(true);
    const { puzzle: p, seed } = takePuzzle('orta', false);
    expect(hasPregen('orta', true)).toBe(true); // simetrik olan dokunulmadan kalır
    expect(countSolutions(p.puzzle.slice(), 2)).toBe(1);
    expect(seed).toBeNull(); // simetrisiz bulmacanın kodu olmaz
  }, 30_000);

  it('önbellekteki her bulmaca gerçekten istenen zorlukta (zor için en yakın sonuç yok)', async () => {
    await fillPregen(true);
    for (const d of PREGEN_DIFFICULTIES) {
      expect(grade(takePuzzle(d, true).puzzle.puzzle).difficulty).toBe(d);
    }
  }, 60_000);

  it('kayıtlı ama zorluğu tutmayan girdi (eski sürümün en yakın sonucu) atılır', async () => {
    const orta = seededPuzzle('orta', 7); // gerçekten orta bir bulmaca
    resetPregen();
    await AsyncStorage.setItem(
      KEYS.pregen,
      JSON.stringify({
        zor: { symmetric: true, seed: 7, puzzle: { ...orta, difficulty: 'zor' } },
        orta: { symmetric: true, seed: 7, puzzle: orta },
      }),
    );
    await loadPregen();
    expect(hasPregen('zor', true)).toBe(false);
    expect(hasPregen('orta', true)).toBe(true);
  });

  it('tohumu olmayan (Faz 9 öncesi) girdi atılır; kodu olmayacağı için yenisi üretilir', async () => {
    const orta = seededPuzzle('orta', 7);
    await AsyncStorage.setItem(
      KEYS.pregen,
      JSON.stringify({ orta: { symmetric: true, puzzle: orta } }),
    );
    await loadPregen();
    expect(hasPregen('orta', true)).toBe(false);
  });

  it('anlık üretim: istenen zorluk tuttuysa tohum döner ve tohumlu yolla aynıdır', () => {
    for (const d of PREGEN_DIFFICULTIES) {
      const { puzzle, seed } = generateNow(d, 99, true);
      if (seed === null) expect(grade(puzzle.puzzle).difficulty).not.toBe(d);
      else expect(seededPuzzle(d, seed).puzzle).toEqual(puzzle.puzzle);
    }
    // Zor tohum 1 sınırlı denemede en yakın sonuca düşer (altın testlere bakın): kodu yok.
    expect(generateNow('zor', 1, true).seed).toBeNull();
  });

  it('önbellek boşken de bulmaca hemen verilir', () => {
    const p = takePuzzle('zor', true).puzzle;
    expect(p.difficulty).toBe('zor');
    expect(countSolutions(p.puzzle.slice(), 2)).toBe(1);
  });

  it('bozuk veya tutarsız kayıt yok sayılır, çökmez', async () => {
    await AsyncStorage.setItem(KEYS.pregen, '{bozuk');
    await loadPregen();
    expect(hasPregen('kolay', true)).toBe(false);

    const solution = new Array(81).fill(1); // geçersiz çözüm
    await AsyncStorage.setItem(
      KEYS.pregen,
      JSON.stringify({
        kolay: { symmetric: true, puzzle: { puzzle: solution, solution, difficulty: 'kolay' } },
        orta: { symmetric: true, puzzle: { difficulty: 'zor' } },
      }),
    );
    await loadPregen();
    expect(hasPregen('kolay', true)).toBe(false);
    expect(hasPregen('orta', true)).toBe(false);
  });
});
