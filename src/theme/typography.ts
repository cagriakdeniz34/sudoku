import type { ThemeStyle } from './colors';

/** Nunito ağırlıkları (Bölüm 9.2, docs/TEMALAR.md Bölüm 4). */
export const fonts = {
  black: 'Nunito_900Black',
  extraBold: 'Nunito_800ExtraBold',
  bold: 'Nunito_700Bold',
  semiBold: 'Nunito_600SemiBold',
} as const;

export const givenFont = (s: ThemeStyle): string => fonts[s.givenWeight];
export const userFont = (s: ThemeStyle): string => fonts[s.userWeight];

/** Rakam boyutu: hücrenin ~%60'ı. */
export const digitSize = (cell: number): number => Math.round(cell * 0.6);
/** Not boyutu: hücrenin ~%22'si. */
export const noteSize = (cell: number): number => Math.max(8, Math.round(cell * 0.22));
