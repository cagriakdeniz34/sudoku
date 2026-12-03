/** Oyun ekranının dikey düzeni (Bölüm 8.2) — saf hesap, test edilebilsin diye ayrı. */
export interface LayoutInput {
  /** Güvenli alan içindeki genişlik. */
  contentWidth: number;
  /** Başlığın altındaki alanın yüksekliği. */
  bodyHeight: number;
  /** Tahtanın altına taşan gölge payı (boardFootprint(size) - size). */
  boardExtra: number;
  /** Araç çubuğu + tuş takımı bloğunun yüksekliği. */
  controlsHeight: number;
  /** İpucu panelinin en küçük yüksekliği. */
  panelMin: number;
  /** Bloklar arası boşluk. */
  gap: number;
}

export interface Layout {
  boardSize: number;
  /** Tahtanın üstündeki boşluk. */
  topSpace: number;
  /** İpucu panelinin büyüyebileceği en fazla yükseklik. */
  panelMax: number;
}

/** Tahta hiçbir zaman bundan küçük olmaz. */
export const MIN_BOARD = 200;

/**
 * Başlığın altındaki alan = boşluk + tahta + gap + kontroller + boşluk (+ altta gap).
 * - Tahta genişliğin ~%94'ü; kısa ekranlarda altında max(kontroller, panelMin) kalacak kadar
 *   küçülür. Böylece ipucu paneli açılınca tahta küçülmez.
 * - Artan yükseklik tahtanın üstüne ve kontrollerin altına eşit bölünür (başlık ile tahta
 *   arasında büyük boşluk kalmaz).
 * - İpucu paneli aşağı doğru, alttaki boşluğa büyür; tahta yerinden oynamaz.
 * Sonuç ipucunun açık olup olmamasına bağlı değildir.
 */
export function gameLayout(p: LayoutInput): Layout {
  const below = Math.max(p.controlsHeight, p.panelMin);
  const boardSize = Math.floor(
    Math.max(
      MIN_BOARD,
      Math.min(p.contentWidth * 0.94, p.bodyHeight - p.boardExtra - below - p.gap * 3),
    ),
  );
  // Tahta ve aradaki gap'ten sonra kalan, alt kenardaki gap hariç yükseklik.
  const free = p.bodyHeight - boardSize - p.boardExtra - p.gap * 2;
  const topSpace = Math.max(0, Math.floor(Math.min((free - p.controlsHeight) / 2, free - below)));
  return { boardSize, topSpace, panelMax: Math.max(p.panelMin, free - topSpace) };
}
