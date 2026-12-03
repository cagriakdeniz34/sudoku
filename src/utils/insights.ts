import { TECHNIQUE_LEVEL, type PuzzleAnalysis, type Technique } from '../engine';
import type { GameState } from '../store/gameStore';
import { formatTime } from './format';
import { longestStall, replayGame, type Replay, type Stall } from './gameReplay';
import { TECHNIQUE_NAMES } from './hintText';

/**
 * Faz 10.3 — oyun sonu analizi. Hücre → teknik eşlemesi yaklaşık olduğu için (bkz.
 * engine/analysis) cümleler kesin konuşmaz: "büyük ihtimalle", "çoğunlukla".
 */

export interface TechniqueChip {
  technique: Technique;
  count: number;
}

export interface Report {
  /** Bulmacanın gerektirdiği teknikler, zordan kolaya. */
  chips: TechniqueChip[];
  replay: Replay;
  stall: Stall | null;
  /** 2–3 içgörü cümlesi. */
  insights: string[];
}

type ReportGame = Pick<
  GameState,
  'puzzle' | 'solution' | 'moves' | 'elapsedMs' | 'status' | 'hintsUsed' | 'mistakes'
>;

const name = (t: Technique) => TECHNIQUE_NAMES[t];
/** "Gizli tek" → "gizli tek" (cümle içinde); X-Wing gibi özel adlar korunur. */
const inline = (t: Technique) => {
  const n = name(t);
  return /^[A-Z]{1,2}-/.test(n) || n === 'Swordfish'
    ? n
    : n.charAt(0).toLocaleLowerCase('tr') + n.slice(1);
};

/** En çok tekrar eden teknik ve payı. */
function topTechnique(list: (Technique | null)[]): { technique: Technique; share: number } | null {
  const counts = new Map<Technique, number>();
  for (const t of list) if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
  let best: Technique | null = null;
  for (const [t, n] of counts) {
    if (
      !best ||
      n > counts.get(best)! ||
      (n === counts.get(best)! && TECHNIQUE_LEVEL[t] > TECHNIQUE_LEVEL[best])
    )
      best = t;
  }
  return best ? { technique: best, share: counts.get(best)! / list.filter(Boolean).length } : null;
}

/** Şablonlar: her biri koşulu tutarsa bir cümle döner (öncelik sırası dizideki sıradır). */
export interface InsightContext {
  game: ReportGame;
  analysis: PuzzleAnalysis;
  replay: Replay;
  stall: Stall | null;
}

/** Hatasız ve ipucusuz kazanma. */
export function cleanSolveInsight({ game, analysis }: InsightContext): string | null {
  if (game.status !== 'won' || game.hintsUsed > 0 || game.mistakes > 0) return null;
  const h = analysis.hardest;
  if (h && TECHNIQUE_LEVEL[h] >= 2) {
    return `Bu bulmacayı hiç ipucu kullanmadan, en zor tekniği (${inline(h)}) de bularak çözdün.`;
  }
  return 'Bu bulmacayı hiç ipucu kullanmadan ve hatasız çözdün.';
}

/** En uzun takılma ve büyük ihtimalle gerektirdiği teknik. */
export function stallInsight({ analysis, replay, stall }: InsightContext): string | null {
  if (!stall || stall.cell === null) return null;
  const length = stall.to - stall.from;
  const placements = replay.series.length - 1;
  const average = replay.total / Math.max(1, placements);
  if (length < 20_000 || length < 2 * average) return null;
  const t = analysis.cellTechnique[stall.cell];
  if (!t) return null;
  const range = `En çok ${formatTime(stall.from)} ile ${formatTime(stall.to)} arasında takıldın`;
  // Temel tekniklerde "gerektiriyordu" yanıltıcı olur: orada zor bir şey yoktu, bir şey gözden kaçtı.
  if (TECHNIQUE_LEVEL[t] < 2)
    return `${range}; o noktada büyük ihtimalle bir ${inline(t)} gözden kaçtı.`;
  return `${range}; bu bölüm büyük ihtimalle ${inline(t)} gerektiriyordu.`;
}

/** Hataların hangi teknik gereken hücrelerde toplandığı. */
export function mistakeInsight({ analysis, replay }: InsightContext): string | null {
  const list: (Technique | null)[] = [];
  replay.cells.forEach((c, i) => {
    for (let k = 0; k < c.mistakes; k++) list.push(analysis.cellTechnique[i]);
  });
  const top = topTechnique(list);
  if (!top) return null;
  if (list.length === 1) return `Yaptığın hata ${inline(top.technique)} gereken bir hücredeydi.`;
  if (top.share < 0.5) return null;
  return `Hatalarının çoğu ${inline(top.technique)} gereken hücrelerdeydi.`;
}

/** İpuçlarının hangi teknik gereken yerlerde kullanıldığı. */
export function hintInsight({ game, analysis }: InsightContext): string | null {
  const list = game.moves
    .filter((m) => m.kind === 'ipucu' && m.cell >= 0)
    .map((m) => analysis.cellTechnique[m.cell]);
  const top = topTechnique(list);
  if (!top) return null;
  if (list.length === 1)
    return `İpucunu büyük ihtimalle ${inline(top.technique)} gereken bir yerde kullandın.`;
  if (top.share < 0.5) return null;
  return `İpuçlarını çoğunlukla ${inline(top.technique)} gereken yerlerde kullandın.`;
}

/** En zor tekniğin gerektiği hücreleri oyuncu kendisi bulduysa. */
export function hardestSelfInsight({ game, analysis, replay }: InsightContext): string | null {
  const h = analysis.hardest;
  if (game.status !== 'won' || !h || TECHNIQUE_LEVEL[h] < 2) return null;
  const cells = analysis.cellTechnique.flatMap((t, i) => (t === h ? [i] : []));
  if (!cells.length || cells.some((i) => replay.cells[i].byHint || replay.cells[i].mistakes))
    return null;
  return `${name(h)} gereken ${cells.length === 1 ? 'adımı' : 'adımları'} ipucusuz ve hatasız buldun.`;
}

/** Kaybedilen oyunda bulmacanın zor kısmı. */
export function lostInsight({ game, analysis }: InsightContext): string | null {
  const h = analysis.hardest;
  if (game.status !== 'lost' || !h || TECHNIQUE_LEVEL[h] < 2) return null;
  return `Bu bulmacanın en zor kısmı büyük ihtimalle ${inline(h)} gerektiriyordu.`;
}

/** Her zaman uygulanabilen genel cümle: hücrelerin çoğu hangi teknikle çözülüyor. */
export function flowInsight({ analysis }: InsightContext): string | null {
  const top = topTechnique(analysis.cellTechnique);
  if (!top) return null;
  return `Bu bulmacanın hücreleri çoğunlukla ${inline(top.technique)} ile çözülüyor.`;
}

export const INSIGHTS = [
  cleanSolveInsight,
  stallInsight,
  mistakeInsight,
  hintInsight,
  hardestSelfInsight,
  lostInsight,
  flowInsight,
];

export function buildReport(game: ReportGame, analysis: PuzzleAnalysis): Report {
  const replay = replayGame(game);
  const stall = longestStall(replay);
  const ctx: InsightContext = { game, analysis, replay, stall };
  const insights: string[] = [];
  for (const f of INSIGHTS) {
    if (insights.length === 3) break;
    const s = f(ctx);
    // Genel cümle yalnızca iki cümleye tamamlamak için kullanılır.
    if (s && (f !== flowInsight || insights.length < 2)) insights.push(s);
  }
  const chips = (Object.entries(analysis.counts) as [Technique, number][])
    .map(([technique, count]) => ({ technique, count }))
    .sort(
      (a, b) => TECHNIQUE_LEVEL[b.technique] - TECHNIQUE_LEVEL[a.technique] || b.count - a.count,
    );
  return { chips, replay, stall, insights };
}
