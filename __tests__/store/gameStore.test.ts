import { PEERS } from '../../src/engine';
import {
  MAX_HISTORY,
  hasNote,
  noteBit,
  remainingCount,
  useGameStore,
  type GameState,
} from '../../src/store/gameStore';
import { useSettingsStore } from '../../src/store/settingsStore';

const store = () => useGameStore.getState();
const game = (): GameState => {
  const g = store().game;
  if (!g) throw new Error('oyun yok');
  return g;
};
const firstEmpty = () => game().puzzle.findIndex((v) => v === 0);
const wrongDigit = (i: number) => (game().solution[i] % 9) + 1;

beforeEach(() => {
  store().newGame('orta', 12345);
});

describe('newGame', () => {
  it('verilenlerle başlar, sayaçlar sıfırdır', () => {
    const g = game();
    expect(g.values).toEqual(g.puzzle);
    expect(g.notes.every((n) => n === 0)).toBe(true);
    expect(g.mistakes).toBe(0);
    expect(g.hintsLeft).toBe(3);
    expect(g.status).toBe('playing');
    expect(store().history).toHaveLength(0);
  });
  it('aynı tohum aynı bulmacayı verir', () => {
    const a = game().puzzle;
    store().newGame('orta', 12345);
    expect(game().puzzle).toEqual(a);
  });
});

describe('input', () => {
  it('seçim yoksa veya verilen hücreye bir şey yazılmaz', () => {
    store().input(5);
    expect(store().history).toHaveLength(0);
    const given = game().puzzle.findIndex((v) => v !== 0);
    store().select(given);
    store().input(wrongDigit(given));
    expect(game().values[given]).toBe(game().puzzle[given]);
  });

  it('doğru rakam yazılır, kilitlenir ve komşu notlardan silinir', () => {
    const i = firstEmpty();
    const d = game().solution[i];
    const peer = PEERS[i].find((p) => game().puzzle[p] === 0)!;
    store().select(peer);
    store().toggleNoteMode();
    store().input(d);
    expect(hasNote(game().notes[peer], d)).toBe(true);
    store().toggleNoteMode();

    store().select(i);
    store().input(d);
    expect(game().values[i]).toBe(d);
    expect(game().mistakes).toBe(0);
    expect(hasNote(game().notes[peer], d)).toBe(false);

    // Kilitli: değiştirilemez, silinemez.
    store().input(wrongDigit(i));
    store().erase();
    expect(game().values[i]).toBe(d);
  });

  it('yanlış rakam hatayı artırır ve hücrede kalır; aynısı tekrar sayılmaz', () => {
    const i = firstEmpty();
    store().select(i);
    store().input(wrongDigit(i));
    expect(game().values[i]).toBe(wrongDigit(i));
    expect(game().mistakes).toBe(1);
    store().input(wrongDigit(i));
    expect(game().mistakes).toBe(1);
  });

  it('not modu notu açar/kapatır; yanlış rakamın yerine not koyar', () => {
    const i = firstEmpty();
    store().select(i);
    store().toggleNoteMode();
    store().input(3);
    store().input(7);
    expect(game().notes[i]).toBe(noteBit(3) | noteBit(7));
    store().input(3);
    expect(game().notes[i]).toBe(noteBit(7));

    store().toggleNoteMode();
    store().input(wrongDigit(i));
    expect(game().notes[i]).toBe(0);
    store().toggleNoteMode();
    store().input(2);
    expect(game().values[i]).toBe(0);
    expect(game().notes[i]).toBe(noteBit(2));
  });

  it('tüm hücreler doğru olunca oyun kazanılır', () => {
    const { solution, puzzle } = game();
    puzzle.forEach((v, i) => {
      if (v !== 0) return;
      store().select(i);
      store().input(solution[i]);
    });
    expect(game().status).toBe('won');
    expect(game().values).toEqual(solution);
  });
});

describe('erase ve undo', () => {
  it('sil yanlış rakamı ve notları temizler', () => {
    const i = firstEmpty();
    store().select(i);
    store().input(wrongDigit(i));
    store().erase();
    expect(game().values[i]).toBe(0);
    store().toggleNoteMode();
    store().input(4);
    store().erase();
    expect(game().notes[i]).toBe(0);
  });

  it('geri al tabloyu geri getirir ama hata sayacını geri almaz', () => {
    const i = firstEmpty();
    store().select(i);
    store().input(wrongDigit(i));
    store().undo();
    expect(game().values[i]).toBe(0);
    expect(game().mistakes).toBe(1);
    expect(store().history).toHaveLength(0);
  });

  it('doğru rakamla silinen notlar geri alınınca geri gelir', () => {
    const i = firstEmpty();
    const d = game().solution[i];
    const peer = PEERS[i].find((p) => game().puzzle[p] === 0)!;
    store().select(peer);
    store().toggleNoteMode();
    store().input(d);
    store().toggleNoteMode();
    store().select(i);
    store().input(d);
    store().undo();
    expect(game().values[i]).toBe(0);
    expect(hasNote(game().notes[peer], d)).toBe(true);
  });

  it(`geçmiş en fazla ${MAX_HISTORY} kayıt tutar`, () => {
    store().select(firstEmpty());
    store().toggleNoteMode();
    for (let k = 0; k < MAX_HISTORY + 20; k++) store().input(1);
    expect(store().history).toHaveLength(MAX_HISTORY);
  });
});

describe('diğer', () => {
  it('remainingCount yalnızca doğru yerleşenleri sayar', () => {
    const i = firstEmpty();
    const d = game().solution[i];
    const w = wrongDigit(i);
    const before = remainingCount(game(), d);
    const beforeWrong = remainingCount(game(), w);
    store().select(i);
    store().input(w);
    expect(remainingCount(game(), w)).toBe(beforeWrong);
    store().erase();
    store().input(d);
    expect(remainingCount(game(), d)).toBe(before - 1);
  });

  it('moveSelection kenarlarda durur', () => {
    store().select(0);
    store().moveSelection('up');
    store().moveSelection('left');
    expect(store().selected).toBe(0);
    store().moveSelection('down');
    store().moveSelection('right');
    expect(store().selected).toBe(10);
  });
});

// Bu dosya tahtayı elle sonuna kadar doldurup kazanmayı sınar; otomatik bitirme
// (__tests__/store/autoFinish.test.ts) burada kapalı. Üstteki beforeEach'lerden sonra çalışır.
beforeEach(() => {
  useSettingsStore.setState({ autoFinish: false });
});
