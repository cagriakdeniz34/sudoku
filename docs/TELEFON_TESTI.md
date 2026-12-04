# Telefon test listesi

Her fazın sonunda yeni ekranlar için kısa liste (docs/OZELLIKLER.md → Ortak kurallar).
İşaretlenmemiş maddeler henüz telefonda denenmedi.

## Faz 9 — Bulmaca kodu, düello ve haftalık turnuva

Hazırlık: Uygulamanın son sürümünü telefona kur (Expo Go veya preview APK). Web karşılaştırması
için aynı anda https://cagriakdeniz34.github.io/sudoku/ adresini bilgisayarda aç.

### Bulmaca kodu (9.3)
- [ ] Yeni oyun aç (simetri açık). Üst çubukta zorluk etiketine (ⓘ) dokun: kod sayfası açılıyor,
      kod `XXX-XXX-XXX` biçiminde.
- [ ] "Kopyala" → "Kod kopyalandı" yazısı; başka bir uygulamaya yapıştırınca kod geliyor.
- [ ] "Paylaş" → telefonun paylaşım menüsü açılıyor; metinde zorluk, kod ve bağlantı var.
- [ ] Ayarlar → Simetrik bulmacalar kapalı → yeni oyun → kod sayfası "Bu bulmacanın kodu yok"
      diyor. Ayarı geri aç.
- [ ] Günlük bulmacada ve haftalık turnuvada da kod sayfası kod gösteriyor.

### Kodla oynama (9.4)
- [ ] Ana menü → 🔑 Kodla oyna: klavye büyük harfle açılıyor, yazarken tireler kendiliğinden
      geliyor, en fazla 9 karakter.
- [ ] Bir karakteri yanlış yaz → "Kod hatalı yazılmış" mesajı, oyun açılmıyor.
- [ ] Kısa kod → "Kod geçersiz" mesajı.
- [ ] Küçük harfle, O yerine 0, I/L yerine 1 yazınca da açılıyor.
- [ ] **Aynı kodu bilgisayarda web sürümünde aç: iki tahta birebir aynı.**
- [ ] Zor/uzman kodda "Bulmaca hazırlanıyor…" görünüyor, arayüz donmuyor.
- [ ] Süren normal oyun varken kodla oyna → geri dön → ana menüde "Devam et" hâlâ normal oyunu
      açıyor. "Kodla oyna" sayfasının üstünde "Devam et · KOD" düğmesi kodlu oyuna dönüyor.
- [ ] Uygulamayı kapatıp aç: normal, günlük, kodlu ve haftalık yarım oyunların hepsi duruyor.

### Bağlantılar (9.4)
- [ ] Telefonda tarayıcıdan `sudoku://p/<KOD>` aç (ör. kendine mesaj at): uygulama açılıp oyun
      başlıyor. (Expo Go'da şema `exp://…/--/p/<KOD>` olabilir; preview APK'da `sudoku://` çalışmalı.)
- [ ] Paylaşılan web bağlantısı (`…/sudoku/?p=KOD`) telefonun tarayıcısında oyunu açıyor.
- [ ] Geçersiz kodlu bağlantı: "Bulmaca açılamadı" ekranı ve "Ana menü" düğmesi.

### Düello (9.5)
- [ ] Kodlu bir bulmacayı kazan → "Düelloya davet et ⚔️" → ilk seferde takma ad soruluyor
      (Türkçe karakterler, en fazla 16) → paylaşım metni belgedeki biçimde.
- [ ] İkinci davette ad tekrar sorulmuyor; Ayarlar → Düello → Takma ad değiştirilebiliyor.
- [ ] Davet bağlantısını ikinci bir cihazda aç: üstte "⚔️ Rakip: Ad · süre" satırı var; süre
      rakibinkini geçince yazı kırmızıya dönüyor.
- [ ] Bitince karşılaştırma kartı: kazanan satır vurgulu, başlık "Kazandın!", "Rakip kazandı"
      veya "Berabere". Hata hakkı dolunca rakip kazanıyor.
- [ ] "Rövanş ⚔️" metninde iki sonuç da var; bağlantı yeni sonucu taşıyor.
- [ ] TalkBack/VoiceOver: rakip satırı ve karşılaştırma satırları anlaşılır okunuyor.

### Haftalık turnuva (9.6)
- [ ] Ana menüde "Haftalık turnuva 🏆" kartı: hafta (ör. 2026-W49) ve "Pazar 23:59’a kadar · N gün".
- [ ] Bulmaca Zor; iki cihazda aynı.
- [ ] Çöz → sonuç sayfasında "Bu haftaki en iyin" ve deneme sayısı; "Sonucu paylaş 🏆" kartı
      belgedeki biçimde. "Tekrar dene" yeni deneme başlatıyor; daha kötü sonuç en iyiyi bozmuyor.
- [ ] Menü kartı en iyi süreyi gösteriyor.
- [ ] (Pazartesi) Yeni hafta: yeni bulmaca, geçen haftanın yarım denemesi gitmiş.

### Düello geçmişi (9.7)
- [ ] İstatistikler → "Düellolar" sekmesi: kazanılan/kaybedilen/berabere, son düellolar (kod,
      rakip, iki süre, sonuç), haftalık turnuva geçmişi.
- [ ] Kodlu, düello ve haftalık oyunlar Kolay/Orta/Zor/Uzman sekmelerindeki sayılara girmiyor.
- [ ] Küçük ekranlı telefonda ana menüdeki dört düğme ve alt satırdaki üç simge taşmadan sığıyor.

## Faz 10 — Oyun sonu analizi ve yetenek profili

### Hamle kaydı (10.1)
- [ ] Bir oyunu yarıda bırak, uygulamayı tamamen kapatıp aç, devam et ve bitir: analiz grafiği
      baştan başlıyor (kapatmadan önceki yerleştirmeler de grafikte).
- [ ] Oyun sırasında birkaç kez geri al: grafik geri alınan hücrede bir basamak aşağı inip
      tekrar çıkıyor, uygulama yavaşlamıyor.
- [ ] Duraklat, 1 dakika bekle, devam et: grafikteki toplam süre ekrandaki süreyle aynı, bekleme
      süresi grafiğe girmemiş.

### Analiz raporu (10.3)
- [ ] Bir Kolay bulmacayı hızlıca çöz: sonuç sayfasında "Analiz" bölümü, "Tek aday ×…" çipi,
      grafik ve 2 cümle. Sayfa açılırken takılma yok.
- [ ] Bir Zor bulmacayı çöz, ortasında 1 dakikadan fazla dur: grafikte o bölge gölgeli, alt
      satırda "En uzun duraksama a:bb–c:dd", cümlelerde "En çok … arasında takıldın".
- [ ] Hata yapıp ipucu kullanarak çöz: hatalar ve ipuçlarıyla ilgili cümle çıkıyor.
- [ ] Oyunu kaybet (3 hata): analiz yine görünüyor.
- [ ] Küçük ekranda sonuç sayfası kayıyor; "Düelloya davet et" ve "Ana menü" düğmeleri hep
      görünür kalıyor.
- [ ] Cümleler doğal Türkçe mi, kesin konuşmuyor mu ("büyük ihtimalle", "çoğunlukla")?
- [ ] TalkBack/VoiceOver grafiği tek bir açıklama olarak okuyor ("İlerleme grafiği: … hücreden …").
- [ ] Koyu tema ve diğer renk temalarında çipler, grafik çizgisi ve gölge okunaklı.

### Yetenek profili (10.4)
- [ ] İlk oyundan sonra İstatistikler → Teknikler: tekniklerin çubukları ve süreleri görünüyor;
      "Zayıf teknik" kartında "Henüz yeterli veri yok".
- [ ] Birkaç Zor/Uzman oyundan sonra zayıf teknik vurgulu (⚠️ ve arka plan) görünüyor.
- [ ] Kodlu, günlük ve haftalık oyunlar da profile işleniyor (oyun sonrası hücre sayıları artıyor).
- [ ] Sekme satırında altı sekme (Kolay … Teknikler) küçük ekranda taşmadan sığıyor.
- [ ] "İstatistikleri sıfırla" profili de siliyor.
- [ ] Zayıf teknik kartında "Alıştır: …" düğmesi var (Faz 11.5).

## Faz 11 — Teknik akademisi

### Akademi ekranı (11.1)
- [ ] Ana menünün alt satırında dört simge (İstatistikler, Kodla oyna, Akademi, Ayarlar) küçük
      ekranda taşmadan sığıyor; 🎓 Akademi ekranı açılıyor.
- [ ] İlk açılışta yalnızca "Tek aday" ve "Gizli tek" açık; diğerleri 🔒 ve soluk, altında
      "… alıştırmasını tamamlayınca açılır" yazıyor.
- [ ] Kartlarda ad, tek cümlelik özet, ☆☆☆ ve (oyun oynadıysan) "Oyunlarda %… başarı" görünüyor.
- [ ] Zayıf teknik varsa en üstte "Sana önerilen" kartı; yoksa kısa açıklama metni.

### Ders (11.2)
- [ ] "Ders" → üstte 5 nokta: Fikir → Örnek 1/3 → 2/3 → 3/3 → Kural özeti. "İleri" ve "Geri" çalışıyor.
- [ ] Örnek karelerinde tahta adaylarla dolu. Vurgular sırayla açılıyor: önce desen, sonra
      engelleyenler/✕ ya da vurgulu adaylar, en son yazılan rakam ya da üstü çizili adaylar.
- [ ] Birkaç teknikte (ör. X-Wing, XY-Wing) açıklama cümlesi tahtadaki vurguyla uyumlu.
- [ ] Kural özetinde "Alıştırmaya geç" (kilitli teknikte 🔒 yazısı).
- [ ] Koyu tema ve diğer renk temalarında vurgular ve üstü çizili adaylar okunaklı.

### Alıştırmalar (11.3)
- [ ] Tek adayda: hücre seç, rakama bas → doğruysa "Doğru!" ve rakam tahtada; "Sonraki ›".
- [ ] Rakam doğru ama tek aday değilse "… bu bir Tek aday değil" yazıyor, yanlış sayılmıyor.
- [ ] Yanlış rakam → kırmızı yazı ve kısmi ipucu (kutu ya da birim vurgulu). İkinci yanlış →
      "Çözüm: …" ve tam çözüm tahtada.
- [ ] Eleme tekniğinde (ör. Açık ikili): hücre seç, rakama bas → aday üstü çizili; tekrar basınca
      geri geliyor; "Temizle" hepsini kaldırıyor; adayı olmayan rakam "Bu hücrede … adayı yok".
- [ ] Silinecek adayların yalnızca bir kısmıyla "Kontrol et" → "Doğru yoldasın…", yanlış sayılmıyor.
- [ ] Tur sonu: hatasız ★★★, bir yanlışla ★★☆, daha fazlasıyla ★☆☆. "Yeni tur" farklı konumlar açıyor.
- [ ] İlk turu bitirince akademiye dön: sıradaki teknik açılmış, yıldızlar görünüyor. Uygulamayı
      kapatıp aç: ilerleme duruyor.
- [ ] "Gerçek bulmacada dene" → oyun açılıyor, zorluk etiketinde kod var; geri dönünce süren
      normal oyun hâlâ "Devam et"te.
- [ ] Küçük ekranda alıştırma ekranında tahta, metin, tuşlar ve "Kontrol et" taşmadan sığıyor.
- [ ] TalkBack/VoiceOver: hücreler "silinecek adaylar: …" ile okunuyor; mesaj kartı değişince duyuruluyor.

### Kişiselleştirme (11.5)
- [ ] İstatistikler → Teknikler → zayıf teknik kartında "Alıştır: …" doğrudan alıştırmayı açıyor.
- [ ] Oyunda akıllı ipucu → başlıktaki "💡 Teknik ›" adına dokun → o tekniğin dersi açılıyor; geri
      dönünce ipucu paneli ve süre kaldığı yerden devam ediyor.
- [ ] Web sürümünde akademi, ders ve alıştırmalar çalışıyor.
