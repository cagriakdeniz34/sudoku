# Değiştirilebilir Tema Sistemi

> Bu belge `docs/SUDOKU_PROJE.md` Bölüm 9'u genişletir. Çelişki olursa tema konusunda bu belge geçerlidir.

## 1. Amaç

Oyuncu ayarlardan **tema** (renk paleti) ve **görünüm** (Sistem / Açık / Koyu) seçebilir. Her temanın açık ve koyu bir çeşidi vardır. Seçim kalıcıdır ve uygulama açılırken yanlış renkte bir an bile görünmez.

## 2. Temalar

| Kimlik | Ad | Karakter |
|---|---|---|
| `lavanta` | Lavanta sis | Sakin, modern. **Varsayılan tema.** |
| `adacayi` | Adaçayı | Doğal, huzurlu |
| `kum` | Kum ve şeftali | Sıcak, kâğıt hissi |
| `klasik` | Klasik mavi | Mevcut kobalt tema (Bölüm 9.1) |

Görünüm seçenekleri: `sistem` (telefon temasını takip eder, varsayılan), `acik`, `koyu`.

## 3. Renk tabloları

Tüm temalar aynı `Palette` arayüzünü kullanır. Bileşenler **hiçbir zaman** sabit renk yazmaz; her renk `useColors()`'tan gelir.

> **Önemli fark:** Klasik temada zemin koyu mavi olduğu için zemin üstü yazı (`onBg`) beyazdır. Soft temalarda zemin açık olduğu için `onBg` **koyudur**. Başlık, süre, hata sayacı ve araç çubuğu gibi zemin üstündeki tüm metin ve ikonlar `onBg` kullanmalı. `'#fff'` veya `'white'` yazılmış bir yer kalmamalı.

### 3.1 Lavanta sis

| Belirteç | Açık | Koyu |
|---|---|---|
| `bg` | `#E9E4F5` | `#1F1B2E` |
| `bgShadow` | `#D9D2EC` | `#17142A` |
| `board` | `#FDFCFF` | `#2A253D` |
| `ink` | `#3B3354` | `#ECE8F7` |
| `user` | `#7B6BC6` | `#B3A6F0` |
| `line` | `#E2DCF0` | `#3A3452` |
| `thick` | `#8E84AE` | `#8E84AE` |
| `peer` | `#F1EDFA` | `#332D4A` |
| `same` | `#DDD5F3` | `#463D6B` |
| `selected` | `#FFD9A8` | `#FFC98A` |
| `selectedInk` | `#3B3354` | `#2A2140` |
| `error` | `#C4506A` | `#F08A9C` |
| `errorBg` | `#FBE6EA` | `#4A2A36` |
| `note` | `#8A80A8` | `#A79FC4` |
| `onBg` | `#3B3354` | `#ECE8F7` |
| `hintTarget` | `#C9EBD5` | `#24513A` |
| `hintBlocker` | `#F8D3DA` | `#5A2E3D` |
| `hintCross` | `#B8405A` | `#FF8FA3` |
| `hintKeep` | `#24613F` | `#8FE0B0` |
| `hintStrike` | `#B8405A` | `#F08A9C` |

### 3.2 Adaçayı

| Belirteç | Açık | Koyu |
|---|---|---|
| `bg` | `#DCE8DF` | `#1A2420` |
| `bgShadow` | `#C9DACE` | `#141C19` |
| `board` | `#FBFDFB` | `#233029` |
| `ink` | `#2F4237` | `#E5EEE8` |
| `user` | `#4F8A6A` | `#8FCBA8` |
| `line` | `#DCE7DF` | `#33423A` |
| `thick` | `#7C9886` | `#7C9886` |
| `peer` | `#EDF4EF` | `#2C3B33` |
| `same` | `#D2E6D9` | `#3A5446` |
| `selected` | `#F6E3A1` | `#EAD48A` |
| `selectedInk` | `#2F4237` | `#1E2A23` |
| `error` | `#CF6B5E` | `#EE8F84` |
| `errorBg` | `#FAE7E3` | `#4A2E2A` |
| `note` | `#7A9484` | `#9DB5A6` |
| `onBg` | `#2F4237` | `#E5EEE8` |
| `hintTarget` | `#BDE3E0` | `#1F4D52` |
| `hintBlocker` | `#FCE4DD` | `#5A3530` |
| `hintCross` | `#B5503F` | `#FF9A8C` |
| `hintKeep` | `#2E6E4C` | `#A6F0C4` |
| `hintStrike` | `#B5503F` | `#EE8F84` |

### 3.3 Kum ve şeftali

| Belirteç | Açık | Koyu |
|---|---|---|
| `bg` | `#F3E7DA` | `#26201B` |
| `bgShadow` | `#E6D6C4` | `#1E1915` |
| `board` | `#FFFCF8` | `#322A23` |
| `ink` | `#4A3B30` | `#F2E8DE` |
| `user` | `#C46A44` | `#F0A27F` |
| `line` | `#EEE2D5` | `#45392F` |
| `thick` | `#A8927E` | `#A8927E` |
| `peer` | `#F8F0E7` | `#3B3129` |
| `same` | `#F5DCC9` | `#574333` |
| `selected` | `#F9D27A` | `#F2C76A` |
| `selectedInk` | `#4A3B30` | `#2E241C` |
| `error` | `#C4505A` | `#EE8A90` |
| `errorBg` | `#FBE5E5` | `#4D2C2E` |
| `note` | `#A08A76` | `#BFAE9C` |
| `onBg` | `#4A3B30` | `#F2E8DE` |
| `hintTarget` | `#CFE8D4` | `#2B4E3B` |
| `hintBlocker` | `#FDE5DC` | `#5E3330` |
| `hintCross` | `#B0453C` | `#FF9C90` |
| `hintKeep` | `#2F6E58` | `#9FE3B8` |
| `hintStrike` | `#B0453C` | `#EE8A90` |

### 3.4 Klasik mavi

Mevcut `lightColors` ve `darkColors` değerleri aynen kalır (Bölüm 9.1).

Akıllı ipucu vurguları (tüm temalarda aynı belirteçler):

| Belirteç | Açık | Koyu |
|---|---|---|
| `hintTarget` | `#BDEBCB` | `#1C5A3C` |
| `hintBlocker` | `#FFC9CF` | `#5C1F33` |
| `hintCross` | `#C21F32` | `#FF7B88` |
| `hintKeep` | `#0B6338` | `#7FF0B0` |
| `hintStrike` | `#C21F32` | `#FF6B78` |

## 4. Temaya bağlı biçim ayarları

Renk dışındaki bazı değerler de temaya göre değişir. `Palette`'in yanına bir `ThemeStyle` eklenir:

```ts
export interface ThemeStyle {
  radius: number;          // tahta ve tuş köşe yarıçapı
  borderOuter: number;     // tahta dış çerçeve kalınlığı
  borderBox: number;       // 3×3 kutu ayırıcı kalınlığı
  givenWeight: 'extraBold' | 'bold';     // verilen rakamlar
  userWeight: 'bold' | 'semiBold';       // oyuncu rakamları
  keyShadow: 'hard' | 'soft';            // tuşların altındaki gölge
}
```

| Tema | radius | borderOuter | borderBox | givenWeight | userWeight | keyShadow |
|---|---|---|---|---|---|---|
| klasik | 12 | 3 | 2 | extraBold | bold | hard |
| lavanta, adacayi, kum | 16 | 2 | 1.5 | bold | semiBold | soft |

- `hard` gölge: şimdiki gibi 4 px düz `bgShadow` (basınca tuş 3 px iner).
- `soft` gölge: 2 px, `bgShadow` renginde; basınca tuş 1 px iner ve hafifçe kararır.
- `semiBold` için Nunito 600 ağırlığını (`Nunito_600SemiBold`) da yükle.

## 5. Mimari

```
src/theme/
├── palettes.ts      # 4 tema × açık/koyu Palette + ThemeStyle tanımları
├── colors.ts        # Palette tipi, useColors(), useThemeStyle()
└── typography.ts
src/store/
└── settingsStore.ts # themeId + appearance (ve Faz 4'te diğer ayarlar)
```

```ts
export type ThemeId = 'lavanta' | 'adacayi' | 'kum' | 'klasik';
export type Appearance = 'sistem' | 'acik' | 'koyu';

export interface ThemeDef {
  id: ThemeId;
  name: string;            // "Lavanta sis"
  light: Palette;
  dark: Palette;
  style: ThemeStyle;
}

export const THEMES: Record<ThemeId, ThemeDef>;
export const DEFAULT_THEME: ThemeId = 'lavanta';
```

**`useColors()`**: `settingsStore`'dan `themeId` ve `appearance` değerlerini, React Native'den `useColorScheme()` değerini okur ve doğru `Palette`'i döner. `appearance === 'sistem'` ise telefonun temasını izler.

**Kalıcılık:** `settingsStore`, `sudoku:v1:settings` anahtarıyla AsyncStorage'a yazılır (Bölüm 10). Bu fazda sadece `themeId` ve `appearance` alanları olur; Faz 4'te diğer ayarlar aynı store'a eklenir.

**Açılışta yanıp sönme olmasın:** `app/_layout.tsx` içinde ayarlar AsyncStorage'dan okunana kadar splash ekranı açık kalır (fontlarla aynı mantık). Ayarlar yüklenmeden ilk ekran çizilmez.

**Durum çubuğu:** `expo-status-bar` stili temaya göre değişir. Zemin açıksa `dark`, koyuysa `light`. Bunun için `Palette`'e `statusBar: 'light' | 'dark'` alanı ekle (klasik açık tema: `light`, soft açık temalar: `dark`, tüm koyu temalar: `light`).

**Geçiş:** Tema değişince renkler anında güncellenir. Animasyon gerekmez.

## 6. Tema seçici arayüzü

Asıl yeri Faz 4'teki Ayarlar ekranı. Bu adımda **ana menüye geçici bir tema düğmesi** eklenir:

- Ana menünün sağ üst köşesinde palet ikonu. Basınca bir alt sayfa açılır.
- **Tema** bölümü: 4 tema yan yana kartlar halinde. Her kartta temanın kendi renkleriyle çizilmiş **mini bir 3×3 tahta önizlemesi** (bir seçili hücre, bir oyuncu rakamı, bir verilen rakam) ve altında temanın adı. Seçili kartın etrafında `selected` renginde 2 px çerçeve ve tik işareti.
- **Görünüm** bölümü: Sistem / Açık / Koyu için üç parçalı seçici.
- Önizleme kartları, **o anki görünüme göre** (açık veya koyu) çizilir.
- Faz 4'te bu alt sayfanın içeriği Ayarlar ekranına taşınır. Bu yüzden içerik ayrı bir bileşen olarak yazılır: `src/components/ThemePicker.tsx`.

## 7. Kontrast kuralları

- `ink` ile `board` arasında, `onBg` ile `bg` arasında ve `selectedInk` ile `selected` arasında en az **4.5:1** kontrast olmalı. Bu oranları hesaplayan küçük bir birim testi yaz (`__tests__/theme/contrast.test.ts`); her tema ve görünüm için kontrol etsin.
- `user` ile `board` arasında en az **3:1** olmalı (büyük rakamlar için yeterli).
- Bir değer testi geçemezse rengi en az değiştirerek düzelt ve bu belgedeki tabloyu güncelle.
- Akıllı ipucu vurguları: `ink`–`hintTarget` ve `ink`–`hintBlocker` en az **4.5:1**, `user`–`hintBlocker` en az **3:1**; ✕ işareti (`hintCross`) `board` ve `same` üzerinde en az **3:1**; vurgulu aday (`hintKeep`) `board` ve `same` üzerinde en az **4.5:1**; üstü çizili aday (`hintStrike`) `board` üzerinde en az **3:1** (üstü çizgiyle birlikte gösterilir).
- Hatalı hücre yalnızca renkle değil, mevcut alt çizgi işaretiyle de belirtilmeye devam eder.

## 8. Kabul kriterleri

- [ ] 4 tema × 2 görünüm = 8 kombinasyonun hepsinde oyun ekranı düzgün ve okunaklı.
- [ ] Hiçbir bileşende sabit renk kodu yok (`grep -rn "#[0-9A-Fa-f]\{6\}" src/components app` sadece `palettes.ts` dışında sonuç vermemeli).
- [ ] Seçilen tema ve görünüm uygulama kapatılıp açılınca korunuyor; açılışta yanlış renk görünmüyor.
- [ ] "Sistem" görünümünde telefon teması değişince uygulama da değişiyor.
- [ ] Durum çubuğu ikonları her temada görünür.
- [ ] Kontrast testleri geçiyor; `tsc`, `npm test` ve `eslint` hatasız.
- [ ] `docs/SUDOKU_PROJE.md` Bölüm 9 ve 11, bu belgeye referans verecek şekilde güncellendi (Ayarlar tablosundaki "Tema" satırı: Tema = lavanta / adaçayı / kum / klasik, Görünüm = sistem / açık / koyu).
