import type { Blocker, HintChain, Step, Technique } from '../engine';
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
function list(ds: (number | string)[]): string {
  return ds.length <= 1 ? ds.join('') : `${ds.slice(0, -1).join(', ')} ve ${ds[ds.length - 1]}`;
}

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);

/** Tek bir adımın açıklaması (vurgulanan hücrelere "bu satırda" vb. diye atıf yapar). */
export function explainStep(step: Step): string {
  const [d] = step.digits;
  const u = step.units[0];
  switch (step.technique) {
    case 'nakedSingle':
      return `Bu hücreye yalnızca ${d} gelebilir.`;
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

/** Kutuların konum adları ("sol üst kutuda"); oyuncular kutu numarasını bilmez. */
const BOX_NAMES = [
  'sol üst',
  'üst orta',
  'sağ üst',
  'sol orta',
  'orta',
  'sağ orta',
  'sol alt',
  'alt orta',
  'sağ alt',
];

/** Birimin sıra adıyla konumu: "2. satırda", "7. sütunda", "sol üst kutuda". */
export function unitPlace(u: number): string {
  if (u < 9) return `${u + 1}. satırda`;
  if (u < 18) return `${u - 8}. sütunda`;
  return `${BOX_NAMES[u - 18]} kutuda`;
}

const byUnit = (a: number, b: number) => a - b; // satırlar, sonra sütunlar, sonra kutular

/** Notlarla veya önceki elemelerle (dolu bir hücre olmadan) dışlananlar için ortak ifade. */
const BY_LOGIC = 'notlarla veya önceki elemelerle';

/**
 * Yerleştirmenin "neden"ini anlatan cümle (engelleyen rakamlar). Gizli tekte: diğer hücrelere
 * rakamın neden gelemediği; tek adayda: diğer rakamların neden gelemediği.
 */
export function blockerSentence(step: Step): string {
  const { digit: d } = step.placements[0];
  const blockers = step.blockers ?? [];
  if (step.technique === 'hiddenSingle') {
    const excluded = step.excluded ?? [];
    if (excluded.length === 0) return `Bu ${LOC[kindOf(step.units[0])]}ki tek boş hücre burası.`;
    const covered = new Set(blockers.flatMap((b) => b.covers));
    const rest = excluded.filter((e) => !covered.has(e)).length;
    const units = [...new Set(blockers.map((b) => b.unit))].sort(byUnit);
    if (units.length === 0) return `Diğer hücrelerden ${d} ${BY_LOGIC} silindi.`;
    const main = `Diğer hücrelere ${d} gelemez: ${list(units.map(unitPlace))} zaten ${d} var.`;
    return rest ? `${main} Kalan hücrelerden ${d} ${BY_LOGIC} silindi.` : main;
  }
  // Tek aday: birim birim hangi rakamların zaten bulunduğu.
  const groups = new Map<number, number[]>();
  for (const b of blockers) groups.set(b.unit, [...(groups.get(b.unit) ?? []), b.digit]);
  const parts = [...groups.entries()]
    .sort(([a], [b]) => byUnit(a, b))
    .map(([u, ds]) => `${unitPlace(u)} ${list(ds.sort())}`);
  const found = new Set(blockers.map((b) => b.digit));
  const missing = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((e) => e !== d && !found.has(e));
  if (parts.length === 0) return `Diğer rakamlar ${BY_LOGIC} silindi.`;
  const main = `Başka rakam gelemez: ${parts.join('; ')} zaten var.`;
  return missing.length ? `${main} ${list(missing)} ise ${BY_LOGIC} silindi.` : main;
}

/** Notlarda gösterilecek aday katmanı (aday eleyen tekniklerde). */
export interface HintMark {
  cell: number;
  /** Gösterilecek adaylar (bit d = rakam d). */
  mask: number;
  /** Tekniği oluşturan adaylar (vurgulu). */
  keep: number;
  /** Silinecek adaylar (üstü çizili). */
  strike: number;
}

export interface HintInfo {
  /** Anlatılan teknik (başlığa dokununca akademideki dersi açılır, Faz 11.5). */
  technique: Technique;
  title: string;
  text: string;
  /** Vurgulanacak desen hücreleri. */
  cells: number[];
  /** Yerleştirilecek rakam ve hücresi. */
  cell: number;
  digit: number;
  /** Engelleyen dolu hücreler (ayrı vurgu). */
  blockers: number[];
  /** Rakamın gelemeyeceği hücreler (✕). */
  crossed: number[];
  /** Aday eleyen tekniklerde notlarda gösterilecek katman. */
  marks: HintMark[];
}

const maskOf = (ds: number[]) => ds.reduce((m, d) => m | (1 << d), 0);
const blockerCells = (bs: Blocker[] | undefined) => [...new Set((bs ?? []).map((b) => b.cell))];

/** Eleme adımının notlarda nasıl görüneceği: desen adayları vurgulu, silinenler üstü çizili. */
function marksFor(step: Step, before: number[]): HintMark[] {
  const strike = new Map<number, number>();
  for (const { cell, digit } of step.eliminations) {
    strike.set(cell, (strike.get(cell) ?? 0) | (1 << digit));
  }
  const keepMask = maskOf(step.digits);
  const pattern = new Set(step.highlightCells);
  const cells = [...new Set([...step.highlightCells, ...strike.keys()])];
  return cells
    .filter((c) => before[c])
    .map((c) => ({
      cell: c,
      mask: before[c],
      keep: pattern.has(c) ? before[c] & keepMask : 0,
      strike: strike.get(c) ?? 0,
    }));
}

/**
 * Bir ipucu zincirini oyuncuya gösterilecek metne ve tahta katmanına çevirir. Zincirde eleme
 * adımı varsa en zoru anlatılır (adayları notlarda gösterilir) ve sonuç olarak yerleştirme
 * söylenir; yoksa yerleştirmenin kendisi anlatılır. Her durumda engelleyen rakamlar cümlesi
 * eklenir ve engelleyenler, ✕ hücreleri tahtada gösterilir.
 */
export function describeHint(chain: HintChain): HintInfo {
  const p = chain.placement;
  const { cell, digit } = p.placements[0];
  const why = blockerSentence(p);
  const common = {
    cell,
    digit,
    blockers: blockerCells(p.blockers),
    crossed: p.excluded ?? [],
  };
  if (chain.eliminations.length === 0) {
    return {
      ...common,
      technique: p.technique,
      title: TECHNIQUE_NAMES[p.technique],
      text: `${explainStep(p)} ${why}`,
      cells: p.highlightCells,
      marks: [],
    };
  }
  let k = 0;
  chain.eliminations.forEach((s, i) => {
    if (TECHNIQUE_LEVEL[s.technique] > TECHNIQUE_LEVEL[chain.eliminations[k].technique]) k = i;
  });
  const key = chain.eliminations[k];
  return {
    ...common,
    technique: key.technique,
    title: TECHNIQUE_NAMES[key.technique],
    text: `${cap(explainStep(key))} Bu sayede hedef hücreye yalnızca ${digit} gelebilir. ${why}`,
    cells: key.highlightCells,
    marks: marksFor(key, chain.before[k]),
  };
}
