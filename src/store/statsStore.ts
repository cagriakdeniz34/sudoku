import { create } from 'zustand';

import type { Difficulty } from '../engine';
import { KEYS, loadJSON, saveJSON } from '../storage/persist';
import { parseDateKey, previousDateKey } from '../utils/daily';
import type { GameState } from './gameStore';

/** Bölüm 6 ve 12. */
export interface DifficultyStats {
  played: number;
  won: number;
  bestTimeMs: number | null;
  /** Kazanılan oyunların toplam süresi (ortalama için). */
  totalTimeMs: number;
  noMistakeWins: number;
  currentStreak: number;
  bestStreak: number;
}

export interface DailyStats {
  completedDates: string[];
  currentStreak: number;
  bestStreak: number;
}

export type Stats = Record<Difficulty, DifficultyStats> & { daily: DailyStats };

export const STAT_DIFFICULTIES: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];

const emptyDifficulty = (): DifficultyStats => ({
  played: 0,
  won: 0,
  bestTimeMs: null,
  totalTimeMs: 0,
  noMistakeWins: 0,
  currentStreak: 0,
  bestStreak: 0,
});

export const emptyStats = (): Stats => ({
  kolay: emptyDifficulty(),
  orta: emptyDifficulty(),
  zor: emptyDifficulty(),
  uzman: emptyDifficulty(),
  daily: { completedDates: [], currentStreak: 0, bestStreak: 0 },
});

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

/** Kayıtlı veriyi doğrular; bozuk alanlar sıfırdan başlar (uygulama çökmesin). */
export function parseStats(raw: unknown): Stats {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out = emptyStats();
  for (const d of STAT_DIFFICULTIES) {
    const s = o[d] && typeof o[d] === 'object' ? (o[d] as Record<string, unknown>) : {};
    const best = s.bestTimeMs;
    out[d] = {
      played: count(s.played),
      won: count(s.won),
      bestTimeMs: typeof best === 'number' && Number.isFinite(best) && best > 0 ? best : null,
      totalTimeMs: count(s.totalTimeMs),
      noMistakeWins: count(s.noMistakeWins),
      currentStreak: count(s.currentStreak),
      bestStreak: count(s.bestStreak),
    };
  }
  const daily = o.daily && typeof o.daily === 'object' ? (o.daily as Record<string, unknown>) : {};
  out.daily = {
    completedDates: Array.isArray(daily.completedDates)
      ? [
          ...new Set(
            daily.completedDates.filter(
              (x): x is string => typeof x === 'string' && parseDateKey(x) !== null,
            ),
          ),
        ]
          .sort()
          .slice(-MAX_DAILY_DATES)
      : [],
    currentStreak: count(daily.currentStreak),
    bestStreak: count(daily.bestStreak),
  };
  return out;
}

/** Kazanma oranı (0–100) veya oyun yoksa null. */
export const winRate = (s: DifficultyStats): number | null =>
  s.played ? Math.round((100 * s.won) / s.played) : null;

/** Ortalama süre = totalTimeMs / won (Bölüm 12). */
export const averageTime = (s: DifficultyStats): number | null =>
  s.won ? s.totalTimeMs / s.won : null;

export interface RecordResult {
  /** Bu kazanma yeni en iyi süre mi (önceden en az bir rekor varken). */
  newRecord: boolean;
}

/** completedDates listesinde tutulan en fazla gün (seri hesabına yeter; en iyi seri ayrıca saklanır). */
export const MAX_DAILY_DATES = 400;

/**
 * Saf hesap (Bölüm 13): günlük bulmacanın o gün tamamlandığını işler. Seri, art arda
 * tamamlanan günlerdir ve en son tamamlanan günde biten kesintisiz dizinin uzunluğudur.
 * Aynı gün ikinci kez çözmek bir şey değiştirmez.
 */
export function applyDaily(prev: DailyStats, dateKey: string): DailyStats {
  if (prev.completedDates.includes(dateKey)) return prev;
  const dates = [...prev.completedDates, dateKey].sort().slice(-MAX_DAILY_DATES);
  const set = new Set(dates);
  let run = 1;
  for (let d = dates[dates.length - 1]; set.has(previousDateKey(d)); d = previousDateKey(d)) run++;
  return {
    completedDates: dates,
    currentStreak: run,
    bestStreak: Math.max(prev.bestStreak, run),
  };
}

/** Bugün gösterilecek günlük seri: son tamamlama bugün veya dün değilse seri bozulmuştur. */
export function dailyStreakNow(daily: DailyStats, todayKey: string): number {
  const last = daily.completedDates[daily.completedDates.length - 1];
  if (!last) return 0;
  return last === todayKey || last === previousDateKey(todayKey) ? daily.currentStreak : 0;
}

/** Saf hesap: biten (kazanılan/kaybedilen) oyunu istatistiğe işler. */
export function applyResult(
  prev: DifficultyStats,
  game: GameState,
): {
  next: DifficultyStats;
  newRecord: boolean;
} {
  const next = { ...prev, played: prev.played + 1 };
  let newRecord = false;
  if (game.status === 'won') {
    next.won++;
    next.totalTimeMs += game.elapsedMs;
    if (game.mistakes === 0) next.noMistakeWins++;
    next.currentStreak++;
    next.bestStreak = Math.max(next.bestStreak, next.currentStreak);
    // Otomatik not kullanılmış oyun en iyi süre rekoruna girmez (Bölüm 12).
    if (!game.assisted && (next.bestTimeMs === null || game.elapsedMs < next.bestTimeMs)) {
      newRecord = next.bestTimeMs !== null;
      next.bestTimeMs = game.elapsedMs;
    }
  } else {
    next.currentStreak = 0;
  }
  return { next, newRecord };
}

interface StatsStore {
  stats: Stats;
  hydrated: boolean;
  load(): Promise<void>;
  /** Kazanılan/kaybedilen oyunu kaydeder. */
  record(game: GameState): RecordResult;
  /** Kazanılan günlük bulmacayı kaydeder (zorluk istatistiklerine girmez). */
  recordDaily(game: GameState): void;
  reset(): void;
}

export const useStatsStore = create<StatsStore>()((set, get) => {
  const persist = () => void saveJSON(KEYS.stats, get().stats);

  const write = (game: GameState): RecordResult => {
    const { stats } = get();
    const { next, newRecord } = applyResult(stats[game.difficulty], game);
    set({ stats: { ...stats, [game.difficulty]: next } });
    persist();
    return { newRecord };
  };

  return {
    stats: emptyStats(),
    hydrated: false,

    async load() {
      // Açılışta, splash kapanmadan (oyun oynanmadan) yüklenir; bu yüzden üzerine yazmak güvenli.
      set({ stats: parseStats(await loadJSON(KEYS.stats)), hydrated: true });
    },

    record(game) {
      if (game.status === 'playing') return { newRecord: false };
      return write(game);
    },

    recordDaily(game) {
      if (game.mode !== 'daily' || game.status !== 'won' || !game.dailyDate) return;
      const { stats } = get();
      const daily = applyDaily(stats.daily, game.dailyDate);
      if (daily === stats.daily) return;
      set({ stats: { ...stats, daily } });
      persist();
    },

    reset() {
      set({ stats: emptyStats() });
      persist();
    },
  };
});
