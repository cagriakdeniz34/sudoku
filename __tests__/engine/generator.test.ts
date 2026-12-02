import { generate, TARGET_CLUES } from '../../src/engine/generator';
import type { Difficulty } from '../../src/engine/grader';
import { mulberry32, seedFromString } from '../../src/engine/rng';
import { countSolutions } from '../../src/engine/solver';
import { isValidSolution } from '../helpers/sudoku';

const DIFFICULTIES: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];
const COUNT = 25;

describe('generator', () => {
  describe.each(DIFFICULTIES)('%s', (difficulty) => {
    it(`${COUNT} bulmaca: tek çözümlü, geçerli, çözümle tutarlı, simetrik ve hızlı`, () => {
      const rng = mulberry32(seedFromString(`test-${difficulty}`));
      let totalMs = 0;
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
      }
      const avgMs = totalMs / COUNT;
      expect(avgMs).toBeLessThan(difficulty === 'uzman' ? 1000 : 200);
    });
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
