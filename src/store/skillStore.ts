import { create } from 'zustand';

import type { PuzzleAnalysis, Technique } from '../engine';
import { KEYS, loadJSON, saveJSON } from '../storage/persist';
import { analysisFor, placementWaits, replayGame } from '../utils/gameReplay';
import type { GameState } from './gameStore';

/**
 * Faz 10.4 — yetenek profili. Her biten oyunda (kodlu/günlük dahil), başta boş olan ve
 * oyuncunun uğraştığı her hücre, hücre → teknik eşlemesine (yaklaşık) göre bir tekniğe sayılır.
 */
export interface TechniqueSkill {
  /** Bu tekniği gerektiren kaç hücreyle karşılaşıldı (çözülen, ipucu alınan veya hata yapılan). */
  gorulen: number;
  /** Kaçında en az bir hata yapıldı. */
  hata: number;
  /** Kaçı ipucuyla yerleşti. */
  ipucu: number;
  /** Oyuncunun kendisi çözdüğü hücrelerde ortalama bekleme süresi (ms). */
  ortSure: number;
  /** Ortalamaya giren hücre sayısı. */
  sureSayi: number;
}

export type Skills = Partial<Record<Technique, TechniqueSkill>>;

export const ALL_TECHNIQUES: Technique[] = [
  'nakedSingle',
  'hiddenSingle',
  'nakedPair',
  'pointing',
  'boxLine',
  'nakedTriple',
  'hiddenPair',
  'hiddenTriple',
  'xWing',
  'swordfish',
  'xyWing',
];

/** Zayıf teknik için gereken en az görülme. */
export const MIN_SEEN = 5;

const empty = (): TechniqueSkill => ({ gorulen: 0, hata: 0, ipucu: 0, ortSure: 0, sureSayi: 0 });

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

export function parseSkills(raw: unknown): Skills {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: Skills = {};
  for (const t of ALL_TECHNIQUES) {
    const s = o[t];
    if (!s || typeof s !== 'object') continue;
    const r = s as Record<string, unknown>;
    const gorulen = num(r.gorulen);
    if (!gorulen) continue;
    out[t] = {
      gorulen,
      hata: Math.min(gorulen, num(r.hata)),
      ipucu: Math.min(gorulen, num(r.ipucu)),
      ortSure: num(r.ortSure),
      sureSayi: num(r.sureSayi),
    };
  }
  return out;
}

/** Saf hesap: biten oyunu profile işler. Hamle kaydı yoksa (eski kayıt) değişmez. */
export function applyGame(prev: Skills, game: GameState, analysis: PuzzleAnalysis): Skills {
  if (game.status === 'playing' || game.moves.length === 0) return prev;
  const replay = replayGame(game);
  const waits = new Map(placementWaits(replay).map((w) => [w.cell, w.wait]));
  const next: Skills = { ...prev };
  replay.cells.forEach((c, cell) => {
    const t = analysis.cellTechnique[cell];
    if (!t || game.puzzle[cell] !== 0) return;
    // Otomatik bitirmenin doldurduğu hücreyi oyuncu çözmedi; yalnızca önceden hata yaptıysa sayılır.
    const solved = c.correctAt !== null && !c.auto;
    const touched = solved || c.mistakes > 0;
    if (!touched) return;
    const s = { ...(next[t] ?? empty()) };
    s.gorulen++;
    if (c.mistakes > 0) s.hata++;
    if (c.byHint) s.ipucu++;
    const wait = waits.get(cell);
    if (solved && !c.byHint && wait !== undefined) {
      s.ortSure = (s.ortSure * s.sureSayi + wait) / (s.sureSayi + 1);
      s.sureSayi++;
    }
    next[t] = s;
  });
  return next;
}

/** Başarı oranı (0–100): ipucusuz ve hatasız çözülen hücrelerin payı. */
export const successRate = (s: TechniqueSkill): number =>
  Math.round((100 * Math.max(0, s.gorulen - Math.max(s.hata, s.ipucu))) / s.gorulen);

/**
 * Zayıf teknik: en az MIN_SEEN kez görülmüş teknikler arasında, hata/ipucu oranı ile süre
 * puanının (tekniğin ortalama süresi / tüm tekniklerin ortalaması) toplamı en kötü olan.
 * Karşılaştırılacak en az iki teknik yoksa null ("henüz yeterli veri yok").
 */
export function weakTechnique(skills: Skills): Technique | null {
  const eligible = ALL_TECHNIQUES.filter((t) => (skills[t]?.gorulen ?? 0) >= MIN_SEEN);
  if (eligible.length < 2) return null;
  let timeSum = 0;
  let timeCount = 0;
  for (const t of eligible) {
    timeSum += skills[t]!.ortSure * skills[t]!.sureSayi;
    timeCount += skills[t]!.sureSayi;
  }
  const avg = timeCount ? timeSum / timeCount : 0;
  let worst: Technique | null = null;
  let worstScore = -Infinity;
  for (const t of eligible) {
    const s = skills[t]!;
    const fail = (s.hata + s.ipucu) / s.gorulen;
    const time = avg > 0 && s.sureSayi ? Math.min(3, s.ortSure / avg) : 1;
    // Hata/ipucu oranı (0–1) baskın; süre (0–3, ortalama 1) ikincil ağırlıkla eklenir.
    const score = fail + 0.25 * time;
    if (score > worstScore) {
      worst = t;
      worstScore = score;
    }
  }
  return worst;
}

interface SkillStore {
  skills: Skills;
  hydrated: boolean;
  load(): Promise<void>;
  recordGame(game: GameState): void;
  reset(): void;
}

export const useSkillStore = create<SkillStore>()((set, get) => {
  const persist = () => void saveJSON(KEYS.skills, get().skills);
  return {
    skills: {},
    hydrated: false,

    async load() {
      set({ skills: parseSkills(await loadJSON(KEYS.skills)), hydrated: true });
    },

    recordGame(game) {
      const { skills } = get();
      const next = applyGame(skills, game, analysisFor(game.puzzle));
      if (next === skills) return;
      set({ skills: next });
      persist();
    },

    reset() {
      set({ skills: {} });
      persist();
    },
  };
});
