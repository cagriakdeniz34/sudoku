import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS } from '../../src/storage/persist';
import {
  MAX_MOVES,
  flushSave,
  parseGame,
  parseMoves,
  pushMove,
  useGameStore,
  type GameState,
  type Move,
} from '../../src/store/gameStore';
import { useSkillStore } from '../../src/store/skillStore';
import { useSettingsStore } from '../../src/store/settingsStore';

const store = () => useGameStore.getState();
const game = (): GameState => store().game!;
const empties = () => game().puzzle.flatMap((v, i) => (v === 0 ? [i] : []));
const wrongDigit = (i: number) => (game().solution[i] % 9) + 1;
const kinds = () => game().moves.map((m) => m.kind);

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-12-04T10:00:00Z') });
  await AsyncStorage.clear();
  useGameStore.setState({ game: null, parked: [], runningSince: null, paused: false, history: [] });
  useSkillStore.setState({ skills: {}, hydrated: true });
  store().newGame('orta', 777);
});

afterEach(() => jest.useRealTimers());

describe('hamle kaydı (Faz 10.1)', () => {
  it('yeni oyun boş kayıtla başlar', () => {
    expect(game().moves).toEqual([]);
  });

  it('yazma, not, silme ve ipucu kaydedilir; t oyun süresidir', () => {
    const [a, b] = empties();
    store().startClock();
    jest.advanceTimersByTime(3_000);
    store().select(a);
    store().input(game().solution[a]);
    jest.advanceTimersByTime(2_000);
    store().select(b);
    store().input(wrongDigit(b));
    store().erase();
    store().toggleNoteMode();
    store().input(4);
    store().toggleNoteMode();
    store().hint();
    store().hint();
    expect(kinds()).toEqual(['yaz', 'yaz', 'sil', 'not', 'ipucu']);
    const [w1, w2, , n, h] = game().moves;
    expect(w1).toEqual({
      t: 3_000,
      cell: a,
      kind: 'yaz',
      digit: game().solution[a],
      correct: true,
    });
    expect(w2).toMatchObject({ t: 5_000, cell: b, correct: false });
    expect(n).toMatchObject({ kind: 'not', cell: b, digit: 4 });
    expect(h.correct).toBe(true);
    expect(game().solution[h.cell]).toBe(h.digit);
  });

  it('duraklatma süresi zaman damgasına girmez', () => {
    const [a] = empties();
    store().startClock();
    jest.advanceTimersByTime(1_000);
    store().pause();
    jest.advanceTimersByTime(60_000);
    store().resume();
    jest.advanceTimersByTime(1_000);
    store().select(a);
    store().input(game().solution[a]);
    expect(game().moves[0].t).toBe(2_000);
  });

  it('geri alma kayda "geri" olarak düşer ve hücrenin önceki hâlini taşır', () => {
    const [a] = empties();
    store().select(a);
    store().input(game().solution[a]);
    store().undo();
    expect(game().values[a]).toBe(0);
    expect(game().moves[1]).toMatchObject({ kind: 'geri', cell: a, digit: 0, correct: false });
    // Yanlış rakamı silmeyi geri almak o rakamı geri getirir (doğru değil).
    const [, b] = empties();
    store().select(b);
    store().input(wrongDigit(b));
    store().erase();
    store().undo();
    expect(game().moves.at(-1)).toMatchObject({
      kind: 'geri',
      cell: b,
      digit: wrongDigit(b),
      correct: false,
    });
  });

  it('yalnızca notu geri alan hamlede hücre -1 olur', () => {
    const [a] = empties();
    store().select(a);
    store().toggleNoteMode();
    store().input(3);
    store().undo();
    expect(game().moves.at(-1)).toEqual({ t: 0, cell: -1, kind: 'geri' });
  });

  it('kayıtla birlikte saklanır ve yüklenir', async () => {
    const [a] = empties();
    store().select(a);
    store().input(wrongDigit(a));
    await flushSave();
    const raw = JSON.parse((await AsyncStorage.getItem(KEYS.game))!);
    expect(parseGame(raw)!.moves).toEqual(game().moves);
  });

  it('eski kayıtlar boş hamle dizisiyle taşınır, bozuk hamleler atılır', () => {
    const { moves: _moves, ...old } = game();
    void _moves;
    expect(parseGame(old)!.moves).toEqual([]);
    const ok: Move = { t: 5, cell: 3, kind: 'yaz', digit: 4, correct: true };
    expect(
      parseMoves([
        ok,
        { t: -1, cell: 2, kind: 'yaz' },
        { t: 1, cell: 99, kind: 'sil' },
        { t: 1, cell: 2, kind: 'zıpla' },
        null,
      ]),
    ).toEqual([ok]);
  });

  it('en fazla 400 kayıt; önce eski not hamleleri atılır', () => {
    let moves: Move[] = [
      { t: 0, cell: 1, kind: 'yaz', digit: 1, correct: true },
      { t: 1, cell: 2, kind: 'not', digit: 3 },
    ];
    for (let k = 0; k < MAX_MOVES - 2; k++)
      moves = pushMove(moves, { t: 2 + k, cell: 5, kind: 'sil' });
    expect(moves).toHaveLength(MAX_MOVES);
    moves = pushMove(moves, { t: 999, cell: 6, kind: 'sil' });
    expect(moves).toHaveLength(MAX_MOVES);
    expect(moves.some((m) => m.kind === 'not')).toBe(false);
    expect(moves[0].kind).toBe('yaz');
    moves = pushMove(moves, { t: 1000, cell: 7, kind: 'sil' });
    expect(moves[0].kind).toBe('sil');
  });

  it('aynı bulmacayı tekrar denemek kaydı sıfırlar', () => {
    const [a] = empties();
    store().select(a);
    store().input(game().solution[a]);
    store().restartSame();
    expect(game().moves).toEqual([]);
  });

  it('biten oyun yetenek profiline işlenir', () => {
    for (const i of empties()) {
      store().select(i);
      store().input(game().solution[i]);
    }
    expect(game().status).toBe('won');
    const skills = useSkillStore.getState().skills;
    const seen = Object.values(skills).reduce((n, s) => n + s!.gorulen, 0);
    expect(seen).toBe(game().puzzle.filter((v) => v === 0).length);
  });
});

// Bu dosya tahtayı elle sonuna kadar doldurup kazanmayı sınar; otomatik bitirme
// (__tests__/store/autoFinish.test.ts) burada kapalı. Üstteki beforeEach'lerden sonra çalışır.
beforeEach(() => {
  useSettingsStore.setState({ autoFinish: false });
});
