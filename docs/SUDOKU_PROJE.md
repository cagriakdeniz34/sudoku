# Sudoku Mobil Oyunu — Proje Planı ve Claude Code Yol Haritası

> Bu dosya projenin tek kaynak belgesidir. Claude Code'a ilk iş olarak bu dosyayı okut, sonra fazları sırayla uygulat.
> Önerilen kullanım: dosyayı proje köküne `docs/SUDOKU_PROJE.md` olarak koy, `CLAUDE.md` içinde ona referans ver (bkz. Bölüm 17).

---

## İçindekiler

1. Proje özeti
2. Teknoloji yığını ve gerekçesi
3. Klasör yapısı
4. Oyun kuralları ve mekanikler
5. Bulmaca motoru (üretici, çözücü, zorluk derecelendirme)
6. Veri modelleri
7. Durum yönetimi ve geri alma
8. Ekranlar ve kullanıcı akışı
9. Görsel tasarım sistemi
10. Kayıt ve kalıcılık
11. Ayarlar
12. İstatistikler
13. Günlük bulmaca
14. Testler
15. Erişilebilirlik
16. Performans
17. Claude Code ile çalışma düzeni
18. Fazlara bölünmüş yol haritası (kopyala-yapıştır komutlarla)
19. Yayınlama
20. Gelecek fikirleri
21. Kabul kriterleri kontrol listesi

---

## 1. Proje özeti

**Ne yapıyoruz:** Android ve iOS'ta çalışan, reklamsız ve temiz bir klasik 9×9 Sudoku oyunu.

**Temel hedefler:**
- Her bulmaca uygulama içinde üretilir ve **tek çözümlüdür**.
- Zorluk, kaç rakamın verildiğine göre değil, **çözmek için hangi mantık tekniklerinin gerektiğine** göre belirlenir.
- Oynanış akıcıdır: dokunma gecikmesi yok, hücre seçimi ve rakam girişi tek dokunuşla.
- Oyun her an kaydedilir; uygulama kapanırsa kaldığı yerden devam eder.
- İnternet gerekmez.

**Kapsam dışı (ilk sürüm için):** çok oyunculu mod, hesap sistemi, sunucu, reklam, uygulama içi satın alma.

**Referans prototip:** Claude.ai üzerinde hazırlanmış tek dosyalık HTML/JS prototip mevcut. Motor mantığı (Bölüm 5) oradan alındı ve doğrulandı: 3 zorlukta 60 bulmaca üretildi, hepsi tek çözümlü, üretim süresi bulmaca başına < 10 ms.

---

## 2. Teknoloji yığını ve gerekçesi

| Katman | Seçim | Neden |
|---|---|---|
| Çerçeve | **React Native + Expo** (en güncel SDK) | Tek kod tabanı Android + iOS. Telefonda **Expo Go** ile Android Studio kurmadan anında test. |
| Dil | **TypeScript** (strict) | Motor kodunda tip güvenliği; prototip JS olduğu için taşıması kolay. |
| Yönlendirme | **expo-router** | Dosya tabanlı ekranlar, basit. |
| Durum | **zustand** | Az kod, Redux'a göre çok daha sade; geri alma yığını için yeterli. |
| Kalıcılık | **@react-native-async-storage/async-storage** | Oyun kaydı, ayarlar, istatistikler. |
| Animasyon | **react-native-reanimated** | Hücre "pop" efekti, kazanma animasyonu. |
| Titreşim | **expo-haptics** | Hata ve tamamlama geri bildirimi. |
| Ses (opsiyonel) | **expo-audio** | Tık / hata / kazanma sesleri. |
| Yazı tipi | **@expo-google-fonts/nunito** | Yuvarlak, okunaklı rakamlar. |
| Test | **Jest** (jest-expo preset) | Motor için birim testleri. |
| Lint/format | ESLint + Prettier | Tutarlılık. |
| Derleme | **EAS Build** | Play Store / App Store paketleri. |

> **Alternatif:** Flutter (Dart) da uygundur. Flutter seçilirse Bölüm 3 ve 7 uyarlanmalı; motor algoritmaları (Bölüm 5) aynen geçerlidir. Bu belge Expo varsayımıyla yazıldı.

---

## 3. Klasör yapısı

```
sudoku/
├── app/                      # expo-router ekranları
│   ├── _layout.tsx           # Font yükleme, tema sağlayıcı, Stack
│   ├── index.tsx             # Ana menü
│   ├── game.tsx              # Oyun ekranı
│   ├── stats.tsx             # İstatistikler
│   └── settings.tsx          # Ayarlar
├── src/
│   ├── engine/               # SAF TypeScript — React'e bağımlılık YOK
│   │   ├── constants.ts      # PEERS, satır/sütun/kutu yardımcıları
│   │   ├── rng.ts            # Tohumlu rastgele sayı üreteci
│   │   ├── solver.ts         # Backtracking çözücü + çözüm sayacı
│   │   ├── generator.ts      # Bulmaca üretici
│   │   ├── grader.ts         # Mantık tekniği tabanlı zorluk
│   │   └── index.ts
│   ├── store/
│   │   ├── gameStore.ts      # Aktif oyun durumu (zustand)
│   │   ├── settingsStore.ts
│   │   └── statsStore.ts
│   ├── components/
│   │   ├── Board.tsx
│   │   ├── Cell.tsx
│   │   ├── NumberPad.tsx
│   │   ├── Toolbar.tsx       # Geri al / Sil / Not / İpucu
│   │   ├── GameHeader.tsx    # Zorluk, hata, süre, duraklat
│   │   └── ResultSheet.tsx   # Kazandın / Kaybettin
│   ├── theme/
│   │   ├── colors.ts
│   │   └── typography.ts
│   ├── storage/
│   │   └── persist.ts
│   └── utils/
│       └── format.ts         # Süre biçimlendirme vb.
├── __tests__/
│   └── engine/
│       ├── solver.test.ts
│       ├── generator.test.ts
│       └── grader.test.ts
├── docs/
│   └── SUDOKU_PROJE.md       # Bu dosya
├── CLAUDE.md
├── app.json
├── package.json
└── tsconfig.json
```

**Kural:** `src/engine/` içindeki hiçbir dosya React, React Native veya Expo import etmez. Böylece motor Node'da test edilir ve ileride başka bir platforma taşınabilir.

---

## 4. Oyun kuralları ve mekanikler

### 4.1 Temel kural
9×9 tablo, 3×3'lük 9 kutuya bölünür. Her satır, her sütun ve her kutu 1–9 rakamlarını **tam birer kez** içerir.

### 4.2 Hücre türleri
- **Verilen (given):** Bulmacanın başında dolu gelir. Değiştirilemez, kalın ve koyu renkte gösterilir.
- **Kullanıcı hücresi:** Boş başlar. Oyuncu rakam veya not girer. Farklı renkte (marka mavisi) gösterilir.

### 4.3 Seçim ve vurgulama
Bir hücreye dokunulunca:
- Seçili hücre: sarı arka plan.
- Aynı satır, sütun ve kutudaki hücreler: açık vurgu.
- Seçili hücrede rakam varsa, tablodaki **aynı rakamlı tüm hücreler**: orta vurgu (eş rakam vurgusu ayarlardan kapatılabilir).
- Hatalı rakam içeren hücreler: kırmızı yazı + açık kırmızı arka plan.

### 4.4 Rakam girişi
- Sayı tuşuna basınca seçili hücreye rakam yazılır.
- Rakam **çözümle karşılaştırılır** (varsayılan mod). Yanlışsa hata sayacı +1, hücre kırmızı görünür ve rakam hücrede kalır (oyuncu silebilir).
- Doğruysa: aynı satır/sütun/kutudaki notlardan o rakam otomatik silinir, hücrede kısa bir "pop" animasyonu oynar.
- Doğru girilmiş bir rakam artık silinemez veya değiştirilemez (kilitlenir).
- Bir satır, sütun veya kutu tamamlanınca o grup kısa bir dalga animasyonuyla parlar.

### 4.5 Not (kalem) modu
- Not modu açıkken sayı tuşu, seçili hücrede o rakamın notunu **açar/kapatır**.
- Notlar hücre içinde 3×3 mini ızgarada gösterilir (1 sol üst, 9 sağ alt).
- Hücrede yanlış bir rakam varken not girilirse rakam silinir, not eklenir.
- **Otomatik not** (ayarlardan, varsayılan kapalı): tüm boş hücrelere geçerli adayları yazar. Kullanınca o oyun "yardımlı" olarak işaretlenir ve istatistiklerde ayrı sayılır.

### 4.6 Sayı tuş takımı
- 1–9 arası tek satır tuş.
- Her tuşun altında o rakamdan **kaç tane kaldığı** küçük yazıyla gösterilir (sadece doğru yerleşenler sayılır).
- Bir rakamın 9'u da yerleşince tuş gizlenir (yer tutucu kalır, düzen kaymaz).

### 4.7 Araç çubuğu
| Düğme | Davranış |
|---|---|
| **Geri al** | Son hamleyi (rakam, not, silme, ipucu) geri alır. Hata sayacını geri ALMAZ. |
| **Sil** | Seçili hücredeki yanlış rakamı veya notları temizler. |
| **Not** | Not modunu açar/kapatır; açıkken vurgulu. |
| **İpucu** | Seçili hücre boş/yanlışsa doğru rakamı yazar; değilse rastgele bir boş hücreyi doldurur. Kalan hak rozet olarak gösterilir. |

### 4.8 İpucu hakları
| Zorluk | İpucu hakkı |
|---|---|
| Kolay | 3 |
| Orta | 3 |
| Zor | 2 |
| Uzman | 1 |

> Faz 6'da "akıllı ipucu" eklenecek: rakamı direkt yazmak yerine önce **hangi tekniğin** kullanılacağını gösterir ("Bu kutuda 7 sadece tek bir yere gidebilir"). Grader bunun altyapısını sağlar.

### 4.9 Hata sınırı
- Varsayılan: **3 hata**da oyun biter.
- Ayarlardan "hata sınırı yok" seçilebilir.
- Oyun bitince seçenekler: **aynı bulmacayı baştan dene** veya **yeni bulmaca**.

### 4.10 Süre
- Oyun ekranı açıkken ve oyun duraklatılmamışken işler.
- Uygulama arka plana geçince otomatik durur (`AppState` dinlenir).
- Duraklatınca tahta gizlenir (rakamlar görünmez) ki kopya çekilemesin.

### 4.11 Kazanma
Tüm hücreler çözümle eşleşince: kazanma animasyonu, süre, hata sayısı, kullanılan ipucu ve "yeni kişisel rekor" bilgisi gösterilir.

---

## 5. Bulmaca motoru

### 5.1 Temsil
- Tablo: uzunluğu 81 olan `number[]`. İndeks `i` → satır `Math.floor(i/9)`, sütun `i%9`.
- `0` = boş.
- Kutu indeksi: `Math.floor(row/3)*3 + Math.floor(col/3)`.
- **PEERS:** Her hücre için aynı satır/sütun/kutudaki 20 komşunun önceden hesaplanmış listesi.

### 5.2 Sabitler (`constants.ts`)

```ts
export const R = (i: number) => (i / 9) | 0;
export const C = (i: number) => i % 9;
export const B = (i: number) => ((R(i) / 3) | 0) * 3 + ((C(i) / 3) | 0);

export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const peers: number[] = [];
  for (let j = 0; j < 81; j++) {
    if (j !== i && (R(j) === R(i) || C(j) === C(i) || B(j) === B(i))) peers.push(j);
  }
  return peers; // her hücre için 20 eleman
});

// Grader için: 27 birim (9 satır, 9 sütun, 9 kutu), her biri 9 hücre indeksi
export const UNITS: number[][] = [
  ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, b) =>
    Array.from({ length: 9 }, (_, k) => (((b / 3) | 0) * 3 + ((k / 3) | 0)) * 9 + (b % 3) * 3 + (k % 3))),
];
```

### 5.3 Tohumlu RNG (`rng.ts`)
Günlük bulmaca ve tekrar üretilebilirlik için `Math.random` yerine tohumlu üreteç kullanılır.

```ts
export type Rng = () => number; // [0, 1)

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// "2026-12-01" gibi bir metni sayıya çevirir
export function seedFromString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
```

### 5.4 Çözücü (`solver.ts`)
**MRV (en az adaylı hücre önce)** sezgiseliyle backtracking. Prototipte doğrulandı.

> **Tutarlılık kontrolü (Faz 1'de eklendi):** MRV araması yalnızca *boş* hücrelerin adaylarına bakar; verilen (dolu) iki hücre birbiriyle çakışıyorsa (ör. aynı satırda iki 5) bunu fark etmez ve kalan hücreleri doldurmaya çalışırken üstel bir aramaya girer. Bu yüzden `countSolutions` ve `solve`, aramaya başlamadan önce `isConsistent` ile tabloyu kontrol eder; çakışma varsa hemen `0` / `null` döner. Kontrol O(81×20) olduğu için üretim hızını etkilemez.

```ts
import { PEERS } from './constants';
import { Rng, shuffle } from './rng';

/** Hücre i için komşularla çakışmayan adaylar. */
export function candidates(g: number[], i: number): number[] {
  let mask = 0;
  for (const p of PEERS[i]) mask |= 1 << g[p];
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (!(mask & (1 << d))) out.push(d);
  return out;
}

/** Dolu hücrelerden hiçbiri bir komşusuyla çakışmıyorsa (ve tüm değerler 0..9 ise) true. */
export function isConsistent(g: number[]): boolean {
  if (g.length !== 81) return false;
  for (let i = 0; i < 81; i++) {
    const v = g[i];
    if (!Number.isInteger(v) || v < 0 || v > 9) return false;
    if (v === 0) continue;
    for (const p of PEERS[i]) if (g[p] === v) return false;
  }
  return true;
}

/** En az adaylı boş hücreyi bulur. i = -1: tablo dolu, i = -2: çıkmaz (adaysız hücre var). */
function pickCell(g: number[]): { i: number; c: number[] } {
  let best = -1;
  let bestC: number[] | null = null;
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    const c = candidates(g, i);
    if (c.length === 0) return { i: -2, c: [] };
    if (!bestC || c.length < bestC.length) {
      best = i;
      bestC = c;
      if (c.length === 1) break;
    }
  }
  return { i: best, c: bestC ?? [] };
}

/** Tabloyu yerinde rastgele doldurur. Başarılıysa true. */
export function fillRandom(g: number[], rng: Rng): boolean {
  const { i, c } = pickCell(g);
  if (i === -1) return true;
  if (i === -2) return false;
  for (const d of shuffle(c, rng)) {
    g[i] = d;
    if (fillRandom(g, rng)) return true;
  }
  g[i] = 0;
  return false;
}

/** Çözüm sayısını `limit`e kadar sayar. Tabloyu değiştirmez (yerinde geri alır). */
export function countSolutions(g: number[], limit = 2): number {
  return isConsistent(g) ? count(g, limit) : 0;
}

function count(g: number[], limit: number): number {
  const { i, c } = pickCell(g);
  if (i === -1) return 1;
  if (i === -2) return 0;
  let n = 0;
  for (const d of c) {
    g[i] = d;
    n += count(g, limit - n);
    if (n >= limit) break;
  }
  g[i] = 0;
  return n;
}

/** Bulmacanın (ilk bulunan) çözümünü döner; çözüm yoksa null. Girdiyi değiştirmez. */
export function solve(puzzle: number[]): number[] | null {
  if (!isConsistent(puzzle)) return null;
  const g = puzzle.slice();
  const ok = fillRandom(g, () => 0); // deterministik
  return ok ? g : null;
}
```

> **İyileştirme (opsiyonel, Faz 7):** Aday hesaplamayı her seferinde PEERS üzerinden yapmak yerine satır/sütun/kutu bit maskeleri tutmak çözücüyü ~5–10 kat hızlandırır. Şu anki hız zaten yeterli.
>
> **Faz 5 notu:** `countSolutions` bit maskeli sayıma geçirildi (oymayı ~3 kat hızlandırdı; sonuçlar aynı). `fillRandom` ve `solve` belirlenimcilik için olduğu gibi kaldı.

### 5.5 Üretici (`generator.ts`)

**Algoritma:**
1. Boş tabloyu `fillRandom` ile rastgele, geçerli bir tam çözüme doldur.
2. 81 hücre indeksini karıştır.
3. Sırayla her hücreyi sil; `countSolutions(kopya, 2) !== 1` ise geri koy.
4. Hedef ipucu sayısına inene kadar ya da tüm hücreler denenene kadar devam et.
5. Ortaya çıkan bulmacayı **grader**dan geçir. İstenen zorlukla eşleşmiyorsa baştan üret (en fazla N deneme; sonra en yakın sonucu kabul et).

> **Faz 5 notu — kolaylaştırma (easeDown):** Seviye 3 (zor) bulmaca rastgele oymada çok nadirdir (~%0,5). Bu yüzden istenenden zor çıkan bulmacaya çözümden (simetrik çift olarak) ipucu eklenir; bulmacayı istenenden kolaya düşüren ipucu atlanır. Zor için yalnızca bir adım atılır (ölçümde isabetlerin tamamı ilk adımda). Deneme sayısı N: kolay/orta 40, zor/uzman 120. Ölçüm (`npm run benchmark`): anlık üretimde zor ort. ~150–200 ms ve zorların ~%84'ü gerçekten zor, gerisi en yakın sonuç (orta); diğer seviyeler %100 eşleşir. **Önbellek (Bölüm 5.7) en yakın sonucu kabul etmez** (`PREGEN_OPTIONS`, `exact`): gerçekten zor çıkana kadar arka planda, adım adım (adım çoğunlukla < 1 ms) dener; önbellek isabeti her seviyede %100. En yakın sonuca yalnızca önbellek boşken, oyuncu beklerken düşülür. Yüklenen önbellek girdileri yeniden derecelendirilir; zorluğu tutmayan atılır.

**Simetri (opsiyonel, ayarlanabilir):** Hücre silerken 180° dönel simetriyle çift olarak sil (`i` ve `80 - i`). Bulmacalar daha "el yapımı" görünür.

```ts
import { fillRandom, countSolutions } from './solver';
import { Rng, shuffle } from './rng';
import { grade, Difficulty } from './grader';

export interface Puzzle {
  puzzle: number[];
  solution: number[];
  difficulty: Difficulty;
  clues: number;
}

const TARGET_CLUES: Record<Difficulty, number> = {
  kolay: 38, orta: 32, zor: 27, uzman: 23,
};

function carve(solution: number[], target: number, rng: Rng, symmetric: boolean): number[] {
  const p = solution.slice();
  let left = 81;
  const order = shuffle([...Array(81).keys()], rng);
  for (const i of order) {
    if (left <= target) break;
    if (!p[i]) continue;
    const j = 80 - i;
    const pair = symmetric && j !== i && p[j];
    const vi = p[i], vj = p[j];
    p[i] = 0; if (pair) p[j] = 0;
    if (countSolutions(p.slice(), 2) !== 1) {
      p[i] = vi; if (pair) p[j] = vj;
    } else {
      left -= pair ? 2 : 1;
    }
  }
  return p;
}

export function generate(difficulty: Difficulty, rng: Rng, opts = { symmetric: true, maxTries: 40 }): Puzzle {
  let best: Puzzle | null = null;
  for (let t = 0; t < opts.maxTries; t++) {
    const solution = new Array(81).fill(0);
    fillRandom(solution, rng);
    const puzzle = carve(solution, TARGET_CLUES[difficulty], rng, opts.symmetric);
    const g = grade(puzzle);
    const result: Puzzle = { puzzle, solution, difficulty: g.difficulty, clues: puzzle.filter(Boolean).length };
    if (g.difficulty === difficulty) return result;
    best ??= result;
  }
  return { ...best!, difficulty }; // nadir durum: en yakını kabul et
}
```

### 5.6 Zorluk derecelendirme (`grader.ts`)

Bir **insan gibi çözen** mantık çözücü yazılır. Adaylar (her hücre için 9 bitlik maske) tutulur ve teknikler **kolaydan zora** sırayla denenir. Bir teknik ilerleme sağlayınca en baştan tekrar başlanır. Bulmacanın zorluğu, çözüm sırasında **ihtiyaç duyulan en zor tekniğe** göre belirlenir.

| Seviye | Teknikler | Açıklama |
|---|---|---|
| 1 | **Naked Single** (Tek aday) | Hücrenin tek bir adayı kalmış. |
| 1 | **Hidden Single** (Gizli tek) | Bir birimde bir rakam sadece tek hücreye gidebiliyor. |
| 2 | **Naked Pair / Triple** | Bir birimde 2 (3) hücre aynı 2 (3) adayı paylaşıyor → birimin diğer hücrelerinden bu adaylar silinir. |
| 2 | **Pointing Pair** (Kutu → satır/sütun) | Bir kutuda bir rakamın adayları tek satırda/sütunda → o satırın/sütunun kutu dışındaki hücrelerinden silinir. |
| 2 | **Box/Line Reduction** | Tersi: bir satırda rakamın adayları tek kutuda → kutunun geri kalanından silinir. |
| 3 | **Hidden Pair / Triple** | Bir birimde 2 (3) rakam sadece aynı 2 (3) hücrede → o hücrelerden diğer adaylar silinir. |
| 3 | **X-Wing** | İki satırda bir rakam sadece aynı iki sütunda → o sütunların diğer satırlarından silinir. |
| 4 | **Swordfish, XY-Wing** | X-Wing'in 3'lü versiyonu; pivot + iki kanat hücreli zincir. |
| 5 | Hiçbiri yetmiyor | Deneme-yanılma gerekiyor. |

**Zorluk eşlemesi:**
- **Kolay:** Yalnızca seviye 1 tekniklerle çözülüyor ve ipucu sayısı ≥ 36.
- **Orta:** En zor teknik seviye 2.
- **Zor:** En zor teknik seviye 3.
- **Uzman:** En zor teknik seviye 4.
- Seviye 5 gerektiren bulmacalar **reddedilir** (oyuncu tahmin etmek zorunda kalmamalı).

**Arayüz:**

```ts
export type Difficulty = 'kolay' | 'orta' | 'zor' | 'uzman';

export type Technique =
  | 'nakedSingle' | 'hiddenSingle'
  | 'nakedPair' | 'nakedTriple' | 'pointing' | 'boxLine'
  | 'hiddenPair' | 'hiddenTriple' | 'xWing'
  | 'swordfish' | 'xyWing';

export interface Step {
  technique: Technique;
  placements: { cell: number; digit: number }[];      // yerleştirilen rakamlar
  eliminations: { cell: number; digit: number }[];    // silinen adaylar
  highlightCells: number[];                           // akıllı ipucunda gösterilecek hücreler
}

export interface GradeResult {
  solved: boolean;
  difficulty: Difficulty | 'reddet';
  hardest: Technique | null;
  score: number;            // teknik ağırlıklarının toplamı (ince sıralama için)
  steps: Step[];
}

export function grade(puzzle: number[]): GradeResult;

/** Akıllı ipucu için: mevcut tablo + notlara göre bir sonraki mantıklı adımı döner */
export function nextStep(values: number[], candidates?: number[]): Step | null;
```

**Önemli:** `nextStep`, oyuncunun **o anki** tablosu üzerinde çalışır; böylece ipucu oyuncunun durumuna göre anlamlı olur.

### 5.7 Performans notu
Zor/uzman üretimi birkaç deneme gerektirebilir. Oyun başlarken kullanıcı beklemesin diye:
- Ana menü açılınca arka planda her zorluk için **1 bulmaca önceden üretilir** ve bir önbellekte (`AsyncStorage`) tutulur.
- "Yeni oyun"a basılınca önbellekten alınır, ardından yerine yenisi üretilir.
- Üretim UI'yi kilitlerse `InteractionManager.runAfterInteractions` ile sonraya ertelenir; gerekirse küçük parçalara bölünür.

---

## 6. Veri modelleri

```ts
export type CellIndex = number; // 0..80

export interface GameState {
  id: string;                   // uuid
  mode: 'normal' | 'daily';
  dailyDate?: string;           // "2026-12-01"
  difficulty: Difficulty;
  puzzle: number[];             // verilenler (0 = boş)
  solution: number[];
  values: number[];             // oyuncunun mevcut tablosu (verilenler dahil)
  notes: number[];              // her hücre için 9 bitlik maske (bit d = rakam d)
  mistakes: number;
  hintsLeft: number;
  hintsUsed: number;
  elapsedMs: number;
  status: 'playing' | 'won' | 'lost';
  assisted: boolean;            // otomatik not kullanıldı mı
  startedAt: number;            // epoch ms
}

export interface HistoryEntry {
  values: number[];
  notes: number[];
}

export interface Settings {
  mistakeLimit: 3 | 5 | 'yok';
  showMistakes: boolean;        // false: yanlışlar anında kırmızı gösterilmez
  highlightSameDigits: boolean;
  highlightPeers: boolean;
  autoRemoveNotes: boolean;
  hideCompletedDigits: boolean;
  showTimer: boolean;
  haptics: boolean;
  sound: boolean;
  themeId: 'lavanta' | 'adacayi' | 'kum' | 'klasik'; // bkz. docs/TEMALAR.md
  appearance: 'sistem' | 'acik' | 'koyu';
  symmetricPuzzles: boolean;
}

export interface DifficultyStats {
  played: number;
  won: number;
  bestTimeMs: number | null;
  totalTimeMs: number;          // kazanılan oyunlar için, ortalama hesaplamak üzere
  noMistakeWins: number;
  currentStreak: number;
  bestStreak: number;
}

export type Stats = Record<Difficulty, DifficultyStats> & {
  daily: { completedDates: string[]; currentStreak: number; bestStreak: number };
};
```

> Notlar için **bit maskesi** kullanılması hem kayıt boyutunu küçültür hem de geri alma anlık görüntülerini ucuzlatır.

---

## 7. Durum yönetimi ve geri alma

`gameStore.ts` (zustand) şu eylemleri sunar:

```ts
interface GameStore {
  game: GameState | null;
  selected: CellIndex | null;
  noteMode: boolean;
  paused: boolean;
  history: HistoryEntry[];      // en fazla 300 kayıt
  runningSince: number | null;  // süre işliyorsa bu dilimin başladığı an (kaydedilmez)

  newGame(difficulty: Difficulty): void;
  startDaily(date: string): void;
  restartSame(): void;
  select(i: CellIndex | null): void;
  moveSelection(dir: 'up' | 'down' | 'left' | 'right'): void;
  input(digit: number): void;   // not modu / normal mod ayrımını içeride yapar
  erase(): void;
  undo(): void;
  hint(): void;
  toggleNoteMode(): void;
  autoNotes(): void;
  startClock(): void;           // oyun ekranı odaktayken
  stopClock(): void;            // ekrandan çıkarken (perde göstermez)
  pause(): void;
  resume(): void;
  tick(): void;                 // işleyen süreyi elapsedMs'e aktarır (5 sn'de bir)
}
```

**Kurallar:**
- Tabloyu değiştiren her eylemden **önce** `{values, notes}` anlık görüntüsü `history`'ye eklenir.
- `undo` hata sayacını ve ipucu sayacını geri almaz (oyuncu hile yapamaz).
- Her durum değişikliğinden sonra oyun **debounce'lu** (300 ms) olarak kaydedilir.
- Kazanma/kaybetme kontrolü `input` ve `hint` içinde yapılır; sonuç `statsStore`'a bildirilir.
- **Süre:** `elapsedMs` + (`runningSince` → şimdi). Oyun bittiğinde, duraklatıldığında veya ekrandan çıkıldığında işleyen dilim o an `elapsedMs`'e katlanır; böylece henüz kaydedilmemiş saniyeler kaybolmaz.
- Seçim ve vurgulama hesapları bileşen içinde `useMemo` ile yapılır; store'da türetilmiş veri tutulmaz.

**Hücre yeniden çizim optimizasyonu:** `Cell` bileşeni `React.memo` ile sarılır ve yalnızca kendi görsel durumu (değer, not, vurgu türü, hata) değişince yeniden çizilir. Board, her hücre için tek bir `visualState` nesnesi hesaplar.

---

## 8. Ekranlar ve kullanıcı akışı

```
Ana menü ──► Zorluk seçimi (alt sayfa) ──► Oyun ──► Sonuç sayfası ──► Ana menü / Yeni oyun
   │                                          ▲
   ├──► Devam et (kayıtlı oyun varsa) ────────┘
   ├──► Günlük bulmaca ───────────────────────┘
   ├──► İstatistikler
   └──► Ayarlar
```

### 8.1 Ana menü
- Üstte büyük "Sudoku" başlığı + küçük bir tahta illüstrasyonu.
- **Devam et** (birincil düğme; yalnızca kayıtlı oyun varsa) — altında zorluk ve süre.
- **Yeni oyun** → alt sayfa açılır: Kolay / Orta / Zor / Uzman.
- **Günlük bulmaca** — bugün çözüldüyse tik işareti, seri sayısı.
- Alt kısımda İstatistikler ve Ayarlar ikonları.
- "Yeni oyun" onay sormadan doğrudan zorluk seçimini açar; kayıtlı oyun varsa yenisiyle değişir (Devam et düğmesi zaten olduğu için yanlışlıkla değişmesi sorun sayılmaz).

### 8.2 Oyun ekranı (dikey, yukarıdan aşağıya)
1. **Üst çubuk:** geri ok, zorluk etiketi, hata `0/3`, süre, duraklat düğmesi.
2. **Tahta:** kare, ekran genişliğinin ~%94'ü (yatay kenar boşlukları güvenli alana göre).
3. **Araç çubuğu:** 4 eşit düğme (ikon + etiket).
4. **Sayı tuş takımı:** 9 tuş, tek satır, her biri en az 44 pt yükseklikte (öneri: 60 pt).

Küçük ekranlarda (yükseklik < 700 pt) tahta, tuş takımına yer kalacak şekilde küçültülür.

### 8.3 Sonuç sayfası (alt sayfa)
- **Kazanma:** "Tebrikler!", süre, hata, ipucu, rekor rozeti, konfeti benzeri hafif animasyon. Düğmeler: "Yeni oyun (aynı zorluk)", "Ana menü".
- **Kaybetme:** "Oyun bitti", seçenekler: "Bu bulmacayı tekrar dene", "Yeni bulmaca", "Ana menü".

### 8.4 İstatistikler
Zorluk sekmeleri. Her sekmede: oynanan, kazanılan, kazanma oranı, en iyi süre, ortalama süre, hatasız kazanma, mevcut seri, en iyi seri. Altta günlük bulmaca serisi. "İstatistikleri sıfırla" (onaylı).

### 8.5 Ayarlar
Bölüm 11'deki tüm ayarlar, gruplu liste halinde. En altta sürüm numarası.

### 8.6 Duraklatma
Üst çubuktaki düğme veya uygulama arka plana gidince. Tahta bulanık/gizli, ortada büyük "Devam et" düğmesi.

---

## 9. Görsel tasarım sistemi

> **Değiştirilebilir temalar:** Renk paletleri, temaya bağlı biçim değerleri (köşe yarıçapı, çizgi kalınlıkları, rakam ağırlıkları, tuş gölgesi) ve görünüm (Sistem / Açık / Koyu) için **docs/TEMALAR.md** geçerlidir. Varsayılan tema "Lavanta sis"tir; aşağıdaki kobalt renkler artık "Klasik mavi" temasıdır. Çelişki olursa tema konusunda docs/TEMALAR.md esas alınır.

Prototipteki görünüm temel alınır: **kobalt mavisi zemin, beyaz tahta, güneş sarısı seçim.**

### 9.1 Renkler

| Belirteç | Açık | Koyu |
|---|---|---|
| `bg` (zemin) | `#2F5BEA` | `#0D1633` |
| `bgShadow` | `#2449C9` | `#0A1129` |
| `board` | `#FFFFFF` | `#141E40` |
| `ink` (verilen rakam) | `#14213D` | `#E8ECFF` |
| `user` (oyuncu rakamı) | `#2F5BEA` | `#8FB0FF` |
| `line` (ince çizgi) | `#C7D0E8` | `#2A3766` |
| `thick` (kutu çizgisi) | `#14213D` | `#8A9BD6` |
| `peer` (satır/sütun/kutu vurgusu) | `#E9EEFF` | `#1B2752` |
| `same` (eş rakam vurgusu) | `#C8D5FF` | `#2D3F80` |
| `selected` | `#FFD23F` | `#FFD23F` |
| `selectedInk` | `#14213D` | `#14213D` |
| `error` | `#D62839` | `#FF6B78` |
| `errorBg` | `#FFE1E4` | `#4A1622` |
| `note` | `#5B6890` | `#9AA8D8` |
| `onBg` (zemin üstü yazı) | `#FFFFFF` | `#FFFFFF` |

### 9.2 Yazı tipi
- **Nunito** — 900 başlıklar, 800 verilen rakamlar, 700 oyuncu rakamları ve etiketler.
- Rakam boyutu: hücre boyutunun ~%60'ı. Not boyutu: hücre boyutunun ~%22'si.

### 9.3 Biçim
- Tahta köşe yarıçapı 12, dış çerçeve 3 px `thick`.
- Kutu ayırıcıları 2 px, hücre çizgileri 1 px.
- Tahtanın altında `bgShadow` renginde 12–14 px'lik düz "taban gölgesi" (cihaz hissi).
- Tuşlar: `board` renginde, köşe yarıçapı 12, altında 4 px düz gölge; basılınca 3 px aşağı iner.

### 9.4 Hareket
- Doğru rakam: 250 ms ölçek 1 → 1.18 → 1.
- Hata: 200 ms yatay titreme + `Haptics.notificationAsync(Error)`.
- Grup tamamlama: hücreler sırayla 30 ms gecikmeyle parlar.
- Kazanma: tüm tahta merkezden dışa dalga.
- Sistemde "hareketi azalt" açıksa (`AccessibilityInfo.isReduceMotionEnabled`) tüm animasyonlar kapanır.

### 9.5 Titreşim (haptics)
| Olay | Tür |
|---|---|
| Hücre seçimi | `selectionAsync` |
| Doğru rakam | `impactAsync(Light)` |
| Hata | `notificationAsync(Error)` |
| Grup tamamlama | `impactAsync(Medium)` |
| Kazanma | `notificationAsync(Success)` |

---

## 10. Kayıt ve kalıcılık

`AsyncStorage` anahtarları (sürümlü):

| Anahtar | İçerik |
|---|---|
| `sudoku:v1:game` | Aktif `GameState` (yoksa silinir) |
| `sudoku:v1:settings` | `Settings` |
| `sudoku:v1:stats` | `Stats` |
| `sudoku:v1:pregen` | Zorluk başına önceden üretilmiş bulmacalar (Faz 9'dan beri tohumlarıyla) |
| `sudoku:v1:daily:<tarih>` | Süren günlük oyun (yalnızca bugünkü; eskileri açılışta silinir) |
| `sudoku:v1:code` | Süren kodlu / düello oyunu (Faz 9) |
| `sudoku:v1:weekly` | Bu haftanın süren turnuva denemesi (geçen haftanınki açılışta silinir; Faz 9) |
| `sudoku:v1:skills` | Teknik başına yetenek profili (Faz 10) |

- Okuma hatası veya bozuk veri → varsayılanlara dön, uygulama çökmesin.
- Şema değişirse `v2` anahtarlarına geçilip taşıma (migration) fonksiyonu yazılır.
- `history` (geri alma yığını) **kaydedilmez**; uygulama yeniden açılınca geri alma geçmişi sıfırlanır. (İstenirse son 50 adım kaydedilebilir.)

---

## 11. Ayarlar

| Ayar | Varsayılan | Not |
|---|---|---|
| Hata sınırı | 3 | 3 / 5 / Yok |
| Hataları göster | Açık | Kapalıysa yanlışlar oyun sonuna kadar kırmızı olmaz, hata sınırı devre dışı |
| Eş rakamları vurgula | Açık | |
| Satır/sütun/kutu vurgula | Açık | |
| Notları otomatik temizle | Açık | |
| Tamamlanan rakamları gizle | Açık | Tuş takımında |
| Süreyi göster | Açık | Süre arka planda yine tutulur |
| Titreşim | Açık | |
| Ses | Kapalı | |
| Tema | Lavanta | Lavanta / Adaçayı / Kum / Klasik (bkz. docs/TEMALAR.md) |
| Görünüm | Sistem | Sistem / Açık / Koyu |
| Simetrik bulmacalar | Açık | |

---

## 12. İstatistikler

- Oyun kazanılınca/kaybedilince `statsStore.record(game)` çağrılır.
- **Seri:** aynı zorlukta art arda kazanılan oyun sayısı; kayıp seriyi sıfırlar. Yarım bırakılıp silinen oyun istatistiğe işlenmez (kayıp sayılmaz, seriyi bozmaz); yalnızca silinir.
- `assisted` (otomatik not kullanılmış) oyunlar "oynanan"a sayılır ama en iyi süre rekoruna girmez.
- Ortalama süre = `totalTimeMs / won`.

---

## 13. Günlük bulmaca

- Her gün herkes için **aynı** bulmaca: tohum = `seedFromString("sudoku-" + YYYY-MM-DD)` (yerel tarih).
- Günün zorluğu haftanın gününe göre döner: Pzt kolay, Sal orta, Çar orta, Per zor, Cum orta, Cmt zor, Paz uzman.
- Günlük oyun ayrı kaydedilir (normal oyunla çakışmaz): `sudoku:v1:daily:<tarih>`.
- Günlük seri: art arda günlerde tamamlanma.
- **Belirlenimcilik testi:** aynı tarih → aynı bulmaca (bkz. Bölüm 14). Bu yüzden üretici ve grader içinde `Math.random` **asla** kullanılmaz; her şey `rng` parametresinden gelir.
- **Uygulama notları (Faz 7):**
  - Günlük bulmaca oyuncunun simetri ayarından bağımsız, her zaman simetrik üretilir; aksi halde iki cihaz aynı gün farklı bulmaca açabilirdi.
  - Normal oyun ve günlük oyun aynı anda sürebilir: biri ekrandayken diğeri kenarda bekler (`parked`). "Devam et" normal oyuna (`resumeNormal`), "Günlük bulmaca" günlük oyuna (`startDaily`) döner. Yeni normal oyun yalnızca eski normal oyunun yerini alır.
  - Yalnızca bugünün günlük oyunu devam ettirilebilir; önceki günlerin yarım kayıtları açılışta silinir.
  - Günlük oyun zorluk istatistiklerine girmez; yalnızca kazanılınca günlük seriye işlenir. Kaybetmek seriyi değiştirmez, aynı gün tekrar denenebilir. Seri, son tamamlama dünden eskiyse 0 gösterilir.
  - Günün bulmacası ana menü açılınca arka planda, dilimlenerek hazırlanır (uzman gününde beklenmesin); sonuç anında üretilenle aynıdır.

---

## 14. Testler

Motor için Jest birim testleri **zorunlu**. UI testleri opsiyonel.

### `solver.test.ts`
- Bilinen, tek çözümlü bir bulmaca → `countSolutions === 1`, `solve` doğru sonucu verir.
- Boş tablo → `countSolutions(g, 2) === 2`.
- Çelişkili tablo (aynı satırda iki 5) → `countSolutions === 0`, `solve === null` ve test **hızlı** biter (takılmaz).
- `isConsistent` satır, sütun ve kutu çakışmalarını yakalar.
- `countSolutions` girdi dizisini değiştirmez.

### `generator.test.ts`
- Her zorluk için 25 bulmaca üret:
  - `countSolutions(puzzle) === 1`
  - Çözüm geçerli (her birimde 1–9 birer kez)
  - Her verilen rakam çözümle eşleşir
  - Üretim süresi ortalama < 200 ms (uzman hariç < 1 s)
- Aynı tohum → birebir aynı bulmaca (belirlenimcilik).
- Simetri açıkken `puzzle[i] !== 0` ⇔ `puzzle[80-i] !== 0`.

### `grader.test.ts`
Her teknik için **elle seçilmiş örnek tablolarla** test:
- Sadece tek adaylarla çözülen bir bulmaca → `kolay`.
- Pointing pair gerektiren bir konum → `nextStep` doğru eleme listesi döner.
- X-Wing örneği → `hardest === 'xWing'`.
- Bilinen "aşırı zor" bir bulmaca (ör. deneme-yanılma gerektiren) → `reddet`.
- Grader'ın çözdüğü sonuç, backtracking çözücünün sonucuyla aynı olmalı.

> Örnek tablolar için kamuya açık teknik örneklerinden (ör. SudokuWiki teknik sayfaları) faydalanılabilir; tablolar test dosyasında 81 karakterlik metin olarak tutulur (`"530070000600195000..."`).

### Komutlar
```bash
npx jest                # tüm testler
npx jest engine         # sadece motor
npx tsc --noEmit        # tip kontrolü
npx eslint .            # lint
```

---

## 15. Erişilebilirlik

- Her hücreye `accessibilityLabel`: "Satır 3, sütun 7, boş" / "…, 5, verilen" / "…, notlar: 2, 4, 8".
- Tuşlara: "5, 3 tane kaldı".
- Dokunma hedefleri en az 44×44 pt.
- Renk tek bilgi taşıyıcısı olmamalı: hatalı hücrede kırmızının yanında küçük bir alt çizgi/işaret de gösterilir.
- Sistem yazı boyutu büyütmesi tahtayı bozmamalı (hücre rakamları sabit ölçekli, menü metinleri ölçeklenir).
- Koyu temada kontrast oranı en az 4.5:1.

---

## 16. Performans

- Hedef: dokunuştan görsel tepkiye < 16 ms (60 fps).
- `Cell` → `React.memo`; prop'lar ilkel değerler.
- Tahta tek bir `View` ızgarası; `FlatList` kullanılmaz.
- Süre sayacı store'u her saniye güncellemez; sadece `GameHeader` içinde yerel `useState` + `setInterval` ile çizilir, store'a 5 saniyede bir veya duraklatmada yazılır.
- Üretim ana iş parçacığında < 50 ms sürmeli; uzman için önceden üretim önbelleği kullanılır.

---

## 17. Claude Code ile çalışma düzeni

### 17.1 Başlangıç
```bash
mkdir sudoku && cd sudoku
# Bu dosyayı docs/SUDOKU_PROJE.md olarak kopyala
claude
```

### 17.2 `CLAUDE.md` (proje köküne)
Claude Code'a ilk komut olarak bunu oluşturmasını söyle ya da kendin yaz:

```markdown
# Sudoku — Claude Code talimatları

- Proje belgesi: docs/SUDOKU_PROJE.md. Her göreve başlamadan önce ilgili bölümü oku.
- Yığın: Expo + React Native + TypeScript (strict), expo-router, zustand, AsyncStorage, Jest.
- src/engine/ saf TypeScript'tir; React/Expo import etme. Math.random kullanma, rng parametresi al.
- Her fazın sonunda: `npx tsc --noEmit`, `npx jest`, `npx eslint .` çalıştır ve hepsi geçmeden fazı bitmiş sayma.
- Kullanıcıya görünen tüm metinler Türkçe.
- Bir fazı bitirince kısa bir özet yaz ve git commit at: "faz-N: <özet>".
- Belgeyle çelişen bir karar gerekirse önce sor.
```

### 17.3 İpuçları
- Her faza **plan moduyla** başla (Shift+Tab ile plan modu): önce planı onayla, sonra uygulat.
- Bir fazı tek seferde bitirt; sonra telefonda Expo Go ile dene, bulduğun sorunları aynı oturumda düzelttir.
- Her faz sonunda `git commit`. Bir şey bozulursa `git diff` / `git checkout` ile geri dön.
- Bağlam şişerse `/compact` kullan veya yeni oturum aç; `CLAUDE.md` ve bu belge sayesinde bağlam kaybolmaz.
- Görsel sorunlar için telefondan ekran görüntüsü alıp Claude Code'a sürükle-bırak yapabilirsin.

---

## 18. Fazlara bölünmüş yol haritası

Her fazın altında Claude Code'a **aynen yapıştırabileceğin** bir komut ve bitti sayılması için kabul kriterleri var.

---

### Faz 0 — Proje iskeleti

**Komut:**
> docs/SUDOKU_PROJE.md dosyasını oku, özellikle Bölüm 2, 3 ve 17'yi. Expo + TypeScript (strict) + expo-router ile yeni bir proje kur. Bölüm 3'teki klasör yapısını boş dosyalarla oluştur. zustand, AsyncStorage, reanimated, expo-haptics, Nunito fontu, Jest (jest-expo), ESLint ve Prettier'ı kur ve yapılandır. Bölüm 17.2'deki CLAUDE.md dosyasını oluştur. Ana menü ekranında sadece "Sudoku" yazısı Nunito fontuyla görünsün. git init yap ve ilk commit'i at.

**Kabul kriterleri:**
- [ ] `npx expo start` çalışıyor, telefonda Expo Go ile açılıyor.
- [ ] `npx tsc --noEmit`, `npx jest` (boş test geçiyor), `npx eslint .` hatasız.
- [ ] Klasör yapısı Bölüm 3 ile aynı.

---

### Faz 1 — Motor: sabitler, RNG, çözücü, üretici

**Komut:**
> Bölüm 5.1–5.5'i uygula: src/engine/constants.ts, rng.ts, solver.ts, generator.ts. Grader henüz yok; generate() şimdilik grader çağırmadan sadece hedef ipucu sayısına göre çalışsın (grade çağrısını TODO bırak). Bölüm 14'teki solver ve generator testlerini yaz (belirlenimcilik ve simetri testleri dahil). Tüm testler geçmeli.

**Kabul kriterleri:**
- [ ] Her zorlukta 25 bulmaca tek çözümlü, testler geçiyor.
- [ ] Aynı tohum aynı bulmacayı veriyor.
- [ ] Motor dosyalarında React/Expo importu ve `Math.random` yok.

---

### Faz 2 — Oyun ekranı (temel oynanış)

**Komut:**
> Bölüm 4.1–4.7, 6, 7, 8.2 ve 9'u uygula. gameStore'u (zustand) yaz: newGame, select, input, erase, undo, toggleNoteMode, tick. Board, Cell (React.memo), NumberPad, Toolbar (İpucu düğmesi şimdilik pasif), GameHeader bileşenlerini Bölüm 9'daki renklerle yap. Açık ve koyu temayı destekle. Ana menüye geçici bir "Yeni oyun (Orta)" düğmesi koy. Vurgulama kuralları (seçili, peer, eş rakam, hata) Bölüm 4.3'teki gibi olsun.

**Kabul kriterleri:**
- [ ] Telefonda tam bir bulmaca baştan sona oynanabiliyor.
- [ ] Not modu, geri al ve sil doğru çalışıyor; doğru rakam komşu notları temizliyor.
- [ ] Doğru girilen rakam kilitleniyor; hata sayacı artıyor.
- [ ] Tuş takımında kalan sayılar doğru, biten rakam gizleniyor.
- [ ] Küçük (iPhone SE boyutu) ve büyük ekranda düzen bozulmuyor.

---

### Faz 3 — Oyun döngüsü: kazanma, kaybetme, süre, ipucu, kayıt

**Komut:**
> Bölüm 4.8–4.11, 8.3, 8.6 ve 10'u uygula. Süre AppState ile arka planda dursun. Duraklatma tahtayı gizlesin. İpucu düğmesini aktif et (basit sürüm: doğru rakamı yazar). 3 hatada kaybetme, tüm hücreler doğruysa kazanma, ResultSheet alt sayfası. Oyunu AsyncStorage'a debounce'lu kaydet; uygulama yeniden açılınca ana menüde "Devam et" görünsün. Mevcut oyun varken yeni oyuna basınca onay iste. *(Sonradan kaldırıldı: bkz. Bölüm 8.1.)*

**Kabul kriterleri:**
- [ ] Uygulamayı tamamen kapatıp açınca oyun, süre ve notlar aynen geri geliyor.
- [ ] Arka plana alınca süre duruyor.
- [ ] Kazanma ve kaybetme sayfaları doğru bilgilerle açılıyor; "tekrar dene" aynı bulmacayı sıfırlıyor.

---

### Faz 4 — Ana menü, zorluk seçimi, ayarlar

**Komut:**
> Bölüm 8.1, 8.5 ve 11'i uygula. Ana menüyü tasarla (Devam et, Yeni oyun → zorluk alt sayfası, Günlük bulmaca düğmesi şimdilik "yakında", İstatistikler ve Ayarlar ikonları). settingsStore'u yaz ve kalıcı yap. Tüm ayarları oyun mantığına bağla (hata sınırı, hataları göster, vurgular, tema, titreşim vb.). Bölüm 9.5'teki titreşimleri ekle.

**Kabul kriterleri:**
- [ ] Her ayar değiştiğinde oyunda anında etkili oluyor ve uygulama yeniden açılınca korunuyor.
- [ ] Tema "Sistem"deyken telefon temasını takip ediyor.

---

### Faz 5 — Zorluk derecelendirme (grader)

**Komut:**
> Bölüm 5.6'yı uygula: src/engine/grader.ts. Aday maskeleriyle çalışan insan-benzeri çözücü yaz; teknikleri kolaydan zora sırayla dene: nakedSingle, hiddenSingle, nakedPair/Triple, pointing, boxLine, hiddenPair/Triple, xWing, swordfish, xyWing. grade() ve nextStep() fonksiyonlarını yaz. generate() içinde grader'ı devreye al (Bölüm 5.5). Bölüm 14'teki grader testlerini, her teknik için en az bir elle seçilmiş örnek tabloyla yaz. Ayrıca bir script yaz (scripts/benchmark.ts): her zorlukta 100 bulmaca üretip ortalama süre, ipucu sayısı ve teknik dağılımını yazdırsın. Sonra Bölüm 5.7'deki önceden üretim önbelleğini ekle ve Uzman zorluğunu menüye aç.

**Kabul kriterleri:**
- [ ] Her teknik testi geçiyor; grader sonucu backtracking çözümüyle aynı.
- [ ] Benchmark: kolay/orta/zor ortalama < 200 ms, uzman < 1 s.
- [ ] "Yeni oyun"a basınca bekleme hissedilmiyor (önbellek).

---

### Faz 6 — Akıllı ipucu, otomatik not, istatistikler

**Komut:**
> nextStep() kullanarak akıllı ipucunu yap: ipucuna ilk basışta ilgili hücreleri vurgula ve tekniği Türkçe açıklayan kısa bir metin göster (ör. "Bu satırda 7 yalnızca bir hücreye gidebilir"), ikinci basışta rakamı yerleştir. Bir ipucu hakkı sadece yerleştirmede düşsün. Otomatik not özelliğini ekle (Bölüm 4.5, assisted bayrağı). Bölüm 8.4 ve 12'yi uygula: statsStore ve İstatistikler ekranı.

> **Düzeltme (sonradan):** Panel hedef hücreyi ve rakamı gösterdiği için "hak yalnızca yerleştirmede düşer" kuralı sınırsız ipucuna yol açıyordu (aç, gör, kapat). Artık hak panel açılınca düşer, "Rakamı yaz" ek hak harcamaz. Aynı hedefe ipucu tekrar açılırsa hak düşmez (`paidHintCell`), farklı bir ipucu açılırsa düşer. Hak 0 iken panel açılmaz.

**Kabul kriterleri:**
- [ ] Her teknik için Türkçe açıklama metni var.
- [ ] İstatistikler kazanma/kaybetme sonrası doğru güncelleniyor, seriler doğru.

> **Ek (görsel "neden"):** Açıklama paneli açıkken tahta yalnızca ipucu katmanını gösterir: hedef hücre (`hintTarget`), hedef rakamı diğer hücrelere sokmayan dolu hücreler (`hintBlocker`), rakamın gelemeyeceği hücrelerde ✕ (`hintCross`) ve aday eleyen tekniklerde notlarda desen adayları vurgulu (`hintKeep`), silinecekler üstü çizili (`hintStrike`). Metne engelleyenleri anlatan bir cümle eklenir (ör. "Diğer hücrelere 6 gelemez: 2. satırda ve 7. sütunda zaten 6 var."). `nextPlacement` yerleştirme adımını `blockers`/`excluded` ile, zinciri de her elemeden önceki adaylarla (`before`) döndürür. Hak 0 iken ipucu tamamen kapalıdır.

---

### Faz 7 — Günlük bulmaca, animasyonlar, cila

**Komut:**
> Bölüm 13'ü uygula (günlük bulmaca, haftanın gününe göre zorluk, ayrı kayıt, seri). Bölüm 9.4'teki animasyonları reanimated ile ekle ve "hareketi azalt" ayarına uy. Bölüm 15'teki erişilebilirlik etiketlerini ekle. Uygulama ikonu ve açılış ekranı (splash) için Bölüm 9 renklerine uygun basit bir tasarım hazırla. Opsiyonel: çözücüde bit maskesi optimizasyonu (Bölüm 5.4 notu).

**Kabul kriterleri:**
- [ ] İki farklı cihazda aynı gün aynı günlük bulmaca açılıyor.
- [ ] Animasyonlar akıcı (60 fps), hareketi azalt açıkken kapalı.
- [ ] Ekran okuyucu (TalkBack/VoiceOver) ile tahtada gezinilebiliyor.

> **Notlar:** Bit maskesi optimizasyonu Faz 5'te yapıldı. Animasyonlar hücre başına reanimated paylaşılan değerleriyle UI iş parçacığında çalışır; olaylar `detectBoardEffect` ile store değişikliklerinden çıkarılır. Hataları göster kapalıyken animasyon, titreşim ve ekran okuyucu duyurusu doğru/yanlış ayrımını belli etmez. Ekran okuyucu her hamlenin sonucunu duyurur ("5 doğru, satır tamamlandı."). Hareketi azalt açıkken alt sayfalar da animasyonsuz açılır. İkon ve açılış görselleri `node scripts/make-icons.mjs` ile üretilir (Lavanta sis renkleri).

---

### Faz 8 — Web sürümü, README ve APK hazırlığı

> Mağaza yayını şimdilik yok; özgün Faz 8 (gizlilik politikası, store metinleri) ertelendi. Bölüm 19
> ileride mağazaya çıkılırsa geçerli.

**Komut:**
> Projeyi Expo web ile derlenebilir hâle getir (react-native-web; web'de çalışmayan haptics gibi özellikler sessizce devre dışı kalsın, çökmesin). GitHub Pages'e yayınlamak için master'a her push'ta web sürümünü derleyip yayınlayan bir GitHub Actions iş akışı ekle. Türkçe ve İngilizce README yaz (açıklama, "Hemen oyna" linki, özellikler, teknoloji yığını, mimari özeti, test komutları, ekran görüntüsü yer tutucuları; docs/screenshots/). app.json ve eas.json'u Android preview APK derlemesine hazır bırak, derleme yapma.

**Uygulama notları:**
- `src/utils/platform.ts`: web farkları tek yerde. Web'de titreşim çalınmaz ve ayarı gizlenir; RN `Alert` web'de hiçbir şey yapmadığı için onaylar (`confirmAction`) tarayıcının `confirm` penceresiyle sorulur; geniş ekranda uygulama 560 px'lik ortalanmış bir sütunda çizilir (oyun ekranı tahta boyutunu bu sütuna göre hesaplar). Hamle duyuruları web'de etkisizdir (react-native-web `announceForAccessibility` boş).
- `app.json`: `web.output: "single"` (tek sayfa), `experiments.baseUrl: "/sudoku"` (GitHub Pages alt yolu), `android.package` / `ios.bundleIdentifier` = `com.cagriakdeniz34.sudoku`, `versionCode` 1.
- `.github/workflows/deploy-web.yml`: tsc + eslint + jest geçerse `expo export --platform web`, `404.html` (doğrudan açılan alt sayfalar için) ve `.nojekyll` ekler, Pages'e yükler.
- `eas.json`: development (debug APK), preview (APK, internal), production (AAB). `eas init` ile projectId eklenince `npm run build:apk` çalışır.

**Kabul kriterleri:**
- [ ] Site `https://cagriakdeniz34.github.io/sudoku/` adresinde açılıyor ve oynanabiliyor.
- [ ] Web'de haptics/onay gibi farklar çökme yapmıyor.
- [ ] README iki dilde, ekran görüntüsü yerleri hazır.
- [ ] `eas build -p android --profile preview` çalışmaya hazır (derleme kullanıcıda).

---

## 19. Yayınlama

1. **Expo hesabı** aç, `npm i -g eas-cli`, `eas login`.
2. `eas build:configure` → `eas.json`.
3. **Test APK:** `eas build -p android --profile preview` → çıkan linkten telefona kur.
4. **Play Store:** Google Play Console geliştirici hesabı (tek seferlik ücret). `eas build -p android --profile production` ile `.aab` al, `eas submit -p android` ile yükle veya Console'dan elle yükle. İlk sürümü **dahili test** kanalına koy.
5. **App Store (opsiyonel):** Apple Developer Program üyeliği gerekir (yıllık ücret). `eas build -p ios`, `eas submit -p ios`.
6. Store için gerekenler: ikon (512×512), öne çıkan görsel (1024×500), en az 2 telefon ekran görüntüsü, kısa ve uzun açıklama, gizlilik politikası URL'si, içerik derecelendirme anketi.

> Ücretler ve gereksinimler değişebilir; yayın öncesi Google Play Console ve Apple Developer sayfalarından güncel bilgiyi kontrol et.

---

## 20. Gelecek fikirleri

- **Sembol modu:** Rakamlar yerine 9 farklı ikon (ör. kedi-köpek temalı bulmaca ailesiyle uyumlu hayvan ikonları). Motor değişmez, sadece `Cell` çizimi değişir.
- **Küçük tablolar:** 4×4 (2×2 kutu) ve 6×6 (2×3 kutu) — çocuklar ve hızlı turlar için. Motoru boyut parametreli hale getirmek gerekir.
- **Varyantlar:** Killer Sudoku (kafes toplamları), Düzensiz (jigsaw) Sudoku, Çapraz (X) Sudoku, Futoshiki.
- **Bulmaca aktarma:** 81 karakterlik metni yapıştırıp oynama; kamera ile gazeteden tarama (OCR).
- **Başarımlar:** "İpucusuz uzman", "5 dakikanın altında orta", "7 günlük seri" gibi rozetler.
- **Ana ekran widget'ı:** günlük bulmaca durumu.
- **Bulut yedekleme:** istatistikleri cihazlar arası taşıma.
- **Bulmaca aileleri:** Binairo gibi diğer mantık bulmacalarıyla tek uygulamada birleştirme; ortak tema ve istatistik altyapısı.

---

## 21. Kabul kriterleri kontrol listesi (sürüm 1.0)

- [ ] 4 zorluk seviyesi, her bulmaca tek çözümlü ve mantıkla çözülebilir (tahmin gerekmez).
- [ ] Not modu, otomatik not, geri al, sil, akıllı ipucu.
- [ ] Hata sınırı ve hata gösterimi ayarlanabilir.
- [ ] Süre, duraklatma, arka planda otomatik durma.
- [ ] Otomatik kayıt; kapatıp açınca kaldığı yerden devam.
- [ ] Günlük bulmaca ve seri.
- [ ] Zorluk bazlı istatistikler.
- [ ] Açık/koyu tema, titreşim, isteğe bağlı ses.
- [ ] Erişilebilirlik etiketleri, 44 pt dokunma hedefleri, hareketi azalt desteği.
- [ ] Motor testleri geçiyor; tip ve lint hatası yok.
- [ ] Android'de APK olarak kurulup sorunsuz çalışıyor.
