# Gerçek piyano eserlerinin analizi

Uygulamadaki zorluk ölçüsü, parmak hesabı ve "İlk bakışta çal" kalıpları bu incelemeye dayanır. Yeniden ayar gerekirse buradan devam edilir.

## Kaynak

[Mutopia Projesi](https://github.com/MutopiaProject/MutopiaProject) deposundaki telifsiz tek piyano / klavye notaları: 712 LilyPond dosyası.
LilyPond 2.25.12 ile okundu (`araclar/log.ily`: her notanın yeri, süresi, porteyi ve parmağı yazdırır; `araclar/cevir.py`: bunu parçaya çevirir).

- Okunan: 723 parça ya da bölüm, 662 068 nota. Okunamayan 41 kayıt var: bozuk ya da çok eski yazım, iki porteden farklı düzen.
- Tekrarlar bir kez okunur, birinci dolap atılır, süs notaları sayılmaz.
- Tonlar: donanımsız 158, bir diyez 147, bir bemol 90, iki bemol 80. Ölçüler: 3/4 212, 4/4 206, 2/4 98, 6/8 63, 2/2 52, 3/8 37.
- Bütün parçaların ölçülen zorluğu: `eser-zorluk.csv`.

## Zorluk ölçüsü (`NO.grade`, `js/analysis.js`)

0-10. Seviyesi bilinen 68 parça ile, ağırlıkları eksi olamayan ridge regresyonla ayarlandı.
12 parçanın seviyesi ABRSM Piano 2025-26 listesinde görüldü; ötekiler genel kabul gören yaklaşık değerlerdir. Uygulamanın en kolay şarkıları 0-1 kabul edildi.

- Birini dışarıda bırakarak denendiğinde ortalama hata 0,68 basamak; %76'sı en çok bir basamak şaşar.
- İşe yarayanlar: saniyedeki basış sayısı, akor kalabalığı, bir ses tutulurken ötekinin yürümesi, siyah tuş oranı, el yeri değişimi, süre çeşidi, uzunluk, ses genişliği.
- İşe yaramayanlar (ağırlığı 0 çıktı, atıldı): en büyük sıçrama, üçleme oranı, donanımdaki işaret sayısı, ellerin ayrı zamanda basması.
- Zayıf yanı: hız dosyada yazmıyorsa sonuç kayar. Yavaş ama yorum isteyen eserleri (Träumerei) olduğundan kolay, düz akorlu küçük parçaları (Clementi Op. 36 No. 1) olduğundan zor görür.
- `js/eserler.js` içindeki `g`: bilinen seviye varsa o, yoksa bu ölçü.

## Parmaklar (`js/fingering.js`)

12'den çok yazılı parmağı olan 80 kadar parçadaki 8 binden fazla parmak numarası ile karşılaştırıldı (her parça en çok 80 numara ağırlığında).

- Eski hesap: %52,6 aynı. Dört parçaya bölünüp hiç görmediği parçalarda denenen ayar dördünde de iyileşti: ortalama %52,2 → %55,1.
- Yazılı gam ve arpej parmaklarına uyum %82 → %85.
- Yeni kural: basılı tutulan parmak başka tuşa gidemez.
- Yalnız yayıncıya uyan ayar %59,7'ye çıkıyordu ama başlangıç şarkılarında el yerini daha çok değiştiriyordu; aynı notada aynı parmak kuralları bu yüzden eski sertliğinde bırakıldı.
- v38: Kolay, Orta ve başlangıç şarkılarında ayrı ayar (`K1`): el yerinde kalsın, tekrar eden ezgide parmak değişmesin. Aynı ezgiye farklı parmak yazma %7,2 → %4,1 (Kolay). Uygulamadaki 73 parçanın basılı parmaklarıyla uyum %76,4 → %77,1.
- Yayıncılar da birbirinden farklı yazar; %100 beklenmez. Basılı notada parmak varsa uygulama onu kullanır.

## Ezgi ve ritim (155 kolay-orta parça)

Sağ elde sonraki nota: yan yana %55, üçlü %18, aynı nota %9, dörtlü %7, beşli %4. Sol elde: yan yana %32, üçlü %21, dörtlü %12, beşli %11, aynı %11, oktav %7.
Büyük atlamadan sonra ezgi üçte iki ters yöne döner.

En sık ritimler (sağ el, dörtlük = 1):

- 4/4: sekiz sekizlik %19, `1 1 1 1` %12, `2 2` %9, `1 1 2` %4, `1 .5 .5 1 .5 .5` %3
- 3/4: `1 1 1` %15, altı sekizlik %12, `3` %7, `2 1` %7, `1 .5 .5 .5 .5` %6
- 2/4: dört sekizlik %14, `1 1` %8, `.5 .5 1` %7
- 6/8: altı sekizlik %25, `1 .5 1 .5` %10

Sol elde 3/4'lük ölçülerin %39'u `1 1 1`, 4/4'lüklerin %17'si düz sekizliktir.
