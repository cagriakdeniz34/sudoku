# Özgün Özellikler — Faz 9–12

> Bu belge `docs/SUDOKU_PROJE.md`'nin devamıdır. Fazlar sırayla uygulanır; her faz sonunda `tsc`, `npm test`, `eslint` geçmeli, ardından commit ve push yapılır.
> Ortak amaç: Projeyi sıradan bir sudoku uygulamasından ayırmak. Her özellik, projenin iki güçlü parçasını kullanır:
> - **Tohumlu üretim:** Aynı tohum her cihazda aynı bulmacayı verir.
> - **Grader:** Bir bulmacanın hangi teknikleri, hangi sırayla gerektirdiğini bilir.

| Faz | Özellik | Dayandığı parça |
|---|---|---|
| 9 | Bulmaca kodu, düello ve haftalık turnuva | Tohumlu üretim |
| 10 | Oyun sonu analizi ve yetenek profili | Grader |
| 11 | Teknik akademisi | Grader + Faz 10 profili |
| 12 | Evcil hayvan arkadaş ve pati modu | İstatistikler + tema sistemi |

Sıra bilinçli: Akademi, Faz 10'daki "zayıf teknik" bilgisini kullanır.

---

## Faz 9 — Bulmaca kodu, düello ve haftalık turnuva

### 9.1 Önce: Üretici sürümü ve altın testler (zorunlu)

Bulmaca kodu ve günlük bulmaca, **aynı tohumun gelecekte de aynı bulmacayı vermesine** dayanır. Üreticide veya grader'da yapılacak küçük bir değişiklik (ör. aday sırası, deneme sayısı) tüm eski kodları sessizce bozar.

- `src/engine/version.ts`: `export const GENERATOR_VERSION = 1;`
- `__tests__/engine/golden.test.ts`: Her zorluk için 5 sabit tohumun ürettiği bulmacayı 81 karakterlik metin olarak sabitle (snapshot değil, açıkça yazılmış dizgeler). Günlük bulmaca için de 3 sabit tarih ekle.
- Bu testlerden biri kırılırsa iki seçenek vardır: değişikliği geri almak ya da `GENERATOR_VERSION`'ı artırıp eski sürümün üretim yolunu korumak. Testin başına bu kuralı açıklayan bir yorum yaz. `CLAUDE.md`'ye de ekle: "Altın testleri asla sadece yeni çıktıya göre güncelleme."

### 9.2 Bulmaca kodu biçimi

Kod **9 karakterlik** **Crockford Base32** metnidir (karıştırılabilen I, L, O, U harfleri yok), okunabilirlik için üçerli gruplar: `K7M-2QX-4AB`.

> **Karar (Faz 9 uygulaması):** Belgenin ilk hâli 8 karakter / 3 bit sağlama öngörüyordu. 3 bit, her tek karakter hatasını yakalayamaz (bir karakterin 32 değeri 8 sağlama değerine düşer). Kullanıcı kararıyla 9 karakter ve 8 bit sağlama seçildi.

45 bitin dağılımı:

| Alan | Bit | Açıklama |
|---|---|---|
| sürüm | 3 | `GENERATOR_VERSION` (1–7) |
| zorluk | 2 | kolay=0, orta=1, zor=2, uzman=3 |
| tohum | 32 | `mulberry32` tohumu |
| sağlama | 8 | ilk 37 bitin (sayı olarak) 251'e göre kalanı. Her tek karakter hatasını kesin, yan yana iki karakterin yer değiştirmesini de (testlerde) yakalar |

- `src/engine/puzzleCode.ts`: `encodeCode({version, difficulty, seed})` ve `decodeCode(text)` → sonuç ya da hata türü (`'gecersiz' | 'saglama' | 'surum'`).
- Çözümleme küçük harf, boşluk, tire eksikliği ve karıştırılan harfleri (o→0, i/l→1) tolere eder.
- Kodla üretilen bulmacalar, ayardan bağımsız olarak **her zaman simetrik** üretilir.
- Bilinmeyen (daha yeni) sürüm: "Bu kod uygulamanın daha yeni bir sürümünden. Uygulamayı güncelle." mesajı.
- Testler: gidiş-dönüş (encode→decode), her tek karakter hatasını sağlamanın yakaladığı, tolerans kuralları.

### 9.3 Her oyunun bir kodu var

- `GameState`'e `seed: number` ve `code: string` alanları eklenir (kayıt şeması: eski kayıtlar için taşıma; kodu olmayan eski oyunlar kodsuz devam eder).
- Oyun ekranında zorluk etiketine dokununca küçük bir sayfa açılır: kod, "Kopyala" ve "Paylaş".
- Önbellekten gelen bulmacaların da tohumu saklanır (önbellek kayıt biçimi buna göre güncellenir).

### 9.4 Kodla oynama

- Ana menüye **"Kodla oyna"** düğmesi. Açılan sayfada kod alanı (otomatik büyük harf, `XXXX-XXXX` maskesi) ve "Oyna".
- Bağlantıyla açma:
  - Uygulama şeması: `sudoku://p/K7M2QX4AB`
  - Web: `https://cagriakdeniz34.github.io/sudoku/?p=K7M2QX4AB`
  - İkisi de oyunu doğrudan başlatır. Süren normal oyun varsa sorulmadan "Devam et"e taşınmaz; kodlu oyun **ayrı bir kayıtta** tutulur (günlük oyun gibi).

### 9.5 Düello

Kodlu bir oyun kazanılınca sonuç sayfasında **"Düelloya davet et"** düğmesi çıkar. Paylaşılan metin:

```
Sudoku düellosu ⚔️
Zor · K7M-2QX-4AB
Çağrı: 4:12 · 0 hata · 0 ipucu
Beni geçebilir misin?
https://cagriakdeniz34.github.io/sudoku/?p=K7M2QX4AB&t=252&m=0&h=0&n=%C3%87a%C4%9Fr%C4%B1
```

- `t` saniye, `m` hata, `h` ipucu, `n` takma ad (isteğe bağlı, en fazla 16 karakter, URL kodlu).
- Takma ad ilk düelloda bir kez sorulur, Ayarlar'dan değiştirilebilir.
- Davetle açılan oyunda üst çubukta küçük bir rakip satırı görünür: "Rakip: Çağrı · 4:12". Süre rakibi geçince renk değişir.
- Bitince karşılaştırma kartı: iki satır, kazanan vurgulu. Sıralama: önce hata sınırını aşmamak, sonra daha az ipucu, sonra daha kısa süre. Kart tekrar paylaşılabilir ("Rövanş" metniyle).
- Paylaşım: React Native `Share` API; web'de `navigator.share`, yoksa panoya kopyalama ve "Bağlantı kopyalandı" bildirimi.
- **Hile koruması yok ve olmayacak:** Bu bir arkadaşlar arası oyun. Belgede ve kodda bunu açıkça belirt.

### 9.6 Haftalık turnuva

- Her hafta herkes için aynı bulmaca: tohum `seedFromString("hafta-" + ISO yıl + "-W" + hafta no)`, zorluk sabit **Zor**.
- Ana menüde günlük bulmacanın altında **"Haftalık turnuva"** kartı: hafta numarası, kalan süre ("Pazar 23:59'a kadar"), en iyi sonucun.
- Hafta içinde **istediğin kadar deneyebilirsin**, en iyi sonucun saklanır. Sonuç kartı kulüp grubunda paylaşılmak üzere tasarlanır:
  ```
  Haftalık Sudoku · 2026-W49 🏆
  Çağrı: 6:48 · 1 hata · 0 ipucu
  ```
- Sunucu yok: sıralama, paylaşılan kartlar üzerinden insanlar arasında yapılır.

### 9.7 Düello geçmişi

- İstatistikler ekranına **"Düellolar"** sekmesi: son 30 düello (kod, rakip adı, iki süre, sonuç), kazanma/kaybetme sayısı, haftalık turnuva geçmişi.
- Kodlu, düello ve haftalık oyunlar zorluk istatistiklerine **girmez**.

### 9.8 Uygulama notları

- **Tohumlu üretim** (`src/engine/seeded.ts`): kod, günlük ve haftalık bulmaca aynı yolu kullanır: her zaman simetrik ve `exact` (en yakın sonuca düşülmez; "Zor" kodu gerçekten zor açar). Sürüm 1 bu tanımla sabitlendi; altın testler bunu korur.
- **Hangi oyunların kodu var:** Simetrik önceden üretim önbelleği aynı yolu kullandığı için tohumu saklanır ve kodu olur. Anlık üretim (önbellek boşken) en yakın sonuca düştüyse, simetri kapalıysa veya oyun Faz 9 öncesinden kalmaysa kod yoktur. Kod sayfası bunu açıklar (kullanıcı kararı: simetrisiz oyunlar kodsuz).
- **Yuvalar:** Normal, günlük, kodlu (düello dahil) ve haftalık oyunların her birinin en fazla bir süren oyunu olur. Hepsi ayrı anahtara yazılır (`sudoku:v1:game`, `…:daily:<tarih>`, `…:code`, `…:weekly`); biri açılınca diğerleri kenarda bekler.
- **Bağlantı:** Web'de `?p=` ana menüden `/p/[kod]` ekranına yönlendirilir. Uygulamada `sudoku://p/KOD` doğrudan bu ekranı açar. Bulmaca arayüzü kilitlemeden (dilimlerle) hazırlanır, sonra oyun açılır.
- **Paylaşım:** Telefonda React Native `Share`. Web'de `navigator.share`, yoksa panoya kopyalama ("Bağlantı kopyalandı"). "Kopyala" için `expo-clipboard` eklendi (kullanıcı onayıyla).
- **Kodlu bir oyun kazanılınca** (normal, günlük ve kodlu dahil) "Düelloya davet et" çıkar. Düello oyununda "Rövanş", haftalıkta "Sonucu paylaş" çıkar. Takma ad ilk paylaşımda sorulur, Ayarlar → Düello'dan değiştirilir.
- **Hile koruması yok:** Bağlantıdaki sonuçlar düz metindir (`src/utils/duel.ts` başındaki yoruma bakın).
- Telefon test listesi: `docs/TELEFON_TESTI.md`.

### 9.9 Kabul kriterleri

- [ ] Altın testler var; aynı kod iki cihazda (telefon + web) aynı bulmacayı açıyor.
- [ ] Hatalı yazılan kod net bir mesajla reddediliyor; tolerans kuralları çalışıyor.
- [ ] Bağlantı hem uygulamada hem web'de oyunu açıyor; rakip satırı ve karşılaştırma kartı doğru.
- [ ] Haftalık turnuvada en iyi sonuç saklanıyor, hafta değişince yeni bulmaca geliyor.

---

## Faz 10 — Oyun sonu analizi ve yetenek profili

### 10.1 Hamle kaydı

- `GameState`'e `moves: Move[]` eklenir (en fazla 400 kayıt):
  ```ts
  interface Move { t: number; cell: number; kind: 'yaz' | 'not' | 'sil' | 'ipucu' | 'geri'; digit?: number; correct?: boolean }
  ```
  `t` = oyun süresi (ms), duraklatma süresi dahil değil.
- Kayıtla birlikte saklanır; eski kayıtlar boş dizi ile taşınır.

### 10.2 Hücre → teknik eşlemesi

- `src/engine/analysis.ts`: Grader'ın başlangıç bulmacasından ürettiği çözüm yolundan, her boş hücre için **o hücreyi yerleştiren adımın tekniğini** ve o ana kadar gereken en zor tekniği çıkar (`cellTechnique: Technique[]`).
- Not: Bir bulmacanın birden fazla mantıklı çözüm yolu olabilir; eşleme yaklaşıktır. Kodda ve rapor metinlerinde kesin dil kullanma ("büyük ihtimalle", "çoğunlukla").

### 10.3 Analiz raporu

Kazanılan (ve kaybedilen) oyunun sonuç sayfasında **"Analiz"** bölümü:

1. **Bu bulmacanın gerektirdikleri:** Teknik çipleri ve sayıları (ör. "Gizli tek ×31 · Çift ×3 · X-Wing ×1").
2. **İlerleme grafiği:** Zaman ekseninde doğru yerleştirilen hücre sayısı (küçük çizgi grafik, `react-native-svg`). Uzun düz bölgeler = takılma anları; en uzun olanı işaretlenir.
3. **2–3 içgörü cümlesi**, şablonlardan seçilir. Örnekler:
   - "En çok 2:10 ile 3:40 arasında takıldın; bu bölüm büyük ihtimalle X-Wing gerektiriyordu."
   - "Hatalarının çoğu gizli tek gereken hücrelerdeydi."
   - "Bu bulmacayı hiç ipucu kullanmadan, en zor tekniği de bularak çözdün."
   Şablonlar `src/utils/insights.ts` içinde; her biri için test.

### 10.4 Yetenek profili

- `skillStore` (kalıcı, `sudoku:v1:skills`): Her teknik için `gorulen`, `hata`, `ortSure` (o tekniği gerektiren hücrelerde ortalama bekleme süresi), `ipucu`.
- Her biten oyun profili günceller (kodlu/günlük oyunlar dahil).
- **Zayıf teknik:** En az 5 kez görülmüş teknikler arasında hata oranı ve süre puanı en kötü olan. Veri azsa "henüz yeterli veri yok".
- İstatistikler ekranına **"Teknikler"** sekmesi: Her teknik için küçük çubuk (başarı yüzdesi) ve ortalama süre. Zayıf teknik vurgulu, yanında "Alıştır" düğmesi (Faz 11'de akademiye gider; o zamana kadar gizli).

### 10.5 Uygulama notları

- **Grafik:** `react-native-svg` ile (kullanıcı kurdu). `src/utils/progressChart.ts` basamaklı yolu ve duraksama bölgesini hesaplar, `src/components/ProgressChart.tsx` çizer.
- **Hamle kaydı** (`src/store/gameStore.ts`): `t` canlı oyun süresidir (duraklatma hariç). `geri` hamlesinde `cell` değeri değişen hücredir (yalnızca notlar değiştiyse `-1`), `digit`/`correct` geri alma sonrası hâli gösterir. 400 sınırında önce en eski not hamlesi atılır. "Bu bulmacayı tekrar dene" kaydı sıfırlar.
- **Hücre tekniği** (`src/engine/analysis.ts`): `placedBy` hücreyi yerleştiren adımın tekniği, `cellTechnique` bir önceki yerleştirmeden bu yana gereken en zor teknik (önündeki X-Wing elemesi tek adayı açtıysa hücre X-Wing sayılır). Grader temel adımlarda önce tek adayı seçtiği için çiplerde "Tek aday" çoğunlukta görünür.
- **İçgörüler** (`src/utils/insights.ts`): öncelik sırası temiz çözüm → takılma → hatalar → ipuçları → en zor adımı kendin bulma → kaybedilen oyunun zor kısmı; iki cümleye tamamlanmazsa genel akış cümlesi eklenir. Temel teknikte takılma "gözden kaçtı" diye anlatılır ("gerektiriyordu" yanıltıcı olurdu). Takılma cümlesi için duraksama en az 20 sn ve ortalama aralığın iki katı olmalı.
- **Profil**: başta boş olup oyuncunun uğraştığı (çözdüğü, ipucu aldığı veya hata yaptığı) her hücre bir kez sayılır. Başarı = ipucusuz ve hatasız hücrelerin payı. Süre = o hücreden önceki bekleme; ipucuyla gelen hücreler ortalamaya girmez. Zayıf teknik puanı = (hata+ipucu)/görülen + 0,25 × (süre / tüm tekniklerin ortalaması, en fazla 3); en az 5 kez görülen en az iki teknik yoksa "Henüz yeterli veri yok". İstatistikleri sıfırlamak profili de siler.
- **Süre:** Analiz (grader çözümü) en kötü uzman bulmacada ~1 ms; dilimlemeye gerek kalmadı. Testte 50 ms sınırı denetleniyor. Sonuç aynı bulmaca için önbellekte tutulur.
- Faz 10 öncesinden kalan (hamle kaydı boş) oyunlar analiz bölümü göstermez ve profile girmez.

### 10.6 Kabul kriterleri

- [ ] Hamle kaydı kayıt/yükleme ve geri almayla tutarlı.
- [ ] Rapor bir dakikadan kısa ve uzun oyunlarda anlamlı; içgörü metinleri doğal Türkçe.
- [ ] Analiz hesaplaması ana iş parçacığını 50 ms'den uzun kilitlemiyor (gerekirse zaman dilimlerine böl).

---

## Faz 11 — Teknik akademisi

### 11.1 Yapı

- Ana menüye **"Akademi"** düğmesi. Teknikler, grader seviyelerine göre bir **yetenek yolu** olarak dizilir:
  Tek aday → Gizli tek → Çift (naked pair) → Kutu-çizgi (pointing / box-line) → Üçlü → Gizli çift/üçlü → X-Wing → Swordfish → XY-Wing
- Bir teknik, öncekinin alıştırmaları tamamlanınca açılır. İlk iki teknik baştan açık.
- Her teknik kartında: ad, bir cümlelik özet, ilerleme (0–3 yıldız), Faz 10 profilinden gelen başarı yüzdesi.

### 11.2 Ders

Her teknik için 3–5 ekranlık kısa ders:

1. **Fikir:** 2–3 cümle sade anlatım.
2. **Örnek:** Gerçek bir tahta konumu, mevcut görsel ipucu sistemiyle (engelleyen rakamlar, ✕, hedef hücre, üstü çizili adaylar) adım adım gösterilir. "İleri" ile vurgular sırayla açılır.
3. **Kural özeti:** Tekniği tek cümlede hatırlatan kart.

Metinler `src/academy/lessons.ts` içinde, Türkçe, teknik başına sabit.

### 11.3 Alıştırmalar

- Alıştırma **tam bulmaca değil, bir konumdur:** Grader'ın çözüm yolunda hedef tekniğin ilk kullanıldığı andaki tahta durumu (adaylar dolu olarak).
- Oyuncunun görevi:
  - Yerleştirme teknikleri: doğru hücreye doğru rakamı yazmak.
  - Eleme teknikleri: silinecek adaylara dokunup silmek, sonra "Kontrol et".
- Yanlış cevapta tekniğin desenini kısmen gösteren bir ipucu, ikinci yanlışta tam çözüm gösterilir.
- Her teknikte 3 alıştırma = bir tur. Yıldız: 3 = hatasız, 2 = bir ipucuyla, 1 = tamamlandı.
- "Gerçek bulmacada dene": tekniği gerektiren tam bir bulmaca açar (hardest == o teknik olan önceden üretilmiş bulmaca).

### 11.4 Alıştırma verisi önceden üretilir

- Swordfish ve XY-Wing gibi teknikler rastgele üretimde çok nadir; telefonda aramak uzun sürer.
- `scripts/build-academy.ts`: Her teknik için en az 12 konum ve 3 tam bulmaca bulup `assets/academy.json` dosyasına yazar (tohumlar ve konumlar sabit, tekrar üretilebilir). Script'in nasıl çalıştırılacağı README'ye eklenir.
- Uygulama bu dosyayı paketle birlikte taşır; çalışma anında üretim yapmaz.
- Test: Dosyadaki her konumda grader'ın `nextStep`'i gerçekten hedef tekniği döndürüyor.

### 11.5 Kişiselleştirme

- Faz 10'daki zayıf teknik, akademi ekranının üstünde "Sana önerilen" kartı olarak görünür.
- İstatistikler → Teknikler'deki "Alıştır" düğmesi doğrudan o tekniğin alıştırmasına gider.
- Akıllı ipucu panelinde, tekniğin adına dokununca o tekniğin dersi açılır.

### 11.6 Uygulama notları

- **Yol:** 11 teknik ayrı ayrı sıralanır (`src/academy/path.ts`): Tek aday → Gizli tek → Açık ikili → Gösteren ikili → Kutu–çizgi → Açık üçlü → Gizli ikili → Gizli üçlü → X-Wing → Swordfish → XY-Wing. Bir tekniğin kilidi, yoldaki önceki tekniğin en az bir turu (1 yıldız) bitince açılır. Kilit yalnızca akademi listesine uygulanır: "Sana önerilen" kartı, İstatistikler → Teknikler'deki "Alıştır" ve ipucu panelindeki ders bağlantısı doğrudan açar (zayıf teknik henüz açılmamış olabilir).
- **Ders** (`app/academy/lesson/[technique].tsx`): Fikir → Örnek (3 kare) → Kural özeti; toplam 5 sayfa. Örnek, o tekniğin ilk alıştırma konumudur; kareler akıllı ipucunun görsel dilini kullanır (desen hücreleri, engelleyenler, ✕, vurgulu ve üstü çizili adaylar). Açıklama cümleleri ipucu metinlerinden (`explainStep`, `blockerSentence`) gelir.
- **Alıştırma** (`src/academy/session.ts`, saf durum makinesi): Tahtada adaylar dolu gösterilir. Yerleştirme tekniklerinde hücre seçilip rakama basılır. Eleme tekniklerinde hücre seçilip silinecek adayın rakamına basılır (tekrar basınca geri alınır), sonra "Kontrol et". Küçük adaylara tek tek dokunmak telefonda zor olduğu için silme tuş takımıyla yapılır.
- **Cevap denetimi** (`src/academy/exercise.ts`): Bir konumda tekniğin birden fazla örneği olabilir. Cevap, grader'ın bulduğu tek adımla değil, `findAllSteps` ile bulunan tüm örneklerle karşılaştırılır. Eleme cevabı bir örneğin sildikleriyle birebir aynı olmalı. Bir örneğin yalnızca bir kısmı seçildiyse "Doğru yoldasın" denir, yanlış sayılmaz. Yerleştirmede rakam çözüme uyuyor ama bu tekniğin örneği değilse ("Doğru, ama bu bir … değil") de yanlış sayılmaz.
- **İpucu ve yıldız:** İlk yanlışta kısmi ipucu verilir: tek adayda hedefin kutusu, gizli tekte birim, eleme tekniklerinde desen hücreleri vurgulanır, cevap gösterilmez. İkinci yanlışta tam çözüm gösterilir. Turdaki toplam yanlış 0 ise 3, 1 ise 2, daha fazlaysa 1 yıldız. En iyi yıldız ve tur sayısı `sudoku:v1:academy` anahtarında saklanır. Her tur sıradaki üç konumu açar (12 konum dört turda döner).
- **Veri** (`scripts/build-academy.ts` → `assets/academy.json`, `npm run build:academy`): Tohumlu yolla (`seededPuzzle`) tohum 1'den başlanarak bulmaca üretilir. Konum = grader yolunda tekniğin ilk kullanıldığı andaki tablo ve adaylar; her bulmacadan bir teknik için en fazla bir konum alınır. Çıktı belirlenimcidir; üretim ~40 sn sürer. Kutu–çizgi, en zor teknik olarak neredeyse hiç çıkmıyor: grader seviye 2'de önce gösteren ikiliyi ve açık üçlüyü dener, bunlar genelde daha önce bulunur. 4000 tohumda kesin eşleşen bulmaca bulunamayan teknikler, tekniği kullanan ve en zor tekniği aynı seviyede olan bulmacalarla tamamlanır. Şu an yalnızca kutu–çizgi böyle (dosyada `strict: false`).
- **Gerçek bulmacada dene:** Tam bulmacalar tohumlu yoldan geldiği için kodları vardır. Bulmaca önbelleğe hazır olarak konur (`primeSeeded`) ve normal kodlu oyun olarak açılır. Çalışma anında üretim yapılmaz, oyun paylaşılabilir.
- **Ortak bileşenler:** Tahta çizimi `BoardGrid`'e, tuş sırası `DigitKeys`'e ayrıldı. Oyun tahtası ve akademi aynı bileşenleri kullanır.
- **İpucu paneli:** Başlıktaki teknik adı (›) dokunulabilir. Dokununca o tekniğin dersi açılır, oyun süresi ders ekranındayken durur.
- **Ana menü:** Alt satıra dördüncü simge olarak "🎓 Akademi" eklendi (ana düğme sayısı artmasın diye).

### 11.7 Kabul kriterleri

- [ ] 11 tekniğin hepsinde ders + en az 12 alıştırma konumu var.
- [ ] İlerleme kalıcı; teknik kilitleri doğru açılıyor.
- [ ] Eleme alıştırmalarında aday silme ve kontrol akışı çalışıyor.

---

## Faz 12 — Evcil hayvan arkadaş ve pati modu

### 12.1 Arkadaş

- İlk açılışta (veya Ayarlar'dan) **kedi ya da köpek** seçilir ve bir ad verilir.
- Ana menüde başlığın altında, küçük tahta resminin yerinde durur. `react-native-svg` ile çizilmiş, sade ve düz renkli bir karakter; temanın renklerine uyar (her tema için ayrı renk eşlemesi `palettes.ts`'te).
- Hafif boşta animasyonu: göz kırpma, kuyruk sallama. "Hareketi azalt" açıksa durağan.

### 12.2 Ruh hâli ve seviye

| Durum | Ne zaman | Görünüm |
|---|---|---|
| Neşeli | Bugün en az bir bulmaca çözüldü | Gülümser, zıplar |
| Sakin | Dün oynandı, bugün henüz değil | Oturur |
| Uykulu | 2+ gündür oynanmadı | Uyur, "Zzz" |

- **Asla üzgün, hasta, aç ya da kaybolan bir hayvan yok.** Oyuncuyu suçluluk duygusuyla oyuna geri çekmek yok; uyuyan hayvan ilk oyunda hemen uyanır ve sevinir. Bu kuralı belgeye ve koda yorum olarak yaz.
- **XP:** Kazanılan her oyun XP verir (kolay 10, orta 20, zor 35, uzman 50; günlük ve haftalık +10; akademi turu 15). Seviye 1–20.
- Seviyelerde **aksesuar** açılır (şapka, fular, gözlük, papyon, taç...). Ana menüde hayvana dokununca aksesuar seçimi açılır.
- **Satın alma yok, reklam yok, süre baskısı yok.**
- Sonuç sayfasında hayvan küçük bir tepkiyle görünür (kazanınca sevinir, kaybedince "Bir dahakine!" der).

### 12.3 Pati modu

- Ayarlar → Görünüm: **Sembol seti: Rakamlar / Patiler**.
- Patiler modunda 1–9 yerine 9 hayvan sembolü: kedi, köpek, tavşan, balık, kuş, kaplumbağa, tilki, panda, hamster. `react-native-svg` ile çizilir.
- **Erişilebilirlik:** Semboller yalnızca renkle değil **şekille** ayırt edilebilmeli; küçük ekranda bile birbirine benzemesinler. İsteğe bağlı "Köşede rakamı göster" ayarı (sembolün köşesinde küçük rakam).
- Notlar: Hücre içi mini semboller çok küçük kalacağı için notlarda varsayılan olarak küçük rakamlar kullanılır; ayardan mini sembole geçilebilir.
- Tuş takımı, ipucu metinleri ("Bu kutuya yalnızca 🐰 gelebilir" yerine sembolün adı: "tavşan"), ekran okuyucu etiketleri ve analiz raporu da sembol setine uyar.
- Oyun motoru değişmez; sembol yalnızca çizim katmanındadır.

### 12.4 Kabul kriterleri

- [ ] Hayvan 4 temada ve açık/koyu görünümde uyumlu.
- [ ] Ruh hâli ve XP doğru hesaplanıyor; suçluluk mekaniği yok.
- [ ] Pati modunda tüm ekranlar (oyun, ipucu, analiz, akademi) tutarlı; semboller şekille ayırt ediliyor.

---

## Ortak kurallar

- Yeni paketler: `react-native-svg` (Faz 10 ve 12). Başka paket gerekirse önce sor.
- Tüm yeni renkler `palettes.ts`'e eklenir ve kontrast testine girer.
- Tüm yeni metinler Türkçe; README'deki özellik listesi her faz sonunda güncellenir.
- Web sürümünde çalışmayan bir şey olursa sessizce devre dışı kalır, çökmez.
- Her faz sonunda yeni ekranlar için kısa bir telefon test listesi yaz.
