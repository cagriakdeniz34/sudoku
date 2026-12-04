import { B, C, PEERS, R, UNITS } from './constants';

export type Difficulty = 'kolay' | 'orta' | 'zor' | 'uzman';

export type Technique =
  | 'nakedSingle'
  | 'hiddenSingle'
  | 'nakedPair'
  | 'nakedTriple'
  | 'pointing'
  | 'boxLine'
  | 'hiddenPair'
  | 'hiddenTriple'
  | 'xWing'
  | 'swordfish'
  | 'xyWing';

export interface CellDigit {
  cell: number;
  digit: number;
}

export interface Step {
  technique: Technique;
  /** Yerleştirilen rakamlar. */
  placements: CellDigit[];
  /** Silinen adaylar. */
  eliminations: CellDigit[];
  /** Akıllı ipucunda gösterilecek hücreler (deseni oluşturan hücreler). */
  highlightCells: number[];
  /** Desende rol oynayan rakamlar (ipucu metni için). */
  digits: number[];
  /** Desenin geçtiği birimler (UNITS indeksi: 0–8 satır, 9–17 sütun, 18–26 kutu). */
  units: number[];
  /**
   * Yalnızca nextPlacement'ın döndürdüğü yerleştirme adımında: rakamı başka yere sokmayan
   * (gizli tek) ya da diğer rakamları bu hücreye sokmayan (tek aday) dolu hücreler.
   */
  blockers?: Blocker[];
  /** Yalnızca gizli tek yerleştirmesinde: birimde rakamın gelemeyeceği diğer boş hücreler. */
  excluded?: number[];
}

/** Bir rakamı bir veya birkaç hücreden dışlayan dolu hücre. */
export interface Blocker {
  /** Engelleyen (dolu) hücre. */
  cell: number;
  /** İçindeki rakam. */
  digit: number;
  /** Engellemenin geçtiği birim (UNITS indeksi): engelleyenle engellenen hücrenin ortak birimi. */
  unit: number;
  /** Bu engelleyenin dışladığı hücreler (gizli tek) veya hedef hücre (tek aday). */
  covers: number[];
}

export interface GradeResult {
  solved: boolean;
  difficulty: Difficulty | 'reddet';
  hardest: Technique | null;
  /** Teknik ağırlıklarının toplamı (ince sıralama için). */
  score: number;
  steps: Step[];
}

/** Bölüm 5.6 — tekniklerin seviyesi. */
export const TECHNIQUE_LEVEL: Record<Technique, number> = {
  nakedSingle: 1,
  hiddenSingle: 1,
  nakedPair: 2,
  nakedTriple: 2,
  pointing: 2,
  boxLine: 2,
  hiddenPair: 3,
  hiddenTriple: 3,
  xWing: 3,
  swordfish: 4,
  xyWing: 4,
};

/** Ağırlıklar: aynı seviyedeki bulmacaları puanla sıralamak için. */
export const TECHNIQUE_WEIGHT: Record<Technique, number> = {
  nakedSingle: 1,
  hiddenSingle: 2,
  nakedPair: 5,
  nakedTriple: 7,
  pointing: 5,
  boxLine: 6,
  hiddenPair: 9,
  hiddenTriple: 11,
  xWing: 12,
  swordfish: 18,
  xyWing: 18,
};

/** Kolay için gereken en az ipucu sayısı (Bölüm 5.6). */
export const EASY_MIN_CLUES = 36;

export const ALL = 0x3fe; // bit 1..9
const bit = (d: number) => 1 << d;

function popcount(m: number): number {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
}

function digitsOf(m: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d);
  return out;
}

function combinations<T>(items: T[], k: number): T[][] {
  const out: T[][] = [];
  const pick: T[] = [];
  const rec = (start: number) => {
    if (pick.length === k) {
      out.push(pick.slice());
      return;
    }
    for (let i = start; i <= items.length - (k - pick.length); i++) {
      pick.push(items[i]);
      rec(i + 1);
      pick.pop();
    }
  };
  rec(0);
  return out;
}

const ROW = (r: number) => r;
const COL = (c: number) => 9 + c;
const BOX = (b: number) => 18 + b;

/** Grader'ın çalışma durumu: değerler + her boş hücrenin aday maskesi (dolu hücrede 0). */
interface State {
  values: number[];
  cand: number[];
  /**
   * Önbellek: pos[u * 10 + d] = birim u'da d adayının bulunduğu konumların 9 bitlik maskesi
   * (bit k = UNITS[u][k]). Adaylar değişince null yapılır, gerekince yeniden hesaplanır.
   */
  pos: Int16Array | null;
}

function initialCandidates(values: number[]): number[] {
  return values.map((v, i) => {
    if (v) return 0;
    let m = ALL;
    for (const p of PEERS[i]) if (values[p]) m &= ~bit(values[p]);
    return m;
  });
}

function makeStep(
  technique: Technique,
  partial: Partial<Omit<Step, 'technique'>> & Pick<Step, 'highlightCells'>,
): Step {
  return { technique, placements: [], eliminations: [], digits: [], units: [], ...partial };
}

/** Birimdeki d adayının bulunduğu hücreler. */
function posTable(s: State): Int16Array {
  if (s.pos) return s.pos;
  const pos = new Int16Array(270);
  for (let u = 0; u < 27; u++) {
    const unit = UNITS[u];
    for (let k = 0; k < 9; k++) {
      const m = s.cand[unit[k]];
      if (!m) continue;
      for (let d = 1; d <= 9; d++) if (m & bit(d)) pos[u * 10 + d] |= 1 << k;
    }
  }
  s.pos = pos;
  return pos;
}

/** Birim u'da d adayının bulunduğu hücreler. */
function positions(s: State, u: number, d: number): number[] {
  const mask = posTable(s)[u * 10 + d];
  const out: number[] = [];
  for (let k = 0; k < 9; k++) if (mask & (1 << k)) out.push(UNITS[u][k]);
  return out;
}

/** Birimdeki d adayının kaç hücrede olduğu (dizi ayırmadan). */
function countIn(s: State, u: number, d: number): number {
  return popcount(posTable(s)[u * 10 + d]);
}

// --- Seviye 1 --------------------------------------------------------------

function nakedSingle(s: State, all?: Step[]): Step | null {
  for (let i = 0; i < 81; i++) {
    const m = s.cand[i];
    if (m && (m & (m - 1)) === 0) {
      const d = digitsOf(m)[0];
      const step = makeStep('nakedSingle', {
        placements: [{ cell: i, digit: d }],
        highlightCells: [i],
        digits: [d],
        units: [ROW(R(i)), COL(C(i)), BOX(B(i))],
      });
      if (!all) return step;
      all.push(step);
    }
  }
  return null;
}

/** Gizli tek arama sırası: kutular önce (insanlar gizli tekleri en kolay kutuda görür). */
const HIDDEN_SINGLE_ORDER = [...Array(9).keys()]
  .map(BOX)
  .concat([...Array(9).keys()].map(ROW), [...Array(9).keys()].map(COL));

function hiddenSingle(s: State, all?: Step[]): Step | null {
  for (const u of HIDDEN_SINGLE_ORDER) {
    for (let d = 1; d <= 9; d++) {
      if (countIn(s, u, d) !== 1) continue;
      const step = makeStep('hiddenSingle', {
        placements: [{ cell: positions(s, u, d)[0], digit: d }],
        highlightCells: UNITS[u].slice(),
        digits: [d],
        units: [u],
      });
      if (!all) return step;
      all.push(step);
    }
  }
  return null;
}

// --- Seviye 2 --------------------------------------------------------------

function nakedSubset(s: State, k: 2 | 3, all?: Step[]): Step | null {
  for (let u = 0; u < 27; u++) {
    const unit = UNITS[u];
    const pool = unit.filter((i) => {
      const n = popcount(s.cand[i]);
      return n >= 2 && n <= k;
    });
    if (pool.length < k) continue;
    for (const combo of combinations(pool, k)) {
      let union = 0;
      for (const i of combo) union |= s.cand[i];
      if (popcount(union) !== k) continue;
      const eliminations: CellDigit[] = [];
      for (const i of unit) {
        if (combo.includes(i) || !(s.cand[i] & union)) continue;
        for (const d of digitsOf(s.cand[i] & union)) eliminations.push({ cell: i, digit: d });
      }
      if (eliminations.length) {
        const step = makeStep(k === 2 ? 'nakedPair' : 'nakedTriple', {
          eliminations,
          highlightCells: combo,
          digits: digitsOf(union),
          units: [u],
        });
        if (!all) return step;
        all.push(step);
      }
    }
  }
  return null;
}

function pointing(s: State, all?: Step[]): Step | null {
  for (let b = 0; b < 9; b++) {
    for (let d = 1; d <= 9; d++) {
      if (countIn(s, BOX(b), d) < 2) continue;
      const pos = positions(s, BOX(b), d);
      for (const [line, key] of [
        [ROW, R],
        [COL, C],
      ] as const) {
        const k = key(pos[0]);
        if (!pos.every((i) => key(i) === k)) continue;
        const u = line(k);
        const eliminations = UNITS[u]
          .filter((i) => B(i) !== b && s.cand[i] & bit(d))
          .map((cell) => ({ cell, digit: d }));
        if (eliminations.length) {
          const step = makeStep('pointing', {
            eliminations,
            highlightCells: pos,
            digits: [d],
            units: [BOX(b), u],
          });
          if (!all) return step;
          all.push(step);
        }
      }
    }
  }
  return null;
}

function boxLine(s: State, all?: Step[]): Step | null {
  for (let u = 0; u < 18; u++) {
    for (let d = 1; d <= 9; d++) {
      if (countIn(s, u, d) < 2) continue;
      const pos = positions(s, u, d);
      const b = B(pos[0]);
      if (!pos.every((i) => B(i) === b)) continue;
      const eliminations = UNITS[BOX(b)]
        .filter((i) => !UNITS[u].includes(i) && s.cand[i] & bit(d))
        .map((cell) => ({ cell, digit: d }));
      if (eliminations.length) {
        const step = makeStep('boxLine', {
          eliminations,
          highlightCells: pos,
          digits: [d],
          units: [u, BOX(b)],
        });
        if (!all) return step;
        all.push(step);
      }
    }
  }
  return null;
}

// --- Seviye 3 --------------------------------------------------------------

function hiddenSubset(s: State, k: 2 | 3, all?: Step[]): Step | null {
  for (let u = 0; u < 27; u++) {
    const where = new Map<number, number[]>();
    for (let d = 1; d <= 9; d++) {
      const n = countIn(s, u, d);
      if (n >= 2 && n <= k) where.set(d, positions(s, u, d));
    }
    if (where.size < k) continue;
    for (const ds of combinations([...where.keys()], k)) {
      const cells = [...new Set(ds.flatMap((d) => where.get(d)!))];
      if (cells.length !== k) continue;
      const keep = ds.reduce((m, d) => m | bit(d), 0);
      const eliminations: CellDigit[] = [];
      for (const i of cells) {
        for (const d of digitsOf(s.cand[i] & ~keep)) eliminations.push({ cell: i, digit: d });
      }
      if (eliminations.length) {
        const step = makeStep(k === 2 ? 'hiddenPair' : 'hiddenTriple', {
          eliminations,
          highlightCells: cells.sort((a, b) => a - b),
          digits: ds,
          units: [u],
        });
        if (!all) return step;
        all.push(step);
      }
    }
  }
  return null;
}

/** X-Wing (n=2) ve Swordfish (n=3): satır tabanlı, sonra sütun tabanlı. */
function fish(s: State, n: 2 | 3, all?: Step[]): Step | null {
  const technique: Technique = n === 2 ? 'xWing' : 'swordfish';
  for (const rowsBase of [true, false]) {
    const baseUnit = rowsBase ? ROW : COL;
    const coverUnit = rowsBase ? COL : ROW;
    const coverOf = rowsBase ? C : R;
    for (let d = 1; d <= 9; d++) {
      const lines: { line: number; covers: number[]; cells: number[] }[] = [];
      for (let l = 0; l < 9; l++) {
        const cnt = countIn(s, baseUnit(l), d);
        if (cnt < 2 || cnt > n) continue;
        const cells = positions(s, baseUnit(l), d);
        lines.push({ line: l, covers: cells.map(coverOf), cells });
      }
      if (lines.length < n) continue;
      for (const combo of combinations(lines, n)) {
        const covers = [...new Set(combo.flatMap((x) => x.covers))];
        if (covers.length !== n) continue;
        const baseLines = combo.map((x) => x.line);
        const eliminations: CellDigit[] = [];
        for (const cv of covers) {
          for (const i of UNITS[coverUnit(cv)]) {
            const base = rowsBase ? R(i) : C(i);
            if (!baseLines.includes(base) && s.cand[i] & bit(d)) {
              eliminations.push({ cell: i, digit: d });
            }
          }
        }
        if (eliminations.length) {
          const step = makeStep(technique, {
            eliminations,
            highlightCells: combo.flatMap((x) => x.cells).sort((a, b) => a - b),
            digits: [d],
            units: [...baseLines.map(baseUnit), ...covers.map(coverUnit)],
          });
          if (!all) return step;
          all.push(step);
        }
      }
    }
  }
  return null;
}

// --- Seviye 4 --------------------------------------------------------------

function xyWing(s: State, all?: Step[]): Step | null {
  const bivalue = (i: number) => s.cand[i] !== 0 && popcount(s.cand[i]) === 2;
  for (let pivot = 0; pivot < 81; pivot++) {
    if (!bivalue(pivot)) continue;
    const pm = s.cand[pivot];
    const wings = PEERS[pivot].filter((w) => {
      if (!bivalue(w)) return false;
      const shared = s.cand[w] & pm;
      return popcount(shared) === 1;
    });
    for (let a = 0; a < wings.length; a++) {
      for (let b = a + 1; b < wings.length; b++) {
        const w1 = wings[a];
        const w2 = wings[b];
        const m1 = s.cand[w1];
        const m2 = s.cand[w2];
        // Kanatlar pivotun farklı rakamlarını paylaşır ve ortak bir z rakamı taşır.
        if ((m1 & pm) === (m2 & pm)) continue;
        const z = m1 & m2 & ~pm;
        if (popcount(z) !== 1 || (m1 | m2 | pm) !== (pm | z)) continue;
        const zd = digitsOf(z)[0];
        const eliminations = PEERS[w1]
          .filter((i) => i !== w2 && i !== pivot && PEERS[w2].includes(i) && s.cand[i] & z)
          .map((cell) => ({ cell, digit: zd }));
        if (eliminations.length) {
          const step = makeStep('xyWing', {
            eliminations,
            highlightCells: [pivot, w1, w2],
            digits: [...digitsOf(pm), zd],
          });
          if (!all) return step;
          all.push(step);
        }
      }
    }
  }
  return null;
}

/** Kolaydan zora deneme sırası. */
const TECHNIQUES: [Technique, (s: State, all?: Step[]) => Step | null][] = [
  ['nakedSingle', nakedSingle],
  ['hiddenSingle', hiddenSingle],
  ['nakedPair', (s, all) => nakedSubset(s, 2, all)],
  ['nakedTriple', (s, all) => nakedSubset(s, 3, all)],
  ['pointing', pointing],
  ['boxLine', boxLine],
  ['hiddenPair', (s, all) => hiddenSubset(s, 2, all)],
  ['hiddenTriple', (s, all) => hiddenSubset(s, 3, all)],
  ['xWing', (s, all) => fish(s, 2, all)],
  ['swordfish', (s, all) => fish(s, 3, all)],
  ['xyWing', xyWing],
];

/** maxLevel'e kadar olan teknikleri kolaydan zora dener. */
function findStep(s: State, maxLevel = 4): Step | null {
  for (const [technique, find] of TECHNIQUES) {
    if (TECHNIQUE_LEVEL[technique] > maxLevel) break;
    const step = find(s);
    if (step) return step;
  }
  return null;
}

function apply(s: State, step: Step): void {
  s.pos = null;
  for (const { cell, digit } of step.placements) {
    s.values[cell] = digit;
    s.cand[cell] = 0;
    for (const p of PEERS[cell]) s.cand[p] &= ~bit(digit);
  }
  for (const { cell, digit } of step.eliminations) s.cand[cell] &= ~bit(digit);
}

/** Boş bir hücrenin adayı kalmadıysa tablo çelişkilidir. */
function stuck(s: State): boolean {
  for (let i = 0; i < 81; i++) if (s.values[i] === 0 && s.cand[i] === 0) return true;
  return false;
}

export function difficultyFor(hardestLevel: number, clues: number): Difficulty {
  if (hardestLevel <= 1) return clues >= EASY_MIN_CLUES ? 'kolay' : 'orta';
  if (hardestLevel === 2) return 'orta';
  if (hardestLevel === 3) return 'zor';
  return 'uzman';
}

/**
 * Bulmacayı insan gibi çözer; zorluk, gereken en zor tekniğe göre belirlenir (Bölüm 5.6).
 * maxLevel verilirse daha zor teknikler denenmez; o seviyeyle çözülemeyen bulmaca 'reddet'
 * döner (üretici yalnızca "istenenden zor mu?" sorusu için bunu kullanır, daha hızlıdır).
 */
export function grade(puzzle: number[], maxLevel = 4): GradeResult {
  const s: State = { values: puzzle.slice(), cand: initialCandidates(puzzle), pos: null };
  const steps: Step[] = [];
  let score = 0;
  let hardest: Technique | null = null;

  while (!stuck(s) && s.values.includes(0)) {
    const step = findStep(s, maxLevel);
    if (!step) break;
    apply(s, step);
    steps.push(step);
    score += TECHNIQUE_WEIGHT[step.technique];
    if (!hardest || TECHNIQUE_LEVEL[step.technique] > TECHNIQUE_LEVEL[hardest]) {
      hardest = step.technique;
    }
  }

  const solved = !s.values.includes(0) && !stuck(s);
  const clues = puzzle.filter(Boolean).length;
  return {
    solved,
    difficulty: solved ? difficultyFor(hardest ? TECHNIQUE_LEVEL[hardest] : 1, clues) : 'reddet',
    hardest,
    score,
    steps,
  };
}

/**
 * Akıllı ipucu için: mevcut tablo + notlara göre bir sonraki mantıklı adım.
 * `values` yalnızca doğru rakamları içermelidir (yanlışları çağıran temizler).
 * `candidates` verilirse (bit d = rakam d) notu olan hücrelerde tablodan hesaplanan
 * adaylarla kesişimi kullanılır; çağıran, notların doğru rakamı içerdiğinden emin olmalıdır.
 */
export function nextStep(values: number[], candidates?: number[]): Step | null {
  const cand = initialCandidates(values);
  if (candidates) {
    for (let i = 0; i < 81; i++) {
      if (cand[i] && candidates[i] & ALL) cand[i] &= candidates[i];
    }
  }
  const s: State = { values: values.slice(), cand, pos: null };
  if (stuck(s) || !s.values.includes(0)) return null;
  return findStep(s);
}

/**
 * Faz 11 (akademi): verilen tablo + adaylarda bir tekniğin bulunabilen tüm örnekleri. Oyuncu
 * alıştırmada grader'ın ilk bulduğundan başka bir geçerli örneği seçmiş olabilir; cevap bu
 * listeyle karşılaştırılır. `candidates` her boş hücrenin aday maskesidir (bit d = rakam d);
 * tablodan hesaplanan adaylarla kesiştirilir (nextStep ile aynı kural).
 */
export function findAllSteps(
  values: number[],
  candidates: number[] | undefined,
  technique: Technique,
): Step[] {
  const cand = initialCandidates(values);
  if (candidates) {
    for (let i = 0; i < 81; i++) {
      if (cand[i] && candidates[i] & ALL) cand[i] &= candidates[i];
    }
  }
  const s: State = { values: values.slice(), cand, pos: null };
  if (stuck(s)) return [];
  const find = TECHNIQUES.find(([t]) => t === technique)![1];
  const all: Step[] = [];
  find(s, all);
  return all;
}

/** Mantıkla ulaşılan (çözülmüş veya takılmış) ara durum; üretici için. */
export interface LogicState {
  values: number[];
  cand: number[];
}

function runToFixpoint(s: State, maxLevel: number): void {
  while (!stuck(s) && s.values.includes(0)) {
    const step = findStep(s, maxLevel);
    if (!step) break;
    apply(s, step);
  }
}

/** Bulmacayı maxLevel'e kadar tekniklerle gidebildiği yere kadar çözer. */
export function logicFixpoint(puzzle: number[], maxLevel: number): LogicState {
  const s: State = { values: puzzle.slice(), cand: initialCandidates(puzzle), pos: null };
  runToFixpoint(s, maxLevel);
  return { values: s.values, cand: s.cand };
}

/**
 * Hızlı ön eleme: `from` durumuna yeni ipuçları eklenince maxLevel'e kadar tekniklerle çözülüyor mu?
 * Mantıksal çıkarım monotondur (ipucu eklemek önceki çıkarımları geçersiz kılmaz); bu yüzden
 * burada çözülemeyen bulmaca baştan derecelendirildiğinde de çözülemez. Çözülüyorsa kesin
 * zorluk için grade() çağrılmalıdır.
 */
export function solvableFrom(from: LogicState, clues: CellDigit[], maxLevel: number): boolean {
  const s: State = { values: from.values.slice(), cand: from.cand.slice(), pos: null };
  for (const { cell, digit } of clues) {
    if (s.values[cell] === digit) continue;
    if (s.values[cell] !== 0 || !(s.cand[cell] & bit(digit))) return false;
    s.values[cell] = digit;
    s.cand[cell] = 0;
    for (const p of PEERS[cell]) s.cand[p] &= ~bit(digit);
  }
  runToFixpoint(s, maxLevel);
  return !s.values.includes(0) && !stuck(s);
}

/** Akıllı ipucu: bir sonraki yerleştirmeye götüren mantık zinciri. */
export interface HintChain {
  /** Yerleştirmeden önce gereken eleme adımları (boş olabilir). */
  eliminations: Step[];
  /** eliminations[k] uygulanmadan hemen önceki aday maskeleri (notlarda göstermek için). */
  before: number[][];
  /** Yerleştirmeyi yapan adım (tek aday / gizli tek); blockers ve excluded doldurulmuş. */
  placement: Step;
}

/** Hücre i ile j'nin ortak birimi (önce satır, sonra sütun, sonra kutu); yoksa -1. */
function sharedUnit(i: number, j: number, skip = -1): number {
  const units = [ROW(R(i)), COL(C(i)), BOX(B(i))];
  const other = [ROW(R(j)), COL(C(j)), BOX(B(j))];
  for (const u of units) if (u !== skip && other.includes(u)) return u;
  return -1;
}

/**
 * Yerleştirme adımına "neden"i ekler (yalnızca ipucu için; derecelendirmenin sıcak yolunda
 * çalışmaz). Gizli tekte: birimdeki diğer boş hücreleri ve onları açgözlü en az sayıda dolu
 * hücreyle örten engelleyenleri; tek adayda: diğer rakamları içeren komşu hücreleri bulur.
 * Dolu bir hücreyle açıklanamayan dışlamalar (notlar veya önceki elemeler) örtülmeden kalır.
 */
function annotatePlacement(s: State, step: Step): Step {
  const { cell: target, digit: d } = step.placements[0];
  if (step.technique === 'hiddenSingle') {
    const u = step.units[0];
    const excluded = UNITS[u].filter((i) => i !== target && s.values[i] === 0);
    // Aday gruplar: (engelleyen, ortak birim) → örttüğü hücreler.
    const groups = new Map<string, Blocker>();
    for (const e of excluded) {
      for (const p of PEERS[e]) {
        if (s.values[p] !== d) continue;
        const unit = sharedUnit(p, e, u);
        if (unit < 0) continue;
        const key = `${p}:${unit}`;
        const g = groups.get(key) ?? { cell: p, digit: d, unit, covers: [] };
        g.covers.push(e);
        groups.set(key, g);
      }
    }
    const left = new Set(excluded);
    const blockers: Blocker[] = [];
    while (left.size) {
      let best: Blocker | null = null;
      let bestN = 0;
      for (const g of groups.values()) {
        const n = g.covers.filter((e) => left.has(e)).length;
        if (n > bestN) {
          best = g;
          bestN = n;
        }
      }
      if (!best) break; // kalanlar dolu bir hücreyle açıklanamıyor (notlar / elemeler)
      blockers.push({ ...best, covers: best.covers.filter((e) => left.has(e)) });
      for (const e of best.covers) left.delete(e);
    }
    return { ...step, blockers, excluded };
  }
  // Tek aday: diğer her rakam için onu içeren bir komşu (satır, sütun, kutu sırasıyla).
  const blockers: Blocker[] = [];
  for (let e = 1; e <= 9; e++) {
    if (e === d) continue;
    for (const unit of [ROW(R(target)), COL(C(target)), BOX(B(target))]) {
      const p = UNITS[unit].find((i) => s.values[i] === e);
      if (p !== undefined) {
        blockers.push({ cell: p, digit: e, unit, covers: [target] });
        break;
      }
    }
  }
  return { ...step, blockers };
}

/** Zincirde en fazla bu kadar eleme adımı izlenir (pratikte birkaç adım yeter). */
const MAX_CHAIN = 50;

/**
 * Mevcut tablo (+ notlar) için bir sonraki rakam yerleştirmesine kadar olan adımları döner.
 * Eleme teknikleri (ör. pointing, X-Wing) tek başına rakam yerleştirmez; ipucu her zaman
 * bir yerleştirmeyle bitsin diye elemeler uygulanıp ilk yerleştirmeye kadar devam edilir.
 * Girdi koşulları nextStep ile aynıdır.
 */
export function nextPlacement(values: number[], candidates?: number[]): HintChain | null {
  const cand = initialCandidates(values);
  if (candidates) {
    for (let i = 0; i < 81; i++) {
      if (cand[i] && candidates[i] & ALL) cand[i] &= candidates[i];
    }
  }
  const s: State = { values: values.slice(), cand, pos: null };
  const eliminations: Step[] = [];
  const before: number[][] = [];
  while (eliminations.length <= MAX_CHAIN && !stuck(s) && s.values.includes(0)) {
    const step = findStep(s);
    if (!step) return null;
    if (step.placements.length) {
      return { eliminations, before, placement: annotatePlacement(s, step) };
    }
    eliminations.push(step);
    before.push(s.cand.slice());
    apply(s, step);
  }
  return null;
}
