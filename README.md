# Kolay Nota

Sen çaldıkça ilerleyen piyano nota uygulaması. Tablette tarayıcıdan çalışır, kurulum gerekmez.

- **Akan nota:** gerçek nota yazısı (kiriş, sus, donanım), nota adları, parmak numaraları, "elini kaydır" işaretleri.
- **Hangi Do:** Do'lar numaralı (Do 4 = Orta Do); ayarlardan her notada gösterilebilir ya da kapatılabilir.
- **Ritim:** tek tuşla altı ders; zamanında basma ve notayı yeterince tutma ölçülür.
- **Bugünün planı:** uzun şarkıyı günlük parçalara böler, zorlanılan adımı ertesi gün tekrar ettirir.
- **Karıştırılan notalar:** hangi notalarda takıldığını hatırlar, "Nota bul" onları daha sık sorar.
- **Kendini dinle:** çalışın bellekte kaydedilir, aslıyla karşılaştırılır; tabletten çıkmaz.
- **Özgün beste:** `js/beste.js` içindeki "Sessiz Fırtına" üç seviyede ayrı ayrı yazılmıştır; dinlerken gürlük ve pedal da çalınır.
- **Pedal:** sıfırdan pedal dersi, üç alıştırma ve bütün şarkılarda mor pedal çizgisi (bas / yenile / kaldır). Dosyada pedal yazılıysa o kullanılır, yoksa `js/pedal.js` notalara bakıp bulur.
- **Klavyenin tınısı:** tek nota çalarken her tuşun sesi öğrenilir; oktav gibi iç içe tınlayan notalarda ikinci tuşa gerçekten basılıp basılmadığı böyle anlaşılır.
- **İnternetsiz:** bir kez açıldıktan sonra internet yokken de çalışır (`sw.js`); yeni sürüm çıkınca kendini yeniler.
- **Ekran rengi:** koyu (varsayılan), krem ya da beyaz; ayarlardan seçilir.
- **Isınma ve Nota bul:** beş parmak, Do majör gamı, ilk akorlar ve nota okuma oyunu; hata yapılan ölçüler için "Zorlandığın yeri çalış".
- **Adım adım:** her şarkı küçük bölümlere ayrılır; bölümde sağ el → sol el → iki el, sonunda tamamı. Yıldızlar kaydedilir.
- **Üç çalışma biçimi:** Dinle, Beni bekle (doğru nota basılana kadar durur), Tempoda (zaman akar, erken/geç söyler).
- **Üç seviye:** Kolay, Orta, Orijinal.
- **Dinleme:** mikrofon ("Klavyemi tanıt" ile kendi piyanona göre ayarlanır), USB MIDI kablosu ya da ekrandaki tuşlar.
- **Kendi şarkıların:** MIDI (`.mid`) ve MusicXML (`.mxl`, `.musicxml`). Dosyalar sadece cihazda saklanır.

Yerelde açmak için:

```bash
python3 -m http.server 8000
```

## Dosyalar

| Dosya | Görev |
|---|---|
| `js/model.js` | MusicXML / MXL / MIDI okuyucular, tekrarlar |
| `js/songs.js` | Telifsiz başlangıç şarkıları |
| `js/simplify.js`, `js/fingering.js`, `js/hands.js`, `js/analysis.js` | Sadeleştirme, parmaklar, el yerleşimi, zor yerler |
| `js/ear.js` | Sesten nota tanıma |
| `js/follow.js` | Duyulanı şarkıyla eşleştirme |
| `js/mic.js`, `js/calib.js` | Mikrofon, "Klavyemi tanıt" |
| `js/lesson.js` | Ders motoru: bekleme, tempo, yıldız, adımlar |
| `js/stage.js`, `js/keys.js` | Akan nota, klavye |
| `js/audio.js` | Piyano sesi, çalıcı |
| `js/app.js` | Ekranlar ve akış |

## Kaynaklar

- Piyano sesleri: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) (npm `tonejs-instrument-piano-mp3`, MIT), kısaltılmış örnekler.
- Nota yazı tipi: Bravura'nın (Steinberg, SIL OFL 1.1) küçültülmüş ve adı değiştirilmiş hali, `font/LICENSE-OFL.txt`.
- JSZip 3.10.1 (MIT), `lib/`.
