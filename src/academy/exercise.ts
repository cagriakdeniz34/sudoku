import {
  B,
  UNITS,
  findAllSteps,
  nextPlacement,
  nextStep,
  solve,
  type Step,
  type Technique,
} from '../engine';
import { TECHNIQUE_NAMES, blockerSentence, explainStep, unitPlace } from '../utils/hintText';
import type { AcademyPosition } from './data';
import { isPlacementTechnique } from './path';
import { maskMap, type Overlay } from './visual';

/**
 * Faz 11.2–11.3 — alıştırma ve ders mantığı (saf; arayüzden bağımsız test edilir).
 * Bir konumda tekniğin birden fazla örneği olabilir: oyuncunun cevabı grader'ın ilk bulduğu
 * örnekle değil, tekniğin bulunabilen tüm örnekleriyle karşılaştırılır.
 */

const bit = (d: number) => 1 << d;

/** Konumda grader'ın bulduğu adım (dersin örneği ve tam çözüm için). */
export function targetStep(pos: AcademyPosition, t: Technique): Step | null {
  const step = nextStep(pos.values, pos.cand);
  if (step && step.technique === t) return step;
  return findAllSteps(pos.values, pos.cand, t)[0] ?? null;
}

/** Yerleştirme adımı engelleyen bilgisiyle (ders ve çözümde "neden"i göstermek için). */
export function annotatedPlacement(pos: AcademyPosition, t: Technique): Step | null {
  const chain = nextPlacement(pos.values, pos.cand);
  if (chain && chain.eliminations.length === 0 && chain.placement.technique === t) {
    return chain.placement;
  }
  return targetStep(pos, t);
}

const solutions = new Map<string, number[] | null>();
function solutionOf(pos: AcademyPosition): number[] | null {
  if (!solutions.has(pos.from)) solutions.set(pos.from, solve(pos.values.slice()));
  return solutions.get(pos.from) ?? null;
}

export type PlacementResult = 'dogru' | 'baska' | 'yanlis';

/**
 * Yerleştirme alıştırması: doğru hücreye doğru rakam mı? Rakam doğru ama bu tekniğin bir örneği
 * değilse 'baska' (yanlış sayılmaz; oyuncuya hedef teknik hatırlatılır). Doğruysa eşleşen adım.
 */
export function checkPlacement(
  pos: AcademyPosition,
  t: Technique,
  cell: number,
  digit: number,
): { result: PlacementResult; step?: Step } {
  const steps = findAllSteps(pos.values, pos.cand, t);
  const hit = steps.find((s) => s.placements.some((p) => p.cell === cell && p.digit === digit));
  if (hit) return { result: 'dogru', step: hit };
  const sol = solutionOf(pos);
  return { result: sol && sol[cell] === digit ? 'baska' : 'yanlis' };
}

export type EliminationResult = 'dogru' | 'eksik' | 'bos' | 'yanlis';

/**
 * Eleme alıştırması: oyuncunun sildiği adaylar (hücre → maske) tekniğin bir örneğinin
 * sildikleriyle birebir aynı mı? Bir örneğin bir kısmıysa 'eksik' (yanlış sayılmaz).
 */
export function checkEliminations(
  pos: AcademyPosition,
  t: Technique,
  removed: Map<number, number>,
): { result: EliminationResult; step?: Step } {
  const picked = [...removed.entries()].filter(([, m]) => m !== 0);
  if (picked.length === 0) return { result: 'bos' };
  let partial = false;
  for (const step of findAllSteps(pos.values, pos.cand, t)) {
    const want = maskMap(step.eliminations);
    const inside = picked.every(([c, m]) => ((want.get(c) ?? 0) & m) === m);
    if (!inside) continue;
    const all = [...want.entries()].every(([c, m]) => ((removed.get(c) ?? 0) & m) === m);
    if (all) return { result: 'dogru', step };
    partial = true;
  }
  return { result: partial ? 'eksik' : 'yanlis' };
}

/** Oyuncunun silebileceği aday mı (hücrede gerçekten aday olarak duruyor mu). */
export const isCandidate = (pos: AcademyPosition, cell: number, digit: number): boolean =>
  pos.values[cell] === 0 && (pos.cand[cell] & bit(digit)) !== 0;

/** Görev cümlesi (alıştırmanın üstünde). */
export function taskText(t: Technique): string {
  const name = TECHNIQUE_NAMES[t];
  if (t === 'nakedSingle') return `Tek adayı olan bir hücre bul, rakamını yaz.`;
  if (t === 'hiddenSingle') {
    return `Bir satırda, sütunda ya da kutuda yalnızca bir yere gidebilen rakamı bul, yaz.`;
  }
  return `Bu konumda bir ${name} var. Silinecek adayların hücresine dokun, rakamına bas; sonra "Kontrol et".`;
}

/** Bir hücrenin kutusu. */
const boxOf = (cell: number) => UNITS[18 + B(cell)];

/**
 * Yanlış cevapta kısmi ipucu (Faz 11.3): desenin nerede olduğunu gösterir, cevabı vermez.
 * Tek adayda hedefin kutusu, gizli tekte birim, eleme tekniklerinde desen hücreleri.
 */
export function partialHint(step: Step): { text: string; overlay: Overlay } {
  if (step.technique === 'nakedSingle') {
    const { cell } = step.placements[0];
    return {
      text: 'İpucu: Vurgulanan kutuda adayı tek kalan bir hücre var.',
      overlay: { pattern: boxOf(cell) },
    };
  }
  if (step.technique === 'hiddenSingle') {
    const u = step.units[0];
    const d = step.digits[0];
    return {
      text: `İpucu: ${cap(unitPlace(u))} ${d} rakamının gidebileceği yerlere bak.`,
      overlay: { pattern: UNITS[u].slice() },
    };
  }
  const ds = step.digits;
  const what = step.technique === 'xyWing' ? 'adaylarına' : `${list(ds)} adaylarına`;
  return {
    text: `İpucu: Vurgulanan hücrelerin ${what} bak. Desen bu hücrelerde.`,
    overlay: { pattern: step.highlightCells.slice() },
  };
}

/** Tam çözüm katmanı (ikinci yanlışta ve dersin son karesinde). */
export function solutionOverlay(step: Step): Overlay {
  if (step.placements.length) {
    const { cell, digit } = step.placements[0];
    return {
      pattern: step.technique === 'hiddenSingle' ? UNITS[step.units[0]].slice() : [],
      target: cell,
      placed: { cell, digit },
      blockers: [...new Set((step.blockers ?? []).map((b) => b.cell))],
      crossed: step.excluded ?? [],
    };
  }
  return {
    pattern: step.highlightCells.slice(),
    keep: keepMap(step),
    strike: maskMap(step.eliminations),
  };
}

/** Desen hücrelerinde tekniği oluşturan adaylar. */
function keepMap(step: Step): Map<number, number> {
  const mask = step.digits.reduce((m, d) => m | bit(d), 0);
  return new Map(step.highlightCells.map((c) => [c, mask]));
}

export interface Frame {
  caption: string;
  overlay: Overlay;
}

/** "Örnek" ekranının adım adım açılan kareleri (Faz 11.2). */
export function exampleFrames(pos: AcademyPosition, t: Technique): Frame[] {
  const step = isPlacementTechnique(t) ? annotatedPlacement(pos, t) : targetStep(pos, t);
  if (!step) return [];
  if (step.placements.length) {
    const { cell, digit } = step.placements[0];
    const blockers = [...new Set((step.blockers ?? []).map((b) => b.cell))];
    if (t === 'hiddenSingle') {
      const unit = UNITS[step.units[0]].slice();
      return [
        {
          caption: `${cap(unitPlace(step.units[0]))} ${digit} rakamı nereye gelebilir?`,
          overlay: { pattern: unit },
        },
        {
          caption: blockerSentence(step),
          overlay: { pattern: unit, blockers, crossed: step.excluded ?? [] },
        },
        {
          caption: `${explainStep(step)} Oraya ${digit} yazılır.`,
          overlay: solutionOverlay(step),
        },
      ];
    }
    const peers = [...new Set(step.units.flatMap((u) => UNITS[u]))].filter((c) => c !== cell);
    return [
      {
        caption: 'Vurgulanan hücreye bak: satırında, sütununda ve kutusunda hangi rakamlar var?',
        overlay: { pattern: peers, target: cell },
      },
      { caption: blockerSentence(step), overlay: { pattern: peers, target: cell, blockers } },
      {
        caption: `${explainStep(step)} Oraya ${digit} yazılır.`,
        overlay: solutionOverlay(step),
      },
    ];
  }
  const what = t === 'xyWing' ? 'adaylarına' : `${list(step.digits)} adaylarına`;
  const n = step.eliminations.length;
  return [
    {
      caption: `Vurgulanan hücrelerin ${what} bak.`,
      overlay: { pattern: step.highlightCells.slice() },
    },
    {
      caption: explainStep(step),
      overlay: { pattern: step.highlightCells.slice(), keep: keepMap(step) },
    },
    {
      caption: `Üstü çizili ${n} aday silinir. Bu teknik rakam yazmaz, adayları azaltır; sonraki adımlar kolaylaşır.`,
      overlay: solutionOverlay(step),
    },
  ];
}

function list(ds: number[]): string {
  return ds.length <= 1 ? ds.join('') : `${ds.slice(0, -1).join(', ')} ve ${ds[ds.length - 1]}`;
}

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
