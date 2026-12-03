import {
  PREGEN_OPTIONS,
  generate,
  generateSteps,
  grade,
  isConsistent,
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
  puzzle: Puzzle;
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
  const e = raw as { symmetric?: unknown; puzzle?: Partial<Puzzle> };
  const p = e.puzzle;
  if (typeof e.symmetric !== 'boolean' || !p || p.difficulty !== difficulty) return null;
  if (!isBoard(p.puzzle, 0) || !isBoard(p.solution, 1) || !isConsistent(p.solution)) return null;
  if (p.puzzle.some((v, i) => v !== 0 && v !== p.solution![i])) return null;
  // Önceki sürümler zor için "en yakın sonuç" kaydetmiş olabilir; yalnızca gerçekten
  // istenen zorlukta olan bulmaca kabul edilir (derecelendirme < 1 ms).
  if (grade(p.puzzle).difficulty !== difficulty) return null;
  return {
    symmetric: e.symmetric,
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
 */
export function takePuzzle(difficulty: Difficulty, symmetric: boolean): Puzzle {
  const hit = cache[difficulty];
  let puzzle: Puzzle;
  if (hit && hit.symmetric === symmetric) {
    puzzle = hit.puzzle;
    delete cache[difficulty];
    void saveJSON(KEYS.pregen, cache);
  } else {
    puzzle = generate(difficulty, mulberry32(newSeed()), { symmetric });
  }
  schedulePregen(symmetric);
  return puzzle;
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
        const it = generateSteps(d, mulberry32(newSeed()), { ...PREGEN_OPTIONS, symmetric });
        let result: Puzzle | null = null;
        while (!result) {
          const sliceStart = Date.now();
          while (!result && Date.now() - sliceStart < SLICE_MS) {
            const r = it.next();
            if (r.done) result = r.value;
          }
          if (!result) await nextTick(SLICE_GAP_MS);
        }
        cache[d] = { symmetric, puzzle: result };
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
