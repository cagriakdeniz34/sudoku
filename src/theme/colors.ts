import { useColorScheme } from 'react-native';

import { useSettingsStore } from '../store/settingsStore';
import { THEMES, type Appearance, type ThemeId } from './palettes';

/** Renk belirteçleri (docs/TEMALAR.md Bölüm 3). */
export interface Palette {
  bg: string;
  bgShadow: string;
  board: string;
  ink: string;
  user: string;
  line: string;
  thick: string;
  peer: string;
  same: string;
  selected: string;
  selectedInk: string;
  error: string;
  errorBg: string;
  note: string;
  onBg: string;
  /** Zemin üstündeki durum çubuğu ikonlarının rengi. */
  statusBar: 'light' | 'dark';
}

/** Renk dışı, temaya bağlı biçim değerleri (docs/TEMALAR.md Bölüm 4). */
export interface ThemeStyle {
  radius: number;
  borderOuter: number;
  borderBox: number;
  givenWeight: 'extraBold' | 'bold';
  userWeight: 'bold' | 'semiBold';
  keyShadow: 'hard' | 'soft';
}

/** Görünüm ayarı ve telefon temasından koyu mod kararı. */
export function resolveDark(appearance: Appearance, system: string | null | undefined): boolean {
  if (appearance === 'acik') return false;
  if (appearance === 'koyu') return true;
  return system === 'dark';
}

export function getPalette(themeId: ThemeId, dark: boolean): Palette {
  const t = THEMES[themeId];
  return dark ? t.dark : t.light;
}

/** O anki görünümün koyu olup olmadığı ("sistem"de telefonu izler). */
export function useIsDark(): boolean {
  const appearance = useSettingsStore((s) => s.appearance);
  const system = useColorScheme();
  return resolveDark(appearance, system);
}

export function useColors(): Palette {
  const themeId = useSettingsStore((s) => s.themeId);
  return getPalette(themeId, useIsDark());
}

export function useThemeStyle(): ThemeStyle {
  const themeId = useSettingsStore((s) => s.themeId);
  return THEMES[themeId].style;
}
