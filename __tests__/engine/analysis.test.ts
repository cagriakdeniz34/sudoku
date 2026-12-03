import {
  analyzePuzzle,
  grade,
  harderTechnique,
  seededPuzzle,
  TECHNIQUE_LEVEL,
} from '../../src/engine';

describe('hücre → teknik eşlemesi (Faz 10.2)', () => {
  it.each(['kolay', 'orta', 'zor', 'uzman'] as const)(
    '%s: her boş hücre bir tekniğe eşlenir',
    (d) => {
      const { puzzle } = seededPuzzle(d, 4242);
      const a = analyzePuzzle(puzzle);
      expect(a.solved).toBe(true);
      puzzle.forEach((v, i) => {
        if (v) {
          expect(a.cellTechnique[i]).toBeNull();
          expect(a.placedBy[i]).toBeNull();
        } else {
          expect(a.cellTechnique[i]).not.toBeNull();
          expect(a.placedBy[i]).not.toBeNull();
          // Hücre tekniği, onu yerleştiren adımdan kolay olamaz.
          expect(TECHNIQUE_LEVEL[a.cellTechnique[i]!]).toBeGreaterThanOrEqual(
            TECHNIQUE_LEVEL[a.placedBy[i]!],
          );
        }
      });
      expect(a.hardest).toBe(grade(puzzle).hardest);
      const total = Object.values(a.counts).reduce((n, c) => n + c!, 0);
      expect(total).toBe(grade(puzzle).steps.length);
    },
  );

  it('zor bulmacada en zor teknik en az bir hücreye eşlenir', () => {
    const { puzzle } = seededPuzzle('zor', 1);
    const a = analyzePuzzle(puzzle);
    expect(a.cellTechnique).toContain(a.hardest);
  });

  it('harderTechnique önce seviyeye, sonra ağırlığa bakar', () => {
    expect(harderTechnique(null, 'xWing')).toBe('xWing');
    expect(harderTechnique('hiddenSingle', 'nakedPair')).toBe('nakedPair');
    expect(harderTechnique('nakedSingle', 'hiddenSingle')).toBe('hiddenSingle');
    expect(harderTechnique('xyWing', 'xWing')).toBe('xyWing');
  });

  it('analiz 50 ms sınırının çok altında (en kötü uzman bulmacada)', () => {
    let worst = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const { puzzle } = seededPuzzle('uzman', seed);
      const t = performance.now();
      analyzePuzzle(puzzle);
      worst = Math.max(worst, performance.now() - t);
    }
    expect(worst).toBeLessThan(50);
  });
});
