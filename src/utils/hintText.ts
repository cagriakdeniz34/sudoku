import type { HintChain, Step, Technique } from '../engine';
import { TECHNIQUE_LEVEL } from '../engine';

/** Tekniklerin Türkçe adları (ipucu başlığı). */
export const TECHNIQUE_NAMES: Record<Technique, string> = {
  nakedSingle: 'Tek aday',
  hiddenSingle: 'Gizli tek',
  nakedPair: 'Açık ikili',
  nakedTriple: 'Açık üçlü',
  pointing: 'Gösteren ikili',
  boxLine: 'Kutu–çizgi eşlemesi',
  hiddenPair: 'Gizli ikili',
  hiddenTriple: 'Gizli üçlü',
  xWing: 'X-Wing',
  swordfish: 'Swordfish',
  xyWing: 'XY-Wing',
};

type Kind = 'satır' | 'sütun' | 'kutu';

const kindOf = (u: number): Kind => (u < 9 ? 'satır' : u < 18 ? 'sütun' : 'kutu');

/** "bu satırda", "bu sütunda", "bu kutuda" */
const LOC: Record<Kind, string> = { satır: 'satırda', sütun: 'sütunda', kutu: 'kutuda' };
/** "satırın", "sütunun", "kutunun" */
const GEN: Record<Kind, string> = { satır: 'satırın', sütun: 'sütunun', kutu: 'kutunun' };
/** "satırların", "sütunların" */
const GEN_PL: Record<Kind, string> = {
  satır: 'satırların',
  sütun: 'sütunların',
  kutu: 'kutuların',
};

/** [1, 2, 3] → "1, 2 ve 3" */
function list(ds: number[]): string {
  return ds.length <= 1 ? ds.join('') : `${ds.slice(0, -1).join(', ')} ve ${ds[ds.length - 1]}`;
}

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);

/** Tek bir adımın açıklaması (vurgulanan hücrelere "bu satırda" vb. diye atıf yapar). */
export function explainStep(step: Step): string {
  const [d] = step.digits;
  const u = step.units[0];
  switch (step.technique) {
    case 'nakedSingle':
      return `Bu hücreye yalnızca ${d} gelebilir: satırı, sütunu ve kutusu diğer rakamları dışarıda bırakıyor.`;
    case 'hiddenSingle':
      return `Bu ${LOC[kindOf(u)]} ${d} yalnızca bir hücreye gidebilir.`;
    case 'nakedPair':
    case 'nakedTriple': {
      const n = step.technique === 'nakedPair' ? 'iki' : 'üç';
      const k = kindOf(u);
      return (
        `Bu ${LOC[k]} vurgulanan ${n} hücre yalnızca ${list(step.digits)} alabilir; ` +
        `bu yüzden ${GEN[k]} diğer hücrelerinde ${list(step.digits)} olamaz.`
      );
    }
    case 'pointing': {
      const line = kindOf(step.units[1]);
      return (
        `Bu kutuda ${d} yalnızca vurgulanan ${LOC[line]} olabilir; ` +
        `bu yüzden o ${GEN[line]} kutu dışındaki hücrelerinde ${d} olamaz.`
      );
    }
    case 'boxLine': {
      const line = kindOf(u);
      return (
        `Bu ${LOC[line]} ${d} yalnızca tek bir kutunun içinde olabilir; ` +
        `bu yüzden o kutunun diğer hücrelerinde ${d} olamaz.`
      );
    }
    case 'hiddenPair':
    case 'hiddenTriple': {
      const n = step.technique === 'hiddenPair' ? 'iki' : 'üç';
      return (
        `Bu ${LOC[kindOf(u)]} ${list(step.digits)} yalnızca vurgulanan ${n} hücreye gidebilir; ` +
        `bu hücrelerin diğer adayları silinir.`
      );
    }
    case 'xWing':
    case 'swordfish': {
      const n = step.technique === 'xWing' ? 'iki' : 'üç';
      const base = kindOf(u);
      const cover: Kind = base === 'satır' ? 'sütun' : 'satır';
      return (
        `${d}, vurgulanan ${n} ${LOC[base]} yalnızca aynı ${n} ${LOC[cover]} olabilir ` +
        `(${TECHNIQUE_NAMES[step.technique]}); bu yüzden o ${GEN_PL[cover]} diğer hücrelerinde ` +
        `${d} olamaz.`
      );
    }
    case 'xyWing': {
      const [a, b, z] = step.digits;
      return (
        `Ortadaki hücre ${a} ya da ${b}, kanatlar ${a}/${z} ve ${b}/${z} alabilir (XY-Wing). ` +
        `Ortadaki hangisi olursa olsun kanatlardan biri ${z} olur; ` +
        `bu yüzden iki kanadı da gören hücrelerde ${z} olamaz.`
      );
    }
  }
}

export interface HintInfo {
  title: string;
  text: string;
  /** Vurgulanacak desen hücreleri. */
  cells: number[];
  /** Yerleştirilecek rakam ve hücresi. */
  cell: number;
  digit: number;
}

/**
 * Bir ipucu zincirini oyuncuya gösterilecek metne çevirir. Zincirde eleme adımı varsa en zoru
 * anlatılır ve sonuç olarak yerleştirme söylenir; yoksa yerleştirmenin kendisi anlatılır.
 */
export function describeHint(chain: HintChain): HintInfo {
  const { cell, digit } = chain.placement.placements[0];
  if (chain.eliminations.length === 0) {
    return {
      title: TECHNIQUE_NAMES[chain.placement.technique],
      text: explainStep(chain.placement),
      cells: chain.placement.highlightCells,
      cell,
      digit,
    };
  }
  const key = chain.eliminations.reduce((best, s) =>
    TECHNIQUE_LEVEL[s.technique] > TECHNIQUE_LEVEL[best.technique] ? s : best,
  );
  return {
    title: TECHNIQUE_NAMES[key.technique],
    text: `${cap(explainStep(key))} Bu sayede seçili hücreye yalnızca ${digit} gelebilir.`,
    cells: key.highlightCells,
    cell,
    digit,
  };
}
