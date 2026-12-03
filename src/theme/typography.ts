/** Bölüm 9.2 — Nunito ağırlıkları. */
export const fonts = {
  black: 'Nunito_900Black',
  extraBold: 'Nunito_800ExtraBold',
  bold: 'Nunito_700Bold',
} as const;

/** Rakam boyutu: hücrenin ~%60'ı. */
export const digitSize = (cell: number): number => Math.round(cell * 0.6);
/** Not boyutu: hücrenin ~%22'si. */
export const noteSize = (cell: number): number => Math.max(8, Math.round(cell * 0.22));
