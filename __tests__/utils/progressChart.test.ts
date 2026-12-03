import { chartGeometry } from '../../src/utils/progressChart';

describe('ilerleme grafiği geometrisi', () => {
  const series = [
    { t: 0, count: 0 },
    { t: 10_000, count: 1 },
    { t: 60_000, count: 2 },
  ];

  it('basamaklar alanın içinde kalır ve sona kadar uzanır', () => {
    const g = chartGeometry(series, 100_000, 2, 200, 80, 2, null);
    for (const s of g.segments) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.x + s.w).toBeLessThanOrEqual(200 + 1e-9);
      expect(s.y + s.h).toBeLessThanOrEqual(80 + 1e-9);
    }
    // 3 yatay + 2 dikey parça.
    expect(g.segments).toHaveLength(5);
    const last = g.segments.at(-1)!;
    expect(last.x + last.w).toBeCloseTo(200);
    expect(last.y).toBe(0); // tamamı dolunca en üst
    expect(g.stall).toBeNull();
  });

  it('duraksama bölgesi zaman ekseninde doğru yerde', () => {
    const g = chartGeometry(series, 100_000, 2, 202, 80, 2, { from: 10_000, to: 60_000, cell: 3 });
    expect(g.stall!.x).toBeCloseTo(20);
    expect(g.stall!.w).toBeCloseTo(100);
  });

  it('hiç yerleştirme yoksa düz çizgi', () => {
    const g = chartGeometry([{ t: 0, count: 0 }], 0, 40, 100, 50, 2, null);
    expect(g.segments).toHaveLength(1);
    expect(g.segments[0].y).toBe(48);
  });
});
