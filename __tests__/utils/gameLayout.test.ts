import { MIN_BOARD, gameLayout, type LayoutInput } from '../../src/utils/gameLayout';

const base = { boardExtra: 4, controlsHeight: 138, panelMin: 200, gap: 14 };

/** Yaygın telefon boyutları (dp): genişlik × başlık altı yükseklik. */
const PHONES: [string, number, number][] = [
  ['küçük (SE)', 320, 480],
  ['orta', 360, 620],
  ['yaygın', 393, 720],
  ['uzun', 412, 830],
  ['büyük', 430, 860],
];

describe('oyun ekranı düzeni (Bölüm 8.2)', () => {
  it.each(PHONES)('%s: her şey sığar ve dengelidir', (_, contentWidth, bodyHeight) => {
    const input: LayoutInput = { ...base, contentWidth, bodyHeight };
    const { boardSize, topSpace, panelMax } = gameLayout(input);
    const board = boardSize + base.boardExtra;
    expect(boardSize).toBeLessThanOrEqual(contentWidth * 0.94);
    expect(boardSize).toBeGreaterThanOrEqual(MIN_BOARD);

    // Kontroller sığar; altta en az gap kalır.
    const bottom = bodyHeight - topSpace - board - base.gap - base.controlsHeight;
    expect(bottom).toBeGreaterThanOrEqual(base.gap);
    // Dengeli: üst boşluk ile alt boşluk (alt kenar gap'i hariç) farkı en fazla panel payı.
    const slackBelowControls = bottom - base.gap;
    const extra = base.panelMin - base.controlsHeight; // panel için ayrılan ek pay
    expect(Math.abs(topSpace - slackBelowControls)).toBeLessThanOrEqual(extra + 1);

    // İpucu paneli en az panelMin yüksekliğinde tahtanın altına sığar.
    expect(panelMax).toBeGreaterThanOrEqual(base.panelMin);
    expect(topSpace + board + base.gap + panelMax + base.gap).toBeLessThanOrEqual(bodyHeight);
  });

  it('uzun ekranda tahta genişlikle sınırlı; boşluk üst ve alta eşit bölünür', () => {
    const { boardSize, topSpace } = gameLayout({ ...base, contentWidth: 393, bodyHeight: 760 });
    expect(boardSize).toBe(Math.floor(393 * 0.94));
    const bottom = 760 - topSpace - boardSize - 4 - 14 - 138 - 14;
    expect(Math.abs(topSpace - bottom)).toBeLessThanOrEqual(1);
    expect(topSpace).toBeGreaterThan(14);
  });

  it('kısa ekranda tahta, ipucu paneline yer kalacak kadar küçülür', () => {
    const { boardSize, topSpace, panelMax } = gameLayout({
      ...base,
      contentWidth: 393,
      bodyHeight: 560,
    });
    expect(boardSize).toBeLessThan(393 * 0.94);
    expect(topSpace).toBe(14);
    expect(panelMax).toBeGreaterThanOrEqual(200);
  });
});
