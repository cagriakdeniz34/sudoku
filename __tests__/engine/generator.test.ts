import { PREGEN_OPTIONS, generate, generateSteps, TARGET_CLUES } from '../../src/engine/generator';
import { grade, type Difficulty } from '../../src/engine/grader';
import { mulberry32, seedFromString } from '../../src/engine/rng';
import { countSolutions } from '../../src/engine/solver';
import { isValidSolution } from '../helpers/sudoku';

const DIFFICULTIES: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];
const COUNT = 25;

describe('generator', () => {
  describe.each(DIFFICULTIES)('%s', (difficulty) => {
    it(`${COUNT} bulmaca: tek çözümlü, geçerli, çözümle tutarlı, simetrik, mantıkla çözülür ve hızlı`, () => {
      const rng = mulberry32(seedFromString(`test-${difficulty}`));
      let totalMs = 0;
      let matched = 0;
      for (let n = 0; n < COUNT; n++) {
        const t0 = performance.now();
        const p = generate(difficulty, rng);
        totalMs += performance.now() - t0;

        expect(p.difficulty).toBe(difficulty);
        expect(countSolutions(p.puzzle.slice(), 2)).toBe(1);
        expect(isValidSolution(p.solution)).toBe(true);
        p.puzzle.forEach((v, i) => {
          if (v !== 0) expect(v).toBe(p.solution[i]);
        });
        expect(p.clues).toBe(p.puzzle.filter(Boolean).length);
        expect(p.clues).toBeGreaterThanOrEqual(TARGET_CLUES[difficulty] - 1);
        for (let i = 0; i < 81; i++) {
          expect(p.puzzle[i] !== 0).toBe(p.puzzle[80 - i] !== 0);
        }
        // Tahmin gerektirmez; grader'ın çözümü backtracking'inkiyle aynı.
        const g = grade(p.puzzle);
        expect(g.solved).toBe(true);
        const byLogic = p.puzzle.slice();
        for (const st of g.steps) for (const pl of st.placements) byLogic[pl.cell] = pl.digit;
        expect(byLogic).toEqual(p.solution);
        if (g.difficulty === difficulty) matched++;
      }
      // Zor (seviye 3) nadir çıktığı için ara sıra en yakın sonuç kabul edilir (Bölüm 5.5).
      expect(matched).toBeGreaterThanOrEqual(difficulty === 'zor' ? COUNT * 0.7 : COUNT);
      const avgMs = totalMs / COUNT;
      // Jest altında süre 2–5 kat oynar (dönüşüm, makine yükü); kesin hedefler (< 200 ms,
      // uzman < 1 s) `npm run benchmark` ile ölçülür. Burada yalnızca kaba bir üst sınır var.
      // Zor, seviye 3 bulmaca nadir olduğu için en yavaşıdır.
      const limit = difficulty === 'uzman' || difficulty === 'zor' ? 1000 : 400;
      expect(avgMs).toBeLessThan(limit);
    });
  });

  it('exact (önbellek yolu): en yakın sonuca düşmez, zor her zaman gerçekten zor', () => {
    const rng = mulberry32(seedFromString('exact-zor'));
    for (let n = 0; n < 12; n++) {
      const p = generate('zor', rng, PREGEN_OPTIONS);
      expect(grade(p.puzzle).difficulty).toBe('zor');
      expect(countSolutions(p.puzzle.slice(), 2)).toBe(1);
    }
  });

  it('generateSteps dilimlenebilir ve generate ile aynı sonucu verir', () => {
    const it = generateSteps('uzman', mulberry32(5));
    let steps = 0;
    let r = it.next();
    while (!r.done) {
      steps++;
      r = it.next();
    }
    expect(steps).toBeGreaterThan(1);
    expect(r.value).toEqual(generate('uzman', mulberry32(5)));
  });

  it('aynı tohum birebir aynı bulmacayı verir', () => {
    for (const difficulty of DIFFICULTIES) {
      const a = generate(difficulty, mulberry32(seedFromString('sudoku-2026-12-01')));
      const b = generate(difficulty, mulberry32(seedFromString('sudoku-2026-12-01')));
      expect(a).toEqual(b);
    }
  });

  it('farklı tohumlar farklı bulmaca verir', () => {
    const a = generate('orta', mulberry32(1));
    const b = generate('orta', mulberry32(2));
    expect(a.puzzle).not.toEqual(b.puzzle);
  });

  it('simetri kapalıyken de tek çözümlü bulmaca üretir', () => {
    const rng = mulberry32(42);
    for (let n = 0; n < 5; n++) {
      const p = generate('zor', rng, { symmetric: false });
      expect(countSolutions(p.puzzle.slice(), 2)).toBe(1);
    }
  });
});
