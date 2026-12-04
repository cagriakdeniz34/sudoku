import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS, dailyKey } from '../../src/storage/persist';
import { resetDailyCache } from '../../src/store/dailyCache';
import {
  HINTS,
  flushSave,
  savedDaily,
  savedNormal,
  useGameStore,
  type GameState,
} from '../../src/store/gameStore';
import { DEFAULT_SETTINGS, useSettingsStore } from '../../src/store/settingsStore';
import { emptyStats, useStatsStore } from '../../src/store/statsStore';
import { dailyPuzzle, localDateKey } from '../../src/utils/daily';

const store = () => useGameStore.getState();
const game = (): GameState => store().game!;
const stats = () => useStatsStore.getState().stats;
const TODAY = '2026-12-03'; // perşembe → zor

function solveCurrent() {
  for (const i of game().puzzle.flatMap((v, k) => (v === 0 ? [k] : []))) {
    store().select(i);
    store().input(game().solution[i]);
  }
}

const reset = () =>
  useGameStore.setState({
    game: null,
    parked: [],
    runningSince: null,
    paused: false,
    history: [],
    hintInfo: null,
  });

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 3, 10, 0) });
  await AsyncStorage.clear();
  resetDailyCache();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: true });
  useStatsStore.setState({ stats: emptyStats(), hydrated: true });
  reset();
});

afterEach(() => {
  reset();
  jest.useRealTimers();
});

describe('günlük oyun akışı', () => {
  it('günün bulmacası, günün zorluğu ve hakları; simetri ayarı etkilemez', () => {
    useSettingsStore.setState({ symmetricPuzzles: false });
    store().startDaily(TODAY);
    expect(game()).toMatchObject({ mode: 'daily', dailyDate: TODAY, difficulty: 'zor' });
    expect(game().puzzle).toEqual(dailyPuzzle(TODAY).puzzle);
    expect(game().hintsLeft).toBe(HINTS.zor);
  });

  it('süren normal oyun kenara alınır; "Devam et" ona döner, günlük oyun kenarda bekler', () => {
    store().newGame('kolay', 5);
    const normal = game();
    store().select(normal.puzzle.indexOf(0));
    store().input(normal.solution[normal.puzzle.indexOf(0)]);
    const progressed = game();

    store().startDaily(TODAY);
    expect(game().mode).toBe('daily');
    expect(store().parked).toEqual([progressed]);
    expect(savedNormal(store())).toBe(progressed);

    const i = game().puzzle.indexOf(0);
    store().select(i);
    store().input(game().solution[i]);
    const daily = game();

    store().resumeNormal();
    expect(game()).toBe(progressed);
    expect(store().parked).toEqual([daily]);
    expect(savedDaily(store(), TODAY)).toBe(daily);

    // Günlük bulmacaya geri dönülünce kaldığı yerden devam eder.
    store().startDaily(TODAY);
    expect(game()).toBe(daily);
    expect(store().parked).toEqual([progressed]);
  });

  it('yeni normal oyun eski normal oyunun yerini alır ama süren günlük oyun korunur', () => {
    store().startDaily(TODAY);
    const daily = game();
    store().newGame('orta', 9);
    expect(game().mode).toBe('normal');
    expect(store().parked).toEqual([daily]);
    store().newGame('kolay', 10);
    expect(store().parked).toEqual([daily]);
  });

  it('başka günün yarım günlük oyunu yeni güne geçince bırakılır', () => {
    store().startDaily('2026-12-02');
    store().startDaily(TODAY);
    expect(game().dailyDate).toBe(TODAY);
    expect(store().parked).toEqual([]);
  });

  it('kazanılan günlük oyun günlük seriye işlenir, zorluk istatistiklerine girmez', () => {
    useStatsStore.setState({
      stats: {
        ...emptyStats(),
        daily: { completedDates: ['2026-12-02'], currentStreak: 1, bestStreak: 1 },
      },
    });
    store().startDaily(TODAY);
    solveCurrent();
    expect(game().status).toBe('won');
    expect(stats().daily).toMatchObject({ currentStreak: 2, bestStreak: 2 });
    expect(stats().daily.completedDates).toContain(TODAY);
    expect(stats().zor.played).toBe(0);
    expect(store().newRecord).toBe(false);
  });

  it('kaybedilen günlük oyun seriyi değiştirmez; tekrar denenebilir', () => {
    store().startDaily(TODAY);
    const i = game().puzzle.indexOf(0);
    store().select(i);
    for (let k = 1; k <= 3; k++) store().input(((game().solution[i] + k - 1) % 9) + 1);
    expect(game().status).toBe('lost');
    expect(stats().daily.completedDates).toEqual([]);
    store().restartSame();
    expect(game()).toMatchObject({ mode: 'daily', dailyDate: TODAY, status: 'playing' });
  });
});

describe('günlük oyun kaydı (ayrı anahtar)', () => {
  it('normal ve günlük oyun ayrı anahtarlara yazılır ve birlikte geri yüklenir', async () => {
    jest.setSystemTime(new Date(2026, 11, 3, 10, 0));
    const today = localDateKey();
    store().newGame('kolay', 5);
    const normalId = game().id;
    store().startDaily(today);
    const dailyId = game().id;
    await flushSave();
    expect(JSON.parse((await AsyncStorage.getItem(KEYS.game))!).id).toBe(normalId);
    expect(JSON.parse((await AsyncStorage.getItem(dailyKey(today)))!).id).toBe(dailyId);

    reset();
    await store().loadSaved();
    expect(game().id).toBe(normalId); // açılışta normal oyun önde
    expect(store().parked.map((g) => g.id)).toEqual([dailyId]);
  });

  it('biten günlük oyunun kaydı silinir; normal oyun kaydı kalır', async () => {
    store().newGame('kolay', 5);
    store().startDaily(TODAY);
    await flushSave();
    expect(await AsyncStorage.getItem(dailyKey(TODAY))).not.toBeNull();
    solveCurrent();
    await flushSave();
    expect(await AsyncStorage.getItem(dailyKey(TODAY))).toBeNull();
    expect(await AsyncStorage.getItem(KEYS.game)).not.toBeNull();
  });

  it('yalnızca günlük oyun varsa o açılır; eski günlerin kayıtları silinir', async () => {
    store().startDaily(TODAY);
    const id = game().id;
    await flushSave();
    await AsyncStorage.setItem(dailyKey('2026-11-20'), JSON.stringify(game()));
    reset();
    await store().loadSaved();
    expect(game().id).toBe(id);
    expect(store().parked).toEqual([]);
    await Promise.resolve();
    expect(await AsyncStorage.getItem(dailyKey('2026-11-20'))).toBeNull();
  });

  it('dünün günlük kaydı bugün açılmaz', async () => {
    store().startDaily('2026-12-02');
    await flushSave();
    reset();
    await store().loadSaved();
    expect(store().game).toBeNull();
  });
});

// Bu dosya tahtayı elle sonuna kadar doldurup kazanmayı sınar; otomatik bitirme
// (__tests__/store/autoFinish.test.ts) burada kapalı. Üstteki beforeEach'lerden sonra çalışır.
beforeEach(() => {
  useSettingsStore.setState({ autoFinish: false });
});
