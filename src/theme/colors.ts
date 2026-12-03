import { useColorScheme } from 'react-native';

/** Bölüm 9.1 renk belirteçleri. */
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
}

export const lightColors: Palette = {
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
};

export const darkColors: Palette = {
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
};

/** Sistem temasına göre paleti döner. (Faz 4'te ayarlardaki tema seçimi de hesaba katılacak.) */
export function useColors(): Palette {
  return useColorScheme() === 'dark' ? darkColors : lightColors;
}
