// Uygulama ikonu ve açılış ekranı görsellerini üretir (Faz 7). Bağımlılık yok: şekiller
// işaretli uzaklık alanıyla (SDF) kenar yumuşatmalı çizilir, PNG zlib ile kodlanır.
// Çalıştır: node scripts/make-icons.mjs   (assets/ altındaki görselleri yeniden yazar)
//
// Tasarım: Lavanta sis teması (varsayılan, docs/TEMALAR.md) — beyaz tahta, düz taban gölgesi,
// kutu çizgileri, şeftali seçili hücre ve birkaç rakam (verilen: koyu, oyuncu: lavanta).

import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const C = {
  bg: '#7B6BC6', // ikon zemini (lavanta "user" rengi: küçük boyutta da seçilir)
  bgShadow: '#5F50A8',
  board: '#FDFCFF',
  thick: '#8E84AE',
  line: '#E2DCF0',
  ink: '#3B3354',
  user: '#7B6BC6',
  selected: '#FFD9A8',
  splashShadow: '#D9D2EC',
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

class Canvas {
  constructor(size, bg) {
    this.size = size;
    this.px = new Float32Array(size * size * 4); // önceden çarpılmış RGBA
    if (bg) this.rect(0, 0, size, size, bg);
  }

  /** Kaplama fonksiyonuyla (piksel merkezi → 0..1) bir rengi üstüne bindirir. */
  paint(x0, y0, x1, y1, color, coverage, erase = false) {
    const [r, g, b] = hex(color);
    const s = this.size;
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(s, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(s, Math.ceil(x1)); x++) {
        const a = coverage(x + 0.5, y + 0.5);
        if (a <= 0) continue;
        const k = (y * s + x) * 4;
        if (erase) {
          for (let c = 0; c < 4; c++) this.px[k + c] *= 1 - a;
          continue;
        }
        this.px[k] = r * a + this.px[k] * (1 - a);
        this.px[k + 1] = g * a + this.px[k + 1] * (1 - a);
        this.px[k + 2] = b * a + this.px[k + 2] * (1 - a);
        this.px[k + 3] = a + this.px[k + 3] * (1 - a);
      }
    }
  }

  rect(x, y, w, h, color) {
    this.paint(x, y, x + w, y + h, color, () => 1);
  }

  /** Yuvarlak köşeli dikdörtgen (merkez, genişlik, yükseklik, yarıçap). */
  roundRect(cx, cy, w, h, r, color, erase) {
    const hw = w / 2;
    const hh = h / 2;
    this.paint(
      cx - hw - 1,
      cy - hh - 1,
      cx + hw + 1,
      cy + hh + 1,
      color,
      (x, y) => {
        const qx = Math.abs(x - cx) - (hw - r);
        const qy = Math.abs(y - cy) - (hh - r);
        const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
        return Math.min(1, Math.max(0, 0.5 - d));
      },
      erase,
    );
  }

  /** Yuvarlak uçlu çizgi. */
  capsule(x1, y1, x2, y2, t, color, erase) {
    const r = t / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    this.paint(
      Math.min(x1, x2) - r - 1,
      Math.min(y1, y2) - r - 1,
      Math.max(x1, x2) + r + 1,
      Math.max(y1, y2) + r + 1,
      color,
      (x, y) => {
        const h = Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / len2));
        const d = Math.hypot(x - x1 - dx * h, y - y1 - dy * h) - r;
        return Math.min(1, Math.max(0, 0.5 - d));
      },
      erase,
    );
  }

  /** Halka. */
  ring(cx, cy, radius, t, color, erase) {
    const R = radius + t / 2 + 1;
    this.paint(
      cx - R,
      cy - R,
      cx + R,
      cy + R,
      color,
      (x, y) => {
        const d = Math.abs(Math.hypot(x - cx, y - cy) - radius) - t / 2;
        return Math.min(1, Math.max(0, 0.5 - d));
      },
      erase,
    );
  }

  png() {
    const s = this.size;
    const raw = Buffer.alloc((s * 4 + 1) * s);
    for (let y = 0; y < s; y++) {
      raw[y * (s * 4 + 1)] = 0;
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const a = this.px[k + 3];
        const o = y * (s * 4 + 1) + 1 + x * 4;
        for (let c = 0; c < 3; c++) {
          raw[o + c] = Math.round(Math.min(1, a > 0 ? this.px[k + c] / a : 0) * 255);
        }
        raw[o + 3] = Math.round(Math.min(1, a) * 255);
      }
    }
    return encodePng(s, s, raw);
  }
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit derinliği
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Rakam çizgileri (birim kutuda: x ∈ [-0.5, 0.5] genişlik, y ∈ [-0.5, 0.5] yükseklik). */
const DIGITS = {
  1: [
    ['line', 0.1, -0.5, 0.1, 0.5],
    ['line', 0.1, -0.5, -0.3, -0.18],
  ],
  4: [
    ['line', 0.25, 0.5, 0.25, -0.5],
    ['line', 0.25, -0.5, -0.5, 0.18],
    ['line', -0.5, 0.18, 0.5, 0.18],
  ],
  7: [
    ['line', -0.5, -0.5, 0.5, -0.5],
    ['line', 0.5, -0.5, -0.1, 0.5],
  ],
  9: [
    ['ring', 0, -0.18, 0.32],
    ['line', 0.48, -0.18, 0.3, 0.5],
  ],
};

function digit(cv, d, cx, cy, h, stroke, color, erase) {
  const w = h * 0.66;
  for (const [kind, ...a] of DIGITS[d]) {
    if (kind === 'line') {
      cv.capsule(cx + a[0] * w, cy + a[1] * h, cx + a[2] * w, cy + a[3] * h, stroke, color, erase);
    } else {
      cv.ring(cx + a[0] * w, cy + a[1] * h, a[2] * w * 1.5, stroke, color, erase);
    }
  }
}

/**
 * Tahta motifi: merkez (cx, cy), kenar b (piksel). mono: tek renk siluet (rakamlar ve çizgiler
 * oyulur; Android tek renkli ikon).
 */
function board(cv, cx, cy, b, { shadow, mono = false } = {}) {
  const r = b * 0.15;
  const fill = mono ? '#FFFFFF' : C.board;
  if (shadow && !mono) cv.roundRect(cx, cy + b * 0.055, b, b, r, shadow);
  cv.roundRect(cx, cy, b, b, r, fill);
  const cell = b / 3;
  const pos = (k) => cx - b / 2 + cell * (k + 0.5);
  const stroke = b * 0.045;
  const h = cell * 0.5;
  const line = Math.max(1.2, b * 0.022);
  if (!mono)
    cv.roundRect(pos(1), pos(1) - cx + cy, cell * 0.86, cell * 0.86, cell * 0.16, C.selected);
  for (const k of [1, 2]) {
    const x = cx - b / 2 + cell * k;
    const y = cy - b / 2 + cell * k;
    const inset = b * 0.07;
    cv.capsule(x, cy - b / 2 + inset, x, cy + b / 2 - inset, line, C.thick, mono);
    cv.capsule(cx - b / 2 + inset, y, cx + b / 2 - inset, y, line, C.thick, mono);
  }
  const at = (col, row) => [pos(col), pos(row) - cx + cy];
  digit(cv, 7, ...at(1, 0), h, stroke, C.ink, mono);
  digit(cv, 4, ...at(0, 1), h, stroke, C.user, mono);
  digit(cv, 9, ...at(1, 1), h, stroke, C.ink, mono);
  digit(cv, 1, ...at(2, 2), h, stroke, C.user, mono);
}

function make(size, draw, bg) {
  const cv = new Canvas(size, bg);
  draw(cv, size);
  return cv.png();
}

const out = {
  // iOS / genel ikon: tam dolu kare (köşeleri sistem yuvarlar).
  'icon.png': make(
    1024,
    (cv, s) => board(cv, s / 2, s * 0.485, s * 0.6, { shadow: C.bgShadow }),
    C.bg,
  ),
  // Android uyarlanabilir ikon: zemin + güvenli alanda (çapın ~%66'sı) ön plan.
  'android-icon-background.png': make(512, () => {}, C.bg),
  'android-icon-foreground.png': make(512, (cv, s) =>
    board(cv, s / 2, s * 0.49, s * 0.44, { shadow: C.bgShadow }),
  ),
  'android-icon-monochrome.png': make(432, (cv, s) =>
    board(cv, s / 2, s / 2, s * 0.44, { mono: true }),
  ),
  // Açılış ekranı: zemin rengi app.json'dan (açık #E9E4F5, koyu #1F1B2E); burada yalnızca motif.
  'splash-icon.png': make(1024, (cv, s) =>
    board(cv, s / 2, s * 0.48, s * 0.78, { shadow: C.splashShadow }),
  ),
  'favicon.png': make(
    48,
    (cv, s) => board(cv, s / 2, s * 0.48, s * 0.72, { shadow: C.bgShadow }),
    C.bg,
  ),
};

for (const [name, buf] of Object.entries(out)) {
  writeFileSync(new URL(`../assets/${name}`, import.meta.url), buf);
  console.log(`assets/${name}  ${buf.length} bayt`);
}
