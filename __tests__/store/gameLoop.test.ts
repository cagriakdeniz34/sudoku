import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS } from '../../src/storage/persist';
import {
  HINTS,
  MISTAKE_LIMIT,
  SAVE_DEBOUNCE_MS,
  flushSave,
  liveElapsed,
  parseGame,
  useGameStore,
  type GameState,
} from '../../src/store/gameStore';

const store = () => useGameStore.getState();
const game = (): GameState => {
  const g = store().game;
  if (!g) throw new Error('oyun yok');
  return g;
};
const empties = () => game().puzzle.flatMap((v, i) => (v === 0 ? [i] : []));
const wrongDigit = (i: number) => (game().solution[i] % 9) + 1;
const T0 = new Date('2026-12-03T10:00:00Z').getTime();

/** Tüm boşlukları doğru doldurur, sonuncuyu bırakır; kalan hücreyi döner. */
function fillAllButOne(): number {
  const list = empties();
  for (const i of list.slice(0, -1)) {
    store().select(i);
    store().input(game().solution[i]);
  }
  return list[list.length - 1];
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  useGameStore.setState({ game: null, runningSince: null, paused: false, history: [] });
  store().newGame('orta', 777);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('süre', () => {
  it('saat yalnızca başlatılınca işler', () => {
    jest.advanceTimersByTime(10_000);
    expect(liveElapsed(store())).toBe(0);
    store().startClock();
    jest.advanceTimersByTime(4_000);
    expect(liveElapsed(store())).toBe(4_000);
    expect(game().elapsedMs).toBe(0); // henüz katlanmadı
    store().tick();
    expect(game().elapsedMs).toBe(4_000);
    expect(liveElapsed(store())).toBe(4_000);
  });

  it('duraklatma süreyi durdurur ve katlar; devam ettirince yeniden işler', () => {
    store().startClock();
    jest.advanceTimersByTime(3_000);
    store().pause();
    expect(store().paused).toBe(true);
    expect(game().elapsedMs).toBe(3_000);
    jest.advanceTimersByTime(60_000);
    expect(liveElapsed(store())).toBe(3_000);
    store().startClock(); // duraklatılmışken başlatılamaz
    expect(store().runningSince).toBeNull();
    store().resume();
    jest.advanceTimersByTime(2_000);
    expect(liveElapsed(store())).toBe(5_000);
  });

  it('ekrandan çıkınca (stopClock) süre katlanır, duraklatma perdesi açılmaz', () => {
    store().startClock();
    jest.advanceTimersByTime(7_500);
    store().stopClock();
    expect(game().elapsedMs).toBe(7_500);
    expect(store().paused).toBe(false);
  });

  it('kazanınca son tick sonrası geçen süre kaybolmaz (Faz 2 notu)', () => {
    store().startClock();
    const last = fillAllButOne();
    jest.advanceTimersByTime(5_000);
    store().tick();
    jest.advanceTimersByTime(3_456); // henüz store'a aktarılmamış süre
    store().select(last);
    store().input(game().solution[last]);
    expect(game().status).toBe('won');
    expect(game().elapsedMs).toBe(8_456);
    expect(store().runningSince).toBeNull();
    jest.advanceTimersByTime(10_000);
    expect(liveElapsed(store())).toBe(8_456);
  });

  it('kaybedince de süre o ana kadar katlanır', () => {
    store().startClock();
    jest.advanceTimersByTime(2_222);
    const i = empties()[0];
    store().select(i);
    for (let k = 0; k < MISTAKE_LIMIT; k++) {
      store().input(((game().solution[i] + k) % 9) + 1);
    }
    expect(game().status).toBe('lost');
    expect(game().elapsedMs).toBe(2_222);
    expect(store().runningSince).toBeNull();
  });
});

describe('kazanma ve kaybetme', () => {
  it(`${MISTAKE_LIMIT}. hatada oyun kaybedilir ve giriş kapanır`, () => {
    const i = empties()[0];
    store().select(i);
    store().input(wrongDigit(i));
    store().input(((game().solution[i] + 1) % 9) + 1);
    expect(game().status).toBe('playing');
    store().input(((game().solution[i] + 2) % 9) + 1);
    expect(game().mistakes).toBe(MISTAKE_LIMIT);
    expect(game().status).toBe('lost');
    const before = game();
    store().erase();
    store().undo();
    store().hint();
    expect(game()).toBe(before);
  });

  it('restartSame aynı bulmacayı sıfırlar', () => {
    const puzzle = game().puzzle;
    const id = game().id;
    store().startClock();
    jest.advanceTimersByTime(5_000);
    const i = empties()[0];
    store().select(i);
    store().input(wrongDigit(i));
    store().restartSame();
    const g = game();
    expect(g.puzzle).toEqual(puzzle);
    expect(g.values).toEqual(puzzle);
    expect(g.id).not.toBe(id);
    expect(g.mistakes).toBe(0);
    expect(g.elapsedMs).toBe(0);
    expect(g.hintsLeft).toBe(HINTS.orta);
    expect(g.status).toBe('playing');
    expect(store().history).toHaveLength(0);
    expect(store().runningSince).toBeNull();
  });
});

describe('ipucu', () => {
  it('seçili boş hücreye doğru rakamı yazar, hakkı düşer, notları temizler', () => {
    const i = empties()[0];
    store().select(i);
    store().hint();
    expect(game().values[i]).toBe(game().solution[i]);
    expect(game().hintsLeft).toBe(HINTS.orta - 1);
    expect(game().hintsUsed).toBe(1);
  });

  it('seçili hücredeki yanlış rakamı düzeltir', () => {
    const i = empties()[0];
    store().select(i);
    store().input(wrongDigit(i));
    store().hint();
    expect(game().values[i]).toBe(game().solution[i]);
  });

  it('seçim kilitliyse rastgele bir boş hücreyi doldurur ve onu seçer', () => {
    const given = game().puzzle.findIndex((v) => v !== 0);
    store().select(given);
    store().hint(() => 0);
    const target = empties()[0];
    expect(store().selected).toBe(target);
    expect(game().values[target]).toBe(game().solution[target]);
  });

  it('hak bitince çalışmaz; geri alma hakkı geri vermez', () => {
    for (let k = 0; k < HINTS.orta; k++) {
      store().select(null);
      store().hint();
    }
    expect(game().hintsLeft).toBe(0);
    const values = game().values;
    store().select(null);
    store().hint();
    expect(game().values).toBe(values);
    store().undo();
    expect(game().hintsLeft).toBe(0);
    expect(game().hintsUsed).toBe(HINTS.orta);
  });

  it('son hücreyi ipucuyla doldurmak oyunu kazandırır', () => {
    const last = fillAllButOne();
    store().select(last);
    store().hint();
    expect(game().status).toBe('won');
  });
});

describe('kalıcılık', () => {
  const saved = async () => {
    const raw = await AsyncStorage.getItem(KEYS.game);
    return raw ? (JSON.parse(raw) as GameState) : null;
  };

  it('değişiklikler 300 ms debounce ile kaydedilir', async () => {
    await jest.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS);
    const i = empties()[0];
    store().select(i);
    store().toggleNoteMode();
    store().input(4);
    store().input(6);
    expect((await saved())?.notes[i]).toBe(0);
    await jest.advanceTimersByTimeAsync(SAVE_DEBOUNCE_MS);
    expect((await saved())?.notes[i]).toBe((1 << 4) | (1 << 6));
  });

  it('flushSave beklemeden yazar; yeniden yükleme oyunu, notları ve süreyi geri getirir', async () => {
    const i = empties()[0];
    store().startClock();
    jest.advanceTimersByTime(12_000);
    store().select(i);
    store().toggleNoteMode();
    store().input(2);
    store().pause();
    await flushSave();
    const before = game();

    useGameStore.setState({ game: null, runningSince: null, paused: false, history: [] });
    await store().loadSaved();
    expect(game()).toEqual(before);
    expect(game().elapsedMs).toBe(12_000);
    expect(game().notes[i]).toBe(1 << 2);
    expect(store().paused).toBe(false);
    expect(store().history).toHaveLength(0);
  });

  it('biten oyun kayıttan silinir', async () => {
    await flushSave();
    expect(await saved()).not.toBeNull();
    const last = fillAllButOne();
    store().select(last);
    store().input(game().solution[last]);
    await flushSave();
    expect(await saved()).toBeNull();
  });

  it('bozuk kayıt yok sayılır', async () => {
    const g = game();
    expect(parseGame(g)).toEqual(g);
    expect(parseGame({ ...g, values: [1, 2, 3] })).toBeNull();
    expect(parseGame({ ...g, status: 'won' })).toBeNull();
    expect(parseGame(null)).toBeNull();

    await AsyncStorage.setItem(KEYS.game, '{bozuk');
    useGameStore.setState({ game: null });
    await store().loadSaved();
    expect(store().game).toBeNull();
  });
});
