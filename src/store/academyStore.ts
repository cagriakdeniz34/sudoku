import { create } from 'zustand';

import { ACADEMY_PATH } from '../academy/path';
import type { Technique } from '../engine';
import { KEYS, loadJSON, saveJSON } from '../storage/persist';

/** Faz 11 — bir tekniğin akademi ilerlemesi. */
export interface TechniqueProgress {
  /** En iyi tur yıldızı (0 = hiç tur bitmedi, 1–3). */
  stars: number;
  /** Tamamlanan tur sayısı (sıradaki turun alıştırmalarını seçmek için). */
  rounds: number;
}

export type AcademyProgress = Partial<Record<Technique, TechniqueProgress>>;

const int = (v: unknown, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0;

export function parseProgress(raw: unknown): AcademyProgress {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: AcademyProgress = {};
  for (const t of ACADEMY_PATH) {
    const p = o[t];
    if (!p || typeof p !== 'object') continue;
    const r = p as Record<string, unknown>;
    const rounds = int(r.rounds, 1e6);
    if (!rounds) continue;
    out[t] = { stars: Math.max(1, int(r.stars, 3)), rounds };
  }
  return out;
}

/** Saf hesap: biten turu ilerlemeye işler (en iyi yıldız korunur). */
export function applyRound(prev: AcademyProgress, t: Technique, stars: number): AcademyProgress {
  const cur = prev[t];
  return {
    ...prev,
    [t]: { stars: Math.max(cur?.stars ?? 0, stars), rounds: (cur?.rounds ?? 0) + 1 },
  };
}

/** Teknik → yıldız (kilit hesabı için). */
export const starsOf = (p: AcademyProgress): Partial<Record<Technique, number>> =>
  Object.fromEntries(Object.entries(p).map(([t, v]) => [t, v!.stars]));

interface AcademyStore {
  progress: AcademyProgress;
  hydrated: boolean;
  load(): Promise<void>;
  recordRound(t: Technique, stars: number): void;
}

export const useAcademyStore = create<AcademyStore>()((set, get) => ({
  progress: {},
  hydrated: false,

  async load() {
    set({ progress: parseProgress(await loadJSON(KEYS.academy)), hydrated: true });
  },

  recordRound(t, stars) {
    const progress = applyRound(get().progress, t, stars);
    set({ progress });
    void saveJSON(KEYS.academy, progress);
  },
}));
