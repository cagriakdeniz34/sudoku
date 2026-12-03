import { generate, mulberry32 } from '../../src/engine';
import type { GameState } from '../../src/store/gameStore';
import {
  GROUP_STEP_MS,
  WAVE_STEP_MS,
  announcementFor,
  detectBoardEffect,
} from '../../src/utils/feedback';

const { solution } = generate('kolay', mulberry32(3));

/** Çözümden belirtilen hücreleri boşaltılmış oyun. */
function gameWith(blank: number[], over: Partial<GameState> = {}): GameState {
  const values = solution.slice();
  for (const i of blank) values[i] = 0;
  return {
    id: 'x',
    mode: 'normal',
    difficulty: 'kolay',
    puzzle: values.slice(),
    solution,
    values,
    notes: new Array(81).fill(0),
    mistakes: 0,
    hintsLeft: 3,
    hintsUsed: 0,
    elapsedMs: 0,
    status: 'playing',
    assisted: false,
    startedAt: 0,
    moves: [],
    ...over,
  };
}

/** prev'de cell hücresine d yazılmış hâli. */
function place(prev: GameState, cell: number, d: number, over: Partial<GameState> = {}) {
  const values = prev.values.slice();
  values[cell] = d;
  return { ...prev, values, ...over };
}

const wrong = (i: number) => (solution[i] % 9) + 1;

describe('tahta animasyonları (Bölüm 9.4)', () => {
  // 40'ın satırında/kutusunda 41, sütununda 49 boş kalır: grup tamamlanmaz.
  it('doğru rakam: yalnızca o hücrede pop', () => {
    const prev = gameWith([0, 40, 41, 49]);
    const e = detectBoardEffect(prev, place(prev, 40, solution[40]), true)!;
    expect([...e.cells]).toEqual([[40, { kind: 'pop', delay: 0 }]]);
  });

  it('hata: titreme; hataları göster kapalıyken ayrım belli edilmez (pop)', () => {
    const prev = gameWith([0, 40]);
    const next = place(prev, 40, wrong(40), { mistakes: 1 });
    expect([...detectBoardEffect(prev, next, true)!.cells]).toEqual([
      [40, { kind: 'shake', delay: 0 }],
    ]);
    expect([...detectBoardEffect(prev, next, false)!.cells]).toEqual([
      [40, { kind: 'pop', delay: 0 }],
    ]);
  });

  it('satır tamamlama: diğer hücreler uzaklığa göre 30 ms arayla parlar', () => {
    // Satır 0'ın yalnızca 0. hücresi boş; sütun ve kutu da başka boşluklarla açık kalsın.
    const prev = gameWith([0, 9 * 5, 10]);
    const e = detectBoardEffect(prev, place(prev, 0, solution[0]), true)!;
    expect(e.cells.get(0)).toEqual({ kind: 'pop', delay: 0 });
    for (let c = 1; c < 9; c++)
      expect(e.cells.get(c)).toEqual({ kind: 'flash', delay: c * GROUP_STEP_MS });
    expect(e.cells.size).toBe(9);
  });

  it('kazanma: tüm tahta merkezden dışa dalga', () => {
    const prev = gameWith([0]);
    const e = detectBoardEffect(prev, place(prev, 0, solution[0], { status: 'won' }), true)!;
    expect(e.cells.size).toBe(81);
    expect(e.cells.get(40)).toEqual({ kind: 'wave', delay: 0 });
    expect(e.cells.get(0)).toEqual({ kind: 'wave', delay: 4 * WAVE_STEP_MS });
    expect(e.cells.get(41)!.delay).toBe(WAVE_STEP_MS);
  });

  it('silme, not ve başka oyuna geçiş animasyon üretmez', () => {
    const prev = gameWith([0, 40]);
    const erased = { ...prev, values: prev.values.map((v, i) => (i === 1 ? 0 : v)) };
    expect(detectBoardEffect(prev, erased, true)).toBeNull();
    expect(detectBoardEffect(prev, { ...prev, notes: prev.notes.slice() }, true)).toBeNull();
    expect(detectBoardEffect(prev, { ...place(prev, 40, solution[40]), id: 'y' }, true)).toBeNull();
    expect(detectBoardEffect(null, prev, true)).toBeNull();
  });
});

describe('ekran okuyucu duyuruları (Bölüm 15)', () => {
  it('doğru, yanlış, grup tamamlama ve oyun sonu', () => {
    const prev = gameWith([0, 40, 41, 49, 9 * 5, 10]);
    expect(announcementFor(prev, place(prev, 40, solution[40]), true)).toBe(
      `${solution[40]} doğru.`,
    );
    expect(announcementFor(prev, place(prev, 40, wrong(40), { mistakes: 2 }), true)).toBe(
      `${wrong(40)} yanlış. Hata 2.`,
    );
    expect(announcementFor(prev, place(prev, 0, solution[0]), true)).toBe(
      `${solution[0]} doğru, satır tamamlandı.`,
    );
    const last = gameWith([0]);
    expect(announcementFor(last, place(last, 0, solution[0]), true)).toBe(
      `${solution[0]} doğru, satır, sütun ve kutu tamamlandı.`,
    );
    expect(announcementFor(last, place(last, 0, solution[0], { status: 'won' }), true)).toBe(
      'Tebrikler, bulmaca çözüldü.',
    );
    expect(
      announcementFor(last, place(last, 0, wrong(0), { status: 'lost', mistakes: 3 }), true),
    ).toBe('Oyun bitti, hata hakkın doldu.');
  });

  it('hataları göster kapalıyken doğru/yanlış söylenmez', () => {
    const prev = gameWith([0, 40]);
    expect(announcementFor(prev, place(prev, 40, wrong(40), { mistakes: 1 }), false)).toBe(
      `${wrong(40)} yazıldı.`,
    );
    expect(announcementFor(prev, place(prev, 40, solution[40]), false)).toBe(
      `${solution[40]} yazıldı.`,
    );
  });
});
