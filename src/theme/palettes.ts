import type { Palette, ThemeStyle } from './colors';

/** docs/TEMALAR.md — tüm renk kodları yalnızca bu dosyada bulunur. */
export type ThemeId = 'lavanta' | 'adacayi' | 'kum' | 'klasik';
export type Appearance = 'sistem' | 'acik' | 'koyu';

export interface ThemeDef {
  id: ThemeId;
  name: string;
  light: Palette;
  dark: Palette;
  style: ThemeStyle;
}

export const DEFAULT_THEME: ThemeId = 'lavanta';
export const DEFAULT_APPEARANCE: Appearance = 'sistem';

const classicStyle: ThemeStyle = {
  radius: 12,
  borderOuter: 3,
  borderBox: 2,
  givenWeight: 'extraBold',
  userWeight: 'bold',
  keyShadow: 'hard',
};

const softStyle: ThemeStyle = {
  radius: 16,
  borderOuter: 2,
  borderBox: 1.5,
  givenWeight: 'bold',
  userWeight: 'semiBold',
  keyShadow: 'soft',
};

const lavanta: ThemeDef = {
  id: 'lavanta',
  name: 'Lavanta sis',
  style: softStyle,
  light: {
    bg: '#E9E4F5',
    bgShadow: '#D9D2EC',
    board: '#FDFCFF',
    ink: '#3B3354',
    user: '#7B6BC6',
    line: '#E2DCF0',
    thick: '#8E84AE',
    peer: '#F1EDFA',
    same: '#DDD5F3',
    selected: '#FFD9A8',
    selectedInk: '#3B3354',
    error: '#C4506A',
    errorBg: '#FBE6EA',
    note: '#8A80A8',
    onBg: '#3B3354',
    hintTarget: '#C9EBD5',
    hintBlocker: '#F8D3DA',
    hintCross: '#B8405A',
    hintKeep: '#24613F',
    hintStrike: '#B8405A',
    statusBar: 'dark',
  },
  dark: {
    bg: '#1F1B2E',
    bgShadow: '#17142A',
    board: '#2A253D',
    ink: '#ECE8F7',
    user: '#B3A6F0',
    line: '#3A3452',
    thick: '#8E84AE',
    peer: '#332D4A',
    same: '#463D6B',
    selected: '#FFC98A',
    selectedInk: '#2A2140',
    error: '#F08A9C',
    errorBg: '#4A2A36',
    note: '#A79FC4',
    onBg: '#ECE8F7',
    hintTarget: '#24513A',
    hintBlocker: '#5A2E3D',
    hintCross: '#FF8FA3',
    hintKeep: '#8FE0B0',
    hintStrike: '#F08A9C',
    statusBar: 'light',
  },
};

const adacayi: ThemeDef = {
  id: 'adacayi',
  name: 'Adaçayı',
  style: softStyle,
  light: {
    bg: '#DCE8DF',
    bgShadow: '#C9DACE',
    board: '#FBFDFB',
    ink: '#2F4237',
    user: '#4F8A6A',
    line: '#DCE7DF',
    thick: '#7C9886',
    peer: '#EDF4EF',
    same: '#D2E6D9',
    selected: '#F6E3A1',
    selectedInk: '#2F4237',
    error: '#CF6B5E',
    errorBg: '#FAE7E3',
    note: '#7A9484',
    onBg: '#2F4237',
    hintTarget: '#BDE3E0',
    hintBlocker: '#FCE4DD',
    hintCross: '#B5503F',
    hintKeep: '#2E6E4C',
    hintStrike: '#B5503F',
    statusBar: 'dark',
  },
  dark: {
    bg: '#1A2420',
    bgShadow: '#141C19',
    board: '#233029',
    ink: '#E5EEE8',
    user: '#8FCBA8',
    line: '#33423A',
    thick: '#7C9886',
    peer: '#2C3B33',
    same: '#3A5446',
    selected: '#EAD48A',
    selectedInk: '#1E2A23',
    error: '#EE8F84',
    errorBg: '#4A2E2A',
    note: '#9DB5A6',
    onBg: '#E5EEE8',
    hintTarget: '#1F4D52',
    hintBlocker: '#5A3530',
    hintCross: '#FF9A8C',
    hintKeep: '#A6F0C4',
    hintStrike: '#EE8F84',
    statusBar: 'light',
  },
};

const kum: ThemeDef = {
  id: 'kum',
  name: 'Kum ve şeftali',
  style: softStyle,
  light: {
    bg: '#F3E7DA',
    bgShadow: '#E6D6C4',
    board: '#FFFCF8',
    ink: '#4A3B30',
    user: '#C46A44',
    line: '#EEE2D5',
    thick: '#A8927E',
    peer: '#F8F0E7',
    same: '#F5DCC9',
    selected: '#F9D27A',
    selectedInk: '#4A3B30',
    error: '#C4505A',
    errorBg: '#FBE5E5',
    note: '#A08A76',
    onBg: '#4A3B30',
    hintTarget: '#CFE8D4',
    hintBlocker: '#FDE5DC',
    hintCross: '#B0453C',
    hintKeep: '#2F6E58',
    hintStrike: '#B0453C',
    statusBar: 'dark',
  },
  dark: {
    bg: '#26201B',
    bgShadow: '#1E1915',
    board: '#322A23',
    ink: '#F2E8DE',
    user: '#F0A27F',
    line: '#45392F',
    thick: '#A8927E',
    peer: '#3B3129',
    same: '#574333',
    selected: '#F2C76A',
    selectedInk: '#2E241C',
    error: '#EE8A90',
    errorBg: '#4D2C2E',
    note: '#BFAE9C',
    onBg: '#F2E8DE',
    hintTarget: '#2B4E3B',
    hintBlocker: '#5E3330',
    hintCross: '#FF9C90',
    hintKeep: '#9FE3B8',
    hintStrike: '#EE8A90',
    statusBar: 'light',
  },
};

const klasik: ThemeDef = {
  id: 'klasik',
  name: 'Klasik mavi',
  style: classicStyle,
  light: {
    bg: '#2F5BEA',
    bgShadow: '#2449C9',
    board: '#FFFFFF',
    ink: '#14213D',
    user: '#2F5BEA',
    line: '#C7D0E8',
    thick: '#14213D',
    peer: '#E9EEFF',
    same: '#C8D5FF',
    selected: '#FFD23F',
    selectedInk: '#14213D',
    error: '#D62839',
    errorBg: '#FFE1E4',
    note: '#5B6890',
    onBg: '#FFFFFF',
    hintTarget: '#BDEBCB',
    hintBlocker: '#FFC9CF',
    hintCross: '#C21F32',
    hintKeep: '#0B6338',
    hintStrike: '#C21F32',
    statusBar: 'light',
  },
  dark: {
    bg: '#0D1633',
    bgShadow: '#0A1129',
    board: '#141E40',
    ink: '#E8ECFF',
    user: '#8FB0FF',
    line: '#2A3766',
    thick: '#8A9BD6',
    peer: '#1B2752',
    same: '#2D3F80',
    selected: '#FFD23F',
    selectedInk: '#14213D',
    error: '#FF6B78',
    errorBg: '#4A1622',
    note: '#9AA8D8',
    onBg: '#FFFFFF',
    hintTarget: '#1C5A3C',
    hintBlocker: '#5C1F33',
    hintCross: '#FF7B88',
    hintKeep: '#7FF0B0',
    hintStrike: '#FF6B78',
    statusBar: 'light',
  },
};

/** Seçicide gösterim sırası. */
export const THEME_ORDER: ThemeId[] = ['lavanta', 'adacayi', 'kum', 'klasik'];

export const THEMES: Record<ThemeId, ThemeDef> = { lavanta, adacayi, kum, klasik };

export const isThemeId = (v: unknown): v is ThemeId =>
  typeof v === 'string' && (THEME_ORDER as string[]).includes(v);

export const isAppearance = (v: unknown): v is Appearance =>
  v === 'sistem' || v === 'acik' || v === 'koyu';
