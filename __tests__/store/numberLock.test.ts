import AsyncStorage from '@react-native-async-storage/async-storage';

import { remainingCount, useGameStore, type GameState } from '../../src/store/gameStore';
import { lockAnnouncement } from '../../src/utils/feedback';

const store = () => useGameStore.getState();
const game = (): GameState => store().game!;
const empties = () => game().values.flatMap((v, i) => (v === 0 ? [i] : []));
const wrongDigit = (i: number) => (game().solution[i] % 9) + 1;

beforeEach(async () => {
  await AsyncStorage.clear();
  useGameStore.setState({ game: null, parked: [], paused: false, history: [] });
  store().newGame('orta', 777);
});

/** d'nin boş kaldığı hücreler. */
const cellsFor = (d: number) => empties().filter((i) => game().solution[i] === d);

/** En az iki eksiği olan bir sayı. */
const someDigit = () => [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => cellsFor(d).length >= 2)!;

describe('sayı kilidi: açma, kapama, sayı seçme', () => {
  it('kilit düğmesi modu açar/kapatır; kapatınca sayı bırakılır', () => {
    expect(store().lockMode).toBe(false);
    store().toggleLock();
    expect(store().lockMode).toBe(true);
    expect(store().lockedDigit).toBeNull();
    store().pressKey(5);
    expect(store().lockedDigit).toBe(5);
    store().pressKey(7);
    expect(store().lockedDigit).toBe(7); // başka sayı kilidi taşır
    store().toggleLock();
    expect(store().lockMode).toBe(false);
    expect(store().lockedDigit).toBeNull();
  });

  it('kilit kapalıyken tuş takımı normal yazar', () => {
    const i = empties()[0];
    store().select(i);
    store().pressKey(game().solution[i]);
    expect(game().values[i]).toBe(game().solution[i]);
  });

  it('kilit açıkken tuşa basmak seçili hücreye yazmaz', () => {
    const i = empties()[0];
    store().select(i);
    store().toggleLock();
    store().pressKey(game().solution[i]);
    expect(game().values[i]).toBe(0);
  });

  it('hepsi yerleşmiş sayı kilitlenemez', () => {
    const d = someDigit();
    for (const i of cellsFor(d)) {
      store().select(i);
      store().input(d);
    }
    expect(remainingCount(game(), d)).toBe(0);
    store().toggleLock();
    store().pressKey(d);
    expect(store().lockedDigit).toBeNull();
    expect(store().notice?.text).toMatch(/hepsi yerleşti/);
  });

  it('yeni oyunda kilit kapanır', () => {
    store().toggleLock();
    store().pressKey(3);
    store().newGame('kolay', 1);
    expect(store().lockMode).toBe(false);
    expect(store().lockedDigit).toBeNull();
  });
});

describe('sayı kilidi: hücreye dokunma', () => {
  it('kilitli sayıyı yazar; hamle kaydı ve seçim tek güncellemede', () => {
    const d = someDigit();
    const i = cellsFor(d)[0];
    store().toggleLock();
    store().pressKey(d);
    let notifications = 0;
    const unsub = useGameStore.subscribe(() => notifications++);
    store().tapCell(i);
    unsub();
    expect(notifications).toBe(1); // tek titreşim / tek duyuru
    expect(game().values[i]).toBe(d);
    expect(store().selected).toBe(i);
    expect(game().moves.at(-1)).toMatchObject({ kind: 'yaz', cell: i, digit: d, correct: true });
  });

  it('yanlış hücreye yazmak hata sayar; aynı yanlışa tekrar dokunmak onu kaldırır', () => {
    const d = someDigit();
    const i = empties().find((k) => game().solution[k] !== d)!;
    store().toggleLock();
    store().pressKey(d);
    store().tapCell(i);
    expect(game().values[i]).toBe(d);
    expect(game().mistakes).toBe(1);
    store().tapCell(i);
    expect(game().values[i]).toBe(0);
    expect(game().mistakes).toBe(1);
    expect(game().moves.at(-1)).toMatchObject({ kind: 'sil', cell: i });
  });

  it('başka bir yanlış rakamın üstüne kilitli sayıyı yazar', () => {
    const i = empties()[0];
    store().select(i);
    store().input(wrongDigit(i));
    store().toggleLock();
    store().pressKey(game().solution[i]);
    store().tapCell(i);
    expect(game().values[i]).toBe(game().solution[i]);
  });

  it('not modunda not olarak yazar; aynı nota tekrar dokunmak onu kaldırır', () => {
    const i = empties()[0];
    store().toggleNoteMode();
    store().toggleLock();
    store().pressKey(4);
    store().tapCell(i);
    expect(game().values[i]).toBe(0);
    expect(game().notes[i]).toBe(1 << 4);
    expect(game().moves.at(-1)).toMatchObject({ kind: 'not', cell: i, digit: 4 });
    store().tapCell(i);
    expect(game().notes[i]).toBe(0);
  });

  it('not modunda aynı yanlış rakam varsa kaldırır', () => {
    const i = empties()[0];
    const w = wrongDigit(i);
    store().select(i);
    store().input(w);
    store().toggleNoteMode();
    store().toggleLock();
    store().pressKey(w);
    store().tapCell(i);
    expect(game().values[i]).toBe(0);
    expect(game().notes[i]).toBe(0);
  });

  it('verilen ve doğru yerleşmiş hücreler etkilenmez, yalnızca seçilir', () => {
    const given = game().puzzle.findIndex((v) => v !== 0);
    const free = empties()[0];
    store().select(free);
    store().input(game().solution[free]);
    store().toggleLock();
    store().pressKey(wrongDigit(given));
    const before = game();
    store().tapCell(given);
    expect(game()).toBe(before);
    expect(store().selected).toBe(given);
    store().pressKey(wrongDigit(free));
    store().tapCell(free);
    expect(game()).toBe(before);
  });

  it('sayı seçilmeden dokunmak normal seçim yapar ve "Önce bir sayı seç" der', () => {
    const i = empties()[0];
    store().toggleLock();
    const before = game();
    store().tapCell(i);
    expect(store().selected).toBe(i);
    expect(game()).toBe(before);
    expect(store().notice?.text).toBe('Önce bir sayı seç');
    const id = store().notice!.id;
    store().tapCell(empties()[1]);
    expect(store().notice!.id).toBe(id + 1); // her dokunuşta yeniden gösterilir
  });

  it('geri alma kilitle yazılanı geri alır', () => {
    const d = someDigit();
    const i = cellsFor(d)[0];
    store().toggleLock();
    store().pressKey(d);
    store().tapCell(i);
    store().undo();
    expect(game().values[i]).toBe(0);
    expect(store().lockMode).toBe(true);
    expect(store().lockedDigit).toBe(d);
  });

  it('kilitli sayının 9.su yerleşince kilit kendiliğinden kapanır', () => {
    const d = someDigit();
    const cells = cellsFor(d);
    store().toggleLock();
    store().pressKey(d);
    for (const i of cells.slice(0, -1)) store().tapCell(i);
    expect(store().lockMode).toBe(true);
    store().tapCell(cells.at(-1)!);
    expect(remainingCount(game(), d)).toBe(0);
    expect(store().lockMode).toBe(false);
    expect(store().lockedDigit).toBeNull();
  });

  it('ipucu paneli açıkken kilit devre dışı: dokunmak yazmaz, paneli kapatır, kilit geri gelir', () => {
    const d = someDigit();
    store().toggleLock();
    store().pressKey(d);
    store().hint();
    expect(store().hintInfo).not.toBeNull();
    const target = cellsFor(d).find((i) => i !== store().hintInfo!.cell) ?? cellsFor(d)[0];
    const values = game().values;
    store().tapCell(target);
    expect(game().values).toBe(values);
    expect(store().hintInfo).toBeNull();
    expect(store().selected).toBe(target);
    expect(store().lockedDigit).toBe(d);
    store().tapCell(target);
    expect(game().values[target]).toBe(d);
  });

  it('duraklatılmışken dokunmak yazmaz', () => {
    const d = someDigit();
    const i = cellsFor(d)[0];
    store().toggleLock();
    store().pressKey(d);
    store().pause();
    store().tapCell(i);
    expect(game().values[i]).toBe(0);
  });
});

describe('sayı kilidi duyurusu', () => {
  const g = (over: Partial<GameState> = {}) => ({ ...game(), ...over });
  it('açılış, sayı, kapanış ve kendiliğinden kapanma', () => {
    const off = { lockMode: false, lockedDigit: null, game: g() };
    const on = { lockMode: true, lockedDigit: null, game: g() };
    const five = { lockMode: true, lockedDigit: 5, game: g() };
    expect(lockAnnouncement(off, on)).toBe('Sayı kilidi açık, bir sayı seç.');
    expect(lockAnnouncement(on, five)).toBe('Sayı kilidi açık, 5 kilitli.');
    expect(lockAnnouncement(five, off)).toBe('Sayı kilidi kapalı.');
    expect(lockAnnouncement(five, five)).toBeNull();
    const solved = g({ values: game().solution.slice() });
    expect(lockAnnouncement(five, { ...off, game: solved })).toBe(
      "5'in hepsi yerleşti, sayı kilidi kapandı.",
    );
  });
});
