import type { ProgressPoint, Stall } from './gameReplay';

/**
 * Faz 10.3 — ilerleme grafiğinin geometrisi (basamaklı çizgi). Paket gerektirmesin diye
 * çizgi düz parçalardan (yatay ve dikey dikdörtgenler) oluşur; bileşen bunları View olarak çizer.
 */
export interface Segment {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ChartGeometry {
  segments: Segment[];
  /** En uzun duraksamanın bölgesi (yoksa null). */
  stall: { x: number; w: number } | null;
}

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
  const X = (t: number) => (Math.min(t, span) / span) * (width - stroke);
  const Y = (c: number) => (1 - c / maxY) * (height - stroke);
  const segments: Segment[] = [];
  for (let i = 0; i < series.length; i++) {
    const p = series[i];
    const nextT = i + 1 < series.length ? series[i + 1].t : span;
    const x0 = X(p.t);
    const x1 = X(nextT);
    const y = Y(p.count);
    // Yatay: bu noktadan bir sonrakine kadar aynı seviye.
    if (x1 > x0) segments.push({ x: x0, y, w: x1 - x0 + stroke, h: stroke });
    // Dikey: bir sonraki noktanın seviyesine geçiş.
    if (i + 1 < series.length) {
      const y2 = Y(series[i + 1].count);
      if (y2 !== y)
        segments.push({ x: x1, y: Math.min(y, y2), w: stroke, h: Math.abs(y2 - y) + stroke });
    }
  }
  const box =
    stall && stall.to > stall.from
      ? { x: X(stall.from), w: Math.max(stroke, X(stall.to) - X(stall.from)) }
      : null;
  return { segments, stall: box };
}
