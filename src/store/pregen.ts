import {
  PREGEN_OPTIONS,
  generate,
  generateSteps,
  grade,
  isConsistent,
  matchesSeeded,
  mulberry32,
  type Difficulty,
  type Puzzle,
} from '../engine';
import { KEYS, loadJSON, saveJSON } from '../storage/persist';

/**
 * Bölüm 5.7 — önceden üretim önbelleği. Her zorluk için bir bulmaca hazırda tutulur ve
 * AsyncStorage'a yazılır; "Yeni oyun"a basınca anında alınır, yerine yenisi arka planda,
 * arayüzü kilitlemeden (küçük zaman dilimlerinde) üretilir.
 */

interface Entry {
  symmetric: boolean;
  /**
   * Üretimin tohumu (Faz 9.3). Simetrik girdiler `exact` üretildiği için tohumlu yolla
   * (seededPuzzle) aynıdır: bu tohumdan bulmaca kodu çıkar.
   */
  seed: number;
  puzzle: Puzzle;
}

/** Alınan bulmaca ve (kodu varsa) tohumu. */
export interface Taken {
  puzzle: Puzzle;
  /** Bulmaca tohumlu yolla aynıysa tohum; değilse (simetri kapalı, en yakın sonuç) null. */
  seed: number | null;
}

type Cache = Partial<Record<Difficulty, Entry>>;

export const PREGEN_DIFFICULTIES: Difficulty[] = ['kolay', 'orta', 'zor', 'uzman'];
/** Bir dilimde en fazla bu kadar üretim yapılır; sonra olay döngüsüne geri verilir. */
const SLICE_MS = 6;
/** Dilimler arası bekleme: dokunma ve animasyonlara yer açar. */
const SLICE_GAP_MS = 16;
/** Arka plan üretimi başlamadan önceki bekleme (ekran geçişi bitsin). */
const START_DELAY_MS = 400;

let cache: Cache = {};
let job: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

function newSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

const isBoard = (v: unknown, min: number): v is number[] =>
  Array.isArray(v) && v.length === 81 && v.every((x) => Number.isInteger(x) && x >= min && x <= 9);

/** Kayıtlı bir girdiyi doğrular; bozuksa null (uygulama çökmesin). */
function parseEntry(raw: unknown, difficulty: Difficulty): Entry | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as { symmetric?: unknown; seed?: unknown; puzzle?: Partial<Puzzle> };
  const p = e.puzzle;
  if (typeof e.symmetric !== 'boolean' || !p || p.difficulty !== difficulty) return null;
  // Faz 9 öncesi girdilerde tohum yok; kodları olmayacağı için atılır, yenisi üretilir.
  if (typeof e.seed !== 'number' || !Number.isInteger(e.seed) || e.seed < 0 || e.seed > 0xffffffff)
    return null;
  if (!isBoard(p.puzzle, 0) || !isBoard(p.solution, 1) || !isConsistent(p.solution)) return null;
  if (p.puzzle.some((v, i) => v !== 0 && v !== p.solution![i])) return null;
  // Önceki sürümler zor için "en yakın sonuç" kaydetmiş olabilir; yalnızca gerçekten
  // istenen zorlukta olan bulmaca kabul edilir (derecelendirme < 1 ms).
  if (grade(p.puzzle).difficulty !== difficulty) return null;
  return {
    symmetric: e.symmetric,
    seed: e.seed,
    puzzle: {
      puzzle: p.puzzle,
      solution: p.solution,
      difficulty,
      clues: p.puzzle.filter(Boolean).length,
    },
  };
}

export async function loadPregen(): Promise<void> {
  const raw = await loadJSON(KEYS.pregen);
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const loaded: Cache = {};
  for (const d of PREGEN_DIFFICULTIES) {
    const e = parseEntry(o[d], d);
    if (e) loaded[d] = e;
  }
  // Yükleme sürerken üretilmiş girdiler korunur.
  cache = { ...loaded, ...cache };
}

/**
 * Bulmaca verir: önbellekte uygun (aynı simetri ayarıyla üretilmiş) varsa onu, yoksa hemen
 * üretir. Ardından boşalan yer için arka plan üretimi planlanır. Oyuncu beklerken yapılan bu
 * anlık üretim, sınırlı denemeden sonra en yakın sonucu kabul edebilir (nadiren zor yerine
 * orta); önbellekteki bulmacalar ise her zaman istenen zorluktadır.
 *
 * Tohum yalnızca bulmaca tohumlu yolla (simetrik, exact) aynıysa döner; aksi halde oyunun
 * kodu olmaz (Faz 9.3).
 */
export function takePuzzle(difficulty: Difficulty, symmetric: boolean): Taken {
  const hit = cache[difficulty];
  let taken: Taken;
  if (hit && hit.symmetric === symmetric) {
    taken = { puzzle: hit.puzzle, seed: symmetric ? hit.seed : null };
    delete cache[difficulty];
    void saveJSON(KEYS.pregen, cache);
  } else {
    taken = generateNow(difficulty, newSeed(), symmetric);
  }
  schedulePregen(symmetric);
  return taken;
}

/**
 * Bulmacayı hemen (sınırlı denemeyle) üretir. Simetrikse ve istenen zorluk bulunduysa sonuç
 * tohumlu yolla aynıdır, tohum döner.
 */
export function generateNow(difficulty: Difficulty, seed: number, symmetric: boolean): Taken {
  const puzzle = generate(difficulty, mulberry32(seed), { symmetric });
  return { puzzle, seed: symmetric && matchesSeeded(puzzle, difficulty) ? seed : null };
}

/** Önbellekte bu zorluk için hazır bulmaca var mı (testler ve hata ayıklama için). */
export function hasPregen(difficulty: Difficulty, symmetric: boolean): boolean {
  return cache[difficulty]?.symmetric === symmetric;
}

const nextTick = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Eksik zorlukları dilimler halinde üretir ve kaydeder. Aynı anda tek iş çalışır. */
export function fillPregen(symmetric: boolean): Promise<void> {
  if (job) return job;
  job = (async () => {
    try {
      for (const d of PREGEN_DIFFICULTIES) {
        if (hasPregen(d, symmetric)) continue;
        // Arka planda en yakın sonuca düşülmez: gerçekten istenen zorluk çıkana kadar denenir.
        // Simetrikken bu, tohumlu yolla (seededSteps) birebir aynıdır; tohum saklanır.
        const seed = newSeed();
        const it = generateSteps(d, mulberry32(seed), { ...PREGEN_OPTIONS, symmetric });
        let result: Puzzle | null = null;
        while (!result) {
          const sliceStart = Date.now();
          while (!result && Date.now() - sliceStart < SLICE_MS) {
            const r = it.next();
            if (r.done) result = r.value;
          }
          if (!result) await nextTick(SLICE_GAP_MS);
        }
        cache[d] = { symmetric, seed, puzzle: result };
        await saveJSON(KEYS.pregen, cache);
        await nextTick(SLICE_GAP_MS);
      }
    } finally {
      job = null;
    }
  })();
  return job;
}

/** Arka plan üretimini kısa bir gecikmeyle başlatır (ana menü açılınca ve oyun alınınca). */
export function schedulePregen(symmetric: boolean): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void fillPregen(symmetric);
  }, START_DELAY_MS);
}

/** Testler için: önbelleği ve bekleyen işleri sıfırlar. */
export function resetPregen(): void {
  cache = {};
  if (timer) clearTimeout(timer);
  timer = null;
}
