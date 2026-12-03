import type { ProgressPoint, Stall } from './gameReplay';

/**
 * Faz 10.3 — ilerleme grafiğinin geometrisi: basamaklı çizgi için SVG yolu ve en uzun
 * duraksamanın bölgesi. Bileşen (react-native-svg) yalnızca çizer.
 */
export interface ChartGeometry {
  /** SVG yol verisi ("M x y H x V y …"). */
  path: string;
  /** En uzun duraksamanın bölgesi (yoksa null). */
  stall: { x: number; w: number } | null;
}

const r = (n: number) => Math.round(n * 10) / 10;

export function chartGeometry(
  series: ProgressPoint[],
  total: number,
  empties: number,
  width: number,
  height: number,
  stroke: number,
  stall: Stall | null,
): ChartGeometry {
  const span = Math.max(1, total);
  const maxY = Math.max(1, empties);
  // Çizgi kalınlığı kenarlarda kesilmesin diye yarım kalınlık içeriden başlar.
  const h = stroke / 2;
  const X = (t: number) => r(h + (Math.min(t, span) / span) * (width - stroke));
  const Y = (c: number) => r(h + (1 - c / maxY) * (height - stroke));
  let path = `M${X(series[0].t)} ${Y(series[0].count)}`;
  for (let i = 1; i < series.length; i++) {
    path += ` H${X(series[i].t)} V${Y(series[i].count)}`;
  }
  path += ` H${X(span)}`;
  const box =
    stall && stall.to > stall.from
      ? { x: X(stall.from), w: Math.max(stroke, r(X(stall.to) - X(stall.from))) }
      : null;
  return { path, stall: box };
}
