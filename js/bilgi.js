/* Müzik bilgisi: kısa dersler, her birinin sonunda küçük sorular. Metinler bu uygulama için yazıldı.
   Konu sırası ve içerik kaynakları: Open Music Theory (CC BY-SA 4.0), An Introduction to Ear Training (D. Hart, MacEwan, CC BY-NC 4.0),
   Foundations of Aural Skills (T. Chenette, CC BY-SA 4.0), Piano Basics (M. Clark, Baylor, CC BY-NC-SA 4.0), ABRSM Piano 2025-26. */
(function (NO) {
  'use strict';

  /* ---------- küçük nota resimleri ---------- */
  const CH = { whole: '\uE0A2', half: '\uE0A3', black: '\uE0A4', R: '\uE050', L: '\uE062', sharp: '\uE262', flat: '\uE260', nat: '\uE261' };
  const RST = { 4: '\uE4E3', 2: '\uE4E4', 1: '\uE4E5', 0.5: '\uE4E6' };
  const g = 9;
  const mu = (c, x, y, cls) => `<text x="${x}" y="${y}" class="mu ${cls || ''}">${c}</text>`;
  const ln = (a, b, c, d, w) => `<path d="M${a} ${b}L${c} ${d}" style="stroke-width:${w || 1}"/>`;
  function pitch(t) { const m = /^([A-G])([#b]?)(\d)$/.exec(t); return { d: 'CDEFGAB'.indexOf(m[1]) + 7 * m[3], a: m[2], midi: NO.stepToMidi(m[1], m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0, +m[3]) }; }
  const head = (d) => (d >= 4 ? 'whole' : d >= 2 ? 'half' : 'black');
  /* bir porte: "C4:1 E4+G4:2 r:1" altına yazılar: etiketler dizisi */
  NO.porte = function (hand, text, labels) {
    const top = hand === 'L' ? 26 : 38, bot = top - 8, tk = text.split(' '), ds = tk.filter((t) => t[0] !== 'r').flatMap((t) => t.split(':')[0].split('+').map((n) => pitch(n).d));
    const Y0 = 14 + Math.max(0, (Math.max(...ds) - top) / 2) * g + 26, y = (d) => Y0 + ((top - d) * g) / 2, P = labels ? Math.max(46, Math.max(...labels.map((x) => x.length)) * 7.4) : 46, W = 58 + tk.length * P, low = Math.max(4 * g, (top - Math.min(...ds)) * g / 2) + 26, H = Y0 + low + (labels ? 24 : 6);
    let s = '';
    for (let k = 0; k < 5; k++) s += ln(4, Y0 + k * g, W - 4, Y0 + k * g);
    s += mu(CH[hand], 8, hand === 'L' ? Y0 + g : Y0 + 3 * g);
    tk.forEach((t, i) => {
      const [n, q] = t.split(':'), d = +q || 1, x = 50 + P / 2 + i * P;
      if (n === 'r') s += mu(RST[d] || RST[1], x, Y0 + (d === 4 ? 1 : 2) * g); else {
        const ps = n.split('+').map(pitch), hi = Math.max(...ps.map((p) => p.d)), lo = Math.min(...ps.map((p) => p.d)), up = hi + lo < top + bot;
        for (const p of ps) {
          for (let e = bot - 2; e >= p.d; e -= 2) s += ln(x - 5, y(e), x + 16, y(e)); for (let e = top + 2; e <= p.d; e += 2) s += ln(x - 5, y(e), x + 16, y(e));
          s += mu(CH[head(d)], x, y(p.d)); if (p.a) s += mu(p.a === '#' ? CH.sharp : CH.flat, x - 13, y(p.d));
          if (d === 1.5 || d === 3) s += `<circle cx="${x + 16}" cy="${y(p.d) - (p.d % 2 ? 0 : g / 2)}" r="2"/>`;
        }
        if (d < 4) { const sx = up ? x + 10.2 : x + 0.6, a = up ? y(lo) : y(hi), b = up ? y(hi) - 3.4 * g : y(lo) + 3.4 * g; s += ln(sx, a, sx, b, 1.4); if (d <= 0.5) s += mu(up ? '\uE240' : '\uE241', sx - 0.6, b); }
      }
      if (labels && labels[i]) s += `<text x="${x + 5}" y="${H - 5}" class="lb">${labels[i]}</text>`;
    });
    return `<svg class="porte" viewBox="0 0 ${W} ${H}" style="max-width:${W * 1.5}px" role="img" aria-label="Nota örneği">${s}</svg>`;
  };
  /* tek çizgide ritim: [1, 0.5, 0.5, 2, -1] (eksi: sus). Bir vuruştaki sekizlikler kirişle bağlanır */
  NO.ritimSvg = function (vals) {
    const X = (t) => 16 + t * 42, W = X(vals.reduce((a, b) => a + Math.abs(b), 0)) + 6; let s = '', t = 0;
    vals.forEach((v, i) => {
      const d = Math.abs(v), x = X(t);
      if (v < 0) s += mu(RST[d] || RST[1], x, 46); else {
        s += mu(CH[head(d)], x, 46); if (d === 1.5 || d === 3) s += `<circle cx="${x + 16}" cy="42" r="2.2"/>`;
        if (d < 4) s += ln(x + 10.2, 46, x + 10.2, 14, 1.5);
        if (d === 0.5) {
          const first = t % 1 === 0 && vals[i + 1] === 0.5, second = t % 1 !== 0 && vals[i - 1] === 0.5;
          if (first) s += ln(x + 9.5, 16, X(t + 0.5) + 10.9, 16, 5); else if (!second) s += mu('\uE240', x + 9.6, 14);
        }
      }
      t += d;
    });
    return `<svg class="porte rt" viewBox="0 0 ${W} 60" style="max-width:${W * 1.25}px" role="img" aria-label="Ritim">${ln(4, 46, W - 4, 46)}${s}</svg>`;
  };
  const kb = (list) => NO.Hands.miniKeyboard(new Map(list.map(([m, t]) => [m, { hand: 'R', finger: t, plays: true }])), { nameStyle: 'solfege', label: 'Klavye' });
  /* örnek çal: "C4:1 E4+G4:2" */
  NO.parsePlay = function (text) {
    let t = 0; const ev = [];
    for (const k of text.split(' ')) { const [n, d, v] = k.split(':'); if (n !== 'r') n.split('+').forEach((x) => ev.push({ midi: pitch(x).midi, start: t, dur: +d, vel: v ? +v : 0.9 })); t += +d; }
    return { events: ev, end: t };
  };
  const hear = (t, notes) => `<button class="btn line" type="button" data-n="${notes}" data-t="▶ ${t}">▶ ${t}</button>`;
  const row = (...a) => `<div class="row mid wrap">${a.join('')}</div>`;

  /* pages: [başlık, html üreten işlev]; quiz: [soru, [şıklar], doğrunun sırası, açıklama] */
  NO.BILGI = [
    { id: 'kulak', t: 'Müzik kulağı nedir?', s: 'Doğuştan mı gelir, sonradan mı? İki çeşidi var.', p: [
      ['Duyduğunu tanımak', () => '<p><b>Müzik kulağı</b>, duyduğun sesin ne olduğunu anlamaktır: ince mi kalın mı, şarkı bitti mi yoksa devam mı edecek, akor neşeli mi hüzünlü mü.</p><p>İki çeşidi vardır:</p><ul class="pl"><li><b>Mutlak kulak:</b> hiçbir şey dinlemeden “bu Fa” diyebilmek. Çok az kişide olur; araştırmaların çoğuna göre çocukluktan sonra pek öğrenilmez.</li><li><b>Bağıl kulak:</b> sesleri <b>birbirine göre</b> tanımak. Bunu <b>herkes, her yaşta öğrenebilir</b> ve müzisyenlerin asıl kullandığı budur.</li></ul>'],
      ['Ev sesi', () => '<p>Her şarkının bir <b>ev sesi</b> (ana ses) vardır. Şarkı ondan uzaklaşır, gerilir, sonunda eve döner ve rahatlar.</p>' + row(hear('Evde bitti', 'C4:.5 D4:.5 E4:.5 F4:.5 D4:.5 B3:.5 C4:1.5'), hear('Yolda kaldı', 'C4:.5 D4:.5 E4:.5 F4:.5 E4:.5 C4:.5 B3:1.5')) + '<p>İkincisinde “ee, sonra?” hissi geldi, değil mi? İşte o his kulağının çalıştığını gösterir. Kulak bölümündeki oyunlar bu hisle başlar.</p>'],
      ['Nasıl gelişir?', () => '<ul class="pl"><li>Az ama <b>her gün</b>: birkaç dakika yeter.</li><li>Cevap vermeden önce sesi <b>içinden ya da sesli söyle</b>. Sesin güzel olması gerekmez.</li><li>Duyduğunu <b>piyanoda bul</b>: Yankı oyunu tam bunun için.</li></ul>'],
    ], q: [['Hangisini herkes sonradan öğrenebilir?', ['Mutlak kulak', 'Bağıl kulak', 'Hiçbiri'], 1, 'Bağıl kulak: sesleri birbirine göre tanımak.'], ['“Ev sesi” ne demek?', ['En ince ses', 'Şarkının dönüp rahatladığı ana ses', 'Evde çalınan ses'], 1, 'Müzik ondan uzaklaşır ve sonunda ona döner.']] },
    { id: 'klavye', t: 'Klavyenin haritası', s: 'Yarım ses, tam ses, oktav ve siyah tuşlar.', p: [
      ['Yedi ad, hep aynı sıra', () => '<p>Beyaz tuşlar: Do Re Mi Fa Sol La Si, sonra yine Do. Aynı adlı en yakın iki tuşun arasına <b>oktav</b> denir.</p>' + kb([[60, '1'], [62, '2'], [64, '3'], [65, '4'], [67, '5'], [69, '6'], [71, '7'], [72, '8']]) + '<p>Yolunu <b>siyah tuşlar</b> gösterir: ikili grubun hemen solu <b>Do</b>, üçlü grubun hemen solu <b>Fa</b>.</p>'],
      ['Yarım ses, tam ses', () => '<p><b>Yarım ses:</b> bir tuştan hemen yanındakine (siyahlar da sayılır). <b>Tam ses:</b> iki yarım ses.</p>' + row(hear('Yarım: Mi–Fa', 'E4:1 F4:1.5'), hear('Tam: Do–Re', 'C4:1 D4:1.5')) + '<p>Mi–Fa ve Si–Do arasında siyah tuş yoktur: ikisi de yarım sestir.</p>'],
    ], q: [['Mi ile Fa arası?', ['Yarım ses', 'Tam ses'], 0, 'Aralarında siyah tuş yok, yan yanalar.'], ['İkili siyah grubun hemen solundaki beyaz tuş?', ['Fa', 'Do', 'Sol'], 1, 'Do hep ikili grubun solunda, Fa üçlü grubun solunda.'], ['Do’dan bir sonraki Do’ya?', ['Oktav', 'Tam ses', 'Akor'], 0, 'Aynı adlı en yakın iki ses: oktav.']] },
    { id: 'porte', t: 'Porte ve anahtarlar', s: 'Beş çizgi, iki anahtar, Orta Do ortada.', p: [
      ['Beş çizgi, dört aralık', () => '<p>Nota yükseldikçe ses inceleşir. Çizgi ve aralıklar sırayla gider; hiç atlama yoktur.</p>' + NO.porte('R', 'E4:1 F4:1 G4:1 A4:1 B4:1 C5:1', ['Mi', 'Fa', 'Sol', 'La', 'Si', 'Do']) + '<p><b>Sol anahtarı</b>nın kıvrımı ikinci çizgiyi sarar: o çizgi Sol’dür. Genelde sağ el bunu okur.</p>'],
      ['Fa anahtarı', () => '<p><b>Fa anahtarı</b>nın iki noktası dördüncü çizgiyi arasına alır: o çizgi Fa’dır. Genelde sol el bunu okur.</p>' + NO.porte('L', 'G2:1 B2:1 D3:1 F3:1 A3:1', ['Sol', 'Si', 'Re', 'Fa', 'La']) + '<p>Orta Do ikisinin tam arasındadır: sol anahtarının bir ek çizgi altı, fa anahtarının bir ek çizgi üstü.</p>'],
      ['Hızlı okumanın yolu', () => '<p>Her notayı baştan sayma. Üç <b>durak</b> ezberle: Orta Do, Sol anahtarının Sol’ü, Fa anahtarının Fa’sı. Ötekileri bunlara göre bul: <b>çizgiden aralığa bir adım</b>, çizgiden çizgiye bir atlama.</p>'],
    ], q: [['Sol anahtarında ikinci çizgi hangi nota?', ['Mi', 'Sol', 'Si'], 1, 'Anahtarın kıvrımı o çizgiyi sarar.'], ['Nota porte üzerinde yükselirse ses?', ['İnceleşir', 'Kalınlaşır', 'Uzar'], 0, 'Yukarı = ince = klavyede sağ.'], ['Bir çizgiden hemen üstteki çizgiye giden nota kaç tuş atlar?', ['Yan tuş', 'Bir beyaz tuş atlar', 'Bir oktav'], 1, 'Aradaki aralığın notası atlanır: örneğin Mi–Sol.']] },
    { id: 'sure', t: 'Nota süreleri ve suslar', s: 'Birlik, ikilik, dörtlük, sekizlik, nokta.', p: [
      ['Şekil süreyi gösterir', () => NO.porte('R', 'B4:4 B4:2 B4:1 B4:0.5', ['4 vuruş', '2', '1', 'yarım']) + '<p>Birlik 4, ikilik 2, dörtlük 1, sekizlik yarım vuruş (dörtlük bir vuruş sayılınca). Her biri bir öncekinin yarısıdır.</p>' + row(hear('Sırayla dinle', 'B4:2.4 B4:1.2 B4:1.2 B4:.6 B4:.6 B4:.6 B4:.6 B4:.3 B4:.3 B4:.3 B4:.3 B4:.3 B4:.3 B4:.3 B4:.3'))],
      ['Nokta ve sus', () => NO.porte('R', 'B4:3 B4:1.5 r:1 r:2', ['3 vuruş', 'bir buçuk', 'sus: 1', 'sus: 2']) + '<p><b>Nokta</b>, notaya kendi yarısı kadar süre ekler: 2 + 1 = 3. <b>Sus</b>, o süre boyunca sessizlik demektir; sayarak bekle, sessizlik de müziğin parçasıdır.</p>'],
    ], q: [['Noktalı ikilik kaç vuruş?', ['2', '2,5', '3'], 2, '2 + yarısı (1) = 3.'], ['Bir ikilik kaç sekizlik eder?', ['2', '4', '8'], 1, 'İki vuruş, her vuruşta iki sekizlik.'], ['Sus gelince ne yaparsın?', ['Hemen sonraki notaya geçerim', 'Sayarak beklerim', 'Notayı uzatırım'], 1, 'Vuruş durmaz, yalnız ses durur.']] },
    { id: 'olcu', t: 'Ölçü ve vuruş', s: '4/4, 3/4 ve 6/8 ne demek?', p: [
      ['Kuvvetli ve hafif', () => '<p>Müziğin kalp atışına <b>vuruş</b> denir. Vuruşlar gruplanır, her grubun ilki daha kuvvetlidir. Her grup bir <b>ölçü</b>dür.</p>' + row(hear('Dörtlü: 1 2 3 4', 'C3:.5:1 E3+G3:.5:.45 E3+G3:.5:.6 E3+G3:.5:.45 C3:.5:1 E3+G3:.5:.45 E3+G3:.5:.6 E3+G3:.5:.45 C3+E3+G3:1.5:.9'), hear('Üçlü: 1 2 3', 'C3:.5:1 E3+G3:.5:.45 E3+G3:.5:.45 C3:.5:1 E3+G3:.5:.45 E3+G3:.5:.45 C3:.5:1 E3+G3:.5:.45 E3+G3:.5:.45 C3+E3+G3:1.5:.9'))],
      ['Baştaki iki sayı', () => '<ul class="pl"><li><b>Üstteki</b>: ölçüde kaç tane.</li><li><b>Alttaki</b>: ne sayılıyor. 4 dörtlük, 8 sekizlik demek.</li></ul><p><b>3/4</b>: ölçüde üç dörtlük, vals gibi. <b>6/8</b>: altı sekizlik; ama iki büyük vuruş gibi hissedilir: <b>1</b>-2-3 <b>4</b>-5-6.</p>' + row(hear('6/8', 'C4:.25:1 E4:.25:.5 G4:.25:.5 C5:.25:.85 G4:.25:.5 E4:.25:.5 D4:.25:1 G4:.25:.5 B4:.25:.5 D5:.25:.85 B4:.25:.5 G4:.25:.5 C5:1:.9'))],
    ], q: [['Vals hangi ölçüdedir?', ['4/4', '3/4', '2/4'], 1, 'Um-pa-pa: üç vuruş.'], ['4/4’te üstteki 4 ne der?', ['Ölçüde dört vuruş var', 'Parça dört ölçü', 'Dördüncü parmak'], 0, 'Alttaki 4 ise sayılanın dörtlük olduğunu söyler.'], ['Ölçünün hangi vuruşu en kuvvetlidir?', ['İlk', 'Son', 'Hepsi aynı'], 0, 'Kulakla kaçlı olduğunu da bundan anlarsın.']] },
    { id: 'isaret', t: 'Diyez, bemol, donanım', s: 'Siyah tuşların adı ve baştaki işaretler.', p: [
      ['Yarım ses yana', () => '<ul class="pl"><li><b>Diyez ♯</b>: hemen sağdaki tuş (yarım ses ince)</li><li><b>Bemol ♭</b>: hemen soldaki tuş (yarım ses kalın)</li><li><b>Natürel ♮</b>: işareti kaldırır</li></ul>' + NO.porte('R', 'F4:1 F#4:1 B4:1 Bb4:1', ['Fa', 'Fa ♯', 'Si', 'Si ♭']) + '<p>Notanın önündeki işaret <b>o ölçünün sonuna kadar</b> geçerlidir.</p>'],
      ['Donanım', () => '<p>Anahtarın yanındaki işaretlere <b>donanım</b> denir. Oradaki diyez ya da bemol, <b>bütün parça boyunca</b> o adlı her notaya uygulanır.</p><p>Bir diyez (Fa♯): Sol majör ya da Mi minör. Bir bemol (Si♭): Fa majör ya da Re minör. Hiçbiri yoksa: Do majör ya da La minör.</p>'],
    ], q: [['Donanımda Fa♯ varsa?', ['Yalnız ilk Fa siyah tuş', 'Bütün Fa’lar siyah tuş', 'Fa çalınmaz'], 1, 'Natürel gelmedikçe parça boyunca.'], ['Si bemol hangi tuş?', ['Si’nin hemen sağı', 'Si’nin hemen solundaki siyah'], 1, 'Bemol yarım ses kalınlaştırır.'], ['Bir bemollü majör ton?', ['Fa majör', 'Sol majör', 'Do majör'], 0, 'Fa majörde Si bemoldür.']] },
    { id: 'major', t: 'Majör gam', s: 'Bir formül, on iki ton.', p: [
      ['Formül', () => '<p>Tam – Tam – <b>Yarım</b> – Tam – Tam – Tam – <b>Yarım</b>. Hangi tuştan başlarsan başla, bu adımlarla o tonun majör gamı çıkar.</p>' + row(hear('Do majör', 'C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 B4:.5 C5:1.2'), hear('Sol majör', 'G4:.5 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 F#5:.5 G5:1.2')) + '<p>Do’dan başlayınca formül hep beyaz tuşlara denk gelir. Sol’den başlayınca yedinci adım için Fa♯ gerekir.</p>'],
      ['Basamaklar', () => '<p>Gamın notalarına 1’den 7’ye <b>basamak</b> numarası verilir. 1 evdir. 7, eve yarım ses uzaktır ve oraya gitmek ister.</p>' + row(hear('7 bekliyor', 'C4+E4+G4:1 B4:1.5'), hear('7 eve döndü', 'C4+E4+G4:1 B4:.8 C5:1.4')) + '<p>Kulak bölümündeki “Kaçıncı ses?” oyunu tam bunu çalıştırır.</p>'],
    ], q: [['Majör gamda yarım sesler nerede?', ['1–2 ve 5–6', '3–4 ve 7–8', '2–3 ve 6–7'], 1, 'Do majörde Mi–Fa ve Si–Do.'], ['Sol majörde hangi siyah tuş var?', ['Fa♯', 'Si♭', 'Do♯'], 0, 'Yedinci adımın yarım ses olması için.'], ['Hangi basamak eve en çok dönmek ister?', ['3', '5', '7'], 2, 'Eve yarım ses uzaktadır.']] },
    { id: 'minor', t: 'Minör gam', s: 'Daha koyu renk: farkı üçüncü ses yapar.', p: [
      ['Üçüncü ses alçalır', () => '<p>Minörün koyu rengi en çok <b>3. basamaktan</b> gelir: majöre göre yarım ses kalındır.</p>' + row(hear('Do majör', 'C4:.5 D4:.5 E4:.5 F4:.5 G4:1 C4+E4+G4:1.5'), hear('Do minör', 'C4:.5 D4:.5 Eb4:.5 F4:.5 G4:1 C4+Eb4+G4:1.5'))],
      ['Doğal ve armonik', () => '<p><b>Doğal minör</b> donanımındaki seslerle çalınır. <b>Armonik minör</b>de 7. ses yarım ses inceltilir; böylece eve dönüş güçlenir.</p>' + row(hear('La doğal minör', 'A3:.45 B3:.45 C4:.45 D4:.45 E4:.45 F4:.45 G4:.45 A4:1.2'), hear('La armonik minör', 'A3:.45 B3:.45 C4:.45 D4:.45 E4:.45 F4:.45 G#4:.45 A4:1.2')) + '<p>Teknik bölümündeki minör gamlar armoniktir.</p><p>Aynı donanımı paylaşan majör ve minöre <b>ilgili tonlar</b> denir: minör, majörün 6. sesinden başlar (Do majör – La minör).</p>'],
    ], q: [['Majörle minörü en çok hangi ses ayırır?', ['3.', '4.', '5.'], 0, 'Minörde yarım ses kalındır.'], ['Armonik minörde inceltilen ses?', ['2.', '7.', '1.'], 1, 'Eve yarım ses yaklaşsın diye.'], ['Do majörün ilgili minörü?', ['Do minör', 'Mi minör', 'La minör'], 2, 'Do majörün 6. sesi La.']] },
    { id: 'aralik', t: 'Aralıklar', s: 'İki sesin arasındaki uzaklık.', p: [
      ['Nasıl sayılır?', () => '<p>Başladığın notayı da sayarak nota adlarını say: Do–Mi: Do, Re, Mi = <b>üçlü</b>. Do–Sol = <b>beşli</b>.</p>' + NO.porte('R', 'C4+D4:2 C4+E4:2 C4+F4:2 C4+G4:2 C4+C5:2', ['2’li', '3’lü', '4’lü', '5’li', '8’li']) + '<p>Portede: ikili yan yana, üçlü çizgiden çizgiye, beşli bir çizgi atlayarak. Böyle okursan notayı tek tek saymazsın.</p>'],
      ['Büyük, küçük, tam', () => '<p>Aynı sayının iki boyu olabilir: <b>büyük üçlü</b> 4 yarım ses (Do–Mi), <b>küçük üçlü</b> 3 yarım ses (Re–Fa). Dörtlü (5), beşli (7) ve sekizli (12) için <b>tam</b> denir.</p>' + row(hear('Büyük 3’lü', 'C4:.7 E4:.7 C4+E4:1.4'), hear('Küçük 3’lü', 'D4:.7 F4:.7 D4+F4:1.4'), hear('Tam 5’li', 'C4:.7 G4:.7 C4+G4:1.4')) + '<p>Küçük Yıldız’ın “Do Do Sol Sol” başlangıcı tam beşlidir.</p>'],
    ], q: [['Do–Fa kaçlıdır?', ['3’lü', '4’lü', '5’li'], 1, 'Do, Re, Mi, Fa: dört ad.'], ['Büyük üçlü kaç yarım ses?', ['3', '4', '5'], 1, 'Küçük üçlü 3, büyük üçlü 4.'], ['Çizgideki notadan bir sonraki çizgiye?', ['İkili', 'Üçlü', 'Dörtlü'], 1, 'Araya bir nota girer.']] },
    { id: 'akor', t: 'Akorlar', s: 'Majör, minör, eksik; çevrimler.', p: [
      ['Üst üste iki üçlü', () => '<p>Bir nota al, bir atla, bir daha al: <b>üç sesli akor</b> olur.</p>' + NO.porte('R', 'C4+E4+G4:2 D4+F4+A4:2 E4+G4+B4:2', ['Do majör', 'Re minör', 'Mi minör']) + '<ul class="pl"><li><b>Majör:</b> altta büyük, üstte küçük üçlü (4 + 3)</li><li><b>Minör:</b> altta küçük, üstte büyük üçlü (3 + 4)</li><li><b>Eksik:</b> iki küçük üçlü (3 + 3), gergin</li><li><b>Artık:</b> iki büyük üçlü (4 + 4), havada kalmış gibi</li></ul>' + row(hear('Majör', 'C4+E4+G4:1.6'), hear('Minör', 'C4+Eb4+G4:1.6'), hear('Eksik', 'C4+Eb4+Gb4:1.6'), hear('Artık', 'C4+E4+G#4:1.6'))],
      ['Çevrim', () => '<p>Aynı üç sesin sırası değişince akorun adı değişmez, yalnız <b>çevrimi</b> değişir.</p>' + NO.porte('R', 'C4+E4+G4:2 E4+G4+C5:2 G4+C5+E5:2', ['kök', '1. çevrim', '2. çevrim']) + '<p>Neden işe yarar? Elin sıçramaz: Do–Fa–Sol akorlarını en yakın çevrimlerle çalınca parmakların yalnız bir iki tuş kayar.</p>'],
    ], q: [['Do–Mi–Sol hangi akor?', ['Do majör', 'Do minör', 'Mi minör'], 0, '4 + 3 yarım ses: majör.'], ['Majörü minör yapmak için?', ['Ortadaki sesi yarım ses kalınlaştır', 'Üstteki sesi incelt'], 0, 'Mi yerine Mi bemol.'], ['Mi–Sol–Do hangi akor?', ['Mi minör', 'Do majör (çevrim)', 'Sol majör'], 1, 'Sesler aynı, sıra farklı.']] },
    { id: 'islev', t: 'I, IV, V: şarkının iskeleti', s: 'Ev, yol ve dönüş akorları.', p: [
      ['Üç ana akor', () => '<p>Gamın 1., 4. ve 5. seslerine kurulan akorlar, Romen rakamıyla <b>I, IV, V</b>. Do majörde: Do, Fa, Sol.</p><ul class="pl"><li><b>I:</b> ev, rahat</li><li><b>IV:</b> evden çıkış</li><li><b>V:</b> gerilim, eve dönmek ister</li></ul>' + row(hear('I – IV – V – I', 'C3+C4+E4+G4:1 F3+C4+F4+A4:1 G3+B3+D4+G4:1 C3+C4+E4+G4:1.8'))],
      ['Eve dönüş', () => '<p>V’ten I’e gidişe <b>tam kalış</b> denir: cümlenin noktası gibi. V’te durursa virgül gibidir: <b>yarım kalış</b>.</p>' + row(hear('Nokta: V – I', 'C3+C4+E4+G4:.8 G3+B3+D4+G4:.8 C3+C4+E4+G4:1.8'), hear('Virgül: V’te dur', 'C3+C4+E4+G4:.8 F3+C4+F4+A4:.8 G3+B3+D4+G4:1.8')) + '<p>Her tonda aynıdır: Sol majörde I–IV–V = Sol, Do, Re. Bir kalıp öğren, her tonda kullan.</p>'],
    ], q: [['Hangi akor eve dönmek ister?', ['I', 'IV', 'V'], 2, 'İçindeki 7. ses eve yarım ses uzaktır.'], ['Fa majörde I hangi akordur?', ['Do', 'Fa', 'Si bemol'], 1, 'I hep tonun kendi adıdır.'], ['V’te duran cümle neye benzer?', ['Nokta', 'Virgül'], 1, 'Devamı gelecek gibi: yarım kalış.']] },
    { id: 'anlatim', t: 'Anlatım işaretleri', s: 'p, f, legato, staccato: aynı notalar, başka duygu.', p: [
      ['Gürlük', () => '<ul class="pl"><li><b>pp</b> çok hafif · <b>p</b> hafif · <b>mp</b> orta hafif</li><li><b>mf</b> orta gür · <b>f</b> gür · <b>ff</b> çok gür</li><li><b>crescendo</b> (&lt;): giderek gürleş · <b>diminuendo</b> (&gt;): giderek hafifle</li></ul>' + row(hear('p', 'E4:.5:.3 G4:.5:.3 C5:1.2:.3'), hear('f', 'E4:.5:1.1 G4:.5:1.1 C5:1.2:1.1'), hear('crescendo', 'C4:.4:.25 D4:.4:.35 E4:.4:.45 F4:.4:.6 G4:.4:.75 A4:.4:.9 B4:.4:1 C5:1.2:1.1')) + '<p>Gürlük kolu vurarak değil, tuşa <b>daha hızlı</b> inerek çıkar.</p>'],
      ['Dokunuş ve hız', () => '<ul class="pl"><li><b>legato</b> (yay çizgisi): notalar birbirine bağlı</li><li><b>staccato</b> (notanın üstünde nokta): kısa ve kesik</li><li><b>Andante</b> yürür gibi · <b>Moderato</b> orta · <b>Allegro</b> hızlı</li><li><b>rit.</b> yavaşla · <b>a tempo</b> eski hıza dön</li></ul>' + row(hear('legato', 'C4:.45 D4:.45 E4:.45 F4:.45 G4:1.2'), hear('staccato', 'C4:.1 r:.35 D4:.1 r:.35 E4:.1 r:.35 F4:.1 r:.35 G4:.12'))],
    ], q: [['p ne demek?', ['Gür', 'Hafif', 'Pedal'], 1, 'piano: hafif.'], ['Notanın üstündeki nokta?', ['Kısa ve kesik', 'Süresini uzatır', 'Tekrar'], 0, 'Yanındaki nokta uzatır, üstündeki ya da altındaki nokta kısaltır.'], ['crescendo?', ['Hızlan', 'Giderek gürleş', 'Dur'], 1, 'Hız değil, gürlük artar.']] },
    { id: 'durus', t: 'Oturuş ve el', s: 'Ağrısız ve rahat çalmanın temeli.', p: [
      ['Otur', () => '<ul class="pl"><li>İki ayağın da <b>yere bassın</b>, sırtın dik ama gevşek.</li><li>Omuzların aşağıda, dirseklerin serbest.</li><li>Tuşların hepsine rahat uzanacak kadar uzak otur.</li></ul>'],
      ['Elin doğal kavsi', () => '<p>Kolunu yanına sal, elini gevşet: parmakların kendiliğinden kıvrılır. O şekli bozmadan tuşların üstüne koy. Avucunda <b>küçük bir top</b> varmış gibi.</p><ul class="pl"><li>Bilek düz ve yumuşak; ne çökük ne kalkık.</li><li>Başparmak tuşa yan ucuyla basar.</li><li>Basmayan parmaklar tuşların üstünde dinlenir, havaya kalkmaz.</li></ul><p class="tipbox"><b>Ağrı varsa dur.</b> Piyanoda “acı çekmeden olmaz” diye bir şey yoktur. Elini salla, dinlen; ağrı sürüyorsa ısrar etme.</p><p class="mut">Duruşunu mikrofonla göremem. Arada bir ayna karşısında ya da telefonla videoya çekerek bak; imkânın olursa birkaç ders bir öğretmene göstermek çok şey kazandırır.</p>'],
    ], q: [['Elin en iyi şekli?', ['Dümdüz gergin', 'Kolu salınca oluşan doğal kavis', 'Sıkı yumruk'], 1, 'Gevşek ve yuvarlak.'], ['Elin ağrırsa?', ['Alışana kadar devam', 'Dur ve dinlen'], 1, 'Ağrı, gerginliğin işaretidir.']] },
    { id: 'calisma', t: 'Nasıl çalışmalı?', s: 'Aynı sürede daha çok öğrenmenin yolları.', p: [
      ['Küçük ve doğru', () => '<ul class="pl"><li>Bir seferde <b>1–4 ölçü</b> çalış, şarkıyı baştan sona tekrar edip durma.</li><li><b>Hatasız çalabildiğin hızda</b> başla.</li><li><b>Üst üste üç kez doğru</b> çalınca geç. Hata yaparsan saymaya baştan başla.</li><li>Takıldığın yeri ayır: bir öncesi ve bir sonrasıyla birlikte çalış.</li></ul>'],
      ['Karıştır ve ara ver', () => '<p>Aynı şeyi yarım saat tekrarlamak yerine <b>arada geçiş yap</b>: biraz gam, biraz şarkı, biraz kulak, sonra şarkıya dön. O anda daha zor gelir; ama araştırmalar bunun kalıcı öğrenmeye çoğu zaman yardım ettiğini gösteriyor.</p><p>Öğrendiğin parça <b>uykudan sonra</b> daha iyi oturur. Onun için her gün 20 dakika, haftada bir iki saatten iyidir.</p><p>Bugün sayfasındaki “Günün çalışması” bu düzende hazırlanır.</p>'],
      ['Zor yer için', () => '<ul class="pl"><li><b>Yalnız ilk vuruşları</b> çal, araları sonra doldur.</li><li>Kırık akorları önce <b>birlikte bas</b>.</li><li>Bir el çalarken ötekiyle dizine <b>vur</b>.</li><li><b>Sondan başa</b>: önce son ölçü, sonra son iki ölçü…</li><li>Metronomu azar azar artır.</li></ul>'],
    ], q: [['Üç doğru sayarken ikincide hata yaptın?', ['İki doğru sayılır', 'Baştan sayarım'], 1, 'Üst üste üç doğru: parmaklar doğruyu öğrensin.'], ['Hangisi daha kalıcı?', ['Haftada bir iki saat', 'Her gün 20 dakika'], 1, 'Araya giren uyku öğrendiğini pekiştirir.'], ['İlk hız ne olmalı?', ['Asıl hızı', 'Hatasız çalabildiğim hız'], 1, 'Hız sonra kendiliğinden gelir.']] },
    { id: 'desifre', t: 'İlk bakışta okumak', s: 'Hiç görmediğin notayı çalmanın sırrı.', p: [
      ['Çalmadan önce 30 saniye', () => '<ol class="pl"><li><b>Donanım:</b> hangi sesler siyah tuş?</li><li><b>Ölçü:</b> üçlü mü dörtlü mü?</li><li><b>İlk nota</b> ve parmağı; elini koy.</li><li><b>Kalıplar:</b> adım adım mı gidiyor, atlıyor mu, tekrar var mı?</li><li>En zor ölçüyü bul, ritmini <b>içinden say</b>.</li></ol>'],
      ['Çalarken', () => '<ul class="pl"><li>Yavaş başla ama <b>hiç durma</b>. Yanlış bastıysan geri dönme.</li><li>Gözün çaldığın notada değil, <b>bir sonrakinde</b> olsun.</li><li>Parmaklarına bakma: elin aynı beş tuşun üstünde.</li></ul><p>Teknik bölümündeki “İlk bakışta çal” her seferinde yepyeni bir parça yazar.</p>'],
    ], q: [['Çalarken yanlış bastın?', ['Durup düzeltirim', 'Devam ederim'], 1, 'Deşifrede vuruşu korumak doğru notadan önemlidir.'], ['Gözün nerede olmalı?', ['Ellerimde', 'Çaldığım notada', 'Bir sonraki notada'], 2, 'Hep biraz ileriyi oku.']] },
  ];
})(window.NO = window.NO || {});
