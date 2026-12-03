/**
 * Bölüm 18 / Faz 5 — üretici kıyaslaması: her zorlukta 100 bulmaca üretir; ortalama süre,
 * ipucu sayısı, gerçek zorluk ve en zor teknik dağılımını yazdırır.
 * Çalıştırma: npm run benchmark
 */
import { generate } from '../src/engine/generator';
import { grade, type Difficulty } from '../src/engine/grader';
import { mulberry32, seedFromString } from '../src/engine/rng';

const COUNT = 100;
const DIFFICULTIES: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];
const LIMIT_MS: Record<Difficulty, number> = { kolay: 200, orta: 200, zor: 200, uzman: 1000 };

const pct = (n: number) => `${Math.round((100 * n) / COUNT)}%`;
const fmt = (o: Record<string, number>) =>
  Object.entries(o)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k} ${pct(v)}`)
    .join(', ');

let allOk = true;
for (const difficulty of DIFFICULTIES) {
  const rng = mulberry32(seedFromString(`benchmark-${difficulty}`));
  const times: number[] = [];
  let clues = 0;
  const graded: Record<string, number> = {};
  const hardest: Record<string, number> = {};
  for (let n = 0; n < COUNT; n++) {
    const t0 = performance.now();
    const p = generate(difficulty, rng);
    times.push(performance.now() - t0);
    clues += p.clues;
    const g = grade(p.puzzle);
    graded[g.difficulty] = (graded[g.difficulty] ?? 0) + 1;
    hardest[g.hardest ?? '-'] = (hardest[g.hardest ?? '-'] ?? 0) + 1;
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / COUNT;
  const ok = avg < LIMIT_MS[difficulty];
  allOk &&= ok;
  console.log(`\n${difficulty.toUpperCase()} (${COUNT} bulmaca)`);
  console.log(
    `  süre: ort ${avg.toFixed(1)} ms · medyan ${times[COUNT / 2].toFixed(1)} ms · ` +
      `en uzun ${times[COUNT - 1].toFixed(0)} ms · hedef < ${LIMIT_MS[difficulty]} ms ${ok ? '✓' : '✗'}`,
  );
  console.log(`  ipucu: ort ${(clues / COUNT).toFixed(1)}`);
  console.log(`  gerçek zorluk: ${fmt(graded)}`);
  console.log(`  en zor teknik: ${fmt(hardest)}`);
}
console.log(allOk ? '\nTüm hedefler tutuyor.' : '\nBazı hedefler tutmuyor!');
