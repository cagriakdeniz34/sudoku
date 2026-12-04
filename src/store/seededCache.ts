import { seededPuzzle, seededSteps, type Difficulty, type Puzzle } from '../engine';

/**
 * Tohumdan belirlenimci bulmacalar (günlük, haftalık, kodlu) arka planda, arayüzü kilitlemeden
 * küçük zaman dilimlerinde üretilip bellekte tutulur. Oyuncu hazır olmadan isterse kalan kısım
 * hemen tamamlanır; sonuç her iki yolda da aynıdır.
 */

const SLICE_MS = 6;
const SLICE_GAP_MS = 16;
const START_DELAY_MS = 600;
/** Bellekte tutulan en fazla bulmaca (günlük + haftalık + kodlu birkaç tane yeter). */
const MAX_READY = 6;

interface Job {
  cancelled: boolean;
  promise: Promise<Puzzle>;
}

const ready = new Map<string, Puzzle>();
const jobs = new Map<string, Job>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

export const seededKey = (difficulty: Difficulty, seed: number): string =>
  `${difficulty}:${seed >>> 0}`;

const nextTick = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function remember(key: string, puzzle: Puzzle): void {
  ready.delete(key);
  ready.set(key, puzzle);
  while (ready.size > MAX_READY) ready.delete(ready.keys().next().value!);
}

/** Bulmaca hazır mı. */
export const hasSeeded = (difficulty: Difficulty, seed: number): boolean =>
  ready.has(seededKey(difficulty, seed));

/**
 * Bulmacayı dilimler halinde hazırlar ve döndürür. Hazırsa hemen, hazırlanıyorsa aynı işi bekler.
 * Ayrı tohumlar için işler aynı anda (iç içe dilimlerle) yürüyebilir.
 */
export function prepareSeeded(difficulty: Difficulty, seed: number): Promise<Puzzle> {
  const key = seededKey(difficulty, seed);
  const hit = ready.get(key);
  if (hit) return Promise.resolve(hit);
  const running = jobs.get(key);
  if (running) return running.promise;
  const job: Job = { cancelled: false, promise: Promise.resolve(null as unknown as Puzzle) };
  job.promise = (async () => {
    const it = seededSteps(difficulty, seed);
    try {
      for (;;) {
        const start = Date.now();
        while (Date.now() - start < SLICE_MS) {
          const r = it.next();
          if (r.done) {
            if (!job.cancelled) remember(key, r.value);
            return ready.get(key) ?? r.value;
          }
        }
        await nextTick(SLICE_GAP_MS);
        const done = ready.get(key);
        if (job.cancelled || done) return done ?? takeSeeded(difficulty, seed);
      }
    } finally {
      if (jobs.get(key) === job) jobs.delete(key);
    }
  })();
  jobs.set(key, job);
  return job.promise;
}

/** Kısa bir gecikmeyle arka planda hazırlamaya başlar (ana menü açılınca). */
export function scheduleSeeded(difficulty: Difficulty, seed: number): void {
  const key = seededKey(difficulty, seed);
  if (ready.has(key) || jobs.has(key)) return;
  const old = timers.get(key);
  if (old) clearTimeout(old);
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      void prepareSeeded(difficulty, seed);
    }, START_DELAY_MS),
  );
}

/** Bulmacayı verir: hazırsa anında, değilse hemen (eşzamanlı) üretir; sonuç aynıdır. */
export function takeSeeded(difficulty: Difficulty, seed: number): Puzzle {
  const key = seededKey(difficulty, seed);
  const hit = ready.get(key);
  if (hit) return hit;
  const job = jobs.get(key);
  if (job) job.cancelled = true;
  const puzzle = seededPuzzle(difficulty, seed);
  remember(key, puzzle);
  return puzzle;
}

/**
 * Önceden bilinen bulmacayı (akademinin paketle gelen tam bulmacaları, Faz 11.3) hazır olarak
 * kaydeder; startCode onu yeniden üretmeden kullanır. Bulmaca seededPuzzle(zorluk, tohum) ile
 * aynı olmalıdır (assets/academy.json testleri bunu denetler).
 */
export function primeSeeded(difficulty: Difficulty, seed: number, puzzle: Puzzle): void {
  remember(seededKey(difficulty, seed), puzzle);
}

/** Testler için. */
export function resetSeededCache(): void {
  ready.clear();
  for (const j of jobs.values()) j.cancelled = true;
  jobs.clear();
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
}
