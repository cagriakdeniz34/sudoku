import { UNITS } from '../../src/engine/constants';
import {
  ALL,
  EASY_MIN_CLUES,
  TECHNIQUE_LEVEL,
  difficultyFor,
  grade,
  nextStep,
  type Technique,
} from '../../src/engine/grader';
import { countSolutions, solve } from '../../src/engine/solver';
import { EXAMPLES } from '../helpers/examples';
import { parse } from '../helpers/sudoku';

/** Wikipedia'daki klasik bulmaca: yalnızca tek adaylarla çözülür (30 ipucu). */
const CLASSIC = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';

/** Arto Inkala'nın "en zor" bulmacası: deneme-yanılma gerektirir. */
const INKALA = '800000000003600000070090200050007000000045700000100030001000068008500010090000400';

const bit = (d: number) => 1 << d;

/** Grader'ın yerleştirdiği rakamlarla tabloyu tamamlar. */
function graderSolution(puzzle: number[]): number[] {
  const out = puzzle.slice();
  for (const step of grade(puzzle).steps) {
    for (const { cell, digit } of step.placements) out[cell] = digit;
  }
  return out;
}

describe('grader — örnek bulmacalar', () => {
  it.each(Object.entries(EXAMPLES) as [Technique, string][])(
    '%s örneği: tek çözümlü, çözülüyor, en zor teknik doğru',
    (technique, s) => {
      const puzzle = parse(s);
      expect(countSolutions(puzzle.slice(), 2)).toBe(1);
      const g = grade(puzzle);
      expect(g.solved).toBe(true);
      expect(g.hardest).toBe(technique);
      expect(g.steps.some((st) => st.technique === technique)).toBe(true);
      expect(graderSolution(puzzle)).toEqual(solve(puzzle));
    },
  );

  it('zorluk en zor tekniğin seviyesine göre belirlenir', () => {
    expect(grade(parse(EXAMPLES.pointing)).difficulty).toBe('orta');
    expect(grade(parse(EXAMPLES.xWing)).difficulty).toBe('zor');
    expect(grade(parse(EXAMPLES.hiddenPair)).difficulty).toBe('zor');
    expect(grade(parse(EXAMPLES.swordfish)).difficulty).toBe('uzman');
    expect(grade(parse(EXAMPLES.xyWing)).difficulty).toBe('uzman');
  });

  it('yalnızca tek adaylarla çözülen ve ≥ 36 ipuçlu bulmaca kolaydır', () => {
    const puzzle = parse(CLASSIC);
    const solution = solve(puzzle)!;
    // Az ipuçlu hali (30) yalnızca seviye 1 gerektirse de orta sayılır.
    const g30 = grade(puzzle);
    expect(TECHNIQUE_LEVEL[g30.hardest!]).toBe(1);
    expect(g30.difficulty).toBe('orta');
    // Çözümden ipucu ekleyerek 36'ya çıkar: kolay.
    for (let i = 0; puzzle.filter(Boolean).length < EASY_MIN_CLUES; i++) {
      if (!puzzle[i]) puzzle[i] = solution[i];
    }
    const g = grade(puzzle);
    expect(g.solved).toBe(true);
    expect(g.difficulty).toBe('kolay');
    expect(g.steps.every((st) => TECHNIQUE_LEVEL[st.technique] === 1)).toBe(true);
  });

  it('deneme-yanılma gerektiren bulmaca reddedilir', () => {
    const puzzle = parse(INKALA);
    expect(countSolutions(puzzle.slice(), 2)).toBe(1);
    const g = grade(puzzle);
    expect(g.solved).toBe(false);
    expect(g.difficulty).toBe('reddet');
  });

  it('maxLevel verilince daha zor teknik denenmez', () => {
    expect(grade(parse(EXAMPLES.xyWing), 3).difficulty).toBe('reddet');
    expect(grade(parse(EXAMPLES.xWing), 3).difficulty).toBe('zor');
    expect(grade(parse(EXAMPLES.xWing), 2).difficulty).toBe('reddet');
  });

  it('puan teknik ağırlıklarının toplamıdır; zor bulmaca daha yüksek puan alır', () => {
    expect(grade(parse(EXAMPLES.xyWing)).score).toBeGreaterThan(
      grade(parse(EXAMPLES.hiddenSingle)).score,
    );
  });

  it('difficultyFor eşlemesi', () => {
    expect(difficultyFor(1, 36)).toBe('kolay');
    expect(difficultyFor(1, 35)).toBe('orta');
    expect(difficultyFor(2, 40)).toBe('orta');
    expect(difficultyFor(3, 25)).toBe('zor');
    expect(difficultyFor(4, 25)).toBe('uzman');
  });

  it('girdi dizisini değiştirmez', () => {
    const puzzle = parse(EXAMPLES.xWing);
    const copy = puzzle.slice();
    grade(puzzle);
    nextStep(puzzle);
    expect(puzzle).toEqual(copy);
  });
});

/**
 * Desen testleri: boş tablo + elle kurulmuş aday maskeleri (oyuncunun notları gibi).
 * Tüm hücreler 1–9 adayıyla başlar; desen için bazı adaylar silinir. Böylece yalnızca
 * denenen teknik uygulanabilir olur ve beklenen eleme listesi kesin bilinir.
 */
function blankWith(remove: [number, number][]): { values: number[]; cand: number[] } {
  const cand = new Array(81).fill(ALL);
  for (const [cell, d] of remove) cand[cell] &= ~bit(d);
  return { values: new Array(81).fill(0), cand };
}

const sortCells = (xs: { cell: number; digit: number }[]) =>
  xs.map((x) => `${x.cell}:${x.digit}`).sort();

describe('grader — nextStep desenleri', () => {
  it('tek aday: hücrenin tek adayı yerleştirilir', () => {
    const { values, cand } = blankWith([]);
    cand[40] = bit(6);
    const step = nextStep(values, cand)!;
    expect(step.technique).toBe('nakedSingle');
    expect(step.placements).toEqual([{ cell: 40, digit: 6 }]);
  });

  it('gizli tek: kutuda rakamın tek yeri', () => {
    // Kutu 4'te (orta kutu) 3 yalnızca hücre 40'ta aday.
    const box = UNITS[22];
    const { values, cand } = blankWith(box.filter((i) => i !== 40).map((i) => [i, 3]));
    const step = nextStep(values, cand)!;
    expect(step.technique).toBe('hiddenSingle');
    expect(step.placements).toEqual([{ cell: 40, digit: 3 }]);
    expect(step.units).toEqual([22]);
  });

  it("pointing: kutu 0'da 5 yalnızca satır 0'da → satırın geri kalanından silinir", () => {
    const { values, cand } = blankWith([9, 10, 11, 18, 19, 20].map((i) => [i, 5]));
    const step = nextStep(values, cand)!;
    expect(step.technique).toBe('pointing');
    expect(step.highlightCells).toEqual([0, 1, 2]);
    expect(sortCells(step.eliminations)).toEqual(
      sortCells([3, 4, 5, 6, 7, 8].map((cell) => ({ cell, digit: 5 }))),
    );
  });

  it("box/line: satır 4'te 8 yalnızca kutu 3'te → kutunun geri kalanından silinir", () => {
    // Satır 4 = hücreler 36..44; kutu 3 sütun 0–2. 8'i satır 4'ün 39..44 hücrelerinden sil.
    const { values, cand } = blankWith([39, 40, 41, 42, 43, 44].map((i) => [i, 8]));
    const step = nextStep(values, cand)!;
    // Aynı desen kutu açısından da görülür; tekniklerin sırası pointing'i önce dener ama
    // kutu 3'te 8 üç satıra yayıldığı için pointing uygulanamaz.
    expect(step.technique).toBe('boxLine');
    expect(sortCells(step.eliminations)).toEqual(
      sortCells([27, 28, 29, 45, 46, 47].map((cell) => ({ cell, digit: 8 }))),
    );
  });

  it("naked pair: satır 0'da iki hücre {1,2} → satırın diğerlerinden 1 ve 2 silinir", () => {
    const { values, cand } = blankWith([]);
    cand[0] = bit(1) | bit(2);
    cand[4] = bit(1) | bit(2);
    const step = nextStep(values, cand)!;
    expect(step.technique).toBe('nakedPair');
    expect(step.highlightCells).toEqual([0, 4]);
    expect(step.digits).toEqual([1, 2]);
    const expected = [1, 2, 3, 5, 6, 7, 8].flatMap((cell) => [
      { cell, digit: 1 },
      { cell, digit: 2 },
    ]);
    expect(sortCells(step.eliminations)).toEqual(sortCells(expected));
  });

  it("hidden pair: satır 8'de 4 ve 9 yalnızca iki hücrede → o hücrelerin diğer adayları silinir", () => {
    const row = UNITS[8];
    const others = row.filter((i) => i !== 72 && i !== 80);
    const { values, cand } = blankWith(others.flatMap((i) => [[i, 4] as [number, number], [i, 9]]));
    // Kolay tekniklerin devreye girmemesi için kutu ve sütunlarda 4/9 başka yerlerde aday kalır.
    const step = nextStep(values, cand)!;
    expect(step.technique).toBe('hiddenPair');
    expect(step.highlightCells).toEqual([72, 80]);
    expect(step.digits).toEqual([4, 9]);
    const expected = [72, 80].flatMap((cell) =>
      [1, 2, 3, 5, 6, 7, 8].map((digit) => ({ cell, digit })),
    );
    expect(sortCells(step.eliminations)).toEqual(sortCells(expected));
  });

  it("X-Wing: 7 satır 1 ve 5'te yalnızca sütun 2 ve 6'da → bu sütunların diğer satırlarından silinir", () => {
    const remove: [number, number][] = [];
    for (const r of [1, 5]) {
      for (let c = 0; c < 9; c++) if (c !== 2 && c !== 6) remove.push([r * 9 + c, 7]);
    }
    const { values, cand } = blankWith(remove);
    const step = nextStep(values, cand)!;
    expect(step.technique).toBe('xWing');
    expect(step.highlightCells).toEqual([11, 15, 47, 51]);
    const expected: { cell: number; digit: number }[] = [];
    for (let r = 0; r < 9; r++) {
      if (r === 1 || r === 5) continue;
      expected.push({ cell: r * 9 + 2, digit: 7 }, { cell: r * 9 + 6, digit: 7 });
    }
    expect(sortCells(step.eliminations)).toEqual(sortCells(expected));
  });

  it('Swordfish: 3 satırda 2 yalnızca aynı 3 sütunda → sütunların diğer satırlarından silinir', () => {
    // Satır 0: sütun 0,4 · satır 3: sütun 4,8 · satır 6: sütun 0,8 (X-Wing yok).
    const keep: Record<number, number[]> = { 0: [0, 4], 3: [4, 8], 6: [0, 8] };
    const remove: [number, number][] = [];
    for (const [r, cols] of Object.entries(keep)) {
      for (let c = 0; c < 9; c++) if (!cols.includes(c)) remove.push([Number(r) * 9 + c, 2]);
    }
    const { values, cand } = blankWith(remove);
    const step = nextStep(values, cand)!;
    expect(step.technique).toBe('swordfish');
    const expected: { cell: number; digit: number }[] = [];
    for (let r = 0; r < 9; r++) {
      if (r === 0 || r === 3 || r === 6) continue;
      for (const c of [0, 4, 8]) expected.push({ cell: r * 9 + c, digit: 2 });
    }
    expect(sortCells(step.eliminations)).toEqual(sortCells(expected));
  });

  it('XY-Wing: pivot {1,2}, kanatlar {1,3} ve {2,3} → iki kanadı da gören hücreden 3 silinir', () => {
    const { values, cand } = blankWith([]);
    // Pivot r0c0 (0), kanat r0c4 (4) ve r4c0 (36); ikisini de gören hücre r4c4 (40).
    cand[0] = bit(1) | bit(2);
    cand[4] = bit(1) | bit(3);
    cand[36] = bit(2) | bit(3);
    const step = nextStep(values, cand)!;
    expect(step.technique).toBe('xyWing');
    expect(step.highlightCells).toEqual([0, 4, 36]);
    expect(step.eliminations).toEqual([{ cell: 40, digit: 3 }]);
  });

  it('tablo doluysa veya çelişkiliyse adım yok', () => {
    expect(nextStep(solve(parse(CLASSIC))!)).toBeNull();
    // Satır 0'da 1–8, sütun 8'de 9 var: hücre 8'in hiç adayı kalmaz.
    const stuck = new Array(81).fill(0);
    for (let c = 0; c < 8; c++) stuck[c] = c + 1;
    stuck[80] = 9;
    expect(nextStep(stuck)).toBeNull();
    expect(grade(stuck).difficulty).toBe('reddet');
  });

  it("oyun tablosunda (notsuz) bir sonraki adım grader'ın ilk adımıyla aynı", () => {
    const puzzle = parse(EXAMPLES.pointing);
    expect(nextStep(puzzle)).toEqual(grade(puzzle).steps[0]);
  });
});
