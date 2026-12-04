import { positionsFor } from '../../src/academy/data';
import {
  checkEliminations,
  checkPlacement,
  partialHint,
  solutionOverlay,
  targetStep,
} from '../../src/academy/exercise';
import {
  ACADEMY_PATH,
  OPEN_FROM_START,
  isPlacementTechnique,
  isUnlocked,
  roundStars,
  starText,
} from '../../src/academy/path';
import {
  check,
  clearRemoved,
  currentPosition,
  isFinished,
  next,
  pressDigit,
  roundIndexes,
  selectCell,
  sessionOverlay,
  sessionStars,
  startSession,
  type Session,
} from '../../src/academy/session';
import { maskMap } from '../../src/academy/visual';
import { findAllSteps, nextStep, solve, type Step, type Technique } from '../../src/engine';

const ELIMINATION = ACADEMY_PATH.filter((t) => !isPlacementTechnique(t));

describe('yetenek yolu', () => {
  it('ilk iki teknik açık, sonrakiler öncekinin turu bitince açılır', () => {
    expect(isUnlocked('nakedSingle', {})).toBe(true);
    expect(isUnlocked('hiddenSingle', {})).toBe(true);
    expect(isUnlocked('nakedPair', {})).toBe(false);
    expect(isUnlocked('nakedPair', { hiddenSingle: 1 })).toBe(true);
    expect(isUnlocked('pointing', { hiddenSingle: 3 })).toBe(false);
    expect(OPEN_FROM_START).toBe(2);
  });

  it('yıldız: hatasız 3, bir yanlış 2, daha fazlası 1', () => {
    expect(roundStars(0)).toBe(3);
    expect(roundStars(1)).toBe(2);
    expect(roundStars(2)).toBe(1);
    expect(roundStars(6)).toBe(1);
    expect(starText(2).text).toBe('★★☆');
    expect(starText(0).label).toBe('henüz tamamlanmadı');
  });

  it('turlar farklı konumlarla döner', () => {
    expect(roundIndexes('xWing', 0)).toEqual([0, 1, 2]);
    expect(roundIndexes('xWing', 1)).toEqual([3, 4, 5]);
    const n = positionsFor('xWing').length;
    expect(roundIndexes('xWing', Math.ceil(n / 3))).toEqual(
      [0, 1, 2].map((j) => (Math.ceil(n / 3) * 3 + j) % n),
    );
  });
});

describe('alıştırma cevabı', () => {
  it("findAllSteps grader'ın adımını da içerir", () => {
    for (const t of ACADEMY_PATH) {
      for (const p of positionsFor(t)) {
        const step = nextStep(p.values, p.cand)!;
        const all = findAllSteps(p.values, p.cand, t);
        expect(all.length).toBeGreaterThan(0);
        expect(all[0]).toEqual(step);
      }
    }
  });

  it('yerleştirme: doğru hücre/rakam doğru, çözüme uyan ama başka teknik "başka", diğerleri yanlış', () => {
    for (const t of ['nakedSingle', 'hiddenSingle'] as Technique[]) {
      for (const p of positionsFor(t)) {
        const { cell, digit } = targetStep(p, t)!.placements[0];
        expect(checkPlacement(p, t, cell, digit).result).toBe('dogru');
        expect(checkPlacement(p, t, cell, (digit % 9) + 1).result).toBe('yanlis');
      }
    }
    // Tek aday konumunda, tek aday olmayan ama doğru bir rakam: "başka".
    let found = false;
    for (const p of positionsFor('nakedSingle')) {
      const sol = solve(p.values.slice())!;
      const cell = p.values.findIndex((v, i) => v === 0 && (p.cand[i] & (p.cand[i] - 1)) !== 0);
      if (cell < 0) continue;
      expect(checkPlacement(p, 'nakedSingle', cell, sol[cell]).result).toBe('baska');
      found = true;
      break;
    }
    expect(found).toBe(true);
  });

  it('eleme: tam küme doğru, bir kısmı eksik, fazlası/başkası yanlış, boş seçim boş', () => {
    for (const t of ELIMINATION) {
      for (const p of positionsFor(t)) {
        const step = targetStep(p, t)!;
        const want = maskMap(step.eliminations);
        expect(checkEliminations(p, t, want).result).toBe('dogru');
        expect(checkEliminations(p, t, new Map()).result).toBe('bos');
        if (step.eliminations.length > 1) {
          const one = maskMap(step.eliminations.slice(0, 1));
          expect(checkEliminations(p, t, one).result).toBe('eksik');
        }
        // Desen hücresinin tekniği oluşturan adayını silmek hiçbir örnekte yok.
        const keep = step.highlightCells.find((c) => p.cand[c] & (1 << step.digits[0]));
        if (keep !== undefined && t !== 'hiddenPair' && t !== 'hiddenTriple') {
          const bad = new Map(want);
          bad.set(keep, (bad.get(keep) ?? 0) | (1 << step.digits[0]));
          expect(checkEliminations(p, t, bad).result).toBe('yanlis');
        }
      }
    }
  });

  it('ipucu ve çözüm katmanları', () => {
    for (const t of ACADEMY_PATH) {
      const p = positionsFor(t)[0];
      const step = targetStep(p, t)!;
      const hint = partialHint(step);
      expect(hint.text).toMatch(/^İpucu: /);
      expect(hint.overlay.pattern!.length).toBeGreaterThan(0);
      const sol = solutionOverlay(step);
      if (isPlacementTechnique(t)) expect(sol.placed).toEqual(step.placements[0]);
      else expect(sol.strike!.size).toBeGreaterThan(0);
    }
  });
});

/** Konumun doğru cevabını oturuma uygular. */
function solveCurrent(s: Session): Session {
  const p = currentPosition(s)!;
  const step: Step = targetStep(p, s.technique)!;
  if (isPlacementTechnique(s.technique)) {
    const { cell, digit } = step.placements[0];
    return pressDigit(selectCell(s, cell), digit);
  }
  let x = s;
  for (const { cell, digit } of step.eliminations) {
    x = selectCell(x, cell);
    x = pressDigit(x, digit);
    x = selectCell(x, cell); // seçimi kaldır
  }
  return check(x);
}

describe('alıştırma turu', () => {
  it('hatasız tur 3 yıldız', () => {
    let s = startSession('xWing', 0);
    for (let k = 0; k < 3; k++) {
      s = solveCurrent(s);
      expect(s.phase).toBe('dogru');
      expect(s.message).toMatch(/^Doğru!/);
      s = next(s);
    }
    expect(isFinished(s)).toBe(true);
    expect(sessionStars(s)).toBe(3);
  });

  it('ilk yanlışta kısmi ipucu, ikincide çözüm; yıldız düşer', () => {
    let s = startSession('hiddenSingle', 0);
    const p = currentPosition(s)!;
    const { cell, digit } = targetStep(p, 'hiddenSingle')!.placements[0];
    const sol = solve(p.values.slice())!;
    let bad = (digit % 9) + 1;
    while (bad === sol[cell]) bad = (bad % 9) + 1;
    s = pressDigit(selectCell(s, cell), bad);
    expect(s.phase).toBe('cozuluyor');
    expect(s.message).toMatch(/İpucu: /);
    expect(sessionOverlay(s).pattern!.length).toBe(9);
    s = pressDigit(selectCell(s, cell), bad);
    expect(s.phase).toBe('cozum');
    expect(s.message).toMatch(/^Çözüm: /);
    expect(sessionOverlay(s).placed).toEqual({ cell, digit });
    expect(s.wrongs).toBe(2);
    s = next(s);
    s = next(solveCurrent(s));
    s = next(solveCurrent(s));
    expect(isFinished(s)).toBe(true);
    expect(sessionStars(s)).toBe(1);
  });

  it('elemede aday seçimi geri alınır, temizlenir; olmayan aday seçilemez', () => {
    let s = startSession('nakedPair', 0);
    const p = currentPosition(s)!;
    const cell = p.values.findIndex((v) => v === 0);
    const d = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((x) => p.cand[cell] & (1 << x))!;
    const missing = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((x) => !(p.cand[cell] & (1 << x)));
    s = selectCell(s, cell);
    s = pressDigit(s, d);
    expect(s.removed.get(cell)).toBe(1 << d);
    s = pressDigit(s, d);
    expect(s.removed.has(cell)).toBe(false);
    if (missing) expect(pressDigit(s, missing).message).toMatch(/adayı yok/);
    s = clearRemoved(pressDigit(s, d));
    expect(s.removed.size).toBe(0);
    expect(check(s).message).toMatch(/Önce silinecek/);
  });

  it('dolu hücre seçilemez; çözüm sırasında tahta kilitli', () => {
    let s = startSession('nakedSingle', 0);
    const p = currentPosition(s)!;
    const given = p.values.findIndex((v) => v !== 0);
    expect(selectCell(s, given).selected).toBeNull();
    expect(pressDigit(s, 5).message).toMatch(/Önce bir hücre/);
    s = solveCurrent(s);
    expect(selectCell(s, 0)).toBe(s);
  });
});
