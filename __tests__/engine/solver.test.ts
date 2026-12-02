import { countSolutions, isConsistent, solve } from '../../src/engine/solver';
import { isValidSolution, parse } from '../helpers/sudoku';

// Klasik, tek çözümlü örnek bulmaca ve çözümü.
const PUZZLE = parse(
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
);
const SOLUTION = parse(
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
);

describe('solver', () => {
  it('tek çözümlü bulmacada countSolutions 1 döner', () => {
    expect(countSolutions(PUZZLE.slice(), 2)).toBe(1);
  });

  it('solve doğru çözümü verir', () => {
    const s = solve(PUZZLE);
    expect(s).toEqual(SOLUTION);
    expect(isValidSolution(s!)).toBe(true);
  });

  it('boş tabloda countSolutions(g, 2) 2 döner', () => {
    expect(countSolutions(new Array(81).fill(0), 2)).toBe(2);
  });

  it('çelişkili tabloda (aynı satırda iki 5) countSolutions 0 döner', () => {
    const g = new Array(81).fill(0);
    g[0] = 5;
    g[1] = 5;
    expect(countSolutions(g, 2)).toBe(0);
    expect(solve(g)).toBeNull();
  });

  it('isConsistent satır, sütun ve kutu çakışmalarını yakalar', () => {
    expect(isConsistent(PUZZLE)).toBe(true);
    expect(isConsistent(new Array(81).fill(0))).toBe(true);
    const col = new Array(81).fill(0);
    col[0] = 3;
    col[72] = 3;
    expect(isConsistent(col)).toBe(false);
    const box = new Array(81).fill(0);
    box[0] = 7;
    box[20] = 7;
    expect(isConsistent(box)).toBe(false);
  });

  it('countSolutions girdi dizisini değiştirmez', () => {
    const g = PUZZLE.slice();
    countSolutions(g, 2);
    expect(g).toEqual(PUZZLE);
    const empty = new Array(81).fill(0);
    countSolutions(empty, 2);
    expect(empty).toEqual(new Array(81).fill(0));
  });

  it('solve girdi dizisini değiştirmez', () => {
    const g = PUZZLE.slice();
    solve(g);
    expect(g).toEqual(PUZZLE);
  });
});
