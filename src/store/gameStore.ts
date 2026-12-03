import { create } from 'zustand';

import {
  C,
  PEERS,
  R,
  generate,
  mulberry32,
  nextPlacement,
  type Difficulty,
  type Rng,
} from '../engine';
import {
  KEYS,
  dailyKey,
  isDailyKey,
  listKeys,
  loadJSON,
  removeKey,
  saveJSON,
} from '../storage/persist';
import { localDateKey, parseDateKey } from '../utils/daily';
import { describeHint, type HintInfo } from '../utils/hintText';
import { takeDaily } from './dailyCache';
import { takePuzzle } from './pregen';
import { DEFAULT_SETTINGS, effectiveMistakeLimit, useSettingsStore } from './settingsStore';
import { useStatsStore } from './statsStore';

export type CellIndex = number; // 0..80

export interface GameState {
  id: string;
  mode: 'normal' | 'daily';
  dailyDate?: string;
  difficulty: Difficulty;
  puzzle: number[]; // verilenler (0 = boş)
  solution: number[];
  values: number[]; // oyuncunun mevcut tablosu (verilenler dahil)
  notes: number[]; // her hücre için 9 bitlik maske (bit d = rakam d)
  mistakes: number;
  hintsLeft: number;
  hintsUsed: number;
  elapsedMs: number;
  status: 'playing' | 'won' | 'lost';
  assisted: boolean;
  startedAt: number;
}

export interface HistoryEntry {
  values: number[];
  notes: number[];
}

export type Direction = 'up' | 'down' | 'left' | 'right';

/** Bölüm 4.8 — zorluğa göre ipucu hakkı. */
export const HINTS: Record<Difficulty, number> = { kolay: 3, orta: 3, zor: 2, uzman: 1 };
/** Bölüm 4.9 — varsayılan hata sınırı; oyunda geçerli olan ayarlardan gelir (3 / 5 / yok). */
export const MISTAKE_LIMIT = effectiveMistakeLimit(DEFAULT_SETTINGS) as number;
export const MAX_HISTORY = 300;
export const SAVE_DEBOUNCE_MS = 300;

export const noteBit = (d: number): number => 1 << d;
export const hasNote = (mask: number, d: number): boolean => (mask & noteBit(d)) !== 0;

/** Hücredeki rakam doğru mu (doğru rakamlar kilitlenir; verilenler de dahil). */
export const isLocked = (g: GameState, i: CellIndex): boolean =>
  g.values[i] !== 0 && g.values[i] === g.solution[i];

export const isWrong = (g: GameState, i: CellIndex): boolean =>
  g.values[i] !== 0 && g.values[i] !== g.solution[i];

/** Doğru yerleşmiş d rakamlarının kaç tane eksik olduğu (tuş takımı için). */
export function remainingCount(g: GameState, d: number): number {
  let placed = 0;
  for (let i = 0; i < 81; i++) if (g.values[i] === d && g.solution[i] === d) placed++;
  return 9 - placed;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}

const isBoard = (v: unknown, max: number): v is number[] =>
  Array.isArray(v) && v.length === 81 && v.every((x) => Number.isInteger(x) && x >= 0 && x <= max);

/** Kayıtlı oyunu doğrular; bozuksa null (Bölüm 10: uygulama çökmesin). */
export function parseGame(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Partial<GameState>;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (
    typeof g.id !== 'string' ||
    (g.mode !== 'normal' && g.mode !== 'daily') ||
    !g.difficulty ||
    !(g.difficulty in HINTS) ||
    !isBoard(g.puzzle, 9) ||
    !isBoard(g.solution, 9) ||
    !isBoard(g.values, 9) ||
    !isBoard(g.notes, 0x3fe) ||
    g.status !== 'playing' ||
    !num(g.mistakes) ||
    !num(g.hintsLeft) ||
    !num(g.hintsUsed) ||
    !num(g.elapsedMs) ||
    !num(g.startedAt)
  ) {
    return null;
  }
  if (g.solution.some((v) => v === 0)) return null;
  if (g.mode === 'daily' && (typeof g.dailyDate !== 'string' || !parseDateKey(g.dailyDate))) {
    return null;
  }
  return { ...(g as GameState), assisted: !!g.assisted };
}

/** Görüntülenecek süre: kaydedilmiş süre + şu an işleyen dilim. */
export function liveElapsed(
  s: { game: GameState | null; runningSince: number | null },
  now = Date.now(),
): number {
  if (!s.game) return 0;
  return s.game.elapsedMs + (s.runningSince !== null ? Math.max(0, now - s.runningSince) : 0);
}

interface GameStore {
  /** Oynanan (ekrandaki) oyun. */
  game: GameState | null;
  /**
   * Kenara alınmış diğer süren oyun: günlük bulmaca açılınca normal oyun (veya tersi) burada
   * bekler, ikisi de ayrı anahtarlarla kaydedilir (Bölüm 13). En fazla bir tane.
   */
  parked: GameState | null;
  selected: CellIndex | null;
  noteMode: boolean;
  paused: boolean;
  history: HistoryEntry[];
  /** Süre işliyorsa bu dilimin başladığı an (epoch ms); durmuşsa null. Kaydedilmez. */
  runningSince: number | null;
  /** Akıllı ipucunun ilk basışında gösterilen açıklama; ikinci basış rakamı yerleştirir. */
  hintInfo: HintInfo | null;
  /** Son biten oyun yeni bir en iyi süre rekoru mu (sonuç sayfası rozeti için). */
  newRecord: boolean;

  /** seed verilirse bulmaca o tohumdan üretilir; yoksa önceden üretim önbelleğinden alınır. */
  newGame(difficulty: Difficulty, seed?: number): void;
  /** O günün günlük bulmacasını açar: süreni varsa ona devam eder, yoksa yenisini başlatır. */
  startDaily(dateKey: string): void;
  /** Kenara alınmış normal oyuna döner ("Devam et"). */
  resumeNormal(): void;
  restartSame(): void;
  select(i: CellIndex | null): void;
  moveSelection(dir: Direction): void;
  input(digit: number): void;
  erase(): void;
  undo(): void;
  /**
   * Akıllı ipucu (Faz 6): ilk basışta ilgili hücreleri vurgular ve tekniği açıklar; ikinci
   * basışta rakamı yerleştirir. İpucu hakkı yalnızca yerleştirmede düşer.
   */
  hint(rng?: Rng): void;
  /** Açık ipucu açıklamasını kapatır. */
  dismissHint(): void;
  toggleNoteMode(): void;
  /** Tüm boş hücrelere geçerli adayları yazar; oyunu "yardımlı" işaretler (Bölüm 4.5). */
  autoNotes(): void;
  /** Oyun ekranı görünürken süreyi başlatır (duraklatılmışsa başlatmaz). */
  startClock(): void;
  /** Ekrandan çıkarken süreyi durdurur; duraklatma perdesi göstermez. */
  stopClock(): void;
  pause(): void;
  resume(): void;
  /** İşleyen süreyi elapsedMs'e aktarır (periyodik kayıt için); süre işlemeye devam eder. */
  tick(): void;
  /** Kayıtlı oyunu AsyncStorage'dan yükler. */
  loadSaved(): Promise<void>;
}

/** İşleyen dilimi game.elapsedMs'e katar. */
function foldTime(g: GameState, runningSince: number | null, now: number): GameState {
  return runningSince === null
    ? g
    : { ...g, elapsedMs: g.elapsedMs + Math.max(0, now - runningSince) };
}

/** "Notları otomatik temizle" açıksa doğru rakamı komşu notlardan siler. */
function clearPeerNotes(notes: number[], i: CellIndex, d: number): void {
  if (!useSettingsStore.getState().autoRemoveNotes) return;
  for (const p of PEERS[i]) notes[p] &= ~noteBit(d);
}

/** Süren normal oyun (ekrandaki veya kenara alınmış); ana menüdeki "Devam et" için. */
export function savedNormal(s: { game: GameState | null; parked: GameState | null }) {
  for (const g of [s.game, s.parked]) if (g?.mode === 'normal' && g.status === 'playing') return g;
  return null;
}

/** O günün süren günlük oyunu (ekrandaki veya kenara alınmış). */
export function savedDaily(
  s: { game: GameState | null; parked: GameState | null },
  dateKey: string,
) {
  for (const g of [s.game, s.parked]) {
    if (g?.mode === 'daily' && g.dailyDate === dateKey && g.status === 'playing') return g;
  }
  return null;
}

const playing = (g: GameState | null) => (g && g.status === 'playing' ? g : null);

const freshState = (game: GameState) => ({
  game,
  selected: null,
  noteMode: false,
  paused: false,
  history: [] as HistoryEntry[],
  runningSince: null,
  hintInfo: null,
  newRecord: false,
});

/** Yanlış rakamları silinmiş tablo: mantık yalnızca doğru bilgiden çalışır. */
const correctValues = (g: GameState) => g.values.map((v, i) => (v === g.solution[i] ? v : 0));

export const useGameStore = create<GameStore>()((set, get) => {
  /**
   * Tabloyu değiştirmeden önce anlık görüntü alır, yeni değerleri yazar ve
   * kazanma/kaybetme kontrolü yapar. Oyun biterse işleyen süre o an elapsedMs'e eklenir
   * ki kaydedilmemiş saniyeler kaybolmasın.
   */
  const commit = (
    g: GameState,
    values: number[],
    notes: number[],
    extra: Partial<GameState>,
    also: { selected?: CellIndex } = {},
  ) => {
    const history = [...get().history, { values: g.values, notes: g.notes }];
    if (history.length > MAX_HISTORY) history.shift();
    const next: GameState = { ...g, ...extra, values, notes };
    // Sınır yalnızca yeni bir hata yapıldığında denetlenir; ayar oyun ortasında düşürülse bile
    // not girmek gibi zararsız bir hamle oyunu bitirmez.
    const limit = effectiveMistakeLimit(useSettingsStore.getState());
    if (values.every((v, i) => v === g.solution[i])) next.status = 'won';
    else if (extra.mistakes !== undefined && limit !== null && next.mistakes >= limit)
      next.status = 'lost';

    if (next.status !== 'playing') {
      const done = foldTime(next, get().runningSince, Date.now());
      // Sonuç istatistiğe bildirilir (Bölüm 7, 12). Günlük bulmaca yalnızca günlük seriye
      // işlenir (Bölüm 13), zorluk istatistiklerine girmez.
      let newRecord = false;
      if (done.mode === 'normal') newRecord = useStatsStore.getState().record(done).newRecord;
      else useStatsStore.getState().recordDaily(done);
      set({ ...also, game: done, history, runningSince: null, hintInfo: null, newRecord });
    } else {
      set({ ...also, game: next, history, hintInfo: null });
    }
  };

  /** İpucu rakamını yerleştirir; seçim ve tablo tek güncellemede değişir (tek titreşim). */
  const placeHint = (g: GameState, cell: CellIndex, d: number) => {
    const values = g.values.slice();
    const notes = g.notes.slice();
    values[cell] = d;
    notes[cell] = 0;
    clearPeerNotes(notes, cell, d);
    commit(
      g,
      values,
      notes,
      { hintsLeft: g.hintsLeft - 1, hintsUsed: g.hintsUsed + 1 },
      { selected: cell },
    );
  };

  const canPlay = () => {
    const { game, paused } = get();
    return game !== null && !paused && game.status === 'playing' ? game : null;
  };

  return {
    game: null,
    parked: null,
    selected: null,
    noteMode: false,
    paused: false,
    history: [],
    runningSince: null,
    hintInfo: null,
    newRecord: false,

    newGame(difficulty, seed) {
      // Yarım bırakılan normal oyun yalnızca silinir; istatistiğe işlenmez (Bölüm 12). Süren
      // günlük oyun kenarda kalır.
      const { game, parked } = get();
      const keepDaily = [game, parked].find((g) => g?.mode === 'daily' && playing(g)) ?? null;
      const symmetric = useSettingsStore.getState().symmetricPuzzles;
      const { puzzle, solution } =
        seed === undefined
          ? takePuzzle(difficulty, symmetric)
          : generate(difficulty, mulberry32(seed), { symmetric });
      set({
        ...freshState({
          id: makeId(),
          mode: 'normal',
          difficulty,
          puzzle,
          solution,
          values: puzzle.slice(),
          notes: new Array(81).fill(0),
          mistakes: 0,
          hintsLeft: HINTS[difficulty],
          hintsUsed: 0,
          elapsedMs: 0,
          status: 'playing',
          assisted: false,
          startedAt: Date.now(),
        }),
        parked: keepDaily,
      });
    },

    startDaily(dateKey) {
      const { game, parked } = get();
      if (game?.mode === 'daily' && game.dailyDate === dateKey && playing(game)) return;
      const resumed = savedDaily({ game, parked }, dateKey);
      let next: GameState;
      if (resumed) {
        next = resumed;
      } else {
        const { puzzle, solution, difficulty } = takeDaily(dateKey);
        next = {
          id: makeId(),
          mode: 'daily',
          dailyDate: dateKey,
          difficulty,
          puzzle,
          solution,
          values: puzzle.slice(),
          notes: new Array(81).fill(0),
          mistakes: 0,
          hintsLeft: HINTS[difficulty],
          hintsUsed: 0,
          elapsedMs: 0,
          status: 'playing',
          assisted: false,
          startedAt: Date.now(),
        };
      }
      // Ekrandaki süren normal oyun kenara alınır; başka günün yarım günlük oyunu bırakılır.
      const keep = savedNormal({ game, parked });
      set({ ...freshState(next), parked: keep });
    },

    resumeNormal() {
      const { game, parked } = get();
      if (game?.mode === 'normal') return;
      const normal = savedNormal({ game, parked });
      if (!normal) return;
      set({ ...freshState(normal), parked: game?.mode === 'daily' ? playing(game) : null });
    },

    restartSame() {
      const g = get().game;
      if (!g) return;
      set(
        freshState({
          ...g,
          id: makeId(),
          values: g.puzzle.slice(),
          notes: new Array(81).fill(0),
          mistakes: 0,
          hintsLeft: HINTS[g.difficulty],
          hintsUsed: 0,
          elapsedMs: 0,
          status: 'playing',
          assisted: false,
          startedAt: Date.now(),
        }),
      );
    },

    select(i) {
      set({ selected: i, hintInfo: null });
    },

    moveSelection(dir) {
      const cur = get().selected ?? 40;
      let r = R(cur);
      let c = C(cur);
      if (dir === 'up') r = Math.max(0, r - 1);
      if (dir === 'down') r = Math.min(8, r + 1);
      if (dir === 'left') c = Math.max(0, c - 1);
      if (dir === 'right') c = Math.min(8, c + 1);
      set({ selected: r * 9 + c, hintInfo: null });
    },

    input(digit) {
      const g = canPlay();
      const { selected: i, noteMode } = get();
      if (!g || i === null) return;
      if (digit < 1 || digit > 9 || isLocked(g, i)) return;

      if (noteMode) {
        const values = g.values.slice();
        const notes = g.notes.slice();
        if (values[i] !== 0) {
          // Yanlış rakam varken not girilirse rakam silinir, not eklenir.
          values[i] = 0;
          notes[i] = noteBit(digit);
        } else {
          notes[i] ^= noteBit(digit);
        }
        commit(g, values, notes, {});
        return;
      }

      if (g.values[i] === digit) return; // aynı yanlış rakam tekrar sayılmaz
      const values = g.values.slice();
      const notes = g.notes.slice();
      values[i] = digit;
      notes[i] = 0;
      if (digit === g.solution[i]) {
        clearPeerNotes(notes, i, digit);
        commit(g, values, notes, {});
      } else {
        commit(g, values, notes, { mistakes: g.mistakes + 1 });
      }
    },

    erase() {
      const g = canPlay();
      const i = get().selected;
      if (!g || i === null || isLocked(g, i)) return;
      if (g.values[i] === 0 && g.notes[i] === 0) return;
      const values = g.values.slice();
      const notes = g.notes.slice();
      values[i] = 0;
      notes[i] = 0;
      commit(g, values, notes, {});
    },

    undo() {
      const g = canPlay();
      const { history } = get();
      if (!g || history.length === 0) return;
      const last = history[history.length - 1];
      // Hata ve ipucu sayaçları geri alınmaz.
      set({
        game: { ...g, values: last.values, notes: last.notes },
        history: history.slice(0, -1),
        hintInfo: null,
      });
    },

    hint(rng = Math.random) {
      const g = canPlay();
      if (!g || g.hintsLeft <= 0) return;
      const { hintInfo } = get();

      // İkinci basış: açıklanan rakamı yerleştir (hak burada düşer).
      if (hintInfo) {
        placeHint(g, hintInfo.cell, hintInfo.digit);
        return;
      }

      // İlk basış: bir sonraki mantıklı yerleştirmeyi bul ve açıkla. Notlar kullanılır; ama
      // oyuncunun notlarında doğru rakam eksikse mantık yanlış sonuç vermesin diye eklenir.
      const notes = g.notes.map((m, i) => (m ? m | noteBit(g.solution[i]) : 0));
      const chain = nextPlacement(correctValues(g), notes);
      if (chain) {
        const info = describeHint(chain);
        set({ hintInfo: info, selected: info.cell, noteMode: false });
        return;
      }

      // Mantık bir yerleştirme bulamazsa (beklenmez): eski davranış — seçili boş/yanlış hücreyi,
      // yoksa rastgele bir boş hücreyi doldur (Bölüm 4.7).
      const sel = get().selected;
      let target: number | null = sel !== null && !isLocked(g, sel) ? sel : null;
      if (target === null) {
        let pool = g.values.flatMap((v, i) => (v === 0 ? [i] : []));
        if (pool.length === 0) pool = g.values.flatMap((_, i) => (isWrong(g, i) ? [i] : []));
        if (pool.length === 0) return;
        target = pool[Math.floor(rng() * pool.length)];
      }
      placeHint(g, target, g.solution[target]);
    },

    dismissHint() {
      if (get().hintInfo) set({ hintInfo: null });
    },

    autoNotes() {
      const g = canPlay();
      if (!g) return;
      const known = correctValues(g);
      const notes = g.values.map((v, i) => {
        if (v !== 0) return 0;
        let mask = 0x3fe;
        for (const p of PEERS[i]) if (known[p]) mask &= ~noteBit(known[p]);
        return mask;
      });
      commit(g, g.values.slice(), notes, { assisted: true });
    },

    toggleNoteMode() {
      set({ noteMode: !get().noteMode, hintInfo: null });
    },

    startClock() {
      const { game, paused, runningSince } = get();
      if (!game || paused || game.status !== 'playing' || runningSince !== null) return;
      set({ runningSince: Date.now() });
    },

    stopClock() {
      const { game, runningSince } = get();
      if (!game || runningSince === null) return;
      set({ game: foldTime(game, runningSince, Date.now()), runningSince: null });
    },

    pause() {
      const { game, runningSince, paused } = get();
      if (!game || game.status !== 'playing' || paused) return;
      set({
        game: foldTime(game, runningSince, Date.now()),
        runningSince: null,
        paused: true,
        hintInfo: null,
      });
    },

    resume() {
      const { game, paused } = get();
      if (!game || !paused) return;
      set({
        paused: false,
        runningSince: game.status === 'playing' ? Date.now() : null,
      });
    },

    tick() {
      const { game, runningSince } = get();
      if (!game || runningSince === null) return;
      const now = Date.now();
      set({ game: foldTime(game, runningSince, now), runningSince: now });
    },

    async loadSaved() {
      const today = localDateKey();
      const normal = parseGame(await loadJSON(KEYS.game));
      const rawDaily = parseGame(await loadJSON(dailyKey(today)));
      const daily = rawDaily?.mode === 'daily' && rawDaily.dailyDate === today ? rawDaily : null;
      // Önceki günlerin yarım günlük oyunları silinir (yalnızca bugünkü devam ettirilebilir).
      for (const k of await listKeys()) {
        if (isDailyKey(k) && k !== dailyKey(today)) void removeKey(k);
      }
      // Yükleme sürerken yeni oyun başlatıldıysa üzerine yazma.
      if (get().game) return;
      const first = normal?.mode === 'normal' ? normal : null;
      if (first) set({ ...freshState(first), parked: daily });
      else if (daily) set({ ...freshState(daily), parked: null });
    },
  };
});

// ---------------------------------------------------------------------------
// Kalıcılık (Bölüm 10): her oyun değişikliğinden 300 ms sonra kaydet.
// Biten oyun kayıttan silinir; "Devam et" yalnızca süren oyun için görünür.

let saveTimer: ReturnType<typeof setTimeout> | null = null;
/** Son yazılan günlük anahtarı; günlük oyun bitince veya bırakılınca silinmesi için. */
let writtenDaily: string | null = null;

/**
 * İki yuva yazılır: süren normal oyun KEYS.game'e, süren günlük oyun kendi tarih anahtarına
 * (Bölüm 13: normal oyunla çakışmaz). Biten veya bırakılan oyunun kaydı silinir.
 */
async function writeSave(): Promise<void> {
  const s = useGameStore.getState();
  const normal = savedNormal(s);
  const daily = [s.game, s.parked].find((g) => g?.mode === 'daily' && g.status === 'playing');
  const key = daily?.dailyDate ? dailyKey(daily.dailyDate) : null;
  const jobs: Promise<void>[] = [normal ? saveJSON(KEYS.game, normal) : removeKey(KEYS.game)];
  if (writtenDaily && writtenDaily !== key) jobs.push(removeKey(writtenDaily));
  if (key) jobs.push(saveJSON(key, daily));
  writtenDaily = key;
  await Promise.all(jobs);
}

/** Bekleyen kaydı hemen yazar (uygulama arka plana giderken çağrılır). */
export function flushSave(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  return writeSave();
}

useGameStore.subscribe((s, prev) => {
  if (s.game === prev.game && s.parked === prev.parked) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void writeSave();
  }, SAVE_DEBOUNCE_MS);
});
