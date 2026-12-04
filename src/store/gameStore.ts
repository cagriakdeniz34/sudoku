import { create } from 'zustand';

import {
  C,
  GENERATOR_VERSION,
  PEERS,
  R,
  decodeCode,
  encodeCode,
  isSupportedVersion,
  nextPlacement,
  type CodeData,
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
import { dailySeed, localDateKey, parseDateKey } from '../utils/daily';
import { sanitizeName, type DuelOpponent } from '../utils/duel';
import { GENITIVE } from '../utils/feedback';
import { reduceMotionNow } from '../utils/motion';
import { describeHint, type HintInfo } from '../utils/hintText';
import { WEEKLY_DIFFICULTY, isWeekKey, isoWeekKey, weeklySeed } from '../utils/weekly';
import { takeDaily } from './dailyCache';
import { generateNow, takePuzzle } from './pregen';
import { takeSeeded } from './seededCache';
import { useSkillStore } from './skillStore';
import { DEFAULT_SETTINGS, effectiveMistakeLimit, useSettingsStore } from './settingsStore';
import { useStatsStore } from './statsStore';

export type CellIndex = number; // 0..80

/**
 * Oyun türü; her türün en fazla bir süren oyunu olur ve ayrı anahtarla kaydedilir:
 * normal, günlük (Bölüm 13), kodlu/düello (Faz 9.4–9.5), haftalık turnuva (Faz 9.6).
 */
export type GameMode = 'normal' | 'daily' | 'code' | 'weekly';
export const GAME_MODES: GameMode[] = ['normal', 'daily', 'code', 'weekly'];

export interface GameState {
  id: string;
  mode: GameMode;
  dailyDate?: string;
  /** Haftalık turnuvanın haftası ("2026-W49"). */
  weekKey?: string;
  /**
   * Faz 9.3: bulmaca tohumlu yolla (seededPuzzle) üretilebiliyorsa tohum ve bulmaca kodu.
   * Simetri kapalıyken üretilen, anlık üretimde en yakın sonuca düşen veya Faz 9 öncesi
   * oyunlarda yoktur.
   */
  seed?: number;
  code?: string;
  /** Düello bağlantısıyla açılan oyunda rakibin sonucu (Faz 9.5). */
  duel?: DuelOpponent;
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
  /** Faz 10.1: hamle kaydı (analiz ve yetenek profili için; en fazla MAX_MOVES). */
  moves: Move[];
  /**
   * Hakkı ödenmiş son ipucunun hedef hücresi. İpucu hakkı panel açılınca düşer; panel kapatılıp
   * aynı hedefe ipucu tekrar açılırsa yeni hak düşmez (aynı bilgi zaten görüldü).
   */
  paidHintCell?: number;
}

/**
 * Faz 10.1 — bir hamle. `t` oyun süresidir (ms; duraklatma hariç). `geri` hamlesinde `cell`
 * değeri değişen hücredir (yalnızca notlar değiştiyse -1), `digit` geri alma sonrası değer,
 * `correct` geri alma sonrası hücrede doğru rakam olup olmadığıdır. `oto`: otomatik bitirmenin
 * doldurduğu hücre (oyuncu hamlesi değildir; yetenek profiline girmez).
 */
export interface Move {
  t: number;
  cell: number;
  kind: 'yaz' | 'not' | 'sil' | 'ipucu' | 'geri' | 'oto';
  digit?: number;
  correct?: boolean;
}

export const MAX_MOVES = 400;

/** Otomatik bitirme: en fazla bu kadar boş hücre kalınca başlar. */
export const AUTO_FINISH_MAX = 9;
/** Otomatik bitirmede hücreler arası süre (ms). */
export const AUTO_FILL_STEP_MS = 80;

/**
 * Otomatik bitirme koşulu: 1–AUTO_FINISH_MAX boş hücre kaldı ve tahtada hiç yanlış rakam yok
 * (gerçek yanlışlar; "Hataları göster" kapalı olsa da). Koşul tutarsa doldurulacak hücreler satır
 * satır (indeks sırasıyla), tutmazsa null.
 */
export function autoFinishCells(
  g: Pick<GameState, 'values' | 'solution' | 'status'>,
): number[] | null {
  if (g.status !== 'playing') return null;
  const empty: number[] = [];
  for (let i = 0; i < 81; i++) {
    const v = g.values[i];
    if (v === 0) empty.push(i);
    else if (v !== g.solution[i]) return null;
  }
  return empty.length >= 1 && empty.length <= AUTO_FINISH_MAX ? empty : null;
}
const MOVE_KINDS: Move['kind'][] = ['yaz', 'not', 'sil', 'ipucu', 'geri', 'oto'];

/**
 * Hamleyi ekler. Sınır dolunca önce en eski not hamlesi atılır (notlar ilerlemeyi
 * etkilemez); not yoksa en eski hamle.
 */
export function pushMove(moves: Move[], move: Move): Move[] {
  const next = [...moves, move];
  if (next.length > MAX_MOVES) {
    const k = next.findIndex((m) => m.kind === 'not');
    next.splice(k >= 0 ? k : 0, 1);
  }
  return next;
}

/** Kayıttaki hamleleri doğrular; bozuk girdiler atılır (eski kayıtlarda alan yok: boş dizi). */
export function parseMoves(raw: unknown): Move[] {
  if (!Array.isArray(raw)) return [];
  const out: Move[] = [];
  for (const m of raw) {
    if (!m || typeof m !== 'object') continue;
    const o = m as Record<string, unknown>;
    const t = o.t;
    const cell = o.cell;
    if (typeof t !== 'number' || !Number.isFinite(t) || t < 0) continue;
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < -1 || cell > 80) continue;
    if (!MOVE_KINDS.includes(o.kind as Move['kind'])) continue;
    const move: Move = { t, cell, kind: o.kind as Move['kind'] };
    if (typeof o.digit === 'number' && Number.isInteger(o.digit) && o.digit >= 0 && o.digit <= 9)
      move.digit = o.digit;
    if (typeof o.correct === 'boolean') move.correct = o.correct;
    out.push(move);
  }
  return out.slice(-MAX_MOVES);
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

/** Tohumdan kod alanları (tohum yoksa boş: oyunun kodu olmaz). */
export function codeFields(
  difficulty: Difficulty,
  seed: number | null,
): Pick<GameState, 'seed' | 'code'> {
  if (seed === null) return {};
  return { seed, code: encodeCode({ version: GENERATOR_VERSION, difficulty, seed }) };
}

function parseOpponent(raw: unknown): DuelOpponent | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  const n = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!n(o.timeMs) || !n(o.mistakes) || !n(o.hints)) return undefined;
  return {
    name: sanitizeName(o.name),
    timeMs: o.timeMs as number,
    mistakes: o.mistakes as number,
    hints: o.hints as number,
  };
}

/** Kod, tohum ve zorlukla tutarlı mı (değilse alanlar atılır; oyun kodsuz devam eder). */
function validCode(g: Partial<GameState>): boolean {
  if (typeof g.code !== 'string' || typeof g.seed !== 'number') return false;
  const r = decodeCode(g.code, GENERATOR_VERSION);
  return r.ok && r.data.seed === g.seed && r.data.difficulty === g.difficulty;
}

/** Kayıtlı oyunu doğrular; bozuksa null (Bölüm 10: uygulama çökmesin). */
export function parseGame(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Partial<GameState>;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (
    typeof g.id !== 'string' ||
    !GAME_MODES.includes(g.mode as GameMode) ||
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
  if (g.mode === 'weekly' && !isWeekKey(g.weekKey)) return null;
  const hasCode = validCode(g);
  // Kodlu oyunun kodu şart; diğerlerinde kod yoksa/tutarsızsa oyun kodsuz devam eder.
  if (g.mode === 'code' && !hasCode) return null;
  const { seed: _seed, code: _code, duel: _duel, paidHintCell: paid, ...rest } = g as GameState;
  const out: GameState = { ...rest, assisted: !!g.assisted, moves: parseMoves(g.moves) };
  if (typeof paid === 'number' && Number.isInteger(paid) && paid >= 0 && paid <= 80) {
    out.paidHintCell = paid;
  }
  if (hasCode) Object.assign(out, { seed: g.seed, code: g.code });
  const duel = g.mode === 'code' ? parseOpponent(g.duel) : undefined;
  if (duel) out.duel = duel;
  return out;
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
   * Kenara alınmış diğer süren oyunlar: her türden (normal, günlük, kodlu, haftalık) en fazla
   * bir tane; hepsi ayrı anahtarlarla kaydedilir (Bölüm 13, Faz 9.4). Ekrandaki oyunun türü
   * burada bulunmaz.
   */
  parked: GameState[];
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
  /**
   * Sayı kilidi: açıkken tuş takımı sayı seçer (kilitler), hücreye dokunmak kilitli sayıyı
   * o hücreye yazar. Kaydedilmez; yeni oyunda kapanır.
   */
  lockMode: boolean;
  /** Kilitli sayı (1–9); kilit açık ama sayı seçilmediyse null. */
  lockedDigit: number | null;
  /**
   * Otomatik bitirme sürüyor: süre durdu, son hücreler sırayla dolduruluyor; tahta ve tuşlar
   * kapalı. Oyun bitince false olur.
   */
  finishing: boolean;
  /** Kısa süre gösterilen bildirim ("Önce bir sayı seç"); id her bildirimde artar. */
  notice: { text: string; id: number } | null;

  /** seed verilirse bulmaca o tohumdan üretilir; yoksa önceden üretim önbelleğinden alınır. */
  newGame(difficulty: Difficulty, seed?: number): void;
  /** O günün günlük bulmacasını açar: süreni varsa ona devam eder, yoksa yenisini başlatır. */
  startDaily(dateKey: string): void;
  /** Kenara alınmış normal oyuna döner ("Devam et"). */
  resumeNormal(): void;
  /**
   * Kodlu oyun açar (Faz 9.4). Aynı kodla (ve aynı rakiple) süren kodlu oyun varsa ona devam
   * eder; yoksa yenisini başlatır. Süren normal/günlük/haftalık oyun kenarda kalır. Sürüm
   * desteklenmiyorsa false döner. Bulmaca uzun sürebilir: önce prepareSeeded ile hazırlayın.
   */
  startCode(data: CodeData, duel?: DuelOpponent | null): boolean;
  /** Kenara alınmış kodlu oyuna döner. */
  resumeCode(): void;
  /** O haftanın turnuva bulmacasını açar: süren deneme varsa ona devam eder (Faz 9.6). */
  startWeekly(weekKey: string): void;
  restartSame(): void;
  select(i: CellIndex | null): void;
  moveSelection(dir: Direction): void;
  input(digit: number): void;
  erase(): void;
  undo(): void;
  /**
   * Akıllı ipucu (Faz 6): ilk basışta ilgili hücreleri vurgular ve tekniği açıklar; ikinci
   * basışta rakamı yerleştirir. Panel hedef hücreyi ve rakamı gösterdiği için hak panel açılınca
   * düşer; yerleştirme ek hak harcamaz. Aynı hedefe ipucu tekrar açılırsa hak düşmez. Hak 0 iken
   * panel açılmaz.
   */
  hint(rng?: Rng): void;
  /** Açık ipucu açıklamasını kapatır. */
  dismissHint(): void;
  toggleNoteMode(): void;
  /** Sayı kilidini açar/kapatır (kapatınca kilitli sayı da bırakılır). */
  toggleLock(): void;
  /** Tuş takımı: kilit açıksa sayıyı kilitler (veya kilidi o sayıya taşır), değilse input. */
  pressKey(digit: number): void;
  /**
   * Tahtada hücreye dokunma. Kilit açık ve sayı seçiliyse kilitli sayıyı yazar (not modunda not
   * olarak); hücrede aynı yanlış rakam (not modunda aynı not) varsa kaldırır. Verilen ve doğru
   * hücreler etkilenmez. İpucu paneli açıkken kilit devre dışıdır: normal seçim yapılır.
   */
  tapCell(i: CellIndex): void;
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

type Slots = { game: GameState | null; parked: GameState[] };

/** Bir türün süren oyunu (ekrandaki veya kenara alınmış). */
function savedOf(s: Slots, match: (g: GameState) => boolean): GameState | null {
  for (const g of [s.game, ...s.parked]) if (g && g.status === 'playing' && match(g)) return g;
  return null;
}

/** Süren normal oyun; ana menüdeki "Devam et" için. */
export const savedNormal = (s: Slots) => savedOf(s, (g) => g.mode === 'normal');

/** O günün süren günlük oyunu. */
export const savedDaily = (s: Slots, dateKey: string) =>
  savedOf(s, (g) => g.mode === 'daily' && g.dailyDate === dateKey);

/** Süren kodlu (veya düello) oyun. */
export const savedCode = (s: Slots) => savedOf(s, (g) => g.mode === 'code');

/** O haftanın süren turnuva denemesi. */
export const savedWeekly = (s: Slots, weekKey: string) =>
  savedOf(s, (g) => g.mode === 'weekly' && g.weekKey === weekKey);

/** Yeni oyunun ortak alanları. */
function newState(
  fields: Pick<GameState, 'mode' | 'difficulty' | 'puzzle' | 'solution'> & Partial<GameState>,
): GameState {
  return {
    id: makeId(),
    values: fields.puzzle.slice(),
    notes: new Array(81).fill(0),
    mistakes: 0,
    hintsLeft: HINTS[fields.difficulty],
    hintsUsed: 0,
    elapsedMs: 0,
    status: 'playing',
    assisted: false,
    startedAt: Date.now(),
    moves: [],
    ...fields,
  };
}

const sameDuel = (a: DuelOpponent | undefined, b: DuelOpponent | null | undefined) =>
  (!a && !b) ||
  (!!a &&
    !!b &&
    a.name === b.name &&
    a.timeMs === b.timeMs &&
    a.mistakes === b.mistakes &&
    a.hints === b.hints);

const freshState = (game: GameState) => ({
  game,
  selected: null,
  noteMode: false,
  lockMode: false,
  lockedDigit: null,
  notice: null,
  paused: false,
  history: [] as HistoryEntry[],
  runningSince: null,
  hintInfo: null,
  newRecord: false,
  finishing: false,
});

/** Yanlış rakamları silinmiş tablo: mantık yalnızca doğru bilgiden çalışır. */
const correctValues = (g: GameState) => g.values.map((v, i) => (v === g.solution[i] ? v : 0));

export const useGameStore = create<GameStore>()((set, get) => {
  /**
   * Tabloyu değiştirmeden önce anlık görüntü alır, yeni değerleri yazar ve
   * kazanma/kaybetme kontrolü yapar. Oyun biterse işleyen süre o an elapsedMs'e eklenir
   * ki kaydedilmemiş saniyeler kaybolmasın.
   */
  /** Şu anki oyun süresi (ms): hamle kaydının zaman damgası. */
  const now = (g: GameState) =>
    Math.round(liveElapsed({ game: g, runningSince: get().runningSince }));

  const commit = (
    g: GameState,
    values: number[],
    notes: number[],
    extra: Partial<GameState>,
    also: { selected?: CellIndex } = {},
    move?: Omit<Move, 't'>,
  ) => {
    const history = [...get().history, { values: g.values, notes: g.notes }];
    if (history.length > MAX_HISTORY) history.shift();
    const moves = move ? pushMove(g.moves, { t: now(g), ...move }) : g.moves;
    const next: GameState = { ...g, ...extra, values, notes, moves };
    // Sınır yalnızca yeni bir hata yapıldığında denetlenir; ayar oyun ortasında düşürülse bile
    // not girmek gibi zararsız bir hamle oyunu bitirmez.
    const limit = effectiveMistakeLimit(useSettingsStore.getState());
    if (values.every((v, i) => v === g.solution[i])) next.status = 'won';
    else if (extra.mistakes !== undefined && limit !== null && next.mistakes >= limit)
      next.status = 'lost';

    if (next.status !== 'playing') {
      const done = foldTime(next, get().runningSince, Date.now());
      // Sonuç istatistiğe bildirilir (Bölüm 7, 12). Yalnızca normal oyunlar zorluk
      // istatistiklerine girer; günlük seriye (Bölüm 13), düello geçmişine ve haftalık
      // sonuçlara (Faz 9.7) ayrı işlenir. Düellosuz kodlu oyun hiçbir yere işlenmez.
      let newRecord = false;
      const stats = useStatsStore.getState();
      if (done.mode === 'normal') newRecord = stats.record(done).newRecord;
      else if (done.mode === 'daily') stats.recordDaily(done);
      else if (done.mode === 'weekly') stats.recordWeekly(done);
      else if (done.duel) stats.recordDuel(done);
      // Faz 10.4: her biten oyun (kodlu/günlük dahil) yetenek profilini günceller.
      useSkillStore.getState().recordGame(done);
      set({
        ...also,
        game: done,
        history,
        runningSince: null,
        hintInfo: null,
        newRecord,
        finishing: false,
      });
    } else {
      set({ ...also, game: next, history, hintInfo: null });
      maybeAutoFinish();
    }
  };

  /**
   * Otomatik bitirme: koşul tutarsa (ayar açık, ≤9 boş, yanlış yok) süre o an durur ve kalan
   * hücreler satır satır AUTO_FILL_STEP_MS arayla doğru rakamla dolar (her biri normal "doğru
   * rakam" animasyonuyla). Hata, ipucu veya yardım sayılmaz. Hareketi azalt açıksa hepsi anında
   * dolar. Son hücre oyunu normal yoldan (commit) kazandırır: istatistik ve rekor işlenir.
   */
  let fillTimer: ReturnType<typeof setTimeout> | null = null;
  const maybeAutoFinish = () => {
    const { game, paused, finishing } = get();
    if (!game || paused || finishing || !useSettingsStore.getState().autoFinish) return;
    const cells = autoFinishCells(game);
    if (!cells) return;
    const stopped = foldTime(game, get().runningSince, Date.now());
    set({
      game: stopped,
      runningSince: null,
      finishing: true,
      hintInfo: null,
      selected: null,
      notice: { text: 'Son hücreler dolduruluyor…', id: ++noticeId },
    });
    const id = stopped.id;
    if (reduceMotionNow()) {
      fillCells(cells);
      return;
    }
    const step = (k: number) => {
      fillTimer = setTimeout(() => {
        fillTimer = null;
        const s = get();
        if (!s.finishing || s.game?.id !== id) return; // oyun değişti
        fillCells([cells[k]]);
        if (k + 1 < cells.length) step(k + 1);
      }, AUTO_FILL_STEP_MS);
    };
    step(0);
  };

  /** Hücreleri doğru rakamla doldurur (hamle kaydında 'oto'). */
  const fillCells = (cells: number[]) => {
    const g = get().game;
    if (!g || g.status !== 'playing') return;
    const values = g.values.slice();
    const notes = g.notes.slice();
    let moves = g.moves;
    const t = Math.round(g.elapsedMs);
    for (const cell of cells) {
      const d = g.solution[cell];
      values[cell] = d;
      notes[cell] = 0;
      clearPeerNotes(notes, cell, d);
      moves = pushMove(moves, { t, kind: 'oto', cell, digit: d, correct: true });
    }
    commit({ ...g, moves }, values, notes, {});
  };

  const cancelFill = () => {
    if (fillTimer) clearTimeout(fillTimer);
    fillTimer = null;
  };

  /**
   * İpucu rakamını yerleştirir; seçim ve tablo tek güncellemede değişir (tek titreşim).
   * `charge`: hak burada mı düşsün. Yalnızca paneli atlayan yedek yolda; panelde hak açılışta
   * düşer.
   */
  const placeHint = (g: GameState, cell: CellIndex, d: number, charge: boolean) => {
    const values = g.values.slice();
    const notes = g.notes.slice();
    values[cell] = d;
    notes[cell] = 0;
    clearPeerNotes(notes, cell, d);
    commit(
      g,
      values,
      notes,
      charge ? { hintsLeft: g.hintsLeft - 1, hintsUsed: g.hintsUsed + 1 } : {},
      { selected: cell },
      { kind: 'ipucu', cell, digit: d, correct: d === g.solution[cell] },
    );
  };

  const canPlay = () => {
    const { game, paused, finishing } = get();
    return game !== null && !paused && !finishing && game.status === 'playing' ? game : null;
  };

  /**
   * Oyunu ekrana getirir. Ekrandaki ve kenardaki süren oyunlardan başka türde olanlar kenarda
   * kalır; aynı türden olan (eski normal oyun, başka günün günlük oyunu...) bırakılır.
   */
  const activate = (next: GameState) => {
    const { game, parked } = get();
    const others = [game, ...parked].filter(
      (g): g is GameState =>
        !!g && g.status === 'playing' && g.id !== next.id && g.mode !== next.mode,
    );
    cancelFill();
    set({ ...freshState(next), parked: others });
  };

  let noticeId = 0;
  const showNotice = (text: string) => set({ notice: { text, id: ++noticeId } });

  /**
   * Hücreye rakam ya da not yazar (tuş takımı ve sayı kilidi ortak kullanır). `also.selected`
   * verilirse seçim aynı güncellemede değişir (tek titreşim, tek duyuru).
   */
  const inputAt = (
    i: CellIndex,
    digit: number,
    noteMode: boolean,
    also: { selected?: CellIndex } = {},
  ) => {
    const g = canPlay();
    if (!g) return;
    if (digit < 1 || digit > 9 || isLocked(g, i)) {
      if (also.selected !== undefined) set({ selected: also.selected, hintInfo: null });
      return;
    }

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
      commit(g, values, notes, {}, also, { kind: 'not', cell: i, digit });
      return;
    }

    if (g.values[i] === digit) return; // aynı yanlış rakam tekrar sayılmaz
    const values = g.values.slice();
    const notes = g.notes.slice();
    values[i] = digit;
    notes[i] = 0;
    const correct = digit === g.solution[i];
    const move = { kind: 'yaz' as const, cell: i, digit, correct };
    if (correct) {
      clearPeerNotes(notes, i, digit);
      commit(g, values, notes, {}, also, move);
    } else {
      commit(g, values, notes, { mistakes: g.mistakes + 1 }, also, move);
    }
  };

  /** Hücreyi siler (silgi ve sayı kilidi ortak kullanır). */
  const eraseAt = (i: CellIndex, also: { selected?: CellIndex } = {}) => {
    const g = canPlay();
    if (!g || isLocked(g, i)) return;
    if (g.values[i] === 0 && g.notes[i] === 0) return;
    const values = g.values.slice();
    const notes = g.notes.slice();
    values[i] = 0;
    notes[i] = 0;
    commit(g, values, notes, {}, also, { kind: 'sil', cell: i });
  };

  return {
    game: null,
    parked: [],
    selected: null,
    noteMode: false,
    paused: false,
    history: [],
    runningSince: null,
    hintInfo: null,
    newRecord: false,
    lockMode: false,
    lockedDigit: null,
    notice: null,
    finishing: false,

    newGame(difficulty, seed) {
      // Yarım bırakılan normal oyun yalnızca silinir; istatistiğe işlenmez (Bölüm 12). Süren
      // günlük, kodlu ve haftalık oyunlar kenarda kalır.
      const symmetric = useSettingsStore.getState().symmetricPuzzles;
      const taken =
        seed === undefined
          ? takePuzzle(difficulty, symmetric)
          : generateNow(difficulty, seed >>> 0, symmetric);
      const { puzzle, solution } = taken.puzzle;
      activate(
        newState({
          mode: 'normal',
          difficulty,
          puzzle,
          solution,
          ...codeFields(difficulty, taken.seed),
        }),
      );
    },

    startDaily(dateKey) {
      const s = get();
      if (s.game?.mode === 'daily' && s.game.dailyDate === dateKey && s.game.status === 'playing')
        return;
      const resumed = savedDaily(s, dateKey);
      if (resumed) return activate(resumed);
      const { puzzle, solution, difficulty } = takeDaily(dateKey);
      activate(
        newState({
          mode: 'daily',
          dailyDate: dateKey,
          difficulty,
          puzzle,
          solution,
          ...codeFields(difficulty, dailySeed(dateKey)),
        }),
      );
    },

    resumeNormal() {
      const s = get();
      if (s.game?.mode === 'normal') return;
      const normal = savedNormal(s);
      if (normal) activate(normal);
    },

    startCode(data, duel = null) {
      if (!isSupportedVersion(data.version)) return false;
      const code = encodeCode(data);
      const s = get();
      const current = savedCode(s);
      if (current && current.code === code && sameDuel(current.duel, duel)) {
        if (s.game !== current) activate(current);
        return true;
      }
      const { puzzle, solution } = takeSeeded(data.difficulty, data.seed);
      activate(
        newState({
          mode: 'code',
          difficulty: data.difficulty,
          puzzle,
          solution,
          seed: data.seed,
          code,
          ...(duel ? { duel } : {}),
        }),
      );
      return true;
    },

    resumeCode() {
      const s = get();
      const g = savedCode(s);
      if (g && s.game !== g) activate(g);
    },

    startWeekly(weekKey) {
      const s = get();
      const resumed = savedWeekly(s, weekKey);
      if (resumed) {
        if (s.game !== resumed) activate(resumed);
        return;
      }
      const seed = weeklySeed(weekKey);
      const { puzzle, solution } = takeSeeded(WEEKLY_DIFFICULTY, seed);
      activate(
        newState({
          mode: 'weekly',
          weekKey,
          difficulty: WEEKLY_DIFFICULTY,
          puzzle,
          solution,
          ...codeFields(WEEKLY_DIFFICULTY, seed),
        }),
      );
    },

    restartSame() {
      const g = get().game;
      if (!g) return;
      cancelFill();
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
          moves: [],
          paidHintCell: undefined,
        }),
      );
    },

    select(i) {
      if (get().finishing) return; // otomatik bitirme sırasında tahta kapalı
      set({ selected: i, hintInfo: null });
    },

    moveSelection(dir) {
      if (get().finishing) return;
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
      const i = get().selected;
      if (i === null) return;
      inputAt(i, digit, get().noteMode);
    },

    erase() {
      const i = get().selected;
      if (i === null) return;
      eraseAt(i);
    },

    toggleLock() {
      if (get().lockMode) set({ lockMode: false, lockedDigit: null });
      else set({ lockMode: true, lockedDigit: null });
    },

    pressKey(digit) {
      const { lockMode, game } = get();
      if (!lockMode) return get().input(digit);
      if (!canPlay() || digit < 1 || digit > 9) return;
      if (game && remainingCount(game, digit) === 0) {
        showNotice(`${GENITIVE[digit]} hepsi yerleşti.`);
        return;
      }
      set({ lockedDigit: digit });
    },

    tapCell(i) {
      const { lockMode, lockedDigit, hintInfo, noteMode } = get();
      // İpucu paneli açıkken kilit geçici olarak devre dışı: normal seçim (paneli kapatır).
      if (!lockMode || hintInfo) return get().select(i);
      const g = canPlay();
      if (!g) return get().select(i);
      if (lockedDigit === null) {
        get().select(i);
        showNotice('Önce bir sayı seç');
        return;
      }
      if (isLocked(g, i)) return get().select(i); // verilen ve doğru hücreler etkilenmez
      const d = lockedDigit;
      const same = noteMode
        ? g.values[i] === d || (g.values[i] === 0 && hasNote(g.notes[i], d))
        : g.values[i] === d;
      if (same) {
        if (noteMode && g.values[i] === 0)
          inputAt(i, d, true, { selected: i }); // notu kaldır
        else eraseAt(i, { selected: i });
      } else {
        inputAt(i, d, noteMode, { selected: i });
      }
      // Kilitli sayının 9'u da yerleştiyse kilit kendiliğinden kapanır.
      const after = get().game;
      if (after && remainingCount(after, d) === 0) set({ lockMode: false, lockedDigit: null });
    },

    undo() {
      const g = canPlay();
      const { history } = get();
      if (!g || history.length === 0) return;
      const last = history[history.length - 1];
      // Hamle kaydı: değeri değişen hücre (her hamle en fazla bir hücrenin değerini değiştirir).
      const cell = last.values.findIndex((v, k) => v !== g.values[k]);
      const digit = cell >= 0 ? last.values[cell] : undefined;
      const moves = pushMove(g.moves, {
        t: now(g),
        kind: 'geri',
        cell,
        ...(cell >= 0 ? { digit, correct: digit !== 0 && digit === g.solution[cell] } : {}),
      });
      // Hata ve ipucu sayaçları geri alınmaz.
      set({
        game: { ...g, values: last.values, notes: last.notes, moves },
        history: history.slice(0, -1),
        hintInfo: null,
      });
      maybeAutoFinish(); // ör. son yanlış rakamı geri almak
    },

    hint(rng = Math.random) {
      const g = canPlay();
      if (!g) return;
      const { hintInfo } = get();

      // İkinci basış: açıklanan rakamı yerleştir. Hak panel açılırken düştü; burada düşmez
      // (son hak harcanmış olsa bile açık panelin rakamı yazılabilir).
      if (hintInfo) {
        placeHint(g, hintInfo.cell, hintInfo.digit, false);
        return;
      }
      if (g.hintsLeft <= 0) return;

      // İlk basış: bir sonraki mantıklı yerleştirmeyi bul ve açıkla. Notlar kullanılır; ama
      // oyuncunun notlarında doğru rakam eksikse mantık yanlış sonuç vermesin diye eklenir.
      const notes = g.notes.map((m, i) => (m ? m | noteBit(g.solution[i]) : 0));
      const chain = nextPlacement(correctValues(g), notes);
      if (chain) {
        const info = describeHint(chain);
        // Aynı hedefe (hakkı ödenmiş) ipucu tekrar açılırsa yeni hak düşmez.
        const paid = g.paidHintCell === info.cell;
        const game: GameState = paid
          ? g
          : {
              ...g,
              hintsLeft: g.hintsLeft - 1,
              hintsUsed: g.hintsUsed + 1,
              paidHintCell: info.cell,
            };
        set({ game, hintInfo: info, selected: info.cell, noteMode: false });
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
      placeHint(g, target, g.solution[target], true);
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
      const { game, paused, runningSince, finishing } = get();
      if (!game || paused || finishing || game.status !== 'playing' || runningSince !== null)
        return;
      set({ runningSince: Date.now() });
      // Koşulu zaten tutan oyun (ör. dolum yarıda kalıp yeniden açılan) hemen tamamlanır.
      maybeAutoFinish();
    },

    stopClock() {
      const { game, runningSince } = get();
      if (!game || runningSince === null) return;
      set({ game: foldTime(game, runningSince, Date.now()), runningSince: null });
    },

    pause() {
      const { game, runningSince, paused, finishing } = get();
      // Otomatik bitirme sürerken duraklatılmaz (süre zaten durdu, birkaç yüz ms'de biter).
      if (!game || game.status !== 'playing' || paused || finishing) return;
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
      maybeAutoFinish();
    },

    tick() {
      const { game, runningSince } = get();
      if (!game || runningSince === null) return;
      const now = Date.now();
      set({ game: foldTime(game, runningSince, now), runningSince: now });
    },

    async loadSaved() {
      const today = localDateKey();
      const week = isoWeekKey();
      const normal = parseGame(await loadJSON(KEYS.game));
      const rawDaily = parseGame(await loadJSON(dailyKey(today)));
      const daily = rawDaily?.mode === 'daily' && rawDaily.dailyDate === today ? rawDaily : null;
      const code = parseGame(await loadJSON(KEYS.code));
      const rawWeekly = parseGame(await loadJSON(KEYS.weekly));
      const weekly = rawWeekly?.mode === 'weekly' && rawWeekly.weekKey === week ? rawWeekly : null;
      // Önceki günlerin yarım günlük oyunları ve geçen haftanın denemesi silinir.
      for (const k of await listKeys()) {
        if (isDailyKey(k) && k !== dailyKey(today)) void removeKey(k);
      }
      if (rawWeekly && !weekly) void removeKey(KEYS.weekly);
      // Yükleme sürerken yeni oyun başlatıldıysa üzerine yazma.
      if (get().game) return;
      const games = [
        normal?.mode === 'normal' ? normal : null,
        daily,
        code?.mode === 'code' ? code : null,
        weekly,
      ].filter((g): g is GameState => g !== null);
      if (games.length) set({ ...freshState(games[0]), parked: games.slice(1) });
    },
  };
});

// ---------------------------------------------------------------------------
// Kalıcılık (Bölüm 10): her oyun değişikliğinden 300 ms sonra kaydet.
// Biten oyun kayıttan silinir; "Devam et" yalnızca süren oyun için görünür.

let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** Yuva başına son yazılan anahtar ve oyun; değişmeyen oyun yeniden yazılmaz. */
const written = new Map<GameMode, { key: string; game: GameState }>();
/** Boş olduğu bilinen (kaydı silinmiş) yuvalar; her kayıtta yeniden silinmez. */
const cleared = new Set<GameMode>();

/** Türün kayıt anahtarı (günlük oyun tarihine göre). */
function slotKey(g: GameState): string {
  if (g.mode === 'daily') return dailyKey(g.dailyDate!);
  if (g.mode === 'code') return KEYS.code;
  if (g.mode === 'weekly') return KEYS.weekly;
  return KEYS.game;
}

const FIXED_KEYS: Record<Exclude<GameMode, 'daily'>, string> = {
  normal: KEYS.game,
  code: KEYS.code,
  weekly: KEYS.weekly,
};

/**
 * Her tür kendi yuvasına yazılır: normal → KEYS.game, günlük → tarih anahtarı (Bölüm 13),
 * kodlu → KEYS.code, haftalık → KEYS.weekly (Faz 9). Biten veya bırakılan oyunun kaydı silinir.
 */
async function writeSave(): Promise<void> {
  const s = useGameStore.getState();
  const jobs: Promise<void>[] = [];
  for (const mode of GAME_MODES) {
    const g = savedOf(s, (x) => x.mode === mode);
    const prev = written.get(mode);
    const key = g ? slotKey(g) : null;
    if (prev && prev.key !== key) jobs.push(removeKey(prev.key));
    else if (!prev && !g && mode !== 'daily' && !cleared.has(mode)) {
      jobs.push(removeKey(FIXED_KEYS[mode]));
    }
    if (g && key) {
      if (prev?.key !== key || prev.game !== g) jobs.push(saveJSON(key, g));
      written.set(mode, { key, game: g });
      cleared.delete(mode);
    } else {
      written.delete(mode);
      cleared.add(mode);
    }
  }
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
