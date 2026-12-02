/** Hücre indeksinden satır (0..8). */
export const R = (i: number): number => (i / 9) | 0;
/** Hücre indeksinden sütun (0..8). */
export const C = (i: number): number => i % 9;
/** Hücre indeksinden kutu (0..8). */
export const B = (i: number): number => ((R(i) / 3) | 0) * 3 + ((C(i) / 3) | 0);

/** Her hücre için aynı satır/sütun/kutudaki 20 komşu. */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const peers: number[] = [];
  for (let j = 0; j < 81; j++) {
    if (j !== i && (R(j) === R(i) || C(j) === C(i) || B(j) === B(i))) peers.push(j);
  }
  return peers;
});

/** 27 birim: 9 satır, 9 sütun, 9 kutu; her biri 9 hücre indeksi. */
export const UNITS: number[][] = [
  ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, b) =>
    Array.from(
      { length: 9 },
      (_, k) => (((b / 3) | 0) * 3 + ((k / 3) | 0)) * 9 + (b % 3) * 3 + (k % 3),
    ),
  ),
];
