import { chartGeometry } from '../../src/utils/progressChart';

/** Yol verisindeki sayılar. */
const nums = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);

describe('ilerleme grafiği geometrisi', () => {
  const series = [
    { t: 0, count: 0 },
    { t: 10_000, count: 1 },
    { t: 60_000, count: 2 },
  ];

  it('basamaklı yol alanın içinde kalır ve sona kadar uzanır', () => {
    const g = chartGeometry(series, 100_000, 2, 202, 82, 2, null);
    expect(g.path).toBe('M1 81 H21 V41 H121 V1 H201');
    for (const n of nums(g.path)) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(201);
    }
    expect(g.stall).toBeNull();
  });

  it('duraksama bölgesi zaman ekseninde doğru yerde', () => {
    const g = chartGeometry(series, 100_000, 2, 202, 80, 2, { from: 10_000, to: 60_000, cell: 3 });
    expect(g.stall).toEqual({ x: 21, w: 100 });
  });

  it('hiç yerleştirme yoksa düz çizgi', () => {
    const g = chartGeometry([{ t: 0, count: 0 }], 0, 40, 100, 50, 2, null);
    expect(g.path).toBe('M1 49 H99');
  });
});
