/* Şarkı listesi (devamı) ve ritim dersleri. Ezgilerin hepsi telifsiz (kamu malı); düzenlemeler bu uygulama için yazıldı. */
(function (NO) {
  'use strict';
  const build = NO.buildSong;
  const rep = (x, n) => Array(n).fill(x);
  const song = (id, title, level, desc, def) => ({ id, title, level, desc, make: () => build(Object.assign({ title }, def)) });

  const MORE = [
    song('buns', 'Üç nota (Hot Cross Buns)', 'Çok kolay', 'Sadece Mi, Re, Do. Klavyeye ilk kez oturan için en kısa şarkı.', {
      tempo: 90,
      R: ['E4:1 D4:1 C4:2', 'E4:1 D4:1 C4:2', 'C4:0.5 C4:0.5 C4:0.5 C4:0.5 D4:0.5 D4:0.5 D4:0.5 D4:0.5', 'E4:1 D4:1 C4:2'],
      L: ['C3:4', 'C3:4', 'C3:2 G3:2', 'C3:4'],
    }),
    song('clair', 'Ay Işığında (Au clair de la lune)', 'Çok kolay', 'Sakin bir Fransız ninnisi. Sol majör: sağ el Re’den başlar, bir tane siyah tuş var.', {
      tempo: 92, fifths: 1,
      R: ['G4:1 G4:1 G4:1 A4:1', 'B4:2 A4:2', 'G4:1 B4:1 A4:1 A4:1', 'G4:4', 'A4:1 A4:1 A4:1 A4:1', 'E4:2 E4:2', 'A4:1 G4:1 F#4:1 E4:1', 'D4:4', 'G4:1 G4:1 G4:1 A4:1', 'B4:2 A4:2', 'G4:1 B4:1 A4:1 A4:1', 'G4:4'],
      L: ['G3:4', 'G3:2 D3:2', 'G3:2 D3:2', 'G3:4', 'D3:4', 'C3:4', 'D3:4', 'D3:4', 'G3:4', 'G3:2 D3:2', 'G3:2 D3:2', 'G3:4'],
    }),
    song('row', 'Kürek Çek (Row Your Boat)', 'Çok kolay', 'Altı sekizlik ölçü: sallanan bir kayık gibi iki büyük vuruş say.', {
      tempo: 105, beats: 6, beatType: 8,
      R: ['C4:1.5 C4:1.5', 'C4:1 D4:0.5 E4:1.5', 'E4:1 D4:0.5 E4:1 F4:0.5', 'G4:3', 'C5:0.5 C5:0.5 C5:0.5 G4:0.5 G4:0.5 G4:0.5', 'E4:0.5 E4:0.5 E4:0.5 C4:0.5 C4:0.5 C4:0.5', 'G4:1 F4:0.5 E4:1 D4:0.5', 'C4:3'],
      L: ['C3:3', 'C3:3', 'C3:3', 'C3:3', 'C3:3', 'C3:3', 'G3:3', 'C3:3'],
    }),
    song('frere', 'Tembel Çocuk (Frère Jacques)', 'Kolay', 'Her cümle iki kez gelir: ilkinde öğren, ikincisinde rahat çal.', {
      tempo: 100,
      R: [...rep('C4:1 D4:1 E4:1 C4:1', 2), ...rep('E4:1 F4:1 G4:2', 2), ...rep('G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1', 2), ...rep('C4:1 G3:1 C4:2', 2)],
      L: [...rep('C3:4', 6), ...rep('C3:1 G2:1 C3:2', 2)],
    }),
    song('london', 'Londra Köprüsü (London Bridge)', 'Kolay', 'Noktalı notayla ilk tanışma: ilk nota biraz uzun, sonraki kısa.', {
      tempo: 104,
      R: ['G4:1.5 A4:0.5 G4:1 F4:1', 'E4:1 F4:1 G4:2', 'D4:1 E4:1 F4:2', 'E4:1 F4:1 G4:2', 'G4:1.5 A4:0.5 G4:1 F4:1', 'E4:1 F4:1 G4:2', 'D4:2 G4:2', 'E4:1 C4:3'],
      L: ['C3:4', 'C3:4', 'G3:4', 'C3:4', 'C3:4', 'C3:4', 'G3:4', 'C3:4'],
    }),
    song('birthday', 'İyi ki Doğdun (Happy Birthday)', 'Kolay', 'Üç vuruşlu ölçü. Doğum gününde çalarsın.', {
      tempo: 96, beats: 3, pickup: 1,
      R: ['G4:0.75 G4:0.25', 'A4:1 G4:1 C5:1', 'B4:2 G4:0.75 G4:0.25', 'A4:1 G4:1 D5:1', 'C5:2 G4:0.75 G4:0.25', 'G5:1 E5:1 C5:1', 'B4:1 A4:1 F5:0.75 F5:0.25', 'E5:1 C5:1 D5:1', 'C5:3'],
      L: ['r:1', 'C3:3', 'G3:3', 'G3:3', 'C3:3', 'C3:3', 'F3:3', 'C3:2 G3:1', 'C3:3'],
    }),
    song('silent', 'Sessiz Gece (Silent Night)', 'Kolay', 'Yavaş ve yumuşak. Sağ el yukarı çıkıp geri döner, sol el her ölçüde tek nota.', {
      tempo: 84, beats: 3,
      R: [...rep('G4:1.5 A4:0.5 G4:1|E4:3', 2).join('|').split('|'), 'D5:2 D5:1', 'B4:3', 'C5:2 C5:1', 'G4:3', ...rep('A4:2 A4:1|C5:1.5 B4:0.5 A4:1|G4:1.5 A4:0.5 G4:1|E4:3', 2).join('|').split('|'), 'D5:2 D5:1', 'F5:1.5 D5:0.5 B4:1', 'C5:3', 'E5:3', 'C5:1.5 G4:0.5 E4:1', 'G4:1.5 F4:0.5 D4:1', 'C4:3'],
      L: ['C3', 'C3', 'C3', 'C3', 'G3', 'G3', 'C3', 'C3', 'F3', 'F3', 'C3', 'C3', 'F3', 'F3', 'C3', 'C3', 'G3', 'G3', 'C3', 'C3', 'C3', 'G3', 'C3'].map((x) => x + ':3'),
    }),
    song('amazing', 'Amazing Grace', 'Kolay–Orta', 'Üç vuruşlu, geniş sesli bir ezgi. Uzun notaları sonuna kadar tutmayı öğretir.', {
      tempo: 80, beats: 3, pickup: 1,
      R: ['G4:1', 'C5:2 E5:0.5 C5:0.5', 'E5:2 D5:1', 'C5:2 A4:1', 'G4:2 G4:1', 'C5:2 E5:0.5 C5:0.5', 'E5:2 D5:1', 'G5:3', 'r:2 E5:1', 'G5:2 E5:0.5 C5:0.5', 'E5:2 D5:1', 'C5:2 A4:1', 'G4:2 G4:1', 'C5:2 E5:0.5 C5:0.5', 'E5:2 D5:1', 'C5:3'],
      L: ['r:1', 'C3:3', 'C3:3', 'F3:3', 'C3:3', 'C3:3', 'C3:3', 'G3:3', 'G3:3', 'C3:3', 'C3:3', 'F3:3', 'C3:3', 'C3:3', 'G3:3', 'C3:3'],
    }),
    song('lullaby', 'Ninni (Brahms)', 'Kolay–Orta', 'Yumuşak çal. Sağ el bir oktav yukarı sıçrar: 1. ve 5. parmak.', {
      tempo: 76, beats: 3, pickup: 1,
      R: ['E4:0.5 E4:0.5', 'G4:2 E4:0.5 E4:0.5', 'G4:2 E4:0.5 G4:0.5', 'C5:1 B4:1.5 A4:0.5', 'A4:1 G4:1 D4:0.5 E4:0.5', 'F4:2 D4:0.5 E4:0.5', 'F4:2 D4:0.5 F4:0.5', 'B4:0.5 A4:0.5 G4:1 B4:1', 'C5:2 C4:0.5 C4:0.5', 'C5:2 A4:0.5 F4:0.5', 'G4:2 E4:0.5 C4:0.5', 'F4:1 G4:1 A4:1', 'G4:2 C4:0.5 C4:0.5', 'C5:2 A4:0.5 F4:0.5', 'G4:2 E4:0.5 C4:0.5', 'F4:1 E4:1 D4:1', 'C4:3'],
      L: ['r:1', ...['C3', 'C3', 'C3', 'G2', 'G2', 'G2', 'G2', 'C3', 'F2', 'C3', 'G2', 'C3', 'F2', 'C3', 'G2', 'C3'].map((x) => x + ':3')],
    }),
    song('green', 'Greensleeves', 'Orta', 'Eski bir İngiliz ezgisi, hüzünlü La minör. Noktalı ritimler ve Sol♯ siyah tuşu.', {
      tempo: 84, beats: 6, beatType: 8, pickup: 0.5,
      R: ['A4:0.5', 'C5:1 D5:0.5 E5:0.75 F5:0.25 E5:0.5', 'D5:1 B4:0.5 G4:0.75 A4:0.25 B4:0.5', 'C5:1 A4:0.5 A4:0.75 G#4:0.25 A4:0.5', 'B4:1 G#4:0.5 E4:1 A4:0.5', 'C5:1 D5:0.5 E5:0.75 F5:0.25 E5:0.5', 'D5:1 B4:0.5 G4:0.75 A4:0.25 B4:0.5', 'C5:0.75 B4:0.25 A4:0.5 G#4:0.75 F#4:0.25 G#4:0.5', 'A4:3',
        'G5:1.5 G5:0.75 F#5:0.25 E5:0.5', 'D5:1 B4:0.5 G4:0.75 A4:0.25 B4:0.5', 'C5:1 A4:0.5 A4:0.75 G#4:0.25 A4:0.5', 'B4:1 G#4:0.5 E4:1.5', 'G5:1.5 G5:0.75 F#5:0.25 E5:0.5', 'D5:1 B4:0.5 G4:0.75 A4:0.25 B4:0.5', 'C5:0.75 B4:0.25 A4:0.5 G#4:0.75 F#4:0.25 G#4:0.5', 'A4:3'],
      L: ['r:0.5', 'A2:3', 'G2:3', 'F2:3', 'E2:3', 'A2:3', 'G2:3', 'A2:1.5 E2:1.5', 'A2:3', 'C3:3', 'G2:3', 'F2:3', 'E2:3', 'C3:3', 'G2:3', 'A2:1.5 E2:1.5', 'A2:3'],
    }),
    song('minuet', 'Sol Majör Menuet (Petzold / Bach defteri)', 'Orta', 'Piyano öğrenen herkesin çaldığı klasik. İki el ayrı ayrı şarkı söyler.', {
      tempo: 104, beats: 3, fifths: 1,
      R: ['D5:1 G4:0.5 A4:0.5 B4:0.5 C5:0.5', 'D5:1 G4:1 G4:1', 'E5:1 C5:0.5 D5:0.5 E5:0.5 F#5:0.5', 'G5:1 G4:1 G4:1', 'C5:1 D5:0.5 C5:0.5 B4:0.5 A4:0.5', 'B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5', 'F#4:1 G4:0.5 A4:0.5 B4:0.5 G4:0.5', 'A4:3',
        'D5:1 G4:0.5 A4:0.5 B4:0.5 C5:0.5', 'D5:1 G4:1 G4:1', 'E5:1 C5:0.5 D5:0.5 E5:0.5 F#5:0.5', 'G5:1 G4:1 G4:1', 'C5:1 D5:0.5 C5:0.5 B4:0.5 A4:0.5', 'B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5', 'A4:1 B4:0.5 A4:0.5 G4:0.5 F#4:0.5', 'G4:3'],
      L: ['G3+B3:2 A3:1', 'B3:3', 'C4:3', 'B3:3', 'A3:3', 'G3:3', 'D4:1 B3:1 G3:1', 'D4:1 D3:0.5 C4:0.5 B3:0.5 A3:0.5', 'B3:2 A3:1', 'G3:1 B3:1 G3:1', 'C4:3', 'B3:1 C4:0.5 B3:0.5 A3:0.5 G3:0.5', 'A3:2 F#3:1', 'G3:2 B3:1', 'C4:1 D4:1 D3:1', 'G3:2 G2:1'],
    }),
    song('gymno', 'Gymnopédie No. 1 (Satie), giriş', 'Orta', 'Çok yavaş ve huzurlu. Sol el bastan akora sıçrar: önce sol eli rahatlat.', {
      tempo: 66, beats: 3, fifths: 2, pedal: 'bar',
      R: ['r:3', 'r:3', 'r:3', 'r:3', 'r:1 F#5:1 A5:1', 'G5:1 F#5:1 C#5:1', 'B4:1 C#5:1 D5:1', 'A4:3', 'F#4:3'],
      L: ['G2:1 B3+D4+F#4:2', 'D2:1 A3+C#4+F#4:2', 'G2:1 B3+D4+F#4:2', 'D2:1 A3+C#4+F#4:2', 'G2:1 B3+D4+F#4:2', 'D2:1 A3+C#4+F#4:2', 'G2:1 B3+D4+F#4:2', 'D2:1 A3+C#4+F#4:2', 'G2:1 B3+D4:2'],
    }),
    song('moon', 'Ay Işığı Sonatı (Beethoven), giriş', 'Zor', 'Üçerli notalar hiç durmaz. Dört diyez var: siyah tuşlara dikkat. Sol el oktav çalar.', {
      tempo: 78, beats: 12, beatType: 8, fifths: 4,
      R: [rep('G#3:0.5:1 C#4:0.5:3 E4:0.5:5', 4).join(' '), rep('G#3:0.5:1 C#4:0.5:3 E4:0.5:5', 4).join(' '), rep('A3:0.5 C#4:0.5 E4:0.5', 2).concat(rep('A3:0.5 D4:0.5 F#4:0.5', 2)).join(' '), 'G#3:0.5 B#3:0.5 F#4:0.5 G#3:0.5:1 C#4:0.5:3 E4:0.5:5 G#3:0.5 C#4:0.5 D#4:0.5 F#3:0.5 B#3:0.5 D#4:0.5', 'E3:0.5 G#3:0.5 C#4:0.5 ' + rep('G#3:0.5:1 C#4:0.5:3 E4:0.5:5', 3).join(' '), 'G#3+C#4+E4:6'],
      L: ['C#2+C#3:6', 'B1+B2:6', 'A1+A2:3 F#1+F#2:3', 'G#1+G#2:3 G#1+G#2:3', 'C#2+C#3:6', 'C#2+C#3:6'],
    }),
  ];
  const ORDER = ['Çok kolay', 'Kolay', 'Kolay–Orta', 'Orta', 'Zor'];
  NO.SONGS = MORE.slice(0, 1).concat(NO.SONGS, MORE.slice(1)).map((s, i) => [s, i]).sort((a, b) => ORDER.indexOf(a[0].level) - ORDER.indexOf(b[0].level) || a[1] - b[1]).map((x) => x[0]);
  NO.LEVEL_NAMES = ORDER;

  /* ---------- ritim: tek tuş, sadece zamanlama ---------- */
  // sayılar notanın kaç vuruş sürdüğü, "-" ile başlayan sayı sus
  const bar = (t) => t.split(' ').map((x) => (x[0] === '-' ? 'r:' + x.slice(1) : 'C4:' + x + ':2')).join(' ');
  const rhythm = (id, title, desc, tempo, bars, beats) => ({
    id, title, desc, level: 'Ritim',
    make: () => { const s = build({ title: 'Ritim: ' + title, tempo, beats: beats || 4, R: bars.map(bar), L: [] }); s.rhythm = true; return s; },
  });
  NO.RHYTHM = [
    rhythm('r1', 'Her vuruşta bir nota', 'Dörtlük notalar: 1, 2, 3, 4 diye sayarak bas.', 100, ['1 1 1 1', '1 1 1 1', '1 1 2', '1 1 1 1', '1 1 2', '1 1 1 1', '1 1 1 1', '4']),
    rhythm('r2', 'Uzun notalar', 'İkilik ve birlik: bas, sayı bitene kadar parmağını kaldırma.', 100, ['2 2', '4', '1 1 2', '4', '2 1 1', '2 2', '3 1', '4']),
    rhythm('r3', 'Suslar', 'Sus gelince elini kaldır, ama saymaya devam et.', 100, ['1 1 1 -1', '1 -1 1 -1', '1 1 -2', '2 -2', '1 -1 1 1', '-1 1 1 1', '1 1 1 -1', '4']),
    rhythm('r4', 'Sekizlikler', 'Bir vuruşta iki nota: “bir-ve, iki-ve” diye say.', 90, ['1 1 1 1', '0.5 0.5 1 1 1', '1 1 0.5 0.5 1', '0.5 0.5 1 0.5 0.5 1', '0.5 0.5 0.5 0.5 1 1', '1 0.5 0.5 2', '0.5 0.5 0.5 0.5 0.5 0.5 1', '4']),
    rhythm('r5', 'Noktalı notalar', 'Nokta, notayı yarısı kadar uzatır: “bir, iki-VE, üç, dört”.', 90, ['1 1 1 1', '1.5 0.5 1 1', '1.5 0.5 2', '1 1 1.5 0.5', '1.5 0.5 1.5 0.5', '2 1 1', '1.5 0.5 1 1', '4']),
    rhythm('r6', 'Üç vuruşlu (vals)', 'Ölçü üçe kadar sayılır: BİR, iki, üç.', 110, ['1 1 1', '2 1', '1 1 1', '3', '1 0.5 0.5 1', '2 1', '1.5 0.5 1', '3'], 3),
  ];

  /* notanın hangi vuruşlarda tutulduğu: "1", "2-3", "ve" */
  NO.countLabel = function (score, n) {
    const m = score.measures[NO.measureIndexAt(score, n.start)], u = 4 / m.beatType, at = (n.start - m.start) / u, k = Math.floor(at + 1e-6);
    if (at - k > 0.05) return Math.abs(at - k - 0.5) < 0.05 ? 've' : 'e';
    const last = k + Math.ceil(n.dur / u - 1e-6);
    return last > k + 1 ? k + 1 + '-' + last : String(k + 1);
  };
})(window.NO = window.NO || {});
