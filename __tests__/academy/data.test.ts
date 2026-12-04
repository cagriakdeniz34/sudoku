import { ACADEMY_GENERATOR_VERSION, positionsFor, puzzlesFor } from '../../src/academy/data';
import { exampleFrames } from '../../src/academy/exercise';
import { LESSONS } from '../../src/academy/lessons';
import { ACADEMY_PATH } from '../../src/academy/path';
import {
  GENERATOR_VERSION,
  PEERS,
  TECHNIQUE_LEVEL,
  grade,
  nextStep,
  seededPuzzle,
  solve,
} from '../../src/engine';
import { isValidSolution } from '../helpers/sudoku';

/** Faz 11.4 — assets/academy.json (scripts/build-academy.ts) tutarlı mı. */
describe('akademi verisi', () => {
  it('11 tekniğin hepsinde ders, en az 12 konum ve 3 tam bulmaca var', () => {
    expect(ACADEMY_PATH).toHaveLength(11);
    for (const t of ACADEMY_PATH) {
      expect(LESSONS[t].idea.length).toBeGreaterThanOrEqual(2);
      expect(LESSONS[t].summary).toBeTruthy();
      expect(LESSONS[t].rule).toBeTruthy();
      expect(positionsFor(t).length).toBeGreaterThanOrEqual(12);
      expect(puzzlesFor(t).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("her konumda grader'ın nextStep'i hedef tekniği döndürüyor", () => {
    for (const t of ACADEMY_PATH) {
      for (const p of positionsFor(t)) {
        expect(p.values).toHaveLength(81);
        expect(p.cand).toHaveLength(81);
        expect(nextStep(p.values, p.cand)?.technique).toBe(t);
      }
    }
  });

  it('adaylar tabloyla tutarlı: dolu hücrede aday yok, boş hücrede komşu rakamı aday değil', () => {
    for (const t of ACADEMY_PATH) {
      for (const p of positionsFor(t)) {
        p.values.forEach((v, i) => {
          if (v) expect(p.cand[i]).toBe(0);
          else {
            expect(p.cand[i]).not.toBe(0);
            for (const q of PEERS[i])
              if (p.values[q]) expect(p.cand[i] & (1 << p.values[q])).toBe(0);
          }
        });
        // Konum çözülebilir ve çözümün rakamı her hücrede hâlâ aday.
        const sol = solve(p.values.slice())!;
        expect(sol).not.toBeNull();
        p.values.forEach((v, i) => {
          if (!v) expect(p.cand[i] & (1 << sol[i])).not.toBe(0);
        });
      }
    }
  });

  it('tam bulmacaların en zor tekniği o teknik, çözümleri geçerli', () => {
    expect(ACADEMY_GENERATOR_VERSION).toBe(GENERATOR_VERSION);
    for (const t of ACADEMY_PATH) {
      for (const p of puzzlesFor(t)) {
        const g = grade(p.puzzle);
        expect(g.solved).toBe(true);
        if (p.strict) expect(g.hardest).toBe(t);
        else {
          // Nadir teknik: aynı seviyede ve çözüm yolunda kullanılıyor.
          expect(TECHNIQUE_LEVEL[g.hardest!]).toBe(TECHNIQUE_LEVEL[t]);
          expect(g.steps.some((st) => st.technique === t)).toBe(true);
        }
        expect(g.difficulty).toBe(p.difficulty);
        expect(isValidSolution(p.solution)).toBe(true);
        p.puzzle.forEach((v, i) => v && expect(p.solution[i]).toBe(v));
      }
    }
  });

  it('tam bulmacalar tohumlu yolla aynı (bulmaca kodu doğru bulmacayı açar)', () => {
    for (const t of ACADEMY_PATH) {
      const p = puzzlesFor(t)[0];
      expect(seededPuzzle(p.difficulty, p.seed).puzzle).toEqual(p.puzzle);
    }
  }, 120_000);

  it('her teknikte dersin örneği üç kare', () => {
    for (const t of ACADEMY_PATH) {
      const frames = exampleFrames(positionsFor(t)[0], t);
      expect(frames).toHaveLength(3);
      for (const f of frames) expect(f.caption.length).toBeGreaterThan(10);
    }
  });
});
