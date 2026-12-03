import type { Palette } from '../../src/theme/colors';
import { THEMES, THEME_ORDER } from '../../src/theme/palettes';

/** WCAG 2.x göreli parlaklık. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const PAIRS: [keyof Palette, keyof Palette, number][] = [
  ['ink', 'board', 4.5],
  ['onBg', 'bg', 4.5],
  ['selectedInk', 'selected', 4.5],
  ['user', 'board', 3],
  // Akıllı ipucu vurguları (docs/TEMALAR.md Bölüm 7).
  ['ink', 'hintTarget', 4.5],
  ['ink', 'hintBlocker', 4.5],
  ['user', 'hintBlocker', 3],
  ['hintCross', 'board', 3],
  ['hintCross', 'same', 3],
  ['hintKeep', 'board', 4.5],
  ['hintKeep', 'same', 4.5],
  ['hintStrike', 'board', 3],
];

describe('kontrast (docs/TEMALAR.md Bölüm 7)', () => {
  it('yardımcı doğru hesaplar', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#777777')).toBeCloseTo(1, 5);
  });

  for (const id of THEME_ORDER) {
    for (const mode of ['light', 'dark'] as const) {
      const p = THEMES[id][mode];
      for (const [fg, bg, min] of PAIRS) {
        it(`${id}/${mode}: ${fg} – ${bg} ≥ ${min}:1`, () => {
          expect(contrast(p[fg] as string, p[bg] as string)).toBeGreaterThanOrEqual(min);
        });
      }
    }
  }
});
