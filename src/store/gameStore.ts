import { create } from 'zustand';

import { C, PEERS, R, generate, mulberry32, type Difficulty } from '../engine';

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
export const MAX_HISTORY = 300;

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

function newSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

interface GameStore {
  game: GameState | null;
  selected: CellIndex | null;
  noteMode: boolean;
  paused: boolean;
  history: HistoryEntry[];

  newGame(difficulty: Difficulty, seed?: number): void;
  select(i: CellIndex | null): void;
  moveSelection(dir: Direction): void;
  input(digit: number): void;
  erase(): void;
  undo(): void;
  toggleNoteMode(): void;
  tick(deltaMs: number): void;
}

export const useGameStore = create<GameStore>()((set, get) => {
  /** Tabloyu değiştirmeden önce anlık görüntü alır ve yeni değerleri yazar. */
  const commit = (g: GameState, values: number[], notes: number[], extra: Partial<GameState>) => {
    const history = [...get().history, { values: g.values, notes: g.notes }];
    if (history.length > MAX_HISTORY) history.shift();
    const won = values.every((v, i) => v === g.solution[i]);
    set({
      game: { ...g, ...extra, values, notes, status: won ? 'won' : g.status },
      history,
    });
  };

  return {
    game: null,
    selected: null,
    noteMode: false,
    paused: false,
    history: [],

    newGame(difficulty, seed = newSeed()) {
      const { puzzle, solution } = generate(difficulty, mulberry32(seed));
      set({
        game: {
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
        },
        selected: null,
        noteMode: false,
        paused: false,
        history: [],
      });
    },

    select(i) {
      set({ selected: i });
    },

    moveSelection(dir) {
      const cur = get().selected ?? 40;
      let r = R(cur);
      let c = C(cur);
      if (dir === 'up') r = Math.max(0, r - 1);
      if (dir === 'down') r = Math.min(8, r + 1);
      if (dir === 'left') c = Math.max(0, c - 1);
      if (dir === 'right') c = Math.min(8, c + 1);
      set({ selected: r * 9 + c });
    },

    input(digit) {
      const { game: g, selected: i, noteMode, paused } = get();
      if (!g || i === null || paused || g.status !== 'playing') return;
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
        for (const p of PEERS[i]) notes[p] &= ~noteBit(digit);
        commit(g, values, notes, {});
      } else {
        commit(g, values, notes, { mistakes: g.mistakes + 1 });
      }
    },

    erase() {
      const { game: g, selected: i, paused } = get();
      if (!g || i === null || paused || g.status !== 'playing') return;
      if (isLocked(g, i)) return;
      if (g.values[i] === 0 && g.notes[i] === 0) return;
      const values = g.values.slice();
      const notes = g.notes.slice();
      values[i] = 0;
      notes[i] = 0;
      commit(g, values, notes, {});
    },

    undo() {
      const { game: g, history, paused } = get();
      if (!g || paused || g.status !== 'playing' || history.length === 0) return;
      const last = history[history.length - 1];
      // Hata ve ipucu sayaçları geri alınmaz.
      set({
        game: { ...g, values: last.values, notes: last.notes },
        history: history.slice(0, -1),
      });
    },

    toggleNoteMode() {
      set({ noteMode: !get().noteMode });
    },

    tick(deltaMs) {
      const { game: g, paused } = get();
      if (!g || paused || g.status !== 'playing' || deltaMs <= 0) return;
      set({ game: { ...g, elapsedMs: g.elapsedMs + deltaMs } });
    },
  };
});
