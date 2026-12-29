# Kolay Nota

Sen çaldıkça ilerleyen piyano nota uygulaması. Tablette tarayıcıdan çalışır, kurulum gerekmez.

- **Kurs:** hiç bilmeyen için 11 ünite, 52 kısa ders; günlük ısınma, bilen için sınavla atlama ([nasıl kuruldu](docs/ogretim.md)).
- **Akan nota:** gerçek nota yazısı (kiriş, sus, donanım), nota adları, parmak numaraları, "elini kaydır" işaretleri.
- **Şarkıyı çal:** alıştırmasız, baştan sona çalma yeri. Hız %30–%150, çalarken de değişir; durdur, ölçüye git, tek el ya da iki el seç.
- **Parmak yerleri:** ekrandaki klavyede iki elin yeri, beş parmağın bekleyeceği tuşlar, basılacak ve basılı tutulacak tuşlar ayrı ayrı görünür.
- **Hangi Do:** Do'lar numaralı (Do 4 = Orta Do); ayarlardan her notada gösterilebilir ya da kapatılabilir.
- **Ritim:** tek tuşla altı ders; zamanında basma ve notayı yeterince tutma ölçülür.
- **Bugünün planı:** uzun şarkıyı günlük parçalara böler, zorlanılan adımı ertesi gün tekrar ettirir.
- **Karıştırılan notalar:** hangi notalarda takıldığını hatırlar, "Nota bul" onları daha sık sorar.
- **Kendini dinle:** çalışın bellekte kaydedilir, aslıyla karşılaştırılır; tabletten çıkmaz.
- **Özgün besteler:** "Sessiz Fırtına" (`js/beste.js`), "Yok Bir Şey" (`js/beste2.js`), "Tavana Bakarken" ve "Sanrı" (`js/beste3.js`). Hepsi üç seviyede ayrı ayrı yazılmıştır; dinlerken gürlük ve pedal da çalınır.
- **Gerçek eserler:** Bach'tan Satie'ye 48 telifsiz parça (`js/eserler.js`), kolaydan zora.
- **Zorluk:** her şarkının 0-10 zorluğu ölçülür; bitirdiklerine göre sıradaki şarkıyı önerir, çok zor olanı söyler ([nasıl ayarlandı](docs/analiz.md)).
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
- **Müzik kulağı:** 11 oyun (ana ses, basamaklar, akorlar, aralıklar, ritim, farkı bulma, duyduğunu çalma…), üç dört seviye.
- **Teknik:** gam, arpej, akor ve eşlik alıştırmaları; her seferinde yeni parça yazan "İlk bakışta çal".
- **Bilgi ve yol haritası:** 15 kısa ders, günün karışık çalışması, dört basamak.

Yerelde açmak için:

```bash
python3 -m http.server 8000
```

## Dosyalar

| Dosya | Görev |
|---|---|
| `js/model.js` | MusicXML / MXL / MIDI okuyucular, tekrarlar |
| `js/songs.js` | Telifsiz başlangıç şarkıları |
| `js/eserler.js` | Gerçek eserler ve kaynakları |
| `js/simplify.js`, `js/fingering.js`, `js/hands.js`, `js/analysis.js` | Sadeleştirme, parmaklar, el yerleşimi, zor yerler |
| `js/ear.js` | Sesten nota tanıma |
| `js/follow.js` | Duyulanı şarkıyla eşleştirme |
| `js/mic.js`, `js/calib.js` | Mikrofon, "Klavyemi tanıt" |
| `js/lesson.js` | Ders motoru: bekleme, tempo, yıldız, adımlar |
| `js/stage.js`, `js/keys.js` | Akan nota, klavye |
| `js/teknik.js`, `js/kulak.js`, `js/bilgi.js` | Teknik ve deşifre, kulak oyunları, müzik bilgisi dersleri |
| `js/audio.js` | Piyano sesi, çalıcı |
| `js/kurs.js`, `js/ders.js` | Kursun içeriği ve ders oynatıcısı |
| `js/app.js` | Ekranlar ve akış |

## Kaynaklar

- Piyano sesleri: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) (npm `tonejs-instrument-piano-mp3`, MIT), kısaltılmış örnekler.
- Nota yazı tipi: Bravura'nın (Steinberg, SIL OFL 1.1) küçültülmüş ve adı değiştirilmiş hali, `font/LICENSE-OFL.txt`.
- Gerçek eserler ve analiz: [Mutopia Projesi](https://github.com/MutopiaProject/MutopiaProject). 35 parça CC0; Philippe Hézaine, Knute Snortum ve Alejandro Sierra'nın yazdıkları CC BY-SA 4.0, Stewart Holmes'unki CC BY-SA 2.5. Her kaydın yanında dosyası, yazanı ve lisansı durur; uyarlamalar da aynı lisanslıdır.
- JSZip 3.10.1 (MIT), `lib/`.
- Kulak, teknik ve bilgi bölümlerinin sırası, yöntemi ve parmak numaraları şu kaynaklara dayanır; metinler ve sorular bu uygulama için yeniden yazıldı:
  - [Foundations of Aural Skills](https://uen.pressbooks.pub/auralskills/) (T. Chenette, CC BY-SA 4.0)
  - [An Introduction to Ear Training](https://openbooks.macewan.ca/introtoeartraining/) (D. Hart, MacEwan, CC BY-NC 4.0)
  - [Integrated Aural Skills](https://intmus.github.io/) (M. Wilson, CC BY-NC-SA)
  - [Open Music Theory](https://viva.pressbooks.pub/openmusictheory/) (CC BY-SA 4.0)
  - [Piano Basics](https://openbooks.library.baylor.edu/pianobasics/) (M. Clark, Baylor, CC BY-NC-SA 4.0)
  - [ABRSM](https://www.abrsm.org/) Piano 2025–26 sınav programı (yalnız konu sırası; ABRSM ile bağlantısı yoktur)
