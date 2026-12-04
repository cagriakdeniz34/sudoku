import type { Step, Technique } from '../engine';
import { TECHNIQUE_NAMES, blockerSentence, explainStep } from '../utils/hintText';
import { positionsFor, type AcademyPosition } from './data';
import {
  annotatedPlacement,
  checkEliminations,
  checkPlacement,
  isCandidate,
  partialHint,
  solutionOverlay,
  targetStep,
} from './exercise';
import { ROUND_SIZE, isPlacementTechnique, roundStars } from './path';
import type { Overlay } from './visual';

/**
 * Faz 11.3 — bir alıştırma turunun durumu (saf; ekran yalnızca çizer). Tur ROUND_SIZE
 * alıştırmadır. İlk yanlışta kısmi ipucu, ikinci yanlışta tam çözüm gösterilir.
 */
export interface Session {
  technique: Technique;
  /** Bu turun konumları (positionsFor dizisindeki sıra numaraları). */
  indexes: number[];
  /** Şu anki alıştırma (0..ROUND_SIZE-1); ROUND_SIZE = tur bitti. */
  k: number;
  /** Turdaki toplam yanlış (yıldız için). */
  wrongs: number;
  /** Şu anki alıştırmadaki yanlış sayısı. */
  tries: number;
  phase: 'cozuluyor' | 'dogru' | 'cozum';
  selected: number | null;
  /** Eleme alıştırması: oyuncunun sildiği adaylar (hücre → maske). */
  removed: Map<number, number>;
  /** Doğru cevapta eşleşen adım (çözüm katmanı için). */
  solved: Step | null;
  message: string | null;
}

/** r. turun konumları: sırayla dönerek her turda farklı üç konum. */
export function roundIndexes(t: Technique, round: number): number[] {
  const n = positionsFor(t).length;
  if (n === 0) return [];
  return Array.from({ length: ROUND_SIZE }, (_, j) => (round * ROUND_SIZE + j) % n);
}

export function startSession(t: Technique, round: number): Session {
  return {
    technique: t,
    indexes: roundIndexes(t, round),
    k: 0,
    wrongs: 0,
    tries: 0,
    phase: 'cozuluyor',
    selected: null,
    removed: new Map(),
    solved: null,
    message: null,
  };
}

export const currentPosition = (s: Session): AcademyPosition | null =>
  s.k < s.indexes.length ? positionsFor(s.technique)[s.indexes[s.k]] : null;

export const isFinished = (s: Session): boolean => s.k >= s.indexes.length;

export const sessionStars = (s: Session) => roundStars(s.wrongs);

/** Grader'ın bu konumda bulduğu adım (ipucu ve tam çözüm bunu gösterir). */
function canonical(s: Session, pos: AcademyPosition): Step | null {
  return isPlacementTechnique(s.technique)
    ? annotatedPlacement(pos, s.technique)
    : targetStep(pos, s.technique);
}

function solutionText(step: Step): string {
  if (step.placements.length) {
    const { digit } = step.placements[0];
    return `Çözüm: ${explainStep(step)} ${blockerSentence(step)} Oraya ${digit} yazılır.`;
  }
  return `Çözüm: ${explainStep(step)}`;
}

/** Yanlış cevap: ilk seferde kısmi ipucu, ikincide tam çözüm. */
function wrong(s: Session, pos: AcademyPosition, lead: string): Session {
  const step = canonical(s, pos);
  const tries = s.tries + 1;
  const base = { ...s, tries, wrongs: s.wrongs + 1, selected: null };
  if (!step) return { ...base, message: lead };
  if (tries >= 2) {
    return { ...base, phase: 'cozum', solved: step, message: solutionText(step) };
  }
  return { ...base, message: `${lead} ${partialHint(step).text}` };
}

export function selectCell(s: Session, cell: number): Session {
  const pos = currentPosition(s);
  if (!pos || s.phase !== 'cozuluyor') return s;
  if (pos.values[cell] !== 0) return { ...s, selected: null };
  return { ...s, selected: s.selected === cell ? null : cell };
}

/** Tuş takımından rakam: yerleştirmede cevaptır, elemede seçili hücrenin adayını siler/geri alır. */
export function pressDigit(s: Session, d: number): Session {
  const pos = currentPosition(s);
  if (!pos || s.phase !== 'cozuluyor') return s;
  if (s.selected === null) return { ...s, message: 'Önce bir hücre seç.' };
  const cell = s.selected;
  const t = s.technique;
  if (isPlacementTechnique(t)) {
    const r = checkPlacement(pos, t, cell, d);
    if (r.result === 'dogru') {
      return {
        ...s,
        phase: 'dogru',
        solved: annotatedFor(pos, t, r.step!) ?? r.step!,
        selected: null,
        message: `Doğru! ${explainStep(r.step!)}`,
      };
    }
    if (r.result === 'baska') {
      return {
        ...s,
        message: `${d} oraya doğru, ama bu bir ${TECHNIQUE_NAMES[t]} değil. ${TECHNIQUE_NAMES[t]} ile bulunan hücreyi ara.`,
      };
    }
    return wrong(s, pos, `${d} oraya gelemez.`);
  }
  if (!isCandidate(pos, cell, d)) return { ...s, message: `Bu hücrede ${d} adayı yok.` };
  const removed = new Map(s.removed);
  const m = (removed.get(cell) ?? 0) ^ (1 << d);
  if (m) removed.set(cell, m);
  else removed.delete(cell);
  return { ...s, removed, message: null };
}

/** Grader'ın kendi adımıysa engelleyen bilgisi eklenmiş hâli (yalnızca görsel). */
function annotatedFor(pos: AcademyPosition, t: Technique, step: Step): Step | null {
  const a = annotatedPlacement(pos, t);
  if (!a) return null;
  const same = a.placements[0].cell === step.placements[0].cell;
  return same ? a : null;
}

/** Eleme alıştırmasında "Kontrol et". */
export function check(s: Session): Session {
  const pos = currentPosition(s);
  if (!pos || s.phase !== 'cozuluyor' || isPlacementTechnique(s.technique)) return s;
  const r = checkEliminations(pos, s.technique, s.removed);
  if (r.result === 'dogru') {
    return {
      ...s,
      phase: 'dogru',
      solved: r.step!,
      selected: null,
      message: `Doğru! ${explainStep(r.step!)}`,
    };
  }
  if (r.result === 'bos') return { ...s, message: 'Önce silinecek adayları seç.' };
  if (r.result === 'eksik') {
    return { ...s, message: 'Doğru yoldasın; silinecek başka aday da var.' };
  }
  return wrong({ ...s, removed: new Map() }, pos, 'Bu adaylar bu teknikle silinemez.');
}

/** Seçilen adayları temizler. */
export function clearRemoved(s: Session): Session {
  if (s.phase !== 'cozuluyor') return s;
  return { ...s, removed: new Map(), message: null };
}

/** Sonraki alıştırmaya geçer (doğru cevaptan veya çözümden sonra). */
export function next(s: Session): Session {
  if (s.phase === 'cozuluyor') return s;
  return {
    ...s,
    k: s.k + 1,
    tries: 0,
    phase: 'cozuluyor',
    selected: null,
    removed: new Map(),
    solved: null,
    message: null,
  };
}

/** Tahtada gösterilecek katman. */
export function sessionOverlay(s: Session): Overlay {
  const pos = currentPosition(s);
  if (!pos) return {};
  if (s.phase !== 'cozuluyor' && s.solved) return solutionOverlay(s.solved);
  const o: Overlay = { selected: s.selected, strike: s.removed };
  if (s.tries >= 1) {
    const step = canonical(s, pos);
    if (step) o.pattern = partialHint(step).overlay.pattern;
  }
  return o;
}
