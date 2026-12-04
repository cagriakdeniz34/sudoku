import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  AUTO_FILL_STEP_MS,
  autoFinishCells,
  liveElapsed,
  useGameStore,
  type GameState,
} from '../../src/store/gameStore';
import { DEFAULT_SETTINGS, useSettingsStore } from '../../src/store/settingsStore';
import { applyGame } from '../../src/store/skillStore';
import { emptyStats, useStatsStore } from '../../src/store/statsStore';
import { analysisFor, replayGame } from '../../src/utils/gameReplay';
import { setReduceMotionForTests } from '../../src/utils/motion';

const store = () => useGameStore.getState();
const game = (): GameState => store().game!;
const empties = () => game().values.flatMap((v, i) => (v === 0 ? [i] : []));
const wrongDigit = (i: number) => (game().solution[i] % 9) + 1;
const T0 = new Date('2026-12-04T10:00:00Z').getTime();

/** Boş hücreleri `left` tane kalana kadar doğru doldurur (sıradan, ilk hücrelerden). */
function fillUntil(left: number) {
  const list = empties();
  for (const i of list.slice(0, list.length - left)) {
    store().select(i);
    store().input(game().solution[i]);
  }
}

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  await AsyncStorage.clear();
  setReduceMotionForTests(false);
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: true });
  useStatsStore.setState({ stats: emptyStats(), hydrated: true });
  useGameStore.setState({ game: null, parked: [], runningSince: null, paused: false, history: [] });
  store().newGame('orta', 777);
  store().startClock();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('otomatik bitirme koşulu', () => {
  it('9 veya daha az boş ve yanlış yokken hücreler satır satır', () => {
    const g = game();
    expect(autoFinishCells(g)).toBeNull(); // çok boş var
    const values = g.solution.slice();
    for (const i of [80, 3, 40]) values[i] = 0;
    expect(autoFinishCells({ ...g, values })).toEqual([3, 40, 80]);
    values[10] = wrongDigit(10);
    expect(autoFinishCells({ ...g, values })).toBeNull();
    const nine = g.solution.slice();
    for (let i = 0; i < 9; i++) nine[i * 9] = 0;
    expect(autoFinishCells({ ...g, values: nine })).toHaveLength(9);
    nine[1] = 0;
    expect(autoFinishCells({ ...g, values: nine })).toBeNull();
    expect(autoFinishCells({ ...g, values: g.solution.slice() })).toBeNull();
  });
});

describe('otomatik bitirme akışı', () => {
  it('başlar, süreyi durdurur, 80 ms arayla satır satır doldurur ve oyunu kazandırır', () => {
    fillUntil(10);
    expect(store().finishing).toBe(false);
    jest.advanceTimersByTime(30_000);
    const rest = empties();
    store().select(rest[0]);
    store().input(game().solution[rest[0]]); // 9 boş kaldı
    expect(store().finishing).toBe(true);
    expect(store().runningSince).toBeNull();
    const frozen = game().elapsedMs;
    expect(frozen).toBe(30_000);
    expect(store().notice?.text).toMatch(/dolduruluyor/);

    const order = rest.slice(1);
    for (let k = 0; k < order.length; k++) {
      jest.advanceTimersByTime(AUTO_FILL_STEP_MS - 1);
      expect(game().values[order[k]]).toBe(0);
      jest.advanceTimersByTime(1);
      expect(game().values[order[k]]).toBe(game().solution[order[k]]);
      if (k + 1 < order.length) expect(game().values[order[k + 1]]).toBe(0);
    }
    const g = game();
    expect(g.status).toBe('won');
    expect(store().finishing).toBe(false);
    expect(g.elapsedMs).toBe(frozen);
    expect(liveElapsed(store())).toBe(frozen);
    expect(g.mistakes).toBe(0);
    expect(g.hintsUsed).toBe(0);
    expect(g.assisted).toBe(false);
    const oto = g.moves.filter((m) => m.kind === 'oto');
    expect(oto.map((m) => m.cell)).toEqual(order);
    expect(oto.every((m) => m.t === frozen && m.correct)).toBe(true);
    // İstatistik ve rekor normal işlenir.
    expect(useStatsStore.getState().stats.orta.won).toBe(1);
    expect(useStatsStore.getState().stats.orta.bestTimeMs).toBe(frozen);
  });

  it('dolum sırasında tahtaya ve tuşlara dokunmak etkisiz', () => {
    fillUntil(9);
    expect(store().finishing).toBe(true);
    const before = game();
    const sel = store().selected;
    const cell = empties()[0];
    store().select(cell);
    store().moveSelection('up');
    store().tapCell(cell);
    store().input(wrongDigit(cell));
    store().erase();
    store().undo();
    store().hint();
    store().pause();
    expect(game()).toBe(before);
    expect(store().selected).toBe(sel);
    expect(store().paused).toBe(false);
    store().startClock();
    expect(store().runningSince).toBeNull();
  });

  it('yanlış rakam varken bekler; yanlış silinince başlar ("Hataları göster" kapalıyken de)', () => {
    useSettingsStore.setState({ showMistakes: false });
    fillUntil(10);
    const [w, ...others] = empties();
    store().select(w);
    store().input(wrongDigit(w));
    store().select(others[0]);
    store().input(game().solution[others[0]]); // 8 boş + 1 yanlış
    expect(store().finishing).toBe(false);
    store().select(w);
    store().erase();
    expect(store().finishing).toBe(true);
    jest.advanceTimersByTime(AUTO_FILL_STEP_MS * 9);
    expect(game().status).toBe('won');
    expect(game().mistakes).toBe(1); // oyuncunun hatası durur, dolum ek hata saymaz
  });

  it('son yanlışı geri almak da başlatır', () => {
    useSettingsStore.setState({ autoFinish: false });
    fillUntil(9);
    const w = empties()[0];
    store().select(w);
    store().input(wrongDigit(w)); // 8 boş + 1 yanlış
    useSettingsStore.setState({ autoFinish: true });
    store().select(empties()[0]);
    store().erase(); // boş hücrede silgi: değişiklik yok, başlamaz
    expect(store().finishing).toBe(false);
    store().undo(); // yanlış geri alındı: 9 boş, yanlış yok
    expect(game().values[w]).toBe(0);
    expect(store().finishing).toBe(true);
    jest.advanceTimersByTime(AUTO_FILL_STEP_MS * 9);
    expect(game().status).toBe('won');
  });

  it('ayar kapalıyken çalışmaz', () => {
    useSettingsStore.setState({ autoFinish: false });
    fillUntil(3);
    expect(store().finishing).toBe(false);
    jest.advanceTimersByTime(5_000);
    expect(empties()).toHaveLength(3);
  });

  it('hareketi azalt açıksa anında doldurur', () => {
    setReduceMotionForTests(true);
    fillUntil(9);
    expect(game().status).toBe('won');
    expect(store().finishing).toBe(false);
    expect(game().moves.filter((m) => m.kind === 'oto')).toHaveLength(9);
  });

  it('günlük, haftalık ve düello oyunlarında da çalışır', () => {
    store().startDaily('2026-12-04');
    store().startClock();
    fillUntil(9);
    expect(store().finishing).toBe(true);
    jest.advanceTimersByTime(AUTO_FILL_STEP_MS * 9);
    expect(game().status).toBe('won');
    expect(useStatsStore.getState().stats.daily.completedDates).toContain('2026-12-04');
  });

  it('dolum sırasında yeni oyun açılırsa dolum durur', () => {
    fillUntil(9);
    const old = game().id;
    store().newGame('kolay', 5);
    jest.advanceTimersByTime(AUTO_FILL_STEP_MS * 20);
    expect(game().id).not.toBe(old);
    expect(store().finishing).toBe(false);
    expect(game().moves).toHaveLength(0);
  });

  it('yarıda kalan dolum oyun yeniden açılınca tamamlanır', () => {
    fillUntil(9);
    jest.advanceTimersByTime(AUTO_FILL_STEP_MS * 3);
    const saved = JSON.parse(JSON.stringify(game())) as GameState;
    useGameStore.setState({ game: null, finishing: false });
    jest.advanceTimersByTime(AUTO_FILL_STEP_MS * 20); // eski zamanlayıcı bir şey yapmamalı
    useGameStore.setState({ game: saved, runningSince: null, paused: false, finishing: false });
    store().startClock();
    expect(store().finishing).toBe(true);
    jest.advanceTimersByTime(AUTO_FILL_STEP_MS * 6);
    expect(game().status).toBe('won');
  });
});

describe('analiz ve yetenek profili', () => {
  it('otomatik dolan hücreler grafikte var, profilde oyuncunun çözdüğü sayılmaz', () => {
    setReduceMotionForTests(true);
    fillUntil(9);
    const g = game();
    const replay = replayGame(g);
    expect(replay.series.at(-1)!.count).toBe(replay.empties);
    const auto = replay.cells.filter((c) => c.auto).length;
    expect(auto).toBe(9);
    const skills = applyGame({}, g, analysisFor(g.puzzle));
    const seen = Object.values(skills).reduce((n, s) => n + s!.gorulen, 0);
    expect(seen).toBe(replay.empties - 9);
  });
});
