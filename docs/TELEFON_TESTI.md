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
