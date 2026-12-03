import AsyncStorage from '@react-native-async-storage/async-storage';

import { countSolutions, grade } from '../../src/engine';
import { KEYS } from '../../src/storage/persist';
import {
  PREGEN_DIFFICULTIES,
  fillPregen,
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
    const p = takePuzzle('uzman', true);
    expect(p.puzzle).toEqual(cached);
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
    expect(takePuzzle('kolay', true).puzzle).toEqual(stored.kolay.puzzle.puzzle);
  }, 30_000);

  it('simetri ayarı farklıysa önbellek kullanılmaz, anında üretilir', async () => {
    await fillPregen(true);
    const p = takePuzzle('orta', false);
    expect(hasPregen('orta', true)).toBe(true); // simetrik olan dokunulmadan kalır
    expect(countSolutions(p.puzzle.slice(), 2)).toBe(1);
  }, 30_000);

  it('önbellek boşken de bulmaca hemen verilir', () => {
    const p = takePuzzle('zor', true);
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
