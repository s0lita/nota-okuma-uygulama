# Kolay Nota 🎹

Karmaşık piyano notalarını **sade ve okunabilir** hale getiren, adım adım çalmayı öğreten bir web uygulaması.

## Neler yapıyor?

- **Nota yükle:** MusicXML (`.musicxml`, `.mxl`, `.xml`) veya MIDI (`.mid`) dosyası.
- **Sadeleştir:** 3 seviye
  - **Kolay:** sağ el sadece melodi (dörtlük ritim), sol el her yarım ölçüde tek bas notası
  - **Orta:** sağ el melodi (sekizlik ritim), sol el her vuruşta bas notası
  - **Orijinal:** dosyadaki tüm notalar
- **Okumayı kolaylaştırır:** her notanın adı (Do Re Mi ya da C D E), otomatik **parmak numaraları**, her siyah tuşta ♯/♭ işareti.
- **El el çalışma:** Sağ el / Sol el / İki el. Diğer el istenirse kısık sesle arkada çalar.
- **Bekleme modu:** doğru tuşa basana kadar nota ilerlemez (ekrandaki klavye, bilgisayar klavyesi ya da USB MIDI klavye ile).
- **Zor yerleri bulur:** zor ölçüleri kırmızı/sarı işaretler, her biri için neden zor olduğunu ve nasıl çalışılacağını anlatır.
- **Çalışma planı:** sağ el → sol el → zor bölümler → iki el → tam tempo → bir sonraki seviye. Biten adımları işaretleyebilirsin.
- Hız ayarı, metronom, seçili ölçüleri döngüde tekrar çalma.

## Nasıl açılır?

Kurulum gerekmez. Bir web sunucusuyla açman yeterli:

```bash
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresine git. İnternet bağlantısı varsa `.mxl` dosyaları da açılır (JSZip CDN'den yüklenir).

## Nota dosyası nereden bulunur?

musescore.com'da şarkıyı ara → İndir → **MusicXML** ya da **MIDI** seç. PDF doğrudan okunamaz; MuseScore programında PDF'i içe aktarıp MusicXML olarak dışa aktarabilirsin.

## Dosyalar

| Dosya | Görev |
|---|---|
| `js/model.js` | MusicXML / MXL / MIDI okuyucular, tekrar işaretleri |
| `js/songs.js` | Telifsiz başlangıç şarkıları |
| `js/mic.js` | Mikrofonla nota tanıma |
| `js/simplify.js` | Sadeleştirme seviyeleri |
| `js/fingering.js` | Parmak numarası önerisi |
| `js/analysis.js` | Zorluk analizi, ipuçları, çalışma planı |
| `js/render.js` | Notanın SVG olarak çizimi |
| `js/audio.js` | Piyano sesi, metronom, çalıcı |
| `js/keyboard.js` | Ekrandaki piyano klavyesi |
| `js/app.js` | Arayüz ve uygulama mantığı |

## Ses

Piyano sesleri gerçek bir piyanodan kaydedilmiş örneklerdir (`audio/piano/`).
Kaynak: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) projesinin piyano örnekleri
(npm paketi `tonejs-instrument-piano-mp3`, MIT lisanslı). Dosya boyutunu küçültmek için her 3 yarım seste bir
örnek alındı, mono ve 4,5 saniyeye kısaltıldı; aradaki notalar en yakın örneğin hızı değiştirilerek çalınır.
