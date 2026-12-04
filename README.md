# Sudoku

[Türkçe](#türkçe) · [English](#english)

**▶ Hemen oyna / Play now: <https://cagriakdeniz34.github.io/sudoku/>**

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/menu-koyu.PNG" />
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/menu-acik.PNG" />
    <img src="docs/screenshots/menu-acik.PNG" alt="Ana menü / Main menu" width="200" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/oyun-koyu.PNG" />
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/oyun-acik.PNG" />
    <img src="docs/screenshots/oyun-acik.PNG" alt="Oyun ekranı / Game screen" width="200" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ipucu-koyu.PNG" />
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/ipucu-acik.PNG" />
    <img src="docs/screenshots/ipucu-acik.PNG" alt="Akıllı ipucu / Smart hint" width="200" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/istatistik-koyu.PNG" />
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/istatistik-acik.PNG" />
    <img src="docs/screenshots/istatistik-acik.PNG" alt="İstatistikler / Statistics" width="200" />
  </picture>
</p>

---

## Türkçe

Reklamsız, sade bir klasik 9×9 Sudoku. Expo ve React Native ile yazıldı; Android, iOS ve web'de
çalışır. Her bulmaca cihazda üretilir, **tek çözümlüdür** ve zorluğu verilen rakam sayısına göre
değil, **çözmek için gereken mantık tekniklerine** göre belirlenir.

### Özellikler

- **Dört zorluk:** Kolay, Orta, Zor, Uzman. Zorluk, bulmacayı çözen insan tekniklerinin en zoruna
  göre derecelendirilir.
- **Akıllı ipucu:** Yalnızca rakamı söylemez, nedenini anlatır. Tahtada hedef hücreyi, engelleyen
  rakamları, rakamın gelemeyeceği hücreleri (✕) ve aday eleyen tekniklerde notlardaki deseni
  gösterir. Teknikler: tek aday, gizli tek, açık/gizli ikili ve üçlü, gösteren ikili, kutu–çizgi
  eşlemesi, X-Wing, Swordfish, XY-Wing.
- **Günlük bulmaca:** Her gün herkes için aynı bulmaca. Zorluk haftanın gününe göre değişir; günlük
  seri tutulur.
- **Bulmaca kodu:** Her bulmacanın 9 karakterlik bir kodu var (ör. `K7M-2QX-4AB`). Kodu yazan ya
  da bağlantıyı açan herkes, her cihazda aynı bulmacayı oynar. Yanlış yazılan kod yakalanır.
- **Düello:** Kodlu bir bulmacayı çözünce sonucunu bağlantıyla paylaş; arkadaşın oynarken rakip
  süresini görür, bitince karşılaştırma kartı çıkar, rövanş istenebilir. Sunucu yok; bu bir
  arkadaş oyunu, hile denetimi bilerek yok.
- **Haftalık turnuva:** Her hafta herkes için aynı Zor bulmaca; istediğin kadar dene, en iyi
  sonucun saklanır ve paylaşılabilir. İstatistiklerde düello ve turnuva geçmişi.
- **Oyun sonu analizi:** Sonuç sayfasında bulmacanın gerektirdiği teknikler, zamana göre ilerleme
  grafiği (takıldığın yer işaretli) ve oyununa göre 2–3 cümlelik yorum.
- **Yetenek profili:** Her biten oyun, teknik başına başarı oranını ve ortalama süreyi günceller;
  İstatistikler → Teknikler sekmesi zayıf tekniğini gösterir.
- **Not modu**, otomatik notlar, geri alma (300 hamle), silgi.
- **Sayı kilidi:** 🔒 Kilit açıkken bir sayı seç, sonra hücrelere dokunarak yaz (not modunda not
  olarak); aynı sayıya tekrar dokunmak kaldırır. Web'de `L` tuşu.
- **Hata sınırı** (3, 5 veya yok) ve hataları gösterme seçeneği.
- **İstatistikler:** Zorluk başına oynanan/kazanılan oyun, en iyi ve ortalama süre, seriler.
- **Dört tema** (Lavanta sis, Adaçayı, Kum ve şeftali, Klasik mavi), açık/koyu görünüm. Tüm renkler
  kontrast testinden geçer.
- **Animasyonlar** ve titreşim; sistemde "hareketi azalt" açıksa animasyonlar kapanır.
- **Erişilebilirlik:** Her hücre ve düğme ekran okuyucuya etiketli, hamle sonuçları sesli duyurulur.
- **Otomatik kayıt:** Yarım kalan normal, günlük, kodlu ve haftalık oyun ayrı ayrı saklanır.
- İnternet gerekmez, veri toplanmaz; her şey cihazda kalır.

### Teknoloji yığını

| Alan      | Seçim                                                        |
| --------- | ------------------------------------------------------------ |
| Çatı      | Expo (SDK 58), React Native, react-native-web                |
| Dil       | TypeScript (strict)                                          |
| Gezinme   | expo-router                                                  |
| Durum     | zustand                                                      |
| Kalıcılık | AsyncStorage (web'de localStorage)                           |
| Animasyon | react-native-reanimated                                      |
| Test      | Jest (jest-expo)                                             |
| Yayın     | GitHub Actions → GitHub Pages (web), EAS Build (Android APK) |

### Mimari

Katmanlar tek yönlü bağımlıdır: **motor → store → arayüz**.

```
src/
  engine/       Saf TypeScript bulmaca motoru; React/Expo bağımlılığı yok, Math.random yok.
    rng.ts        Tohumlu rastgele sayı üreteci (aynı tohum → aynı bulmaca).
    solver.ts     Bit maskeli geri izlemeli çözücü; çözüm sayar (tek çözüm kontrolü).
    generator.ts  Tam tahta üretir, simetrik olarak rakam çıkarır, tek çözümü korur.
    grader.ts     İnsan tekniklerini sırayla uygulayarak zorluğu belirler; akıllı ipucunun
                  adımlarını (hedef, engelleyenler, elenen adaylar) da buradan alır.
  store/        zustand durumları: oyun (hamleler, geri alma, süre, kayıt), ayarlar,
                istatistikler, önceden üretilmiş bulmaca ve günlük bulmaca önbellekleri.
  storage/      AsyncStorage anahtarları ve sürümlü kayıt biçimi.
  utils/        Saf yardımcılar: ipucu metni, düzen hesabı, geri bildirim/animasyon olayları,
                günlük bulmaca tarihi ve tohumu, platform farkları.
  theme/        Tema paletleri ve yazı tipi ölçüleri.
  components/   Tahta, hücre, tuş takımı, ipucu paneli, alt sayfalar.
app/            expo-router ekranları: ana menü, oyun, istatistikler, ayarlar.
```

- **Motor** yalnızca sayılarla çalışır ve her işlevi tohumlu bir RNG alır; bu yüzden tamamen test
  edilebilir ve belirlenimcidir. Günlük bulmaca da bu sayede her cihazda aynıdır.
- **Grader** hem zorluk derecelendirmesini hem de akıllı ipucunu besler: aynı teknik motoru,
  oyuncunun o anki tahtasında bir sonraki mantıklı adımı bulur.
- **Store** oyun kurallarını (hata sınırı, ipucu hakkı, kazanma, istatistik kaydı) uygular ve
  arayüzden bağımsız olarak test edilir.

Ayrıntılı tasarım belgesi: [docs/SUDOKU_PROJE.md](docs/SUDOKU_PROJE.md), temalar:
[docs/TEMALAR.md](docs/TEMALAR.md).

### Geliştirme

```bash
npm install
npm start            # Expo geliştirme sunucusu (Expo Go ile telefonda aç)
npm run web          # tarayıcıda
```

### Test ve denetimler

```bash
npx tsc --noEmit     # tür denetimi
npx jest             # birim testleri (motor, grader, store, yardımcılar, tema kontrastı)
npx eslint .         # lint
npm run benchmark    # bulmaca üretim süreleri
```

### Derleme

```bash
npm run build:web    # web sürümü → dist/
npm run build:apk    # Android preview APK (EAS hesabı gerekir; aşağıya bakın)
```

**Web (GitHub Pages):** `master` dalına her push'ta `.github/workflows/deploy-web.yml` denetimleri
çalıştırır, web sürümünü derler ve yayınlar. İlk kurulum:

1. GitHub'da depoyu açın → **Settings** → soldaki menüden **Pages**.
2. **Build and deployment** → **Source** açılır menüsünden **GitHub Actions**'ı seçin. (Başka bir
   şey kaydetmeye gerek yok.)
3. **Actions** sekmesine geçin. "Web sürümünü yayınla" iş akışı bir sonraki push'ta kendiliğinden
   çalışır; hemen çalıştırmak için iş akışını seçip **Run workflow** → **Run workflow**'a basın.
4. İş bitince (yeşil tik) site <https://cagriakdeniz34.github.io/sudoku/> adresinde açılır. Adres
   **Settings → Pages** sayfasının üstünde de görünür.
5. Depo özel (private) ise Pages ücretsiz planda kullanılamayabilir; depo herkese açık olmalı.

> Web sürümünün adresi `/sudoku/` alt yoluna göre derlenir (`app.json` → `experiments.baseUrl`).
> Depo adı değişirse bu değeri de değiştirin.

**Android APK (EAS):**

```bash
npm install -g eas-cli
eas login
eas init             # Expo projesini bağlar (app.json'a projectId ekler)
npm run build:apk    # = eas build -p android --profile preview
```

Derleme bitince EAS'in verdiği bağlantıdan APK telefona indirilip kurulur.

### Web sürümünde farklar

- Titreşim yoktur (ayar gizlenir).
- Hamle duyuruları ekran okuyucuya iletilmez; hücre ve düğme etiketleri yine okunur.
- Kayıtlar tarayıcının yerel depolamasında tutulur; tarayıcı verisi silinirse kaybolur.

### Lisans

[MIT](LICENSE) © 2026 Çağrı Akdeniz. Kodu kullanabilir, değiştirebilir ve dağıtabilirsiniz; telif ve
lisans metnini korumanız yeterlidir.

---

## English

An ad-free, clean classic 9×9 Sudoku built with Expo and React Native, running on Android, iOS and
the web. Every puzzle is generated on the device, has a **unique solution**, and is rated by the
**logical techniques needed to solve it**, not by the number of givens. The app's interface is in
Turkish.

### Features

- **Four difficulties:** Easy, Medium, Hard, Expert, rated by the hardest human technique the
  solution requires.
- **Smart hints:** Explains _why_, not just _what_. The board highlights the target cell, the
  blocking digits, the cells the digit cannot go to (✕) and, for elimination techniques, the
  pattern in the notes. Techniques: naked/hidden singles, naked/hidden pairs and triples, pointing
  pairs, box–line reduction, X-Wing, Swordfish, XY-Wing.
- **Daily puzzle:** The same puzzle for everyone each day; difficulty follows the weekday, with a
  daily streak.
- **Puzzle codes:** Every puzzle has a 9-character code (e.g. `K7M-2QX-4AB`) that opens the same
  puzzle on any device; mistyped codes are detected.
- **Duels:** Share your result as a link; your friend sees your time while playing and gets a
  comparison card at the end, with a rematch option. No server, and deliberately no anti-cheat:
  it is a game between friends.
- **Weekly tournament:** The same Hard puzzle for everyone each week; unlimited attempts, best
  result kept and shareable. Duel and tournament history in the statistics.
- **Post-game analysis:** The result sheet lists the techniques the puzzle needed, a progress
  chart over time (with your longest stall marked) and 2–3 sentences about your game.
- **Skill profile:** Every finished game updates per-technique success rate and average time; the
  Statistics → Techniques tab shows your weakest technique.
- **Notes mode**, auto-notes, undo (300 moves), eraser.
- **Number lock:** with 🔒 Lock on, pick a digit and tap cells to place it (as a note in notes
  mode); tapping the same digit again removes it. `L` toggles it on the web.
- **Mistake limit** (3, 5 or none) and an option to show mistakes.
- **Statistics:** games played/won, best and average times, streaks per difficulty.
- **Four themes** with light/dark modes; every color pair is covered by a contrast test.
- **Animations** and haptics; animations turn off when the system "reduce motion" setting is on.
- **Accessibility:** labelled cells and buttons, move results announced to screen readers.
- **Autosave:** unfinished normal, daily, code and weekly games are saved separately.
- Works offline, collects no data; everything stays on the device.

### Tech stack

| Area        | Choice                                                       |
| ----------- | ------------------------------------------------------------ |
| Framework   | Expo (SDK 58), React Native, react-native-web                |
| Language    | TypeScript (strict)                                          |
| Navigation  | expo-router                                                  |
| State       | zustand                                                      |
| Persistence | AsyncStorage (localStorage on the web)                       |
| Animation   | react-native-reanimated                                      |
| Testing     | Jest (jest-expo)                                             |
| Delivery    | GitHub Actions → GitHub Pages (web), EAS Build (Android APK) |

### Architecture

Dependencies flow one way: **engine → store → UI**.

- **`src/engine/`** is a pure TypeScript puzzle engine with no React/Expo imports and no
  `Math.random`: a seeded RNG, a bitmask backtracking solver that counts solutions, a generator that
  removes givens symmetrically while keeping the solution unique, and a **grader** that applies
  human techniques in order. Because everything takes a seeded RNG, the engine is fully
  deterministic and testable, which is also what makes the daily puzzle identical on every device.
- **The grader** powers both difficulty rating and smart hints: the same technique engine finds the
  next logical step on the player's current board, along with its target, blockers and
  eliminations.
- **`src/store/`** holds zustand stores for the game (moves, undo, timer, saving), settings,
  statistics and the pre-generated/daily puzzle caches. Game rules (mistake limit, hint allowance,
  winning, stats) live here and are tested without the UI.
- **`src/components/`** and **`app/`** (expo-router screens) only render state and dispatch actions.

The full design document (Turkish) is [docs/SUDOKU_PROJE.md](docs/SUDOKU_PROJE.md).

### Development

```bash
npm install
npm start            # Expo dev server (open on a phone with Expo Go)
npm run web          # in the browser
```

### Tests and checks

```bash
npx tsc --noEmit     # type check
npx jest             # unit tests (engine, grader, stores, utilities, theme contrast)
npx eslint .         # lint
npm run benchmark    # puzzle generation timings
```

### Builds

```bash
npm run build:web    # web build → dist/
npm run build:apk    # Android preview APK via EAS (needs an Expo account: eas login, eas init)
```

Every push to `master` runs the checks, builds the web version and deploys it to GitHub Pages
(`.github/workflows/deploy-web.yml`). One-time setup: **Settings → Pages → Build and deployment →
Source: GitHub Actions**.

### License

[MIT](LICENSE) © 2026 Çağrı Akdeniz. You may use, modify and distribute the code as long as the
copyright and license notice are kept.

## Sayı kilidi

Hazırlık: Ayarlar → "Oto not" açık olsun (araç çubuğunda altı düğme) ve küçük ekranlı bir telefon kullan.

- [ ] Araç çubuğunda Not'un yanında "🔒 Kilit" var; altı düğme taşmadan sığıyor, yazılar okunuyor.
- [ ] Kilit'e bas: düğme vurgulu, etiket "Kilit: ?". Boş hücreye dokun: hücre seçiliyor ve kısa
      süre "Önce bir sayı seç" görünüyor.
- [ ] Tuş takımında 5'e bas: 5 tuşu dolu renkli ve çerçeveli, altında 🔒; tahtadaki tüm 5'ler
      vurgulu; etiket "Kilit: 5".
- [ ] Boş hücrelere dokun: 5 yazılıyor; doğruysa pop animasyonu ve hafif titreşim, yanlışsa
      titreme, hata sayacı artıyor (3 hatada oyun bitiyor).
- [ ] Yanlış 5'e tekrar dokun: siliniyor. Verilen bir hücreye ya da doğru yerleşmiş hücreye
      dokunmak hiçbir şey değiştirmiyor.
- [ ] 7'ye bas: kilit 7'ye geçiyor. Kilit düğmesine bas: mod kapanıyor, tuşlar normal yazıyor.
- [ ] Not modu + kilit: dokunmak 7'yi not olarak ekliyor, tekrar dokunmak kaldırıyor.
- [ ] Geri al: kilitle yazılan hamle geri alınıyor, kilit açık kalıyor.
- [ ] Bir sayının son eksiğini kilitle yaz: kilit kendiliğinden kapanıyor.
- [ ] Kilit açıkken ipucuna bas: panel açılıyor; tahtaya dokunmak yazmıyor, paneli kapatıyor;
      sonra kilit yine çalışıyor.
- [ ] TalkBack/VoiceOver: "Sayı kilidi açık, 5 kilitli", kapanınca "Sayı kilidi kapalı",
      kendiliğinden kapanınca "… hepsi yerleşti" duyuruluyor.
- [ ] Web: klavyede L kilidi açıp kapatıyor; "Kodla oyna" alanında yazarken etkilemiyor.
