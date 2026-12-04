import AsyncStorage from '@react-native-async-storage/async-storage';

import { decodeCode, encodeCode, seededPuzzle } from '../../src/engine';
import { KEYS, dailyKey } from '../../src/storage/persist';
import { openPuzzleCode } from '../../src/store/codeFlow';
import { resetDailyCache } from '../../src/store/dailyCache';
import {
  flushSave,
  parseGame,
  savedCode,
  savedNormal,
  savedWeekly,
  useGameStore,
  type GameState,
} from '../../src/store/gameStore';
import { resetPregen } from '../../src/store/pregen';
import { DEFAULT_SETTINGS, useSettingsStore } from '../../src/store/settingsStore';
import { emptyStats, useStatsStore } from '../../src/store/statsStore';
import { dailyPuzzle, dailySeed } from '../../src/utils/daily';
import { weeklyPuzzle, weeklySeed } from '../../src/utils/weekly';

const store = () => useGameStore.getState();
const game = (): GameState => store().game!;
const stats = () => useStatsStore.getState().stats;
const WEEK = '2026-W49';
const CODE = encodeCode({ version: 1, difficulty: 'kolay', seed: 777 });
const DATA = { version: 1, difficulty: 'kolay' as const, seed: 777 };
const RIVAL = { name: 'Çağrı', timeMs: 600_000, mistakes: 1, hints: 1 };

function solveCurrent() {
  for (const i of game().puzzle.flatMap((v, k) => (v === 0 ? [k] : []))) {
    store().select(i);
    store().input(game().solution[i]);
  }
}

function loseCurrent() {
  const i = game().puzzle.indexOf(0);
  store().select(i);
  for (let k = 1; k <= 3; k++) store().input(((game().solution[i] + k - 1) % 9) + 1);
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
  jest.useFakeTimers({ now: new Date(2026, 11, 4, 10, 0) });
  await AsyncStorage.clear();
  resetDailyCache();
  resetPregen();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, hydrated: true });
  useStatsStore.setState({ stats: emptyStats(), hydrated: true });
  reset();
});

afterEach(() => {
  reset();
  jest.useRealTimers();
});

describe('her oyunun bir kodu var (Faz 9.3)', () => {
  it('simetrik normal oyunun kodu tohumdan aynı bulmacayı üretir', () => {
    store().newGame('orta', 4242);
    const g = game();
    expect(g.seed).toBe(4242);
    const r = decodeCode(g.code!, 1);
    expect(r.ok && r.data).toEqual({ version: 1, difficulty: 'orta', seed: 4242 });
    expect(seededPuzzle('orta', 4242).puzzle).toEqual(g.puzzle);
  });

  it('simetri kapalıyken üretilen oyunun kodu yok', () => {
    useSettingsStore.setState({ symmetricPuzzles: false });
    store().newGame('orta', 4242);
    expect(game().code).toBeUndefined();
    expect(game().seed).toBeUndefined();
  });

  it('anlık üretim en yakın sonuca düştüyse kod verilmez (zor, tohum 1)', () => {
    store().newGame('zor', 1);
    expect(game().code).toBeUndefined();
  });

  it('günlük ve haftalık oyunların da kodu var', () => {
    store().startDaily('2026-12-04');
    expect(game().code).toBe(
      encodeCode({ version: 1, difficulty: 'orta', seed: dailySeed('2026-12-04') }),
    );
    expect(game().puzzle).toEqual(dailyPuzzle('2026-12-04').puzzle);
    store().startWeekly(WEEK);
    expect(game().code).toBe(encodeCode({ version: 1, difficulty: 'zor', seed: weeklySeed(WEEK) }));
  });

  it('kayıttaki tutarsız kod atılır, oyun kodsuz devam eder; kodlu oyunda kod şart', () => {
    store().newGame('kolay', 5);
    const g = game();
    expect(parseGame({ ...g, code: CODE })?.code).toBeUndefined(); // tohum 5 ≠ 777
    expect(parseGame({ ...g, code: 'bozuk' })).toMatchObject({ id: g.id });
    expect(parseGame({ ...g, mode: 'code', code: undefined, seed: undefined })).toBeNull();
    expect(parseGame({ ...g, mode: 'weekly', weekKey: '2026-W99' })).toBeNull();
  });
});

describe('kodla oynama (Faz 9.4)', () => {
  it('kodlu oyun ayrı yuvada açılır; süren normal oyun kenarda kalır, "Devam et" ona döner', () => {
    store().newGame('orta', 9);
    const normal = game();
    expect(store().startCode(DATA)).toBe(true);
    expect(game()).toMatchObject({ mode: 'code', code: CODE, seed: 777, difficulty: 'kolay' });
    expect(game().puzzle).toEqual(seededPuzzle('kolay', 777).puzzle);
    expect(savedNormal(store())).toBe(normal);
    store().resumeNormal();
    expect(game()).toBe(normal);
    expect(savedCode(store())?.code).toBe(CODE);
  });

  it('aynı kod tekrar açılınca kaldığı yerden devam eder; başka rakiple açılırsa yeni oyun', () => {
    store().startCode(DATA);
    const i = game().puzzle.indexOf(0);
    store().select(i);
    store().input(game().solution[i]);
    const progressed = game();
    store().newGame('kolay', 3);
    store().startCode(DATA);
    expect(game()).toBe(progressed);
    store().startCode(DATA, RIVAL);
    expect(game().id).not.toBe(progressed.id);
    expect(game().duel).toEqual(RIVAL);
  });

  it('daha yeni sürümün kodu açılmaz', () => {
    expect(store().startCode({ ...DATA, version: 2 })).toBe(false);
    expect(store().game).toBeNull();
  });

  it('openPuzzleCode: tolerant yazım çalışır, hatalı kod net mesajla reddedilir', async () => {
    const r = await openPuzzleCode(` ${CODE.replace(/-/g, '').toLowerCase()} `);
    expect(r).toEqual({ ok: true });
    expect(game().code).toBe(CODE);
    expect(await openPuzzleCode('ABC')).toEqual({
      ok: false,
      message: 'Kod geçersiz. 9 karakter olmalı, ör. K7M-2QX-4AB.',
    });
    const typo = CODE.slice(0, -1) + (CODE.endsWith('0') ? '1' : '0');
    expect(await openPuzzleCode(typo)).toEqual({
      ok: false,
      message: 'Kod hatalı yazılmış. Karakterleri kontrol et.',
    });
    expect(await openPuzzleCode(encodeCode({ ...DATA, version: 3 }))).toEqual({
      ok: false,
      message: 'Bu kod uygulamanın daha yeni bir sürümünden. Uygulamayı güncelle.',
    });
  });

  it('düellosuz kodlu oyun hiçbir istatistiğe girmez', () => {
    store().startCode(DATA);
    solveCurrent();
    expect(game().status).toBe('won');
    expect(stats()).toEqual(emptyStats());
  });
});

describe('düello (Faz 9.5, 9.7)', () => {
  it('kazanılan düello geçmişe işlenir; zorluk istatistiklerine girmez', () => {
    store().startCode(DATA, RIVAL);
    solveCurrent();
    expect(stats().kolay.played).toBe(0);
    expect(stats().duels).toMatchObject({ won: 1, lost: 0, drawn: 0 });
    expect(stats().duels.recent[0]).toMatchObject({
      code: CODE,
      opponent: 'Çağrı',
      outcome: 'kazandin', // rakip 1 ipucu kullanmış, ben 0
      won: true,
      them: { timeMs: 600_000, mistakes: 1, hints: 1 },
    });
  });

  it('hata sınırını aşan düelloyu kaybeder; tekrar deneme yeni kayıt olur, aynı oyun iki kez işlenmez', () => {
    store().startCode(DATA, { ...RIVAL, hints: 3 });
    loseCurrent();
    expect(game().status).toBe('lost');
    expect(stats().duels).toMatchObject({ won: 0, lost: 1 });
    useStatsStore.getState().recordDuel(game());
    expect(stats().duels.recent).toHaveLength(1);
    store().restartSame();
    expect(game().duel?.hints).toBe(3);
    solveCurrent();
    expect(stats().duels).toMatchObject({ won: 1, lost: 1 });
    expect(stats().duels.recent).toHaveLength(2);
  });
});

describe('haftalık turnuva (Faz 9.6)', () => {
  it('herkes için aynı zor bulmaca; denemeler sayılır, en iyi sonuç saklanır', () => {
    store().startWeekly(WEEK);
    expect(game()).toMatchObject({ mode: 'weekly', weekKey: WEEK, difficulty: 'zor' });
    expect(game().puzzle).toEqual(weeklyPuzzle(WEEK).puzzle);

    jest.setSystemTime(new Date(2026, 11, 4, 10, 0));
    store().startClock();
    jest.setSystemTime(new Date(2026, 11, 4, 10, 8));
    solveCurrent(); // 8 dakika
    expect(stats().weekly[0]).toMatchObject({ week: WEEK, attempts: 1 });
    expect(stats().weekly[0].best?.timeMs).toBe(8 * 60_000);
    expect(stats().zor.played).toBe(0);

    store().restartSame();
    loseCurrent(); // kaybedilen deneme en iyiyi bozmaz
    expect(stats().weekly[0]).toMatchObject({ attempts: 2 });
    expect(stats().weekly[0].best?.timeMs).toBe(8 * 60_000);

    store().restartSame();
    jest.setSystemTime(new Date(2026, 11, 4, 11, 0));
    store().startClock();
    jest.setSystemTime(new Date(2026, 11, 4, 11, 5));
    solveCurrent(); // 5 dakika: yeni en iyi
    expect(stats().weekly[0]).toMatchObject({ attempts: 3 });
    expect(stats().weekly[0].best?.timeMs).toBe(5 * 60_000);
  });

  it('hafta değişince yeni bulmaca gelir', () => {
    expect(weeklyPuzzle('2026-W50').puzzle).not.toEqual(weeklyPuzzle(WEEK).puzzle);
    store().startWeekly(WEEK);
    const first = game();
    store().startWeekly('2026-W50');
    expect(game().weekKey).toBe('2026-W50');
    expect(savedWeekly(store(), WEEK)).toBeNull(); // geçen haftanın yarım denemesi bırakılır
    expect(first.puzzle).not.toEqual(game().puzzle);
  });
});

describe('kayıt: her tür ayrı anahtarda (Faz 9.4)', () => {
  it('normal, günlük, kodlu ve haftalık oyun birlikte yazılır ve geri yüklenir', async () => {
    store().newGame('kolay', 5);
    const normalId = game().id;
    store().startDaily('2026-12-04');
    const dailyId = game().id;
    store().startCode(DATA, RIVAL);
    const codeId = game().id;
    store().startWeekly(WEEK);
    const weeklyId = game().id;
    await flushSave();
    const read = async (k: string) => JSON.parse((await AsyncStorage.getItem(k))!).id;
    expect(await read(KEYS.game)).toBe(normalId);
    expect(await read(dailyKey('2026-12-04'))).toBe(dailyId);
    expect(await read(KEYS.code)).toBe(codeId);
    expect(await read(KEYS.weekly)).toBe(weeklyId);

    reset();
    await store().loadSaved();
    expect(game().id).toBe(normalId);
    expect(
      store()
        .parked.map((g) => g.id)
        .sort(),
    ).toEqual([dailyId, codeId, weeklyId].sort());
    expect(savedCode(store())?.duel).toEqual(RIVAL);
  });

  it('biten kodlu oyunun kaydı silinir; geçen haftanın denemesi açılışta silinir', async () => {
    store().startCode(DATA);
    await flushSave();
    expect(await AsyncStorage.getItem(KEYS.code)).not.toBeNull();
    solveCurrent();
    await flushSave();
    expect(await AsyncStorage.getItem(KEYS.code)).toBeNull();

    store().startWeekly('2026-W48');
    await flushSave();
    reset();
    await store().loadSaved();
    expect(store().game).toBeNull();
    await Promise.resolve();
    expect(await AsyncStorage.getItem(KEYS.weekly)).toBeNull();
  });
});

// Bu dosya tahtayı elle sonuna kadar doldurup kazanmayı sınar; otomatik bitirme
// (__tests__/store/autoFinish.test.ts) burada kapalı. Üstteki beforeEach'lerden sonra çalışır.
beforeEach(() => {
  useSettingsStore.setState({ autoFinish: false });
});
