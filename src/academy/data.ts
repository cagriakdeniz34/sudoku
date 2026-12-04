import raw from '../../assets/academy.json';
import type { Difficulty, Technique } from '../engine';

/**
 * Faz 11.4 — önceden üretilmiş alıştırma verisi (scripts/build-academy.ts). Uygulama bu dosyayı
 * paketle birlikte taşır; çalışma anında üretim yapmaz.
 */
export interface AcademyPosition {
  /** Tablo (0 = boş). */
  values: number[];
  /** Her hücrenin aday maskesi (bit d = rakam d; dolu hücrede 0). */
  cand: number[];
  /** Kaynak bulmaca: "zorluk:tohum:adım". */
  from: string;
}

export interface AcademyPuzzle {
  /** true: en zor tekniği tam bu teknik; false: aynı seviyede ve tekniği kullanıyor (nadir teknik). */
  strict: boolean;
  difficulty: Difficulty;
  seed: number;
  puzzle: number[];
  solution: number[];
}

interface RawFile {
  version: number;
  generatorVersion: number;
  techniques: Record<
    string,
    {
      positions: { v: string; c: string; from: string }[];
      puzzles: {
        strict?: boolean;
        difficulty: string;
        seed: number;
        puzzle: string;
        solution: string;
      }[];
    }
  >;
}

const file = raw as RawFile;

/** Dosyanın üretildiği üretici sürümü (tam bulmacaların kodu bu sürüme göredir). */
export const ACADEMY_GENERATOR_VERSION = file.generatorVersion;

const digits = (s: string) => [...s].map(Number);

/** 81 × 3 onaltılık karakter → aday maskeleri. */
export function decodeCandidates(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < 81; i++) out.push(parseInt(s.slice(i * 3, i * 3 + 3), 16));
  return out;
}

const positionCache = new Map<Technique, AcademyPosition[]>();

export function positionsFor(t: Technique): AcademyPosition[] {
  const hit = positionCache.get(t);
  if (hit) return hit;
  const list = (file.techniques[t]?.positions ?? []).map((p) => ({
    values: digits(p.v),
    cand: decodeCandidates(p.c),
    from: p.from,
  }));
  positionCache.set(t, list);
  return list;
}

export function puzzlesFor(t: Technique): AcademyPuzzle[] {
  return (file.techniques[t]?.puzzles ?? []).map((p) => ({
    strict: p.strict !== false,
    difficulty: p.difficulty as Difficulty,
    seed: p.seed,
    puzzle: digits(p.puzzle),
    solution: digits(p.solution),
  }));
}
