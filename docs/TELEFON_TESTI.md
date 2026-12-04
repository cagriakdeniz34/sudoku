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
- [ ] Teknikler sekmesinde "Alıştır" düğmesi yok (Faz 11 teknik akademisi kaldırıldı).

## Faz 11 — Teknik akademisi (kaldırıldı)

Faz 11 geri alındı; test edilecek ekran yok. Kaldırıldığını doğrulamak için:
- [ ] Ana menünün alt satırında yalnızca üç simge var (İstatistikler, Kodla oyna, Ayarlar); 🎓 Akademi yok.
- [ ] Oyunda akıllı ipucu panelinin başlığı (💡 Teknik) dokunulabilir değil, "›" işareti yok.
- [ ] İstatistikler → Teknikler sekmesi ve sonuç sayfasındaki "Analiz" bölümü (Faz 10) çalışıyor.

## Düzeltme — İpucu hakkı panel açılınca düşer

- [ ] İpucuna bas: panel açılıyor, araç çubuğundaki rozet hemen bir azalıyor; panelde
      "kalan hak" yeni sayıyı gösteriyor.
- [ ] "Rakamı yaz" rakamı yazıyor, hak sayısı değişmiyor.
- [ ] Paneli ✕ ile kapat, tekrar ipucuna bas: aynı hedef hücre geliyor, hak düşmüyor.
- [ ] Panel açıkken başka bir hücreye dokun (panel kapanır), tekrar ipucu: hak düşmüyor.
- [ ] Hedef hücreyi kendin doldur, sonra ipucu: farklı hedef geliyor ve bir hak daha düşüyor.
- [ ] İpucuyla yaz, geri al, ipucuna yeniden bas: aynı hedef, hak geri gelmiyor ve yeniden düşmüyor.
- [ ] Son hakla açılan panelde "Rakamı yaz" çalışıyor; hak 0 olunca ipucu düğmesi soluk ve basılmıyor.
- [ ] Panel açıkken uygulamayı kapatıp aç: hak geri gelmemiş; aynı ipucu açılınca yeniden düşmüyor.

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
- [ ] Web: oyun ekranında klavyeden L kilidi açıp kapatıyor; Ctrl+L gibi kısayollar etkilenmiyor.

## Otomatik bitirme

- [ ] Ayarlar → Yardımlar'da "Otomatik bitir" var ve açık.
- [ ] Bir oyunda 10 boş hücre kalana kadar çöz, süreye bak, bir hücre daha doldur: süre o anda
      duruyor, "Son hücreler dolduruluyor…" görünüyor, kalan hücreler satır satır (yukarıdan
      aşağı, soldan sağa) pop animasyonuyla doluyor; ardından kazanma dalgası ve sonuç sayfası.
- [ ] Sonuç sayfasındaki süre, dolum başladığı andaki süre; hata ve ipucu sayısı değişmemiş.
      İstatistiklerde oyun kazanılmış, en iyi süre işlenmiş.
- [ ] Dolum sırasında tahtaya, tuşlara ve araç çubuğuna dokunmak hiçbir şey yapmıyor; titreşim
      hücre başına değil, yalnızca sonda (kazanma) geliyor.
- [ ] 9 boş kaldığında tahtada bir yanlış rakam varsa dolum başlamıyor; yanlışı silince (veya geri
      alınca) başlıyor. "Hataları göster" kapalıyken de aynı.
- [ ] Ayar kapalıyken son hücreler elle doldurulmak zorunda.
- [ ] Sistemde "hareketi azalt" açık: kalan hücreler animasyonsuz, anında doluyor.
- [ ] Günlük bulmaca, haftalık turnuva ve bir düello bağlantısında da aynı şekilde çalışıyor;
      günlük seri, haftalık en iyi sonuç ve düello karşılaştırması normal işleniyor.
- [ ] Sonuç sayfasındaki analiz grafiği sona kadar çıkıyor; İstatistikler → Teknikler'deki
      hücre sayıları otomatik dolan hücreleri saymıyor.
- [ ] TalkBack/VoiceOver: "Son hücreler dolduruluyor…" ve ardından "Tebrikler, bulmaca çözüldü."
