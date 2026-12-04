/**
 * Faz 11.4 — teknik akademisinin alıştırma verisini üretir: her teknik için en az
 * POSITIONS konum ve PUZZLES tam bulmaca bulup assets/academy.json dosyasına yazar.
 *
 * - Bulmacalar tohumlu yoldan (seededPuzzle) üretilir; tohumlar 1, 2, 3… sırayla denenir.
 *   Böylece çıktı her çalıştırmada aynıdır ve her tam bulmacanın bir bulmaca kodu olur.
 * - Konum: grader'ın çözüm yolunda hedef tekniğin İLK kullanıldığı andaki tablo ve adaylar.
 *   Bir bulmacadan her teknik için en fazla bir konum alınır.
 * - Tam bulmaca: grade(bulmaca).hardest === teknik olan bulmaca ("Gerçek bulmacada dene").
 *   Kutu–çizgi gibi en zor teknik olarak çok nadir çıkan tekniklerde STRICT_SEEDS tohumda yeterince bulunamazsa, tekniği
 *   kullanan ve en zor tekniği aynı seviyede olan bulmacalarla tamamlanır (`strict: false`).
 *
 * Çalıştırma: npm run build:academy (~1 dakika). Üretici sürümü değişirse
 * yeniden çalıştırılmalıdır; __tests__/academy/data.test.ts tutarlılığı denetler.
 */
import { PEERS } from '../src/engine/constants';
import { TECHNIQUE_LEVEL, grade, type Difficulty, type Technique } from '../src/engine/grader';
import { seededPuzzle } from '../src/engine/seeded';
import { GENERATOR_VERSION } from '../src/engine/version';

const POSITIONS = 12;
const PUZZLES = 3;
/** Kesin eşleşen (hardest === teknik) bulmaca bu kadar tohumda aranır. */
const STRICT_SEEDS = 4000;
const OUT = new URL('../assets/academy.json', import.meta.url);

// Projenin tsconfig'i Node türlerini içermez; modül adı sabit olmayınca tür denetimine girmez.
const FS = 'node:fs';
const { writeFileSync } = (await import(FS)) as {
  writeFileSync: (file: URL, data: string) => void;
};

const TECHNIQUES: Technique[] = [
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

/** Hangi zorluklarda aranır (nadir teknikler zor bulmacalarda çıkar). */
const DIFFICULTIES: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];

interface Position {
  /** 81 karakter, 0 = boş. */
  v: string;
  /** 81 × 3 onaltılık karakter: her hücrenin aday maskesi (bit d = rakam d; dolu hücrede 000). */
  c: string;
  /** Kaynak: zorluk, tohum ve çözüm yolundaki adım numarası. */
  from: string;
}

interface FullPuzzle {
  /** true: en zor teknik tam olarak bu teknik; false: aynı seviyede, tekniği kullanıyor. */
  strict: boolean;
  difficulty: Difficulty;
  seed: number;
  puzzle: string;
  solution: string;
}

const bit = (d: number) => 1 << d;

function initialCandidates(values: number[]): number[] {
  return values.map((v, i) => {
    if (v) return 0;
    let m = 0x3fe;
    for (const p of PEERS[i]) if (values[p]) m &= ~bit(values[p]);
    return m;
  });
}

const encodeCand = (cand: number[]) => cand.map((m) => m.toString(16).padStart(3, '0')).join('');

const data: Record<Technique, { positions: Position[]; puzzles: FullPuzzle[] }> =
  Object.fromEntries(TECHNIQUES.map((t) => [t, { positions: [], puzzles: [] }])) as never;

/** Yedek bulmacalar (aynı seviye, tekniği kullanan); kesin eşleşme yetmezse kullanılır. */
const alt: Record<Technique, FullPuzzle[]> = Object.fromEntries(
  TECHNIQUES.map((t) => [t, []]),
) as never;

const LEVEL_OF: Record<Difficulty, number> = { kolay: 1, orta: 2, zor: 3, uzman: 4 };

const needPositions = (t: Technique) => data[t].positions.length < POSITIONS;
const needPuzzles = (t: Technique, seed: number) =>
  data[t].puzzles.length < PUZZLES && (seed <= STRICT_SEEDS || alt[t].length < PUZZLES);

const done = (seed: number) => TECHNIQUES.every((t) => !needPositions(t) && !needPuzzles(t, seed));

/**
 * Bir zorluk ihtiyaç duyulan bir şey üretebilir mi. Konumların çoğu uzman bulmacalardan (ucuz,
 * her seviyeden teknik içerir) gelir; diğer zorluklar o seviyenin tam bulmacaları içindir.
 */
function useful(d: Difficulty, seed: number): boolean {
  const lvl = LEVEL_OF[d];
  const puzzles = TECHNIQUES.some((t) => {
    if (!needPuzzles(t, seed)) return false;
    const tl = TECHNIQUE_LEVEL[t];
    // Seviye 1 bulmacaları hem kolay hem orta olabilir (ipucu sayısına göre).
    return tl === lvl || (tl === 1 && lvl === 2);
  });
  if (d === 'uzman') return puzzles || TECHNIQUES.some(needPositions);
  if (d === 'kolay')
    return puzzles || needPositions('nakedSingle') || needPositions('hiddenSingle');
  return puzzles;
}

function harvest(difficulty: Difficulty, seed: number): void {
  const p = seededPuzzle(difficulty, seed);
  const result = grade(p.puzzle);
  if (!result.solved) return;
  const hardest = result.hardest;
  const entry = (strict: boolean): FullPuzzle => ({
    strict,
    difficulty,
    seed,
    puzzle: p.puzzle.join(''),
    solution: p.solution.join(''),
  });
  if (hardest && data[hardest].puzzles.length < PUZZLES && seed <= STRICT_SEEDS) {
    data[hardest].puzzles.push(entry(true));
  }
  if (hardest) {
    for (const t of new Set(result.steps.map((st) => st.technique))) {
      if (t !== hardest && TECHNIQUE_LEVEL[t] === TECHNIQUE_LEVEL[hardest]) {
        if (alt[t].length < PUZZLES) alt[t].push(entry(false));
      }
    }
  }
  const values = p.puzzle.slice();
  const cand = initialCandidates(values);
  const seen = new Set<Technique>();
  result.steps.forEach((step, k) => {
    const t = step.technique;
    if (!seen.has(t)) {
      seen.add(t);
      if (data[t].positions.length < POSITIONS) {
        data[t].positions.push({
          v: values.join(''),
          c: encodeCand(cand),
          from: `${difficulty}:${seed}:${k}`,
        });
      }
    }
    for (const { cell, digit } of step.placements) {
      values[cell] = digit;
      cand[cell] = 0;
      for (const q of PEERS[cell]) cand[q] &= ~bit(digit);
    }
    for (const { cell, digit } of step.eliminations) cand[cell] &= ~bit(digit);
  });
}

const started = Date.now();
let seed = 1;
for (; !done(seed); seed++) {
  for (const d of DIFFICULTIES) if (useful(d, seed)) harvest(d, seed);
  if (seed % 25 === 0) {
    const left = TECHNIQUES.filter((t) => needPositions(t) || needPuzzles(t, seed)).map(
      (t) => `${t} ${data[t].positions.length}/${data[t].puzzles.length}+${alt[t].length}`,
    );
    const sec = Math.round((Date.now() - started) / 1000);
    console.log(`tohum ${seed} · ${sec} sn · ${left.join(', ')}`);
  }
}
// Kesin eşleşme yetmeyen tekniklerde yedek bulmacalarla tamamla.
for (const t of TECHNIQUES) {
  const p = data[t].puzzles;
  for (const a of alt[t]) if (p.length < PUZZLES) p.push(a);
  if (p.some((x) => !x.strict))
    console.log(`${t}: ${p.filter((x) => !x.strict).length} yedek bulmaca`);
}

writeFileSync(
  OUT,
  JSON.stringify({ version: 1, generatorVersion: GENERATOR_VERSION, techniques: data }, null, 1) +
    '\n',
);
console.log(`assets/academy.json yazıldı (${Math.round((Date.now() - started) / 1000)} sn).`);
