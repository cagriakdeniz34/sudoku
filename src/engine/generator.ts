import { grade, logicFixpoint, solvableFrom, type Difficulty } from './grader';
import { type Rng, shuffle } from './rng';
import { countSolutions, fillRandom } from './solver';

export interface Puzzle {
  puzzle: number[];
  solution: number[];
  difficulty: Difficulty;
  clues: number;
}

export interface GenerateOptions {
  symmetric: boolean;
  maxTries: number;
}

export const TARGET_CLUES: Record<Difficulty, number> = {
  kolay: 38,
  orta: 32,
  zor: 27,
  uzman: 23,
};

/**
 * Zorluk başına deneme sayısı (Bölüm 5.5'teki N). Seviye 3 teknik gerektiren (zor) bulmaca
 * rastgele üretimde nadirdir (~%2 / deneme); uzman da ara sıra 40 denemede çıkmaz. Bu ikisi
 * daha çok deneme hakkı alır (uzman denemesi ucuzdur).
 */
export const MAX_TRIES: Record<Difficulty, number> = { kolay: 40, orta: 40, zor: 120, uzman: 120 };

/** Çözümden, tek çözümlülüğü koruyarak hedef ipucu sayısına kadar hücre siler. */
export function carve(solution: number[], target: number, rng: Rng, symmetric: boolean): number[] {
  const p = solution.slice();
  let left = 81;
  const order = shuffle([...Array(81).keys()], rng);
  for (const i of order) {
    if (left <= target) break;
    if (!p[i]) continue;
    const j = 80 - i;
    const pair = symmetric && j !== i && p[j] !== 0;
    const vi = p[i];
    const vj = p[j];
    p[i] = 0;
    if (pair) p[j] = 0;
    if (countSolutions(p.slice(), 2) !== 1) {
      p[i] = vi;
      if (pair) p[j] = vj;
    } else {
      left -= pair ? 2 : 1;
    }
  }
  return p;
}

/** İstenen zorluğun gerektirdiği en yüksek teknik seviyesi (Bölüm 5.6). */
const LEVEL: Record<Difficulty, number> = { kolay: 1, orta: 2, zor: 3, uzman: 4 };

/** Zorluk sırası; reddedilen (tahmin gerektiren) bulmaca en zor uçtadır. */
const RANK: Record<Difficulty | 'reddet', number> = {
  kolay: 0,
  orta: 1,
  zor: 2,
  uzman: 3,
  reddet: 4,
};

/** Sınırsız döngüye karşı güvenlik: reddedilmeyen bulmaca bulunana kadar en fazla bu kadar deneme. */
const HARD_CAP_FACTOR = 10;

/**
 * Kolaylaştırma adımı sınırı. Ölçüm (2500 deneme): zor isabetlerinin tamamı ilk adımda
 * geliyor, başarısız yürüyüşler ise ortalama ~10 adım boşa harcıyordu. Kolay (çok ipucu
 * eklenir) ve uzman çok adım ister.
 */
const EASE_STEPS: Record<Difficulty, number> = {
  kolay: Infinity,
  orta: Infinity,
  zor: 1,
  uzman: Infinity,
};

/**
 * Bulmaca istenenden zorsa, çözümden (simetri açıksa çift olarak) ipucu ekleyerek kolaylaştırır.
 * Her adımda boş hücrelerin hepsi denenir ve istenen seviyenin altına düşürmeyen en kolay sonuç
 * seçilir (açgözlü): böylece seviye atlanmaz (ör. reddet → orta). En fazla EASE_STEPS adım
 * atılır. Son ulaşılan bulmacayı ve zorluğunu döner.
 */
export function easeDown(
  puzzle: number[],
  solution: number[],
  wanted: Difficulty,
  rng: Rng,
  symmetric: boolean,
): { puzzle: number[]; difficulty: Difficulty | 'reddet' } {
  let p = puzzle;
  let difficulty = grade(p, LEVEL[wanted]).difficulty;
  for (let step = 0; step < EASE_STEPS[wanted] && RANK[difficulty] > RANK[wanted]; step++) {
    let next: { q: number[]; d: Difficulty | 'reddet' } | null = null;
    // p'nin takıldığı durumdan devam ederek, çözülemeyecek adayları tam derecelendirme
    // yapmadan ele (çoğu aday böyledir); sonuç tam derecelendirmeyle aynıdır.
    const base = logicFixpoint(p, LEVEL[wanted]);
    for (const i of shuffle(
      p.flatMap((v, k) => (v === 0 && (!symmetric || k <= 80 - k) ? [k] : [])),
      rng,
    )) {
      const q = p.slice();
      q[i] = solution[i];
      if (symmetric) q[80 - i] = solution[80 - i];
      const added = [{ cell: i, digit: solution[i] }];
      if (symmetric) added.push({ cell: 80 - i, digit: solution[80 - i] });
      const d = solvableFrom(base, added, LEVEL[wanted])
        ? grade(q, LEVEL[wanted]).difficulty
        : 'reddet';
      if (RANK[d] < RANK[wanted]) continue; // fazla kolaylaştırır
      if (!next || RANK[d] < RANK[next.d]) next = { q, d };
      if (RANK[d] === RANK[wanted]) break;
    }
    if (!next) break; // her ipucu fazla kolaylaştırıyor: bu bulmacadan istenen seviye çıkmaz
    p = next.q;
    difficulty = next.d;
  }
  return { puzzle: p, difficulty };
}

/**
 * Bölüm 5.5: tam çözüm üret, hücre sil, grader'dan geçir. İstenenden zor çıkarsa ipucu
 * ekleyerek kolaylaştırılır; kolay çıkarsa baştan üretilir. En fazla maxTries denemeden sonra
 * en yakın sonuç kabul edilir. Tahmin gerektiren (reddedilen) bulmaca hiçbir zaman döndürülmez.
 *
 * Üreteç her denemeden sonra durur (yield); böylece arka plan üretimi (Bölüm 5.7) arayüzü
 * kilitlemeden küçük dilimlere bölünebilir. Dönüş değeri bulmacadır.
 */
export function* generateSteps(
  difficulty: Difficulty,
  rng: Rng,
  options: Partial<GenerateOptions> = {},
): Generator<void, Puzzle, void> {
  const opts = { symmetric: true, maxTries: MAX_TRIES[difficulty], ...options };
  let best: { puzzle: number[]; solution: number[]; dist: number } | null = null;
  const cap = opts.maxTries * HARD_CAP_FACTOR;
  for (let t = 0; t < cap && (t < opts.maxTries || !best || best.dist === Infinity); t++) {
    if (t > 0) yield;
    const solution: number[] = new Array(81).fill(0);
    fillRandom(solution, rng);
    const carved = carve(solution, TARGET_CLUES[difficulty], rng, opts.symmetric);
    const r = easeDown(carved, solution, difficulty, rng, opts.symmetric);
    const dist =
      r.difficulty === 'reddet' ? Infinity : Math.abs(RANK[r.difficulty] - RANK[difficulty]);
    if (dist === 0) return makePuzzle(r.puzzle, solution, difficulty);
    if (!best || dist < best.dist) best = { puzzle: r.puzzle, solution, dist };
  }
  // Nadir durum: en yakını kabul et (reddedilen bulmaca ancak güvenlik sınırında kalır).
  return makePuzzle(best!.puzzle, best!.solution, difficulty);
}

/** Bulmacayı tek seferde (eşzamanlı) üretir. */
export function generate(
  difficulty: Difficulty,
  rng: Rng,
  options: Partial<GenerateOptions> = {},
): Puzzle {
  const it = generateSteps(difficulty, rng, options);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}

function makePuzzle(puzzle: number[], solution: number[], difficulty: Difficulty): Puzzle {
  return { puzzle, solution, difficulty, clues: puzzle.filter(Boolean).length };
}
