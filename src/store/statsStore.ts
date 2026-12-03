import { create } from 'zustand';

import type { Difficulty } from '../engine';
import { KEYS, loadJSON, saveJSON } from '../storage/persist';
import { parseDateKey, previousDateKey } from '../utils/daily';
import {
  betterResult,
  compareDuel,
  sanitizeName,
  type DuelOutcome,
  type DuelResult,
} from '../utils/duel';
import { isWeekKey } from '../utils/weekly';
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

/** Faz 9.7 — bir düello sonucu. */
export interface DuelRecord {
  /** Oyunun kimliği (aynı oyun iki kez işlenmez). */
  id: string;
  code: string;
  difficulty: Difficulty;
  opponent: string | null;
  /** Rakibin sonucu. */
  them: DuelResult;
  /** Benim sonucum; hata sınırını aşıp kaybettiysem süre o ana kadarki süredir. */
  me: DuelResult;
  won: boolean;
  outcome: DuelOutcome;
  /** Bitiş anı (epoch ms). */
  at: number;
}

export interface DuelStats {
  /** Son düellolar, yeniden eskiye (en fazla MAX_DUELS). */
  recent: DuelRecord[];
  won: number;
  lost: number;
  drawn: number;
}

/** Faz 9.6 — bir haftanın turnuva sonucu. */
export interface WeeklyRecord {
  week: string;
  attempts: number;
  /** En iyi kazanılan deneme (yoksa null). */
  best: DuelResult | null;
}

export type Stats = Record<Difficulty, DifficultyStats> & {
  daily: DailyStats;
  duels: DuelStats;
  /** Haftalar, yeniden eskiye (en fazla MAX_WEEKS). */
  weekly: WeeklyRecord[];
};

export const MAX_DUELS = 30;
export const MAX_WEEKS = 52;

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
  duels: { recent: [], won: 0, lost: 0, drawn: 0 },
  weekly: [],
});

const isDifficulty = (v: unknown): v is Difficulty =>
  typeof v === 'string' && (STAT_DIFFICULTIES as string[]).includes(v);

function parseResult(raw: unknown): DuelResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const ok = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!ok(r.timeMs) || !ok(r.mistakes) || !ok(r.hints)) return null;
  return { timeMs: r.timeMs as number, mistakes: r.mistakes as number, hints: r.hints as number };
}

const OUTCOMES: DuelOutcome[] = ['kazandin', 'kaybettin', 'berabere'];

function parseDuel(raw: unknown): DuelRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const me = parseResult(r.me);
  const them = parseResult(r.them);
  if (
    typeof r.id !== 'string' ||
    typeof r.code !== 'string' ||
    !isDifficulty(r.difficulty) ||
    !me ||
    !them ||
    typeof r.won !== 'boolean' ||
    !OUTCOMES.includes(r.outcome as DuelOutcome) ||
    typeof r.at !== 'number'
  ) {
    return null;
  }
  return {
    id: r.id,
    code: r.code,
    difficulty: r.difficulty,
    opponent: sanitizeName(r.opponent),
    me,
    them,
    won: r.won,
    outcome: r.outcome as DuelOutcome,
    at: r.at,
  };
}

function parseWeekly(raw: unknown): WeeklyRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isWeekKey(r.week)) return null;
  return { week: r.week, attempts: count(r.attempts), best: parseResult(r.best) };
}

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
  const duels = o.duels && typeof o.duels === 'object' ? (o.duels as Record<string, unknown>) : {};
  out.duels = {
    recent: Array.isArray(duels.recent)
      ? duels.recent
          .map(parseDuel)
          .filter((d): d is DuelRecord => d !== null)
          .slice(0, MAX_DUELS)
      : [],
    won: count(duels.won),
    lost: count(duels.lost),
    drawn: count(duels.drawn),
  };
  const seen = new Set<string>();
  out.weekly = (Array.isArray(o.weekly) ? o.weekly : [])
    .map(parseWeekly)
    .filter((w): w is WeeklyRecord => w !== null && !seen.has(w.week) && !!seen.add(w.week))
    .sort((a, b) => (a.week < b.week ? 1 : -1))
    .slice(0, MAX_WEEKS);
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

const resultOf = (g: GameState): DuelResult => ({
  timeMs: g.elapsedMs,
  mistakes: g.mistakes,
  hints: g.hintsUsed,
});

/** Saf hesap (Faz 9.7): biten düello oyununu geçmişe işler. Aynı oyun ikinci kez işlenmez. */
export function applyDuel(prev: DuelStats, game: GameState, now: number): DuelStats {
  if (!game.duel || !game.code || game.status === 'playing') return prev;
  if (prev.recent.some((d) => d.id === game.id)) return prev;
  const me = resultOf(game);
  const won = game.status === 'won';
  const outcome = compareDuel({ ...me, won }, game.duel);
  const record: DuelRecord = {
    id: game.id,
    code: game.code,
    difficulty: game.difficulty,
    opponent: game.duel.name,
    them: {
      timeMs: game.duel.timeMs,
      mistakes: game.duel.mistakes,
      hints: game.duel.hints,
    },
    me,
    won,
    outcome,
    at: now,
  };
  return {
    recent: [record, ...prev.recent].slice(0, MAX_DUELS),
    won: prev.won + (outcome === 'kazandin' ? 1 : 0),
    lost: prev.lost + (outcome === 'kaybettin' ? 1 : 0),
    drawn: prev.drawn + (outcome === 'berabere' ? 1 : 0),
  };
}

/**
 * Saf hesap (Faz 9.6): haftalık denemeyi işler. Her deneme sayılır; kazanılan deneme öncekinden
 * iyiyse (az ipucu, sonra kısa süre) en iyi sonuç olur.
 */
export function applyWeekly(prev: WeeklyRecord[], game: GameState): WeeklyRecord[] {
  if (game.mode !== 'weekly' || !game.weekKey || game.status === 'playing') return prev;
  const old = prev.find((w) => w.week === game.weekKey);
  const result = resultOf(game);
  let best = old?.best ?? null;
  if (game.status === 'won' && (!best || betterResult(result, best))) best = result;
  const next: WeeklyRecord = { week: game.weekKey, attempts: (old?.attempts ?? 0) + 1, best };
  return [next, ...prev.filter((w) => w.week !== game.weekKey)]
    .sort((a, b) => (a.week < b.week ? 1 : -1))
    .slice(0, MAX_WEEKS);
}

/** O haftanın kaydı (yoksa null). */
export const weeklyFor = (stats: Stats, week: string): WeeklyRecord | null =>
  stats.weekly.find((w) => w.week === week) ?? null;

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
  /** Biten düelloyu geçmişe işler (zorluk istatistiklerine girmez). */
  recordDuel(game: GameState): void;
  /** Biten haftalık denemeyi işler (zorluk istatistiklerine girmez). */
  recordWeekly(game: GameState): void;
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

    recordDuel(game) {
      const { stats } = get();
      const duels = applyDuel(stats.duels, game, Date.now());
      if (duels === stats.duels) return;
      set({ stats: { ...stats, duels } });
      persist();
    },

    recordWeekly(game) {
      const { stats } = get();
      const weekly = applyWeekly(stats.weekly, game);
      if (weekly === stats.weekly) return;
      set({ stats: { ...stats, weekly } });
      persist();
    },

    reset() {
      set({ stats: emptyStats() });
      persist();
    },
  };
});
