/* Ders yolu: piyanoya hiç dokunmamış biri için sıfırdan, tek sıra. Neden bu sıra: docs/ogretim.md
   Kart türleri:
   yaz   : kısa anlatım           bas : klavyede tuşu bul           sor  : soru
   oku   : portedeki notayı çal   cal : parça çal (bekle / tempoda) vur  : tek tuşla ritim
   liste : kendini denetle        kal : klavyemi tanıt              pedal: pedal denemesi
   desifre: hiç görmediğin parça  proje: bir şarkıyı bitir */
(function (NO) {
  'use strict';
  const build = NO.buildSong, LET = 'CDEFGAB';

  /* el yerinden kalkmıyorsa parmaklar yerinden bellidir: root = o elin en kalın tuşu */
  function finger(bars, hand, root) {
    const at = (n) => LET.indexOf(n[0]) + 7 * +n.slice(-1), r = at(root);
    return bars.map((b) => b.split(' ').map((k) => {
      const p = k.split(':'); if (p[0] === 'r' || p[2]) return k;
      const f = p[0].split('+').map((n) => { const d = at(n) - r; return d < 0 || d > 4 ? 0 : hand === 'R' ? d + 1 : 5 - d; });
      return p[0] + ':' + p[1] + ':' + f.join('+');
    }).join(' '));
  }
  const bars = (t) => (t ? t.split('|') : []);
  /* parça: R, L metin; ölçüler | ile ayrılır */
  const mk = (title, tempo, R, L, o) => () => {
    o = o || {};
    return Object.assign(build(Object.assign({ title, tempo, R: finger(bars(R), 'R', o.r || 'C4'), L: finger(bars(L), 'L', o.l || 'C3') }, o.d)), { fixed: true });
  };
  const kit = (id) => () => (NO.SONGS.concat(NO.WARM, NO.TEKNIK, NO.PEDAL).find((x) => x.id === id)).make();

  const ODE = 'E4:1 E4:1 F4:1 G4:1|G4:1 F4:1 E4:1 D4:1|C4:1 C4:1 D4:1 E4:1|';
  const S = NO.KURS_S = {
    buns: mk('İlk şarkın', 80, 'E4:1 D4:1 C4:2|E4:1 D4:1 C4:2|C4:1 C4:1 D4:1 D4:1|E4:1 D4:1 C4:2'),
    yuru: mk('Yürüyüş', 80, 'C4:1 D4:1 E4:1 D4:1|C4:2 E4:2|E4:1 D4:1 C4:1 D4:1|C4:4'),
    nefes: mk('Nefes al', 80, 'C4:1 E4:1 D4:1 r:1|E4:1 D4:1 C4:1 r:1|C4:2 E4:1 r:1|D4:1 D4:1 C4:2'),
    ucnota: mk('Üç nota', 80, 'C4:1 D4:1 E4:2|D4:1 E4:1 C4:2|E4:1 E4:1 D4:1 D4:1|C4:4'),
    adim: mk('Adım ve atlama', 80, 'C4:1 D4:1 E4:2|E4:1 C4:1 D4:2|C4:1 E4:1 D4:1 E4:1|D4:2 C4:2'),
    bes: mk('Beş tuş', 80, 'G4:1 F4:1 E4:1 D4:1|C4:2 G4:2|G4:1 E4:1 F4:1 D4:1|E4:2 C4:2'),
    yeni1: mk('Hiç görmediğin parça', 72, 'E4:1 F4:1 G4:2|E4:1 D4:1 C4:2|D4:1 E4:1 F4:1 D4:1|E4:2 C4:2'),
    yeni2: mk('Okuma denemesi', 72, 'C4:1 E4:1 G4:2|F4:1 E4:1 D4:2|E4:1 G4:1 F4:1 D4:1|C4:4'),
    maryR: mk('Mary’nin Kuzusu', 92, 'E4:1 D4:1 C4:1 D4:1|E4:1 E4:1 E4:2|D4:1 D4:1 D4:2|E4:1 G4:1 G4:2|E4:1 D4:1 C4:1 D4:1|E4:1 E4:1 E4:1 E4:1|D4:1 D4:1 E4:1 D4:1|C4:4'),
    odeR: mk('Neşeye Övgü (Beethoven)', 92, ODE + 'E4:2 D4:2|' + ODE + 'D4:2 C4:2'),
    sol1: mk('Sol elin ilk şarkısı', 80, '', 'C3:1 D3:1 E3:2|E3:1 D3:1 C3:2|C3:1 E3:1 D3:1 D3:1|C3:4'),
    sol2: mk('Sol elde beş tuş', 80, '', 'G3:1 F3:1 E3:1 D3:1|C3:2 G3:2|F3:1 G3:1 E3:1 F3:1|D3:2 C3:2'),
    odeL: mk('Neşeye Övgü, sol elle', 84, '', 'E3:1 E3:1 F3:1 G3:1|G3:1 F3:1 E3:1 D3:1|C3:1 C3:1 D3:1 E3:1|D3:2 C3:2'),
    konus: mk('Soru ve cevap', 80, 'C4:1 D4:1 E4:2|r:4|G4:1 F4:1 E4:2|r:4|E4:1 D4:1 C4:2|r:4', 'r:4|C3:1 D3:1 E3:2|r:4|G3:1 F3:1 E3:2|r:4|G3:1 D3:1 C3:2'),
    konus2: mk('Sırayla', 80, 'E4:1 F4:1 G4:2|r:4|D4:1 E4:1 C4:2|r:4', 'r:4|G3:1 E3:1 F3:2|r:4|E3:1 D3:1 C3:2'),
    ayna: mk('Ayna', 72, 'C4:2 D4:2|E4:4|E4:2 D4:2|C4:4', 'G3:2 F3:2|E3:4|E3:2 F3:2|G3:4'),
    tut: mk('Sol el tutar', 80, 'C4:1 D4:1 E4:1 C4:1|D4:1 E4:1 D4:2|E4:1 F4:1 G4:1 E4:1|D4:2 C4:2', 'C3:4|G3:4|C3:4|G3:2 C3:2'),
    tut2: mk('İki el denemesi', 76, 'G4:1 E4:1 F4:1 G4:1|E4:2 C4:2|D4:1 E4:1 F4:1 D4:1|C4:4', 'C3:4|C3:4|G3:4|C3:4'),
    vals: mk('Küçük vals', 100, 'E4:1 F4:1 G4:1|E4:3|D4:1 E4:1 F4:1|D4:3|C4:1 E4:1 G4:1|F4:1 E4:1 D4:1|E4:2 D4:1|C4:3', 'C3:3|C3:3|G3:3|G3:3|C3:3|G3:3|G3:3|C3:3', { d: { beats: 3 } }),
    mary: mk('Mary’nin Kuzusu, iki elle', 92, 'E4:1 D4:1 C4:1 D4:1|E4:1 E4:1 E4:2|D4:1 D4:1 D4:2|E4:1 G4:1 G4:2|E4:1 D4:1 C4:1 D4:1|E4:1 E4:1 E4:1 E4:1|D4:1 D4:1 E4:1 D4:1|C4:4', 'C3:4|C3:4|G3:4|C3:4|C3:4|C3:4|G3:4|C3:4'),
    jingle: mk('Jingle Bells (nakarat)', 104, 'E4:1 E4:1 E4:2|E4:1 E4:1 E4:2|E4:1 G4:1 C4:1 D4:1|E4:4|F4:1 F4:1 F4:1 F4:1|F4:1 E4:1 E4:1 E4:1|E4:1 D4:1 D4:1 E4:1|D4:2 G4:2|E4:1 E4:1 E4:2|E4:1 E4:1 E4:2|E4:1 G4:1 C4:1 D4:1|E4:4|F4:1 F4:1 F4:1 F4:1|F4:1 E4:1 E4:1 E4:1|G4:1 G4:1 F4:1 D4:1|C4:4', 'C3:4|C3:4|C3:4|C3:4|F3:4|C3:4|G3:4|G3:4|C3:4|C3:4|C3:4|C3:4|F3:4|C3:4|G3:4|C3:4'),
    kosu: mk('Koşu', 76, 'C4:0.5 D4:0.5 E4:1 E4:0.5 D4:0.5 C4:1|D4:0.5 E4:0.5 F4:1 F4:0.5 E4:0.5 D4:1|E4:0.5 F4:0.5 G4:1 G4:0.5 F4:0.5 E4:1|D4:1 D4:1 C4:2', 'C3:4|G3:4|C3:4|G3:2 C3:2'),
    kosu2: mk('Sekizlik denemesi', 76, 'E4:1 E4:0.5 F4:0.5 G4:2|F4:1 E4:0.5 D4:0.5 E4:2|D4:0.5 E4:0.5 F4:1 E4:1 D4:1|C4:4', 'C3:4|C3:4|G3:4|C3:4'),
    ode: mk('Neşeye Övgü, iki elle', 92, ODE + 'E4:1.5 D4:0.5 D4:2|' + ODE + 'D4:1.5 C4:0.5 C4:2', 'C3:4|G3:4|C3:4|G3:4|C3:4|G3:4|C3:4|G3:2 C3:2'),
    dokun: mk('Bağlı ve kesik', 80, 'C4:1 D4:1 E4:1 F4:1|G4:2 E4:2|F4:1 E4:1 D4:1 E4:1|C4:4'),
    saints: mk('Azizler Geçerken (When the Saints)', 116, 'C4:1 E4:1 F4:1|G4:4|r:1 C4:1 E4:1 F4:1|G4:4|r:1 C4:1 E4:1 F4:1|G4:2 E4:2|C4:2 E4:2|D4:4|r:1 E4:1 E4:1 D4:1|C4:3 C4:1|E4:2 G4:1 G4:1|F4:4|r:2 E4:1 F4:1|G4:2 E4:2|C4:2 D4:2|C4:4', 'r:3|C3:4|C3:4|C3:4|C3:4|C3:4|C3:4|G3:4|G3:4|C3:4|C3:4|F3:4|F3:4|C3:4|C3:2 G3:2|C3:4', { d: { pickup: 3 } }),
    clair: mk('Ay Işığında', 88, 'G4:1 G4:1 G4:1 A4:1|B4:2 A4:2|G4:1 B4:1 A4:1 A4:1|G4:4', 'G3:4|G3:2 D3:2|G3:2 D3:2|G3:4', { r: 'G4', d: { fifths: 1 } }),
    gol: mk('Göl kenarı', 80, 'F4:1 G4:1 A4:1 Bb4:1|C5:2 A4:2|Bb4:1 A4:1 G4:1 A4:1|F4:4', 'F3:4|F3:4|C3:4|F3:4', { r: 'F4', d: { fifths: -1 } }),
    maryA: mk('Mary’nin Kuzusu, akorlarla', 84, 'E4:1 D4:1 C4:1 D4:1|E4:1 E4:1 E4:2|D4:1 D4:1 D4:2|E4:1 G4:1 G4:2|E4:1 D4:1 C4:1 D4:1|E4:1 E4:1 E4:1 E4:1|D4:1 D4:1 E4:1 D4:1|C4:4', 'C3+E3+G3:4|C3+E3+G3:4|B2+F3+G3:4:5+2+1|C3+E3+G3:4|C3+E3+G3:4|C3+E3+G3:4|B2+F3+G3:4:5+2+1|C3+E3+G3:4'),
    akorL: mk('Sol elde üç akor', 66, '', 'C3+E3+G3:4|C3+F3+A3:4:5+2+1|C3+E3+G3:4|B2+F3+G3:4:5+2+1|C3+E3+G3:4'),
    valsA: mk('Küçük vals, um-pa-pa', 92, 'E4:1 F4:1 G4:1|E4:3|D4:1 E4:1 F4:1|D4:3|C4:1 E4:1 G4:1|F4:1 E4:1 D4:1|E4:2 D4:1|C4:3', 'C3:1 E3+G3:1 E3+G3:1|C3:1 E3+G3:1 E3+G3:1|B2:1:5 F3+G3:1:2+1 F3+G3:1:2+1|B2:1:5 F3+G3:1:2+1 F3+G3:1:2+1|C3:1 E3+G3:1 E3+G3:1|B2:1:5 F3+G3:1:2+1 F3+G3:1:2+1|B2:1:5 F3+G3:1:2+1 F3+G3:1:2+1|C3:3', { d: { beats: 3 } }),
    aksam: mk('Akşam', 76, 'A4:1 B4:1 C5:1 B4:1|A4:2 E5:2|D5:1 C5:1 B4:1 C5:1|A4:4|C5:1 D5:1 E5:1 C5:1|D5:2 B4:2|C5:1 B4:1 A4:1 B4:1|A4:4', 'A2:4|A2:4|E3:4|A2:4|A2:4|E3:4|E3:4|A2:4', { r: 'A4', l: 'A2' }),
    gam: kit('wg'), akor: kit('wa'), twinkle: kit('twinkle'), frere: kit('frere'), london: kit('london'), clairU: kit('clair'), alb: kit('alb'), solgam: kit('sG1'), fagam: kit('sF1'), lagam: kit('sAm1'), p1: kit('p1'), p2: kit('p2'), p3: kit('p3'),
  };

  /* ---------- resimler ---------- */
  const kb = (l) => '<div class="kfig">' + NO.Hands.miniKeyboard(new Map(l.map(([m, f, h]) => [m, { hand: h || 'R', finger: f, plays: true }])), { nameStyle: 'solfege', label: 'Klavye' }) + '</div>';
  const por = (h, t, l) => '<div class="kfig p">' + NO.porte(h, t, l) + '</div>', rit = (v) => '<div class="kfig p">' + NO.ritimSvg(v) + '</div>';
  const hear = (...a) => '<div class="row mid wrap">' + a.map(([t, n]) => `<button class="btn line" type="button" data-n="${n}" data-t="▶ ${t}">▶ ${t}</button>`).join('') + '</div>';
  /* yukarıdan görünen el; sol el aynadaki gibi */
  const F = [[30, 96, 62, 132, 25], [66, 34, 74, 92, 21], [96, 16, 98, 90, 21], [126, 28, 121, 92, 21], [153, 58, 142, 100, 19]];
  function el(h) {
    const X = (x) => (h === 'R' ? x : 180 - x);
    return `<svg class="elsvg ${h}" viewBox="0 0 180 206" role="img" aria-label="${h === 'R' ? 'Sağ' : 'Sol'} elin parmak numaraları"><path d="M${X(66)} 96 Q${X(104)} 78 ${X(146)} 100 Q${X(156)} 150 ${X(130)} 184 L${X(82)} 184 Q${X(56)} 160 ${X(56)} 128 Z"/>${F.map(([a, b, c, d, w]) => `<path d="M${X(a)} ${b}L${X(c)} ${d}" style="stroke-width:${w}"/>`).join('')}${F.map(([a, b], i) => `<circle cx="${X(a)}" cy="${b}" r="10"/><text x="${X(a)}" y="${b + 5}">${i + 1}</text>`).join('')}<text x="90" y="203" class="ad">${h === 'R' ? 'Sağ el' : 'Sol el'}</text></svg>`;
  }
  const eller = '<div class="eller">' + el('L') + el('R') + '</div>';
  const otur = `<svg class="otur" viewBox="0 0 340 210" role="img" aria-label="Yandan oturuş: sırt dik, omuz aşağıda, kol yere paralel, ayaklar yerde"><path d="M20 200H330" class="yer1"/><path d="M196 98h112v16H196zM214 114v86M296 114v86" class="pi"/><path d="M60 132h70v10H60zM70 142v58M120 142v58" class="ta"/><circle cx="104" cy="34" r="18" class="in"/><path d="M102 54Q96 94 94 126" class="go"/><path d="M94 126L160 134L164 194L186 196" class="go"/><path d="M102 64L122 98L196 94" class="ko1"/><path d="M122 98L204 94" class="iz"/><text x="16" y="96">sırt dik</text><text x="126" y="62">omuz gevşek</text><text x="130" y="88">kol düz</text><text x="98" y="178" class="sg">ayak yerde</text></svg>`;
  const kavis = `<svg class="otur" viewBox="0 0 340 130" role="img" aria-label="Elin yandan görünüşü: parmaklar yuvarlak, bilek düz"><path d="M150 104h180v16H150z" class="pi"/><path d="M10 66 L112 62 Q168 40 206 66 Q222 80 222 102" class="kol"/><circle cx="176" cy="82" r="17" class="top"/><text x="38" y="50">bilek düz</text><text x="194" y="40">parmaklar yuvarlak</text><text x="22" y="100" class="mu1">avucunda küçük bir top</text></svg>`;

  /* ---------- kart kısaltmaları ---------- */
  const yaz = (t, h) => ({ k: 'yaz', t, h });
  const sor = (q, o, r, w, x) => Object.assign({ k: 'sor', q, o, r, w }, x);
  const bas = (t, n, o) => Object.assign({ k: 'bas', t, n }, o); // n: sırayla basılacaklar [[midi | [midiler], 'yazı', parmak]]
  const oku = (h, n, c, o) => Object.assign({ k: 'oku', hand: h, n, c }, o);
  const cal = (s, o) => Object.assign({ k: 'cal', s, hand: 'R', m: 'wait', pct: 100, ip: 'on' }, o);
  const tem = (s, pct, o) => cal(s, Object.assign({ m: 'tempo', pct }, o));
  const vur = (t, tempo, b, o) => Object.assign({ k: 'vur', t, tempo, b }, o);
  const liste = (t, l, h) => ({ k: 'liste', t, l, h });
  const EL = { L: 'Sol el', R: 'Sağ el' };

  const Do = 60, D3 = 48, D5 = 72;
  const RH = [60, 62, 64, 65, 67], LH = [48, 50, 52, 53, 55];

  /* ders: id, ad, ne öğrenirsin, dakika, kartlar. sr: sonradan ısınmada sorulacak notalar */
  NO.KURS = [
    { id: 'u1', t: 'Klavyeyle tanış', d: 'Tuşları bul, elini koy, ilk şarkını çal.', L: [
      { id: '1a', t: 'İlk sesler', d: 'Tableti yerleştir, tuşlara bas, ince ve kalın sesi ayır.', dk: 3, c: [
        yaz('Tableti yerleştir', '<ul class="pl"><li>Tableti piyanonun üstüne, <b>hoparlöre yakın</b> koy (30–50 cm).</li><li>Klavyeyi aç, sesi <b>yarının biraz üstüne</b> getir.</li><li>Ses olarak <b>piyano</b> (Grand Piano) seçili olsun.</li><li>Kulaklık takılıysa çıkar.</li></ul><p class="tipbox">Sen çaldıkça seni mikrofonla dinlerim. Birazdan mikrofon izni sorulacak: <b>izin ver</b>. Sesin tabletten çıkmaz.</p>'),
        { k: 'bas', t: 'Herhangi bir tuşa bas', any: 4, h: 'Dört kez, istediğin tuşlara. Tek parmakla, yumuşakça.' },
        yaz('Sağ ince, sol kalın', '<p>Piyanoda <b>sağa gittikçe ses inceleşir</b>, sola gittikçe kalınlaşır. Bütün piyano bu kadar basit bir sırayla dizilidir.</p>' + hear(['Sola giderken', 'C5:.45 G4:.45 C4:.45 G3:.45 C3:.45 G2:.45 C2:1'], ['Sağa giderken', 'C3:.45 G3:.45 C4:.45 G4:.45 C5:.45 G5:.45 C6:1'])),
        { k: 'bas', t: 'İnce bir ses çal', any: 2, yon: 1, h: 'Klavyenin sağ tarafında iki tuşa bas.' },
        { k: 'bas', t: 'Kalın bir ses çal', any: 2, yon: -1, h: 'Şimdi sol tarafta iki tuşa bas.' },
        sor('Dinle: ikinci ses nasıl?', ['Daha ince', 'Daha kalın'], 0, 'Ses inceldi: piyanoda sağa gidildi.', { n: 'C4:.9 G5:1.2' }),
        sor('Bir daha: ikinci ses nasıl?', ['Daha ince', 'Daha kalın'], 1, 'Ses kalınlaştı: sola gidildi.', { n: 'E5:.9 C3:1.2' }),
      ] },
      { id: '1b', t: 'Do’yu bul', d: 'Siyah tuşlar sana yol gösterir. Orta Do’yu ezbere bul.', dk: 4, c: [
        yaz('Siyah tuşlara bak', '<p>Siyah tuşlar <b>ikili</b> ve <b>üçlü</b> gruplar halinde durur: 2, 3, 2, 3… Yolunu hep bunlarla bulacaksın.</p>' + kb([[61, '2'], [63, '2'], [66, '3', 'L'], [68, '3', 'L'], [70, '3', 'L']])),
        bas('İkili gruba bas', [[61, 'Yanan siyah tuşa bas'], [63, 'Şimdi yanındaki siyaha']], { goster: 1 }),
        sor('Üçlü grupta kaç siyah tuş yan yana?', ['2', '3', '5'], 1, 'Gruplar sırayla gider: iki, üç, iki, üç.'),
        yaz('Do nerede?', '<p><b>İkili siyah grubun hemen solundaki beyaz tuş Do’dur.</b> Klavyenin neresinde olursan ol, bu hiç değişmez.</p>' + kb([[60, 'Do'], [61, '·', 'L'], [63, '·', 'L'], [72, 'Do']]) + '<p>Tam ortadakine <b>Orta Do</b> denir. Genelde piyanonun marka yazısının altındadır.</p>'),
        bas('Do’lara bas', [[60, 'Orta Do'], [72, 'Bir sağdaki Do'], [48, 'Orta Do’nun solundaki Do']], { goster: 1 }),
        bas('Şimdi kendin bul', [[60, 'Orta Do'], [48, 'Orta Do’nun solundaki Do'], [72, 'Orta Do’nun sağındaki Do'], [60, 'Yine Orta Do']]),
        sor('Do’yu nasıl bulursun?', ['İkili siyah grubun hemen solu', 'Üçlü siyah grubun hemen solu', 'En soldaki siyah tuş'], 0, 'İkili grubun hemen solundaki beyaz tuş.', { sr: 1 }),
      ] },
      { id: '1c', t: 'Rahat otur', d: 'Doğru oturuş, sonra klavyenin sesini bana tanıt.', dk: 3, c: [
        yaz('Nasıl oturmalı?', otur + '<ul class="pl"><li>Taburenin <b>ön yarısına</b> otur.</li><li>Kolun yere paralel olsun: tabureyi ona göre ayarla.</li></ul>'),
        liste('Bir bak bakalım', ['İki ayağım da yerde', 'Omuzlarım aşağıda, gevşek', 'Karnımın ortası Orta Do’nun karşısında', 'Kolum tuşlarla aynı yükseklikte']),
        { k: 'kal' },
        sor('Elin ya da kolun ağrırsa?', ['Alışana kadar devam ederim', 'Durur, elimi sallayıp dinlenirim'], 1, 'Ağrı, bir yerini sıktığını söyler. Piyano ağrıtmaz.', { sr: 1 }),
      ] },
      { id: '1d', t: 'Yedi nota', d: 'Do Re Mi Fa Sol La Si: hepsinin yeri.', dk: 4, c: [
        yaz('Yedi ad, hep aynı sıra', '<p>Beyaz tuşların yedi adı var. Si’den sonra yine Do gelir ve sıra baştan başlar.</p>' + kb([[60, 'Do'], [62, 'Re'], [64, 'Mi'], [65, 'Fa'], [67, 'Sol'], [69, 'La'], [71, 'Si']]) + hear(['Dinle', 'C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 B4:.5 C5:1.2'])),
        bas('Sırayla bas', [[60, 'Do'], [62, 'Re'], [64, 'Mi'], [65, 'Fa'], [67, 'Sol'], [69, 'La'], [71, 'Si'], [72, 'Do']], { goster: 1 }),
        yaz('Üç ipucu yeter', '<ul class="pl"><li><b>Do:</b> ikili siyahın hemen solu</li><li><b>Re:</b> ikili siyahın tam ortası</li><li><b>Fa:</b> üçlü siyahın hemen solu</li></ul>' + kb([[60, 'Do'], [62, 'Re'], [65, 'Fa']]) + '<p>Ötekiler bunların yanında: Mi, Re’nin sağında; Sol, Fa’nın sağında.</p>'),
        bas('Adını oku, tuşu bul', [[60, 'Do'], [65, 'Fa'], [62, 'Re'], [64, 'Mi'], [67, 'Sol'], [65, 'Fa'], [71, 'Si'], [69, 'La']], { adsiz: 1 }),
        sor('Re nerede?', ['İkili siyahın tam ortasında', 'Üçlü siyahın hemen solunda', 'Do’nun solunda'], 0, 'İki siyah tuşun arasındaki tek beyaz tuş.', { sr: 1 }),
        sor('La’dan sonra hangi nota gelir?', ['Sol', 'Si', 'Do'], 1, 'Do Re Mi Fa Sol La Si.', { sr: 1 }),
      ] },
      { id: '1e', t: 'Parmak numaraları', d: 'Elini koy, her parmağa bir tuş ver.', dk: 4, c: [
        yaz('Her parmağın bir numarası var', eller + '<p><b>Başparmak 1, serçe 5.</b> İki elde de öyle. Notanın yanında küçük bir sayı görürsen hangi parmakla basacağını söyler.</p>'),
        sor('Sağ elin başparmağı kaç numara?', ['1', '3', '5'], 0, 'Başparmak hep 1.', { sr: 1 }),
        sor('Sol elin serçe parmağı kaç numara?', ['1', '2', '5'], 2, 'Sol elde de serçe 5: eller aynadaki gibidir.', { sr: 1 }),
        yaz('Elin şekli', kavis + '<p>Kolunu yanına sal, elini gevşet: parmakların kendiliğinden yuvarlanır. O şekli bozmadan tuşların üstüne koy.</p>'),
        bas('Sağ elini koy, sırayla bas', [[60, 'Do', 1], [62, 'Re', 2], [64, 'Mi', 3], [65, 'Fa', 4], [67, 'Sol', 5], [65, 'Fa', 4], [64, 'Mi', 3], [62, 'Re', 2], [60, 'Do', 1]], { goster: 1, h: 'Başparmağın Orta Do’da. Elin hiç kaymasın; her tuşa yazan parmakla bas.' }),
        bas('Karışık', [[64, '3. parmak', 3], [60, '1. parmak', 1], [67, '5. parmak', 5], [62, '2. parmak', 2], [65, '4. parmak', 4]], { h: 'Elini aynı yerde tut. Parmağını söylüyorum, tuşu kendin bul.' }),
        liste('Elin nasıl?', ['Parmaklarım yuvarlak', 'Bileğim düz, çökmüyor', 'Basmayan parmaklarım tuşların üstünde dinleniyor']),
      ] },
      { id: '1f', t: 'İlk şarkın', d: 'Üç nota, üç parmak: Mi, Re, Do.', dk: 4, c: [
        yaz('Ekran nasıl çalışır?', '<ul class="pl"><li>Notalar sana doğru gelir ve <b>sarı çizgide durur</b>.</li><li>Alttaki klavyede basacağın tuş <b>mavi</b> yanar.</li><li>Doğru tuşa basınca ilerlerim. <b>Acele yok, seni beklerim.</b></li></ul><p>Nota okumayı daha bilmiyorsun, sorun değil: şimdilik mavi tuşa bak.</p>'),
        cal('buns', { t: 'Sen çaldıkça ilerlesin' }),
        cal('buns', { t: 'Bir daha, daha akıcı', h: 'Bu sefer notaların arasında çok bekleme.' }),
        tem('buns', 60, { t: 'Şimdi zaman aksın', h: 'Önce sayacağım, sonra notalar durmadan gelecek. Çizgiye gelen notayı çal. Kaçırırsan boş ver, sıradakine geç.' }),
      ] },
    ], test: [
      bas('Adını oku, tuşu bul', [[60, 'Orta Do'], [65, 'Fa'], [62, 'Re'], [69, 'La'], [67, 'Sol'], [71, 'Si'], [48, 'Orta Do’nun solundaki Do']], { adsiz: 1 }),
      sor('Başparmak kaç numara?', ['1', '2', '5'], 0, 'İki elde de 1.'),
      sor('Piyanoda sağa gidince ses?', ['İnceleşir', 'Kalınlaşır'], 0, 'Sağ ince, sol kalın.'),
    ] },

    { id: 'u2', t: 'Vuruş ve ritim', d: 'Sayarak çal: uzun, kısa ve sessiz.', L: [
      { id: '2a', t: 'Kalp atışı', d: 'Müziğin düzenli atışını yakala.', dk: 3, c: [
        yaz('Vuruş', '<p>Müziğin de bir <b>kalp atışı</b> vardır: ayağınla tempo tuttuğun şey. Adı <b>vuruş</b>. Hızlanmaz, yavaşlamaz.</p>' + hear(['Dinle, ayağınla vur', 'C4:.75:1 C4:.75:.6 C4:.75:.7 C4:.75:.6 C4:.75:1 C4:.75:.6 C4:.75:.7 C4:.75:.6 C4:1.5'])),
        yaz('Dörtlük nota', rit([1, 1, 1, 1]) + '<p>Bu notaya <b>dörtlük</b> denir: <b>bir vuruş</b> sürer. “Bir, iki, üç, dört” diye sesli say, her sayıda bir kez bas.</p>'),
        vur('Her vuruşta bir kez', 72, ['1 1 1 1', '1 1 1 1', '1 1 1 1', '1 1 1 1'], { h: 'Orta Do’ya, 2. parmağınla. Önce dört sayacağım, sonra sen gir.' }),
        sor('Vuruş nasıldır?', ['Hep eşit aralıklı', 'Zor yerde yavaşlar', 'Her notada değişir'], 0, 'Kalp gibi düzenli atar.', { sr: 1 }),
        vur('Biraz daha hızlı', 92, ['1 1 1 1', '1 1 1 1', '1 1 1 1', '1 1 1 1']),
      ] },
      { id: '2b', t: 'Uzun notalar', d: 'İkilik iki, birlik dört vuruş.', dk: 4, c: [
        yaz('Şekli süresini söyler', '<p><b>Dörtlük</b> 1 vuruş (içi dolu)</p>' + rit([1, 1, 1, 1]) + '<p><b>İkilik</b> 2 vuruş (içi boş, saplı)</p>' + rit([2, 2]) + '<p><b>Birlik</b> 4 vuruş (içi boş, sapsız)</p>' + rit([4])),
        sor('Bu nota kaç vuruş?', ['1', '2', '4'], 1, 'İçi boş ve saplı: ikilik, iki vuruş.', { x: rit([2]), sr: 1 }),
        sor('Peki bu?', ['1', '2', '4'], 2, 'İçi boş, sapı yok: birlik, dört vuruş.', { x: rit([4]), sr: 1 }),
        yaz('Bas ve tut', '<p>Uzun notada tuşu <b>basılı tut</b>, saymaya devam et. Sayı bitince parmağını kaldır.</p>' + rit([1, 1, 2]) + hear(['“Bir, iki, üç-dört”', 'C4:.7 C4:.7 C4:1.4'])),
        vur('Kısa kısa uzun', 76, ['1 1 2', '1 1 2', '2 2', '4']),
        vur('Karışık', 80, ['2 1 1', '1 1 2', '4', '1 2 1', '2 2', '4']),
      ] },
      { id: '2c', t: 'Ölçü', d: 'Vuruşlar dörder dörder gruplanır.', dk: 4, c: [
        yaz('Dörder dörder say', '<p>Vuruşlar gruplanır; her grubun adı <b>ölçü</b>. Portede ölçüler dik çizgiyle ayrılır. Baştaki <b>4/4</b>, “her ölçüde dört vuruş var” demektir.</p><p>Her ölçünün <b>birinci vuruşu</b> biraz daha kuvvetlidir.</p>' + hear(['BİR iki üç dört', 'C4:.65:1.1 C4:.65:.45 C4:.65:.6 C4:.65:.45 C4:.65:1.1 C4:.65:.45 C4:.65:.6 C4:.65:.45 C4:1.4:1'])),
        sor('4/4’lük bir ölçüye kaç ikilik sığar?', ['2', '4', '1'], 0, 'İki tane ikilik: 2 + 2 = 4 vuruş.', { sr: 1 }),
        sor('Bu ölçü tamam mı? (4/4)', ['Tamam', 'Bir vuruş eksik'], 1, '1 + 1 + 1 = 3 vuruş. Bir vuruş daha lazım.', { x: rit([1, 1, 1]) }),
        cal('yuru', { t: 'Yürüyüş', h: 'Sağ el, başparmak Orta Do’da. İçi boş notaları uzun tut.' }),
        tem('yuru', 60, { t: 'Sayarak çal' }),
        tem('yuru', 80, { t: 'Biraz daha hızlı' }),
      ] },
      { id: '2d', t: 'Sus', d: 'Sessizlik de sayılır.', dk: 3, c: [
        yaz('Sus: sessiz vuruş', rit([1, 1, 1, -1]) + '<p>Bu kıvrık işaret <b>sus</b>: o vuruşta <b>elini kaldır, ama saymaya devam et</b>. Vuruş durmaz, yalnız ses durur.</p>' + hear(['Dinle', 'C4:.7 C4:.7 C4:.6 r:.8 C4:.7 C4:.7 C4:.6 r:.8 C4:1.4'])),
        vur('Dördüncüde sus', 76, ['1 1 1 -1', '1 1 1 -1', '1 -1 1 -1', '2 -2']),
        sor('Sus gelince ne yaparsın?', ['Hemen sonraki notaya geçerim', 'Elimi kaldırır, saymaya devam ederim', 'Notayı uzatırım'], 1, 'Sessizlik de zaman alır.', { sr: 1 }),
        cal('nefes', { t: 'Nefes al' }),
        tem('nefes', 70, { t: 'Suslarda elini kaldır' }),
      ] },
    ], test: [
      vur('Ritim sınavı', 80, ['1 1 2', '1 1 1 -1', '2 2', '4']),
      sor('Bu nota kaç vuruş?', ['1', '2', '4'], 1, 'İkilik.', { x: rit([2]) }),
      sor('4/4 ne demek?', ['Ölçüde dört vuruş var', 'Dört el gerekir', 'Dört kez çal'], 0, 'Her ölçüde dört dörtlük vuruş.'),
    ] },

    { id: 'u3', sarki: ['buns'], t: 'Sağ elle nota oku', d: 'Beş çizgiyi okumayı öğren, renge bakmadan çal.', L: [
      { id: '3a', t: 'Beş çizgi', d: 'Porte: yukarı ince, aşağı kalın.', dk: 3, c: [
        yaz('Porte', por('R', 'C4:1 D4:1 E4:1 F4:1 G4:1', ['Do', 'Re', 'Mi', 'Fa', 'Sol']) + '<p>Notalar beş çizgili bir merdivende durur: adı <b>porte</b>. <b>Yukarı çıkan nota</b> klavyede <b>sağa</b> gider, inen nota sola.</p>'),
        sor('Notalar nereye gidiyor?', ['Sağa, ince sese', 'Sola, kalın sese'], 0, 'Yukarı = sağ = ince.', { x: por('R', 'C4:1 D4:1 E4:1') }),
        sor('Peki şimdi?', ['Sağa, ince sese', 'Sola, kalın sese'], 1, 'Aşağı = sol = kalın.', { x: por('R', 'G4:1 F4:1 E4:1 D4:1') }),
        yaz('Çizgi ve aralık', por('R', 'E4:1 F4:1 G4:1 A4:1', ['çizgi', 'aralık', 'çizgi', 'aralık']) + '<p>Nota ya bir <b>çizginin üstünde</b> ya da iki çizginin <b>arasında</b> durur. Çizgiden hemen yandaki aralığa geçmek, klavyede <b>yan tuşa</b> geçmektir.</p>'),
        sor('Bu nota nerede?', ['Çizgide', 'Aralıkta'], 0, 'Çizgi tam ortasından geçiyor.', { x: por('R', 'G4:1') }),
        sor('Ya bu?', ['Çizgide', 'Aralıkta'], 1, 'İki çizginin arasında duruyor.', { x: por('R', 'A4:1') }),
        yaz('Sol anahtarı', por('R', 'G4:2', ['Sol']) + '<p>Baştaki kıvrık işaret <b>sol anahtarı</b>. Kıvrımı <b>ikinci çizgiyi</b> sarar: o çizgi <b>Sol</b>’dür. Genelde sağ el bunu okur.</p>'),
      ] },
      { id: '3b', t: 'Do, Re, Mi', d: 'İlk üç notayı portede tanı.', dk: 5, c: [
        yaz('Üç nota', por('R', 'C4:1 D4:1 E4:1', ['Do', 'Re', 'Mi']) + '<ul class="pl"><li><b>Orta Do:</b> altta, kendi küçük çizgisi var.</li><li><b>Re:</b> en alt çizginin altına asılı.</li><li><b>Mi:</b> en alt çizginin üstünde.</li></ul>'),
        oku('R', [60, 62, 64], 6, { ad: 1, t: 'Bak ve bas', h: 'Adları yazıyor. Tuşu bul.' }),
        oku('R', [60, 62, 64], 9, { t: 'Adı yok: oku ve bas' }),
        cal('ucnota', { t: 'Nota adlarına bak', ip: 'stuck', h: 'Tuş artık hemen yanmaz. Takılırsan gösteririm.' }),
        cal('ucnota', { t: 'Şimdi adlar da yok', ip: 'stuck', names: 0, h: 'Notanın içinde ad yazmıyor. Yerine bakarak oku.' }),
      ], sr: [60, 62, 64] },
      { id: '3c', t: 'Adım mı, atlama mı?', d: 'Tek tek saymadan, aradaki uzaklığı oku.', dk: 4, c: [
        yaz('Üç hareket', por('R', 'E4:1 E4:1 E4:1 F4:1 E4:1 G4:1', ['tekrar', '', 'adım', '', 'atlama', '']) + '<ul class="pl"><li><b>Tekrar:</b> aynı yer, aynı tuş</li><li><b>Adım:</b> çizgiden aralığa: <b>yan tuş</b></li><li><b>Atlama:</b> çizgiden çizgiye: <b>bir tuş atla</b></li></ul><p>İyi okuyanlar notaları tek tek saymaz, hep bir öncekine bakar.</p>'),
        sor('Bu hangisi?', ['Tekrar', 'Adım', 'Atlama'], 1, 'Yan yana: aralıktan çizgiye.', { x: por('R', 'D4:1 E4:1'), sr: 1 }),
        sor('Bu?', ['Tekrar', 'Adım', 'Atlama'], 2, 'Çizgiden çizgiye: arada Re atlandı.', { x: por('R', 'C4:1 E4:1'), sr: 1 }),
        sor('Peki bu?', ['Adım', 'Atlama', 'Tekrar'], 2, 'Yeri hiç değişmedi.', { x: por('R', 'D4:1 D4:1') }),
        oku('R', [60, 62, 64], 6, { t: 'Oku ve bas' }),
        cal('adim', { t: 'Adım ve atlama', ip: 'stuck', names: 0 }),
        tem('adim', 60, { t: 'Zamanında', ip: 'stuck', names: 0 }),
      ] },
      { id: '3d', t: 'Fa ve Sol', d: 'Beş parmağın beş notası tamam.', dk: 5, c: [
        yaz('İki nota daha', por('R', 'C4:1 D4:1 E4:1 F4:1 G4:1', ['Do', 'Re', 'Mi', 'Fa', 'Sol']) + '<p>İki <b>durak</b> ezberle: <b>Orta Do</b> (altta, kendi çizgisi) ve <b>Sol</b> (anahtarın sardığı ikinci çizgi). Ötekileri bunlara göre bul: Fa, Sol’ün bir altı.</p>'),
        oku('R', [65, 67], 5, { ad: 1, t: 'Yeni iki nota' }),
        oku('R', RH, 10, { t: 'Beşi karışık' }),
        cal('bes', { t: 'Beş tuş', ip: 'stuck', names: 0 }),
        tem('bes', 60, { t: 'Zamanında', ip: 'stuck', names: 0 }),
      ], sr: [65, 67] },
      { id: '3e', t: 'Neşeye Övgü', d: 'Beethoven’ın dünyaca ünlü ezgisi, sağ elinle.', dk: 6, c: [
        yaz('Beethoven, beş parmakla', '<p>Bu ezgi yalnız <b>Do ile Sol arasında</b> gezer: elin yerinden hiç kalkmaz. Beethoven bunu yazdığında neredeyse hiç duymuyordu.</p>' + hear(['Dinle', 'E4:.55 E4:.55 F4:.55 G4:.55 G4:.55 F4:.55 E4:.55 D4:.55 C4:.55 C4:.55 D4:.55 E4:.55 D4:1 C4:1.5']) + '<p class="mut">Asıl ritminde bir de noktalı nota var; onu 6. ünitede ekleyeceğiz.</p>'),
        cal('odeR', { t: 'İlk yarısı', b: [0, 3], ip: 'stuck' }),
        cal('odeR', { t: 'İkinci yarısı', b: [4, 7], ip: 'stuck' }),
        cal('odeR', { t: 'Baştan sona', ip: 'stuck', names: 0 }),
        tem('odeR', 60, { t: 'Yavaş tempoda', ip: 'stuck', names: 0 }),
        tem('odeR', 80, { t: 'Hızlanalım', ip: 'stuck', names: 0 }),
      ] },
      { id: '3f', t: 'Yardımsız oku', d: 'Hiç görmediğin bir parçayı çal.', dk: 5, c: [
        yaz('Çalmadan önce bak', '<ol class="pl"><li>İlk nota ne? Elini oraya koy.</li><li>Adım adım mı gidiyor, atlıyor mu?</li><li>Uzun notalar nerede?</li></ol><p>Çalarken gözün <b>ellerinde değil, notada</b> olsun. Elin yerinde duruyor, sana ihtiyacı yok.</p>'),
        cal('yeni1', { t: 'Hiç görmediğin parça', ip: 'off', names: 0, fingers: 0 }),
        cal('maryR', { t: 'Mary’nin Kuzusu', ip: 'stuck', names: 0 }),
        tem('maryR', 70, { t: 'Zamanında', ip: 'stuck', names: 0 }),
        sor('Çalarken nereye bakmalı?', ['Ellerime', 'Notaya', 'Klavyenin altına'], 1, 'Elin beş tuşun üstünde zaten; gözün hep bir sonraki notada.', { sr: 1 }),
      ] },
    ], test: [oku('R', RH, 8, { t: 'Oku ve bas' }), cal('yeni2', { t: 'Hiç görmediğin parça', ip: 'off', names: 0, fingers: 0 }), tem('yeni2', 70, { t: 'Zamanında', ip: 'off', names: 0 })] },

    { id: 'u4', t: 'Sol el', d: 'Sol elini uyandır, fa anahtarını oku.', L: [
      { id: '4a', t: 'Sol elin yeri', d: 'Serçe parmak Do’da, sıra tersinden.', dk: 4, c: [
        yaz('Aynadaki el', kb([[48, 5, 'L'], [50, 4, 'L'], [52, 3, 'L'], [53, 2, 'L'], [55, 1, 'L']]) + '<p>Sol elin <b>serçesi (5)</b>, Orta Do’nun <b>solundaki Do</b>’da; <b>başparmağı (1)</b> Sol’de. Numaralar burada <b>sağdan sola</b> büyür.</p>'),
        bas('Sol elini koy, sırayla bas', [[48, 'Do', 5], [50, 'Re', 4], [52, 'Mi', 3], [53, 'Fa', 2], [55, 'Sol', 1], [53, 'Fa', 2], [52, 'Mi', 3], [50, 'Re', 4], [48, 'Do', 5]], { goster: 1, el: 'L' }),
        bas('Karışık', [[48, '5. parmak', 5], [55, '1. parmak', 1], [52, '3. parmak', 3], [50, '4. parmak', 4], [53, '2. parmak', 2]], { el: 'L', h: 'Parmağını söylüyorum. Sol elin çoğu insanda daha tembeldir, acele etme.' }),
        cal('sol1', { hand: 'L', t: 'Sol elin ilk şarkısı', h: 'Sol elin tuşları turuncu yanar.' }),
        tem('sol1', 60, { hand: 'L', t: 'Zamanında' }),
      ] },
      { id: '4b', t: 'Fa anahtarı', d: 'Alttaki portenin durakları.', dk: 5, c: [
        yaz('Fa anahtarı', por('L', 'F3:2 C3:2', ['Fa', 'Do']) + '<p>Alttaki portede <b>fa anahtarı</b> vardır, genelde sol el okur. İki noktası <b>dördüncü çizgiyi</b> arasına alır: o çizgi <b>Fa</b>.</p><p>İkinci durak <b>Do</b>: alttan ikinci aralık.</p>'),
        oku('L', [48, 53], 6, { ad: 1, t: 'İki durak' }),
        yaz('Aralarını doldur', por('L', 'C3:1 D3:1 E3:1 F3:1 G3:1', ['Do', 'Re', 'Mi', 'Fa', 'Sol']) + '<p>Yine aynı kural: çizgiden aralığa bir adım, yan tuş. <b>Dikkat:</b> aynı yerdeki nota iki anahtarda <b>farklı</b> okunur.</p>'),
        oku('L', [48, 50, 52], 6, { ad: 1, t: 'Do, Re, Mi' }),
        oku('L', LH, 9, { t: 'Beşi karışık, adı yok' }),
        sor('Fa anahtarının iki noktasının arasındaki çizgi?', ['Fa', 'Sol', 'Do'], 0, 'Adı da oradan gelir.', { sr: 1 }),
      ], sr: [48, 50, 52, 53, 55] },
      { id: '4c', t: 'Sol elle çal', d: 'Beş tuş, sonra Neşeye Övgü solda.', dk: 5, c: [
        oku('L', LH, 6, { t: 'Isınma: oku ve bas' }),
        cal('sol2', { hand: 'L', t: 'Sol elde beş tuş', ip: 'stuck', names: 0 }),
        tem('sol2', 60, { hand: 'L', t: 'Zamanında', ip: 'stuck', names: 0 }),
        cal('odeL', { hand: 'L', t: 'Neşeye Övgü, sol elle', ip: 'stuck', names: 0 }),
        tem('odeL', 70, { hand: 'L', t: 'Zamanında', ip: 'stuck', names: 0 }),
      ] },
      { id: '4d', t: 'Soru ve cevap', d: 'Eller sırayla konuşur.', dk: 5, c: [
        yaz('Büyük porte', '<p>Piyanoda iki porte <b>birlikte</b> okunur: üstte sağ el (<b>mavi</b>), altta sol el (<b>turuncu</b>). Orta Do ikisinin tam arasındadır.</p>' + kb([[48, 5, 'L'], [50, 4, 'L'], [52, 3, 'L'], [53, 2, 'L'], [55, 1, 'L'], [60, 1], [62, 2], [64, 3], [65, 4], [67, 5]]) + '<p>İki elini de yerine koy. Bir el çalarken öteki de tuşların üstünde beklesin.</p>'),
        oku('both', RH.concat(LH), 10, { t: 'Hangi el, hangi tuş?' }),
        cal('konus', { hand: 'both', t: 'Soru ve cevap', ip: 'stuck', h: 'Sağ el sorar, sol el cevap verir.' }),
        tem('konus', 60, { hand: 'both', t: 'Zamanında', ip: 'stuck' }),
        tem('konus', 80, { hand: 'both', t: 'Biraz hızlı', ip: 'stuck', names: 0 }),
      ] },
    ], test: [oku('L', LH, 6, { t: 'Sol el: oku ve bas' }), oku('both', RH.concat(LH), 6, { t: 'İki el karışık' }), cal('konus2', { hand: 'both', t: 'Hiç görmediğin parça', ip: 'off', names: 0 })] },

    { id: 'u5', sarki: ['mary', 'jingle'], t: 'İki el birlikte', d: 'Piyanonun en heyecanlı anı.', L: [
      { id: '5a', t: 'Aynı anda bas', d: 'Önce ayna gibi: iki elde aynı parmaklar.', dk: 4, c: [
        yaz('Beynin yeni bir şey öğreniyor', '<p>İki eli birlikte çalmak ilk başta <b>herkese</b> garip gelir. Yavaş başla; birkaç gün içinde oturur.</p><p>En kolayı <b>aynı parmaklar</b>: iki başparmak birlikte, iki işaret parmağı birlikte.</p>' + kb([[55, 1, 'L'], [60, 1]])),
        bas('İki tuşa birlikte bas', [[[55, 60], 'İki başparmak: Sol ve Orta Do'], [[53, 62], 'İki 2. parmak: Fa ve Re'], [[52, 64], 'İki 3. parmak: Mi ve Mi'], [[53, 62], 'İki 2. parmak'], [[55, 60], 'İki başparmak']], { goster: 1, el: 'both' }),
        cal('ayna', { hand: 'both', t: 'Ayna', h: 'Eller aynı anda uzaklaşır, sonra yaklaşır.' }),
        tem('ayna', 60, { hand: 'both', t: 'Zamanında' }),
      ] },
      { id: '5b', t: 'Sol el tutar, sağ el yürür', d: 'Şarkıların çoğu böyle kurulur.', dk: 6, c: [
        yaz('Önce ayrı, sonra birlikte', '<p>Sağ el ezgiyi çalar, sol el <b>uzun bir nota tutar</b>. Bundan sonra her parçada aynı yol: <b>sağ el → sol el → iki el</b>.</p><p>Birlikteyken takılırsan şunu yap: önce yalnız <b>iki elin birlikte bastığı</b> yerleri çal.</p>'),
        cal('tut', { t: 'Yalnız sağ el', ip: 'stuck' }),
        cal('tut', { hand: 'L', t: 'Yalnız sol el', ip: 'stuck' }),
        cal('tut', { hand: 'both', t: 'İki el, seni beklerim', ip: 'stuck' }),
        tem('tut', 50, { hand: 'both', t: 'Çok yavaş tempoda', ip: 'stuck' }),
        tem('tut', 70, { hand: 'both', t: 'Biraz hızlı', ip: 'stuck' }),
      ] },
      { id: '5c', t: 'Üç vuruşlu ölçü', d: 'Vals: BİR iki üç.', dk: 5, c: [
        yaz('3/4: vals gibi', '<p>Bu sefer her ölçüde <b>üç</b> vuruş var: <b>BİR</b> iki üç, <b>BİR</b> iki üç.</p>' + rit([3]) + '<p>Yanındaki <b>nokta</b> notayı yarısı kadar uzatır: 2 + 1 = <b>3 vuruş</b>.</p>' + hear(['Dinle', 'C3:.5:1 E3+G3:.5:.45 E3+G3:.5:.45 C3:.5:1 E3+G3:.5:.45 E3+G3:.5:.45 C3+E3+G3:1.5:.9'])),
        sor('Noktalı ikilik kaç vuruş?', ['2', '3', '4'], 1, '2 + yarısı = 3.', { x: rit([3]), sr: 1 }),
        vur('Üçe kadar say', 96, ['1 1 1', '3', '2 1', '1 1 1', '2 1', '3'], { beats: 3 }),
        cal('vals', { t: 'Sağ el', ip: 'stuck' }),
        cal('vals', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('vals', 60, { hand: 'both', t: 'Zamanında', ip: 'stuck' }),
      ] },
      { id: '5d', t: 'Mary’nin Kuzusu', d: 'İki elle ilk tam şarkın.', dk: 6, c: [
        cal('mary', { hand: 'L', t: 'Önce sol el', ip: 'stuck', h: 'Sol elde yalnız iki nota var: Do ve Sol.' }),
        cal('mary', { hand: 'both', t: 'İlk yarısı', b: [0, 3], ip: 'stuck' }),
        cal('mary', { hand: 'both', t: 'İkinci yarısı', b: [4, 7], ip: 'stuck' }),
        tem('mary', 60, { hand: 'both', t: 'Tamamı, yavaş', ip: 'stuck' }),
        tem('mary', 80, { hand: 'both', t: 'Tamamı, hızlı', ip: 'stuck', names: 0 }),
      ] },
      { id: '5e', t: 'Jingle Bells', d: 'Uzun bir şarkıyı bölerek öğren.', dk: 8, c: [
        yaz('Uzun şarkı nasıl öğrenilir?', '<p>Baştan sona çalıp durma. <b>Dört ölçü</b> al, rahat olana kadar çal, sonra sıradaki dörde geç, en son birleştir.</p><p>Dikkat et: 9–12. ölçüler ilk dört ölçünün <b>aynısı</b>. Yani öğrenecek yalnız 12 ölçü var.</p>'),
        cal('jingle', { t: '1–4: sağ el', b: [0, 3], ip: 'stuck' }),
        cal('jingle', { t: '5–8: sağ el', b: [4, 7], ip: 'stuck' }),
        cal('jingle', { hand: 'both', t: '1–8: iki el', b: [0, 7], ip: 'stuck' }),
        cal('jingle', { hand: 'both', t: '9–16: iki el', b: [8, 15], ip: 'stuck' }),
        tem('jingle', 60, { hand: 'both', t: 'Tamamı', ip: 'stuck' }),
      ] },
    ], test: [cal('tut2', { hand: 'both', t: 'Hiç görmediğin iki elli parça', ip: 'off', names: 0 }), tem('tut2', 60, { hand: 'both', t: 'Zamanında', ip: 'off', names: 0 }), sor('3/4’lük ölçüde kaç vuruş var?', ['3', '4', '7'], 0, 'Üstteki sayı söyler.')] },

    { id: 'u6', sarki: ['ode', 'london'], t: 'Sekizlikler ve duygu', d: 'Hızlı notalar, noktalı ritim, yumuşak ve güçlü çalma.', L: [
      { id: '6a', t: 'Bir-ve, iki-ve', d: 'Bir vuruşa iki nota.', dk: 5, c: [
        yaz('Sekizlik', rit([1, 1, 0.5, 0.5, 1]) + '<p><b>Sekizlik</b> yarım vuruştur; bir vuruşa iki tane sığar. Yan yana gelince üstten bir çizgiyle bağlanırlar. “<b>bir-ve, iki-ve</b>” diye say.</p>' + hear(['Dinle', 'C4:.7 C4:.7 C4:.35 C4:.35 C4:.7 C4:.7 C4:.7 C4:.35 C4:.35 C4:.7'])),
        vur('Sekizlikler', 72, ['1 1 1 1', '1 1 0.5 0.5 1', '0.5 0.5 1 0.5 0.5 1', '1 1 2']),
        sor('Bir ikilik kaç sekizlik eder?', ['2', '4', '8'], 1, 'İki vuruş, her vuruşta iki sekizlik.', { sr: 1 }),
        cal('kosu', { t: 'Koşu, sağ el', ip: 'stuck' }),
        cal('kosu', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('kosu', 60, { hand: 'both', t: 'Zamanında', ip: 'stuck' }),
      ] },
      { id: '6b', t: 'Noktalı dörtlük', d: 'Neşeye Övgü’nün gerçek ritmi.', dk: 6, c: [
        yaz('Bir buçuk vuruş', rit([1.5, 0.5, 2]) + '<p>Noktalı dörtlük: 1 + yarım = <b>bir buçuk vuruş</b>. Arkasından gelen sekizlik “<b>ve</b>”ye düşer: “<b>bir</b>-ve-iki-<b>ve</b>, <b>üç</b>-dört”.</p>' + hear(['Dinle', 'C4:1.05 C4:.35 C4:1.4 C4:1.05 C4:.35 C4:1.4'])),
        vur('Uzun-kısa', 72, ['1 1 1 1', '1.5 0.5 2', '1 1 1 1', '1.5 0.5 2']),
        cal('ode', { t: 'Sağ el', b: [0, 3], ip: 'stuck' }),
        cal('ode', { hand: 'both', t: 'İki el, ilk yarı', b: [0, 3], ip: 'stuck' }),
        cal('ode', { hand: 'both', t: 'İki el, ikinci yarı', b: [4, 7], ip: 'stuck' }),
        tem('ode', 60, { hand: 'both', t: 'Tamamı', ip: 'stuck', names: 0 }),
      ] },
      { id: '6c', t: 'Bağlı ve kesik', d: 'Aynı notalar, iki ayrı dokunuş.', dk: 5, c: [
        yaz('Legato ve staccato', '<ul class="pl"><li><b>Legato</b> (bağlı): yeni tuşa basana kadar eskisini bırakma, araya sessizlik girmesin.</li><li><b>Staccato</b> (kesik): tuş sıcakmış gibi hemen çek.</li></ul>' + hear(['Legato', 'C4:.45 D4:.45 E4:.45 F4:.45 G4:1.2'], ['Staccato', 'C4:.1 r:.35 D4:.1 r:.35 E4:.1 r:.35 F4:.1 r:.35 G4:.12'])),
        sor('Hangisini duydun?', ['Legato', 'Staccato'], 1, 'Notaların arasında sessizlik vardı.', { n: 'E4:.1 r:.35 G4:.1 r:.35 E4:.1 r:.35 C4:.12' }),
        sor('Bu?', ['Legato', 'Staccato'], 0, 'Sesler birbirine değiyordu.', { n: 'G4:.45 F4:.45 E4:.45 D4:.45 C4:1.2' }),
        cal('dokun', { t: 'Legato çal', ip: 'stuck', h: 'Her notayı bir sonrakine bağla. Bitince “Çaldığını dinle”ye bas ve kendin karar ver: arada boşluk var mı?' }),
        cal('dokun', { t: 'Staccato çal', ip: 'stuck', h: 'Kısa ve hafif. Kolun değil, parmak ucun zıplasın.' }),
        liste('Kendini dinle', ['İki çalışım birbirinden açıkça farklıydı', 'Staccato’da bileğim gevşek kaldı']),
      ] },
      { id: '6d', t: 'Hafif ve gür', d: 'Müziğe duygu veren şey.', dk: 4, c: [
        yaz('p ve f', '<ul class="pl"><li><b>p</b> (piano): hafif</li><li><b>f</b> (forte): gür</li><li><b>&lt;</b> giderek gürleş · <b>&gt;</b> giderek hafifle</li></ul><p>Gür çalmak vurmak değildir: tuşa <b>daha hızlı in</b>, kolunun ağırlığını bırak. Hafif çalmak için tuşa yavaşça in.</p>' + hear(['Hafif', 'E4:.5:.3 G4:.5:.3 C5:1.2:.3'], ['Gür', 'E4:.5:1.1 G4:.5:1.1 C5:1.2:1.1'])),
        sor('Ne oldu?', ['Giderek gürleşti', 'Giderek hafifledi'], 0, 'Adı crescendo.', { n: 'C4:.4:.25 D4:.4:.4 E4:.4:.55 F4:.4:.75 G4:1.2:1.1' }),
        sor('p ne demek?', ['Pedal', 'Hafif çal', 'Parmak'], 1, 'piano: hafif.', { sr: 1 }),
        cal('odeR', { t: 'Hafif başla, giderek gürleş', ip: 'stuck', names: 0, h: 'İlk dört ölçü hafif, son dört ölçü gür. Bitince kendini dinle.' }),
      ] },
      { id: '6e', t: 'Azizler Geçerken', d: 'New Orleans’tan neşeli bir klasik.', dk: 8, c: [
        yaz('Birde değil, ikide gir', '<p>Şarkı eksik bir ölçüyle başlar: <b>“bir</b>, iki, üç, dört” yerine “<b>iki, üç, dört</b>”ten girersin. Her cümle böyle havadan başlar.</p>' + hear(['Dinle', 'C4:.5 E4:.5 F4:.5 G4:2 C4:.5 E4:.5 F4:.5 G4:2 C4:.5 E4:.5 F4:.5 G4:1 E4:1 C4:1 E4:1 D4:1.8'])),
        cal('saints', { t: 'Sağ el, ilk yarı', b: [0, 7], ip: 'stuck' }),
        cal('saints', { t: 'Sağ el, ikinci yarı', b: [8, 15], ip: 'stuck' }),
        cal('saints', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('saints', 60, { hand: 'both', t: 'Zamanında', ip: 'stuck' }),
        tem('saints', 80, { hand: 'both', t: 'Neşeli', ip: 'stuck', names: 0 }),
      ] },
    ], test: [vur('Ritim sınavı', 72, ['1 0.5 0.5 1 1', '1.5 0.5 2', '0.5 0.5 1 2', '4']), cal('kosu2', { hand: 'both', t: 'Hiç görmediğin parça', ip: 'off', names: 0 }), sor('Legato ne demek?', ['Bağlı', 'Kesik', 'Hızlı'], 0, 'Sesler birbirine değer.')] },

    { id: 'u7', sarki: ['twinkle', 'frere', 'row', 'birthday'], t: 'Siyah tuşlar ve yeni yerler', d: 'Diyez, bemol; elini başka yere taşı, gam çal.', L: [
      { id: '7a', t: 'Diyez ve bemol', d: 'Siyah tuşların adı.', dk: 4, c: [
        yaz('Yarım adım yana', por('R', 'F4:1 F#4:1 B4:1 Bb4:1', ['Fa', 'Fa diyez', 'Si', 'Si bemol']) + '<ul class="pl"><li><b>♯ diyez:</b> hemen <b>sağdaki</b> tuş</li><li><b>♭ bemol:</b> hemen <b>soldaki</b> tuş</li></ul>' + kb([[66, 'Fa♯'], [70, 'Si♭']])),
        bas('Bul ve bas', [[66, 'Fa diyez'], [70, 'Si bemol'], [61, 'Do diyez'], [63, 'Mi bemol'], [68, 'Sol diyez']], { h: 'Önce beyaz tuşu bul, sonra yanındaki siyaha geç.' }),
        sor('Diyez notayı nereye götürür?', ['Hemen sağa', 'Hemen sola', 'Bir oktav yukarı'], 0, 'Yarım ses inceltir.', { sr: 1 }),
        oku('R', [65, 66, 67, 70, 71], 7, { t: 'Oku ve bas' }),
        yaz('İşaret ne kadar sürer?', '<p>Notanın önündeki işaret <b>o ölçünün sonuna kadar</b> geçerlidir. <b>♮ natürel</b> işareti kaldırır.</p><p>Aynı siyah tuşun iki adı olabilir: Fa diyez ile Sol bemol aynı tuştur.</p>'),
      ], sr: [66, 70] },
      { id: '7b', t: 'Elini taşı: Sol', d: 'Başparmak Sol’de, yeni bir şarkı.', dk: 5, c: [
        yaz('Yeni yer', kb([[67, 1], [69, 2], [71, 3], [72, 4], [74, 5]]) + por('R', 'G4:1 A4:1 B4:1 C5:1 D5:1', ['Sol', 'La', 'Si', 'Do', 'Re'])),
        oku('R', [67, 69, 71, 72, 74], 6, { ad: 1, t: 'Yeni notalar' }),
        oku('R', [67, 69, 71, 72, 74], 8, { t: 'Adı yok' }),
        cal('clair', { t: 'Ay Işığında: sağ el', ip: 'stuck' }),
        cal('clair', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('clair', 70, { hand: 'both', t: 'Zamanında', ip: 'stuck', names: 0 }),
      ], sr: [69, 71, 72, 74] },
      { id: '7c', t: 'Fa’dan başla', d: 'Si bemollü bir yer.', dk: 5, c: [
        yaz('Dördüncü parmak siyahta', kb([[65, 1], [67, 2], [69, 3], [70, 4], [72, 5]]) + '<p>Baştaki ♭ işareti (<b>donanım</b>) “bu parçada <b>bütün Si’ler bemol</b>” der. Notanın yanında ayrıca yazmaz; 4. parmağın hep siyah tuşta durur.</p>'),
        bas('Elini koy', [[65, 'Fa', 1], [67, 'Sol', 2], [69, 'La', 3], [70, 'Si bemol', 4], [72, 'Do', 5]], { goster: 1 }),
        cal('gol', { t: 'Göl kenarı: sağ el', ip: 'stuck' }),
        cal('gol', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('gol', 70, { hand: 'both', t: 'Zamanında', ip: 'stuck', names: 0 }),
        sor('Donanımda Si bemol varsa?', ['Yalnız ilk Si siyah', 'Bütün Si’ler siyah', 'Si çalınmaz'], 1, 'Natürel gelmedikçe parça boyunca.', { sr: 1 }),
      ] },
      { id: '7d', t: 'Do majör gamı', d: 'Başparmağı alttan geçirmenin sırrı.', dk: 6, c: [
        yaz('Beş parmak, sekiz nota', '<p>Sekiz notaya beş parmak yetmez. Çözüm: 1-2-3 çal, <b>başparmağını elin altından geçir</b>, yeniden 1’den başla.</p>' + kb([[60, 1], [62, 2], [64, 3], [65, 1], [67, 2], [69, 3], [71, 4], [72, 5]]) + '<p>Kolun düz aksın, dirseğin havaya kalkmasın.</p>'),
        bas('Yalnız geçiş', [[60, 'Do', 1], [62, 'Re', 2], [64, 'Mi', 3], [65, 'Fa: başparmak alttan', 1], [64, 'Mi: 3. parmak üstten', 3], [62, 'Re', 2], [60, 'Do', 1]], { goster: 1 }),
        cal('gam', { t: 'Sağ el', ip: 'stuck' }),
        cal('gam', { hand: 'L', t: 'Sol el', ip: 'stuck', h: 'Sol elde çıkarken 5-4-3-2-1, sonra 3. parmak başparmağın üstünden geçer.' }),
        tem('gam', 60, { t: 'Sağ el, eşit aralıklarla', ip: 'stuck' }),
      ] },
      { id: '7e', t: 'Küçük Yıldız', d: '“Daha dün annemizin” ezgisi, iki elle.', dk: 7, c: [
        yaz('Bir tuş uzan', '<p>Bu ezgi <b>La</b>’ya çıkar: 5. parmağın Sol’den La’ya uzanır, elin azıcık açılır, sonra geri döner.</p>'),
        cal('twinkle', { t: '1–4: sağ el', b: [0, 3], ip: 'stuck' }),
        cal('twinkle', { hand: 'both', t: '1–4: iki el', b: [0, 3], ip: 'stuck' }),
        cal('twinkle', { hand: 'both', t: '5–8: iki el', b: [4, 7], ip: 'stuck' }),
        tem('twinkle', 60, { hand: 'both', t: 'Tamamı', ip: 'stuck', names: 0 }),
      ] },
      { id: '7f', t: 'Tembel Çocuk', d: 'Frère Jacques: her cümle iki kez.', dk: 7, c: [
        cal('frere', { t: 'Sağ el', ip: 'stuck' }),
        cal('frere', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('frere', 60, { hand: 'both', t: 'Yavaş', ip: 'stuck', names: 0 }),
        tem('frere', 80, { hand: 'both', t: 'Hızlı', ip: 'stuck', names: 0 }),
      ] },
    ], test: [oku('R', [66, 67, 69, 70, 71, 72, 74], 8, { t: 'Oku ve bas' }), cal('gam', { t: 'Do majör gamı, sağ el', ip: 'off' }), sor('Bemol nereye götürür?', ['Hemen sağa', 'Hemen sola'], 1, 'Yarım ses kalınlaştırır.')] },

    { id: 'u8', sarki: ['silent', 'clair'], t: 'Akorlar', d: 'Üç tuş birden: binlerce şarkının eşliği.', L: [
      { id: '8a', t: 'Do akoru', d: 'Bir çal, bir atla, bir çal.', dk: 4, c: [
        yaz('Üç sesli akor', kb([[60, 1], [64, 3], [67, 5]]) + por('R', 'C4+E4+G4:2', ['Do akoru']) + '<p>Bir tuş çal, birini atla, bir daha, bir daha: <b>Do–Mi–Sol</b>. Üçü birlikte <b>Do majör akoru</b> olur. Parmaklar <b>1-3-5</b>.</p>'),
        bas('Önce tek tek, sonra birlikte', [[60, 'Do', 1], [64, 'Mi', 3], [67, 'Sol', 5], [[60, 64, 67], 'Üçü birden'], [[60, 64, 67], 'Bir daha, tam aynı anda']], { goster: 1 }),
        yaz('Majör ve minör', '<p>Ortadaki tuşu yarım adım sola al (Mi → Mi bemol): akor <b>hüzünlenir</b>. Buna <b>minör</b> denir.</p>' + hear(['Majör', 'C4+E4+G4:1.6'], ['Minör', 'C4+Eb4+G4:1.6'])),
        sor('Hangisi?', ['Majör (parlak)', 'Minör (hüzünlü)'], 1, 'Ortadaki ses yarım adım kalındı.', { n: 'D4+F4+A4:1.8' }),
        sor('Bu?', ['Majör (parlak)', 'Minör (hüzünlü)'], 0, 'Parlak ve rahat: majör.', { n: 'F4+A4+C5:1.8' }),
        bas('Do minör', [[[60, 63, 67], 'Do, Mi bemol, Sol'], [[60, 64, 67], 'Şimdi Do majör']], { goster: 1 }),
      ] },
      { id: '8b', t: 'Fa ve Sol akorları', d: 'Üç akorla yüzlerce şarkı.', dk: 5, c: [
        yaz('En yakın yol', '<p>Elini zıplatma: ortak tuşlar yerinde kalsın, ötekiler bir iki tuş kaysın.</p><p><b>Fa akoru:</b> Do–Fa–La</p>' + kb([[60, 1], [65, 3], [69, 5]]) + '<p><b>Sol akoru:</b> Si–Re–Sol</p>' + kb([[59, 1], [62, 2], [67, 5]])),
        bas('Akor değiştir', [[[60, 64, 67], 'Do akoru'], [[60, 65, 69], 'Fa akoru'], [[60, 64, 67], 'Do akoru'], [[59, 62, 67], 'Sol akoru'], [[60, 64, 67], 'Do akoru']], { goster: 1 }),
        cal('akor', { t: 'Sağ el akor çalar', ip: 'stuck' }),
        cal('akor', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('akor', 60, { hand: 'both', t: 'Zamanında', ip: 'stuck' }),
      ] },
      { id: '8c', t: 'Sol elde akor', d: 'Ezgi sağda, akorlar solda.', dk: 7, c: [
        yaz('Eşlik solda', kb([[48, 5, 'L'], [52, 3, 'L'], [55, 1, 'L']]) + '<p>Sol akoru yerine daha kolay bir komşusunu kullanacağız: <b>Sol 7</b> (Si–Fa–Sol). Başparmağın Sol’den hiç kalkmaz.</p>' + kb([[47, 5, 'L'], [53, 2, 'L'], [55, 1, 'L']])),
        bas('Do ↔ Sol 7', [[[48, 52, 55], 'Do akoru'], [[47, 53, 55], 'Sol 7'], [[48, 52, 55], 'Do akoru'], [[47, 53, 55], 'Sol 7'], [[48, 52, 55], 'Do akoru']], { goster: 1, el: 'L' }),
        cal('akorL', { hand: 'L', t: 'Üç akor', ip: 'stuck' }),
        cal('maryA', { hand: 'L', t: 'Mary: yalnız akorlar', ip: 'stuck' }),
        cal('maryA', { hand: 'both', t: 'Ezgi ve akor', ip: 'stuck' }),
        tem('maryA', 50, { hand: 'both', t: 'Zamanında', ip: 'stuck' }),
      ] },
      { id: '8d', t: 'Um-pa-pa', d: 'Akoru parçala: vals ve kırık akor.', dk: 7, c: [
        yaz('Akoru böl', '<p>Akoru hep birden basmak yerine <b>bölersen</b> eşlik canlanır.</p><ul class="pl"><li><b>Vals:</b> bas – akor – akor</li><li><b>Kırık akor:</b> alt – üst – orta – üst</li></ul>' + hear(['Vals', 'C3:.45:1 E3+G3:.45:.5 E3+G3:.45:.5 B2:.45:1 F3+G3:.45:.5 F3+G3:.45:.5 C3+E3+G3:1.4:.9'], ['Kırık akor', 'C3:.3 G3:.3 E3:.3 G3:.3 B2:.3 G3:.3 F3:.3 G3:.3 C3+E3+G3:1.4'])),
        cal('valsA', { hand: 'L', t: 'Sol el: um-pa-pa', ip: 'stuck' }),
        cal('valsA', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('valsA', 50, { hand: 'both', t: 'Zamanında', ip: 'stuck' }),
        cal('alb', { hand: 'L', t: 'Kırık akor (Alberti bası)', ip: 'stuck', h: 'Mozart’ın çok kullandığı bir eşlik.' }),
      ] },
    ], test: [bas('Akoru bul', [[[60, 64, 67], 'Sağ el: Do akoru'], [[60, 65, 69], 'Sağ el: Fa akoru (Do–Fa–La)'], [[59, 62, 67], 'Sağ el: Sol akoru (Si–Re–Sol)']], {}), cal('akorL', { hand: 'L', t: 'Sol elde üç akor', ip: 'off' }), sor('Minör akor majörden nasıl ayrılır?', ['Ortadaki ses yarım adım kalın', 'Daha gür çalınır', 'Dört sesi var'], 0, 'Mi yerine Mi bemol.')] },

    { id: 'u9', sarki: ['gymno'], t: 'Pedal', d: 'Ayağınla sesleri birbirine bağla.', L: [
      { id: '9a', t: 'Pedalı tanı', d: 'Ne işe yarar, nasıl takılır, ayak nereye?', dk: 4, ped: [0, 1, 2], c: [{ k: 'pedal' }, sor('Topuğun nerede durur?', ['Havada', 'Hep yerde', 'Pedalın üstünde'], 1, 'Yalnız ayak ucu iner kalkar.', { sr: 1 })] },
      { id: '9b', t: 'Bas ve kaldır', d: 'Önce nota, sonra ayak.', dk: 4, c: [
        yaz('Önce nota, sonra ayak', '<p>Parmağın tuşa basar, <b>hemen ardından</b> ayağın pedala basar. Notanın altında <b class="ptx">mor çizgi</b> varken ayağın basılı kalır.</p><p class="mut">Pedalın yoksa bu üniteyi atlayabilirsin, aldığında dönersin.</p>'),
        cal('p1', { hand: 'both', t: 'Bas ve kaldır' }),
        cal('p1', { hand: 'both', t: 'Bir daha, sesi dinleyerek' }),
      ] },
      { id: '9c', t: 'Temiz yenile', d: 'Akor değişince pedal da değişir.', dk: 5, c: [
        yaz('Kaldır, hemen bas', '<p>Yeni notaya bastığın <b>anda</b> ayağını kaldır, hemen geri bas. Eski ses silinir, yenisi sürer. Yapmazsan sesler birbirine karışır.</p><div class="row mid wrap"><button class="btn line" type="button" data-h="ped" data-t="▶ Temiz">▶ Temiz</button><button class="btn line" type="button" data-h="mud" data-t="▶ Bulanık">▶ Bulanık</button></div>'),
        cal('p2', { hand: 'both', t: 'Temiz yenile' }),
        cal('p3', { hand: 'both', t: 'İki elle pedal' }),
        sor('Pedal ne zaman yenilenir?', ['Yeni notaya basınca', 'Her saniyede bir', 'Hiç'], 0, 'Yeni ses gelir, eskisi silinir.', { sr: 1 }),
      ] },
    ], test: [cal('p3', { hand: 'both', t: 'İki elle pedal' }), sor('Önce hangisi?', ['Nota, sonra ayak', 'Ayak, sonra nota'], 0, 'Parmak basar, ayak hemen arkasından.')] },

    { id: 'u10', sarki: ['amazing', 'lullaby', 'canon'], t: 'Tonlar ve ilk bakış', d: 'Donanımı oku, hiç görmediğin parçayı çal.', L: [
      { id: '10a', t: 'Sol majör', d: 'Bir diyez: bütün Fa’lar siyah.', dk: 7, c: [
        yaz('Donanım', '<p>Anahtarın yanındaki işaretler parçanın <b>tonunu</b> söyler. Bir diyez varsa o <b>Fa diyez</b>’dir ve ton çoğunlukla <b>Sol majör</b>: şarkı Sol’de rahatlar.</p>' + hear(['Sol majör gamı', 'G4:.4 A4:.4 B4:.4 C5:.4 D5:.4 E5:.4 F#5:.4 G5:1.2'])),
        cal('solgam', { t: 'Gam, sağ el', ip: 'stuck' }), cal('solgam', { hand: 'L', t: 'Gam, sol el', ip: 'stuck' }),
        cal('clairU', { hand: 'both', t: 'Ay Işığında (tamamı)', ip: 'stuck', names: 0 }),
        tem('clairU', 60, { hand: 'both', t: 'Zamanında', ip: 'stuck', names: 0 }),
        sor('Donanımda bir diyez var. Hangi nota?', ['Do diyez', 'Fa diyez', 'Sol diyez'], 1, 'İlk diyez hep Fa’dır.', { sr: 1 }),
      ] },
      { id: '10b', t: 'La minör', d: 'İşaretsiz ama hüzünlü.', dk: 6, c: [
        yaz('Aynı tuşlar, başka ev', '<p><b>La minör</b> de yalnız beyaz tuşlarla yazılır, ama şarkı Do’da değil <b>La</b>’da rahatlar. Bu yüzden hüzünlü duyulur.</p>' + hear(['Do majör', 'C4:.4 E4:.4 G4:.4 E4:.4 C4:1.2'], ['La minör', 'A3:.4 C4:.4 E4:.4 C4:.4 A3:1.2'])),
        cal('aksam', { t: 'Akşam: sağ el', ip: 'stuck' }), cal('aksam', { hand: 'both', t: 'İki el', ip: 'stuck' }),
        tem('aksam', 60, { hand: 'both', t: 'Zamanında', ip: 'stuck', names: 0 }),
        cal('lagam', { t: 'La minör gamı', ip: 'stuck', h: 'Yedinci ses Sol diyez: eve dönüşü güçlendirir.' }),
      ] },
      { id: '10c', t: 'İlk bakışta çal', d: 'Her seferinde yepyeni bir parça.', dk: 5, c: [
        yaz('Hiç durma', '<p>Yanlış bassan da <b>geri dönme</b>. Vuruşu korumak doğru notadan önemlidir: bir orkestrada çaldığını düşün.</p><p>Önce bak: ilk nota, ritim, atlamalar. Sonra çal.</p>'),
        { k: 'desifre', lv: 0, m: 'wait', t: 'Yeni parça: seni beklerim' }, { k: 'desifre', lv: 0, m: 'tempo', pct: 80, t: 'Yeni parça: durmadan' }, { k: 'desifre', lv: 1, m: 'wait', t: 'Yeni parça: iki el sırayla' }, { k: 'desifre', lv: 1, m: 'tempo', pct: 70, t: 'Yeni parça: durmadan' },
      ] },
      { id: '10d', t: 'Ev sesi', d: 'Kulağınla şarkının bittiği yeri bul.', dk: 4, c: [
        yaz('Şarkı nerede biter?', '<p>Her şarkının dönüp rahatladığı bir <b>ev sesi</b> vardır. Kulağın bunu zaten biliyor; şimdi adını koyuyoruz.</p>' + hear(['Evde bitti', 'C4:.5 D4:.5 E4:.5 F4:.5 D4:.5 B3:.5 C4:1.5'], ['Yolda kaldı', 'C4:.5 D4:.5 E4:.5 F4:.5 E4:.5 C4:.5 B3:1.5'])),
        sor('Evde mi, yolda mı?', ['Evde bitti', 'Yolda kaldı'], 0, 'Rahatladı: Do’ya döndü.', { n: 'G4:.5 E4:.5 F4:.5 D4:.5 B3:.5 D4:.5 C4:1.6' }),
        sor('Peki bu?', ['Evde bitti', 'Yolda kaldı'], 1, 'Re’de asılı kaldı, devamı gelecek gibi.', { n: 'C4:.5 E4:.5 G4:.5 E4:.5 F4:.5 E4:.5 D4:1.6' }),
        sor('Bu?', ['Evde bitti', 'Yolda kaldı'], 0, 'Sol majörde Sol’e döndü.', { n: 'B4:.5 D5:.5 C5:.5 A4:.5 F#4:.5 A4:.5 G4:1.6' }),
        bas('Ezgiyi sen bitir', [[60, 'Ev sesine bas (Do majör)'], [67, 'Sol majörün ev sesine bas'], [65, 'Fa majörün ev sesine bas']], { adsiz: 1 }),
      ] },
    ], test: [{ k: 'desifre', lv: 1, m: 'wait', t: 'Hiç görmediğin parça' }, sor('Bir diyezli majör ton?', ['Sol majör', 'Fa majör', 'Do majör'], 0, 'Fa diyez.'), sor('La minörün donanımı?', ['Boş', 'Bir diyez', 'Bir bemol'], 0, 'Do majörle aynı.')] },

    { id: 'u11', t: 'Gerçek eserler', d: 'Bestecilerin yazdığı notalar. Artık piyano çalıyorsun.', L: [
      { id: '11a', t: 'Bir parça nasıl çalışılır?', d: 'Aynı sürede daha çok öğren.', dk: 4, c: [
        yaz('Küçük ve doğru', '<ul class="pl"><li>Bir seferde <b>1–4 ölçü</b>.</li><li><b>Hatasız çalabildiğin hızda</b> başla.</li><li><b>Üst üste üç kez doğru</b> olunca geç.</li><li>Takıldığın yeri bir öncesi ve bir sonrasıyla ayır.</li></ul>'),
        yaz('Karıştır ve ara ver', '<p>Bir parçayı yarım saat tekrarlamak yerine <b>arada başka şeye geç</b>, sonra dön. O an zor gelir ama daha kalıcı olur.</p><p>Her gün 20 dakika, haftada bir iki saatten iyidir: öğrendiğin şey <b>uykuda</b> oturur.</p>'),
        sor('Üç doğru sayarken ikincide hata yaptın?', ['İki doğru sayılır', 'Baştan sayarım'], 1, 'Parmakların doğruyu ezberlesin.', { sr: 1 }),
        sor('Hangisi daha kalıcı?', ['Haftada bir iki saat', 'Her gün 20 dakika'], 1, 'Araya giren uyku pekiştirir.', { sr: 1 }),
      ] },
      { id: '11b', t: 'Melodi (Schumann)', d: 'Çocukları için yazdığı albümün ilk parçası.', dk: 30, c: [{ k: 'proje', id: 'e-melodi' }] },
      { id: '11c', t: 'Aria (Bach defteri)', d: 'Bach ailesinin nota defterinden.', dk: 30, c: [{ k: 'proje', id: 'e-aria515' }] },
      { id: '11d', t: 'Sol Majör Menuet', d: 'Piyano öğrenen herkesin çaldığı parça.', dk: 40, c: [{ k: 'proje', id: 'e-menuetsol' }] },
      { id: '11e', t: 'Sessiz Fırtına', d: 'Senin için bestelenen parça.', dk: 60, c: [{ k: 'proje', id: 'firtina' }] },
    ] },
  ];
  /* ritim kartı → parça */
  NO.kursRitim = function (c) {
    const bar = (t) => t.split(' ').map((x) => (x[0] === '-' ? 'r:' + x.slice(1) : 'C4:' + x + ':2')).join(' ');
    const s = build({ title: c.t, tempo: c.tempo, beats: c.beats || 4, R: c.b.map(bar), L: [] }); s.rhythm = true; return s;
  };
  NO.kursEl = EL; NO.kursSvg = { eller, otur, kavis };
})(typeof window !== 'undefined' ? (window.NO = window.NO || {}) : (globalThis.NO = globalThis.NO || {}));
