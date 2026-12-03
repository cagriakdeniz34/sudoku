/**
 * Bölüm 18 / Faz 5 — üretici kıyaslaması. Her zorlukta 100 bulmaca, iki yoldan:
 *  - anlık: önbellek boşken oyuncu beklerken (generate; sınırlı deneme, gerekirse en yakın sonuç)
 *  - önbellek: arka plan önceden üretimi (generateSteps + PREGEN_OPTIONS; yalnızca gerçek isabet)
 * Ortalama süre, ipucu sayısı, gerçek zorluk (isabet oranı) ve en zor teknik dağılımı yazdırılır.
 * Önbellek yolunda adım sayısı ve tek adımın en uzun süresi de ölçülür: arka plan üretimi
 * adım adım dilimlere bölündüğü için arayüzü en fazla tek bir adım kadar bekletebilir.
 * Çalıştırma: npm run benchmark
 */
import { PREGEN_OPTIONS, generate, generateSteps, type Puzzle } from '../src/engine/generator';
import { grade, type Difficulty } from '../src/engine/grader';
import { mulberry32, seedFromString } from '../src/engine/rng';

const COUNT = 100;
const DIFFICULTIES: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];
const LIMIT_MS: Record<Difficulty, number> = { kolay: 200, orta: 200, zor: 200, uzman: 1000 };

const pct = (n: number, total = COUNT) => `${Math.round((100 * n) / total)}%`;
const fmt = (o: Record<string, number>) =>
  Object.entries(o)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k} ${pct(v)}`)
    .join(', ');

interface Run {
  times: number[];
  clues: number;
  graded: Record<string, number>;
  hardest: Record<string, number>;
  hits: number;
  tries: number;
  longestTry: number;
}

function newRun(): Run {
  return { times: [], clues: 0, graded: {}, hardest: {}, hits: 0, tries: 0, longestTry: 0 };
}

function record(run: Run, difficulty: Difficulty, p: Puzzle, ms: number) {
  run.times.push(ms);
  run.clues += p.clues;
  const g = grade(p.puzzle);
  run.graded[g.difficulty] = (run.graded[g.difficulty] ?? 0) + 1;
  run.hardest[g.hardest ?? '-'] = (run.hardest[g.hardest ?? '-'] ?? 0) + 1;
  if (g.difficulty === difficulty) run.hits++;
}

/** Önbellek yolu: üreteci adım adım ilerletir, her adımın süresini ölçer. */
function viaCache(difficulty: Difficulty, run: Run, seed: number): Puzzle {
  const it = generateSteps(difficulty, mulberry32(seed), PREGEN_OPTIONS);
  for (;;) {
    const t0 = performance.now();
    const r = it.next();
    const dt = performance.now() - t0;
    run.tries++;
    run.longestTry = Math.max(run.longestTry, dt);
    if (r.done) return r.value;
  }
}

function summary(run: Run) {
  const times = run.times.slice().sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  return {
    avg,
    line:
      `ort ${avg.toFixed(1)} ms · medyan ${times[times.length >> 1].toFixed(1)} ms · ` +
      `en uzun ${times[times.length - 1].toFixed(0)} ms`,
  };
}

let allOk = true;
for (const difficulty of DIFFICULTIES) {
  const rng = mulberry32(seedFromString(`benchmark-${difficulty}`));
  const instant = newRun();
  const cached = newRun();
  for (let n = 0; n < COUNT; n++) {
    let t0 = performance.now();
    const p = generate(difficulty, rng);
    record(instant, difficulty, p, performance.now() - t0);

    t0 = performance.now();
    const q = viaCache(difficulty, cached, seedFromString(`benchmark-cache-${difficulty}-${n}`));
    record(cached, difficulty, q, performance.now() - t0);
  }

  const si = summary(instant);
  const sc = summary(cached);
  const timeOk = si.avg < LIMIT_MS[difficulty];
  const cacheOk = cached.hits === COUNT;
  allOk &&= timeOk && cacheOk;

  console.log(`\n${difficulty.toUpperCase()} (${COUNT} bulmaca)`);
  console.log(`  anlık (oyuncu bekliyor, önbellek boş):`);
  console.log(`    süre: ${si.line} · hedef < ${LIMIT_MS[difficulty]} ms ${timeOk ? '✓' : '✗'}`);
  console.log(`    ipucu: ort ${(instant.clues / COUNT).toFixed(1)}`);
  console.log(`    isabet: ${pct(instant.hits)} · gerçek zorluk: ${fmt(instant.graded)}`);
  console.log(`    en zor teknik: ${fmt(instant.hardest)}`);
  console.log(`  önbellek (arka plan, dilimli):`);
  console.log(
    `    isabet: ${pct(cached.hits)} ${cacheOk ? '✓' : '✗'} · gerçek zorluk: ${fmt(cached.graded)}`,
  );
  console.log(`    toplam iş: ${sc.line}`);
  console.log(
    `    adım: ort ${(cached.tries / COUNT).toFixed(0)} · ` +
      `tek adımın en uzunu ${cached.longestTry.toFixed(1)} ms (arayüzü en fazla bu kadar bekletir)`,
  );
}
console.log(allOk ? '\nTüm hedefler tutuyor.' : '\nBazı hedefler tutmuyor!');
