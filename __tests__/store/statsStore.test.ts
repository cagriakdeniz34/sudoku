import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEYS } from '../../src/storage/persist';
import { useGameStore, type GameState } from '../../src/store/gameStore';
import { DEFAULT_SETTINGS, useSettingsStore } from '../../src/store/settingsStore';
import {
  applyResult,
  averageTime,
  emptyStats,
  parseStats,
  useStatsStore,
  winRate,
} from '../../src/store/statsStore';

const store = () => useGameStore.getState();
const stats = () => useStatsStore.getState().stats;
const game = (): GameState => store().game!;
const flush = () => new Promise((r) => setTimeout(r, 0));

/** Oyunu baştan sona doğru doldurarak kazanır. */
function winCurrent() {
  for (const i of game().puzzle.flatMap((v, k) => (v === 0 ? [k] : []))) {
    store().select(i);
    store().input(game().solution[i]);
  }
}

/** Aynı hücreye farklı yanlış rakamlar girerek kaybeder. */
function loseCurrent() {
  const i = game().puzzle.indexOf(0);
  store().select(i);
  for (let k = 1; k <= 3; k++) store().input(((game().solution[i] + k - 1) % 9) + 1);
}

const fake = (over: Partial<GameState>): GameState =>
  ({
    difficulty: 'orta',
    status: 'won',
    elapsedMs: 100_000,
    mistakes: 0,
    assisted: false,
    ...over,
  }) as GameState;

beforeEach(async () => {
  await AsyncStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: true });
  useStatsStore.setState({ stats: emptyStats(), hydrated: true });
  useGameStore.setState({ game: null, runningSince: null, paused: false, history: [] });
});

describe('applyResult (Bölüm 12)', () => {
  it('kazanma: oynanan, kazanılan, süre, hatasız, seri', () => {
    let s = emptyStats().orta;
    s = applyResult(s, fake({ elapsedMs: 120_000 })).next;
    s = applyResult(s, fake({ elapsedMs: 80_000, mistakes: 2 })).next;
    expect(s).toMatchObject({
      played: 2,
      won: 2,
      bestTimeMs: 80_000,
      totalTimeMs: 200_000,
      noMistakeWins: 1,
      currentStreak: 2,
      bestStreak: 2,
    });
    expect(averageTime(s)).toBe(100_000);
    expect(winRate(s)).toBe(100);
  });

  it('kayıp seriyi sıfırlar, en iyi seri korunur', () => {
    let s = emptyStats().orta;
    for (let k = 0; k < 3; k++) s = applyResult(s, fake({})).next;
    s = applyResult(s, fake({ status: 'lost' })).next;
    s = applyResult(s, fake({})).next;
    expect(s.currentStreak).toBe(1);
    expect(s.bestStreak).toBe(3);
    expect(winRate(s)).toBe(80);
  });

  it('yardımlı oyun oynanan/kazanılan sayılır ama en iyi süreye girmez', () => {
    let s = emptyStats().orta;
    s = applyResult(s, fake({ elapsedMs: 300_000 })).next;
    const r = applyResult(s, fake({ elapsedMs: 10_000, assisted: true }));
    expect(r.newRecord).toBe(false);
    expect(r.next.bestTimeMs).toBe(300_000);
    expect(r.next.won).toBe(2);
  });

  it('yeni rekor: önceki en iyi süre kırılınca (ilk kazanma rekor rozeti vermez)', () => {
    let r = applyResult(emptyStats().orta, fake({ elapsedMs: 200_000 }));
    expect(r.newRecord).toBe(false);
    r = applyResult(r.next, fake({ elapsedMs: 250_000 }));
    expect(r.newRecord).toBe(false);
    r = applyResult(r.next, fake({ elapsedMs: 150_000 }));
    expect(r.newRecord).toBe(true);
  });

  it('boş istatistikte oran ve ortalama yok', () => {
    expect(winRate(emptyStats().kolay)).toBeNull();
    expect(averageTime(emptyStats().kolay)).toBeNull();
  });
});

describe('oyunla bağlantı', () => {
  it('kazanma ve kaybetme istatistiğe işlenir; ikinci kayıt olmaz', () => {
    store().newGame('kolay', 11);
    winCurrent();
    expect(game().status).toBe('won');
    store().undo(); // biten oyunda etkisiz; yeniden kayıt yapmamalı
    expect(stats().kolay).toMatchObject({ played: 1, won: 1, currentStreak: 1 });

    store().newGame('kolay', 12);
    loseCurrent();
    expect(game().status).toBe('lost');
    expect(stats().kolay).toMatchObject({ played: 2, won: 1, currentStreak: 0, bestStreak: 1 });
  });

  it('daha hızlı kazanma yeni rekor rozetini açar', () => {
    useStatsStore.setState({
      stats: { ...emptyStats(), kolay: { ...emptyStats().kolay, bestTimeMs: 10 ** 9, won: 1 } },
    });
    store().newGame('kolay', 13);
    winCurrent();
    expect(store().newRecord).toBe(true);
    store().newGame('kolay', 14);
    expect(store().newRecord).toBe(false);
  });

  it('yarım bırakılan oyun istatistiğe işlenmez: kayıp sayılmaz, seriyi bozmaz', () => {
    store().newGame('zor', 21);
    winCurrent();
    expect(stats().zor).toMatchObject({ played: 1, won: 1, currentStreak: 1 });

    // Hamle yapılmış (rakam, not, hata, ipucu) oyun yenisiyle değişir.
    store().newGame('zor', 22);
    const i = game().puzzle.indexOf(0);
    store().select(i);
    store().input(game().solution[i]);
    store().toggleNoteMode();
    store().select(game().puzzle.indexOf(0, i + 1));
    store().input(5);
    store().hint();
    store().hint();
    expect(game().hintsUsed).toBe(1);
    const before = stats();
    store().newGame('zor', 23);
    expect(stats()).toBe(before);
    expect(stats().zor).toMatchObject({ played: 1, won: 1, currentStreak: 1 });
  });
});

describe('kalıcılık ve sıfırlama', () => {
  it('kaydedilir, yeniden yüklenir; bozuk veri çökertmez', async () => {
    store().newGame('kolay', 31);
    winCurrent();
    await flush();
    const saved = JSON.parse((await AsyncStorage.getItem(KEYS.stats))!);
    expect(saved.kolay.won).toBe(1);

    useStatsStore.setState({ stats: emptyStats(), hydrated: false });
    await useStatsStore.getState().load();
    expect(stats().kolay.won).toBe(1);

    await AsyncStorage.setItem(KEYS.stats, '{bozuk');
    await useStatsStore.getState().load();
    expect(stats()).toEqual(emptyStats());
    expect(parseStats({ kolay: { played: -3, bestTimeMs: 'x' } }).kolay).toEqual(
      emptyStats().kolay,
    );
  });

  it('sıfırla tüm istatistikleri temizler', async () => {
    store().newGame('kolay', 41);
    winCurrent();
    useStatsStore.getState().reset();
    await flush();
    expect(stats()).toEqual(emptyStats());
    expect(JSON.parse((await AsyncStorage.getItem(KEYS.stats))!)).toEqual(emptyStats());
  });
});

describe('düello ve haftalık kayıtlarının doğrulanması (Faz 9.7)', () => {
  const duel = {
    id: 'a',
    code: 'K7M-2QX-4AB',
    difficulty: 'zor',
    opponent: 'Çağrı',
    me: { timeMs: 1000, mistakes: 0, hints: 0 },
    them: { timeMs: 2000, mistakes: 1, hints: 0 },
    won: true,
    outcome: 'kazandin',
    at: 1,
  };

  it('geçerli kayıtlar korunur, bozuklar atılır, haftalar tekilleşip yeniden eskiye sıralanır', () => {
    const parsed = parseStats({
      duels: {
        recent: [duel, { ...duel, id: 5 }, { ...duel, outcome: 'belki' }, null],
        won: 3,
        lost: -1,
        drawn: 'x',
      },
      weekly: [
        { week: '2026-W48', attempts: 2, best: null },
        { week: '2026-W49', attempts: 1, best: { timeMs: 5, mistakes: 0, hints: 0 } },
        { week: '2026-W49', attempts: 9, best: null },
        { week: 'bozuk', attempts: 1 },
      ],
    });
    expect(parsed.duels).toEqual({ recent: [duel], won: 3, lost: 0, drawn: 0 });
    expect(parsed.weekly.map((w) => [w.week, w.attempts])).toEqual([
      ['2026-W49', 1],
      ['2026-W48', 2],
    ]);
  });

  it('düello geçmişi en fazla 30 kayıt tutar; sayaçlar devam eder', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ ...duel, id: String(i) }));
    const parsed = parseStats({ duels: { recent: many, won: 40, lost: 0, drawn: 0 } });
    expect(parsed.duels.recent).toHaveLength(30);
    expect(parsed.duels.won).toBe(40);
  });
});

// Bu dosya tahtayı elle sonuna kadar doldurup kazanmayı sınar; otomatik bitirme
// (__tests__/store/autoFinish.test.ts) burada kapalı. Üstteki beforeEach'lerden sonra çalışır.
beforeEach(() => {
  useSettingsStore.setState({ autoFinish: false });
});
