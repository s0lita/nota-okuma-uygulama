/* Başlangıç şarkıları (hepsi telifsiz / kamu malı, uygulama için basit düzenlemeler) */
(function (NO) {
  'use strict';

  function pitch(name) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(name);
    if (!m) throw new Error('Hatalı nota: ' + name);
    const alter = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
    return { step: m[1], alter, octave: +m[3], midi: NO.stepToMidi(m[1], alter, +m[3]) };
  }

  /* Her ölçü bir metin: "E4:1 D#5:0.5 C4+E4:2 r:1" (süre = vuruş, dörtlük = 1) */
  function build(def) {
    const beats = def.beats || 4, beatType = def.beatType || 4;
    const len = (beats * 4) / beatType;
    const count = Math.max(def.R.length, def.L.length);
    const measures = [];
    let t = 0;
    for (let i = 0; i < count; i++) {
      const l = i === 0 && def.pickup ? def.pickup : len;
      const num = def.pickup ? String(i) : String(i + 1);
      measures.push({ index: i, number: num, start: t, length: l, beats, beatType });
      t += l;
    }
    const notes = [];
    for (const [hand, bars] of [['R', def.R], ['L', def.L]]) {
      bars.forEach((bar, i) => {
        let pos = measures[i].start;
        for (const tok of bar.trim().split(/\s+/)) {
          if (!tok) continue;
          const [names, d, fx] = tok.split(':');
          const dur = parseFloat(d);
          if (names !== 'r') names.split('+').forEach((nm, k) => notes.push(Object.assign(pitch(nm), { start: pos, dur, hand, fix: fx ? +fx.split('+')[k] || 0 : 0 })));
          pos += dur;
        }
      });
    }
    if (def.pedal === 'bar') def.pedals = measures.map((m) => [m.start, m.start + m.length]); // her ölçü başında yenile
    return NO.finalize({ title: def.title, pedals: def.pedals || null, notes, measures, tempo: def.tempo, fifths: def.fifths || 0, sade: true, source: 'Başlangıç şarkısı' });
  }

  NO.SONGS = [
    {
      id: 'twinkle', title: 'Küçük Yıldız (Twinkle Twinkle)', level: 'Çok kolay',
      desc: 'İki el de hiç yer değiştirmez: sağ el Do–La, sol el Do–Sol arasında. İlk şarkı için ideal.',
      make: () => build({
        title: 'Küçük Yıldız (Twinkle Twinkle)', tempo: 90,
        R: [
          'C4:1 C4:1 G4:1 G4:1', 'A4:1 A4:1 G4:2', 'F4:1 F4:1 E4:1 E4:1', 'D4:1 D4:1 C4:2',
          'G4:1 G4:1 F4:1 F4:1', 'E4:1 E4:1 D4:2', 'G4:1 G4:1 F4:1 F4:1', 'E4:1 E4:1 D4:2',
          'C4:1 C4:1 G4:1 G4:1', 'A4:1 A4:1 G4:2', 'F4:1 F4:1 E4:1 E4:1', 'D4:1 D4:1 C4:2',
        ],
        L: [
          'C3:4', 'F3:2 C3:2', 'F3:2 C3:2', 'G3:2 C3:2',
          'C3:2 F3:2', 'C3:2 G3:2', 'C3:2 F3:2', 'C3:2 G3:2',
          'C3:4', 'F3:2 C3:2', 'F3:2 C3:2', 'G3:2 C3:2',
        ],
      }),
    },
    {
      id: 'mary', title: 'Mary’nin Kuzusu', level: 'Çok kolay',
      desc: 'Sağ el sadece 3 parmakla başlar (Do Re Mi). Sol el iki notayla eşlik eder.',
      make: () => build({
        title: 'Mary’nin Kuzusu', tempo: 100,
        R: [
          'E4:1 D4:1 C4:1 D4:1', 'E4:1 E4:1 E4:2', 'D4:1 D4:1 D4:2', 'E4:1 G4:1 G4:2',
          'E4:1 D4:1 C4:1 D4:1', 'E4:1 E4:1 E4:1 E4:1', 'D4:1 D4:1 E4:1 D4:1', 'C4:4',
        ],
        L: ['C3:4', 'C3:4', 'G3:4', 'C3:4', 'C3:4', 'C3:4', 'G3:4', 'C3:4'],
      }),
    },
    {
      id: 'jingle', title: 'Jingle Bells (nakarat)', level: 'Kolay',
      desc: 'Sağ el beş parmak pozisyonunda kalır (Do–Sol). Aynı notayı tekrar tekrar basmayı öğretir.',
      make: () => build({
        title: 'Jingle Bells (nakarat)', tempo: 110,
        R: [
          'E4:1 E4:1 E4:2', 'E4:1 E4:1 E4:2', 'E4:1 G4:1 C4:1 D4:1', 'E4:4',
          'F4:1 F4:1 F4:1 F4:1', 'F4:1 E4:1 E4:1 E4:1', 'E4:1 D4:1 D4:1 E4:1', 'D4:2 G4:2',
          'E4:1 E4:1 E4:2', 'E4:1 E4:1 E4:2', 'E4:1 G4:1 C4:1 D4:1', 'E4:4',
          'F4:1 F4:1 F4:1 F4:1', 'F4:1 E4:1 E4:1 E4:1', 'G4:1 G4:1 F4:1 D4:1', 'C4:4',
        ],
        L: [
          'C3:4', 'C3:4', 'C3:4', 'C3:4', 'F3:4', 'C3:4', 'G3:4', 'G3:4',
          'C3:4', 'C3:4', 'C3:4', 'C3:4', 'F3:4', 'C3:4', 'G3:4', 'C3:4',
        ],
      }),
    },
    {
      id: 'ode', title: 'Neşeye Övgü (Beethoven)', level: 'Kolay',
      desc: 'Orijinal seviyede sol el sekizlik akor çalar; Kolay seviyede sadeleşir. Sadeleştirmeyi görmek için güzel bir örnek.',
      make: () => NO.demoScore(),
    },
    {
      id: 'canon', title: 'Kanon (Pachelbel)', level: 'Kolay–Orta',
      desc: 'Uzun ve yavaş notalar. Re majör: Fa♯ ve Do♯ siyah tuşlarına alışırsın. Sol el bas notaları aşağı iner.',
      make: () => build({
        title: 'Kanon (Pachelbel)', tempo: 70, fifths: 2,
        R: [
          'F#5:2 E5:2', 'D5:2 C#5:2', 'B4:2 A4:2', 'B4:2 C#5:2',
          'D5:2 C#5:2', 'B4:2 A4:2', 'G4:2 F#4:2', 'G4:2 E4:2',
          'F#4:1 A4:1 D5:1 C#5:1', 'B4:1 D5:1 A4:1 C#5:1', 'B4:1 G4:1 A4:1 F#4:1', 'G4:1 B4:1 A4:2',
        ],
        L: [
          'D3:2 A2:2', 'B2:2 F#2:2', 'G2:2 D3:2', 'G2:2 A2:2',
          'D3:2 A2:2', 'B2:2 F#2:2', 'G2:2 D3:2', 'G2:2 A2:2',
          'D3:2 A2:2', 'B2:2 F#2:2', 'G2:2 D3:2', 'G2:2 A2:2',
        ],
      }),
    },
    {
      id: 'elise', title: 'Für Elise (giriş)', level: 'Orta',
      desc: 'Ünlü giriş bölümü. Hızlı onaltılıklar ve iki el arasında nota paylaşımı var; Kolay seviyeden başla.',
      make: () => build({
        title: 'Für Elise (giriş)', tempo: 60, beats: 3, beatType: 8, pickup: 0.5,
        R: [
          'E5:0.25 D#5:0.25',
          'E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25',
          'A4:0.5:1 r:0.25 C4:0.25:1 E4:0.25:2 A4:0.25:4',
          'B4:0.5 r:0.25 E4:0.25 G#4:0.25 B4:0.25',
          'C5:0.5 r:0.25 E4:0.25 E5:0.25 D#5:0.25',
          'E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25',
          'A4:0.5:1 r:0.25 C4:0.25:1 E4:0.25:2 A4:0.25:4',
          'B4:0.5 r:0.25 E4:0.25 C5:0.25 B4:0.25',
          'A4:1.5',
        ],
        L: [
          'r:0.5',
          'r:1.5',
          'A2:0.25 E3:0.25 A3:0.25 r:0.75',
          'E2:0.25:5 E3:0.25:1 G#3:0.25:2 r:0.75',
          'A2:0.25 E3:0.25 A3:0.25 r:0.75',
          'r:1.5',
          'A2:0.25 E3:0.25 A3:0.25 r:0.75',
          'E2:0.25:5 E3:0.25:1 G#3:0.25:2 r:0.75',
          'A2:0.25 E3:0.25 A3:0.25 r:0.75',
        ],
      }),
    },
  ];

  /* Isınma: parmakları alıştırır, başparmak geçişini öğretir */
  NO.WARM = [
    {
      id: 'w5', title: 'Beş parmak', level: 'Isınma', desc: 'Her parmak bir tuş: Do Re Mi Fa Sol. Önce sağ, sonra sol, sonra birlikte.',
      make: () => build({
        title: 'Beş parmak', tempo: 80,
        R: ['C4:1:1 D4:1:2 E4:1:3 F4:1:4', 'G4:1:5 F4:1:4 E4:1:3 D4:1:2', 'C4:1:1 E4:1:3 D4:1:2 F4:1:4', 'E4:1:3 G4:1:5 C4:2:1'],
        L: ['C3:1:5 D3:1:4 E3:1:3 F3:1:2', 'G3:1:1 F3:1:2 E3:1:3 D3:1:4', 'C3:1:5 E3:1:3 D3:1:4 F3:1:2', 'E3:1:3 G3:1:1 C3:2:5'],
      }),
    },
    {
      id: 'wg', title: 'Do majör gamı', level: 'Isınma', desc: 'Sekiz nota, beş parmak: başparmağı alttan geçirmeyi öğretir. Parmak numaralarına uy.',
      make: () => build({
        title: 'Do majör gamı', tempo: 70,
        R: ['C4:1:1 D4:1:2 E4:1:3 F4:1:1', 'G4:1:2 A4:1:3 B4:1:4 C5:1:5', 'C5:1:5 B4:1:4 A4:1:3 G4:1:2', 'F4:1:1 E4:1:3 D4:1:2 C4:1:1'],
        L: ['C3:1:5 D3:1:4 E3:1:3 F3:1:2', 'G3:1:1 A3:1:3 B3:1:2 C4:1:1', 'C4:1:1 B3:1:2 A3:1:3 G3:1:1', 'F3:1:2 E3:1:3 D3:1:4 C3:1:5'],
      }),
    },
    {
      id: 'wa', title: 'İlk akorlar', level: 'Isınma', desc: 'Do, Fa ve Sol akorları. Üç tuşa aynı anda basmayı öğretir; birçok şarkı bu üçüyle çalınır.',
      make: () => build({
        title: 'İlk akorlar', tempo: 70,
        R: ['C4+E4+G4:2:1+3+5 C4+E4+G4:2:1+3+5', 'C4+F4+A4:2:1+3+5 C4+F4+A4:2:1+3+5', 'B3+D4+G4:2:1+2+5 B3+D4+G4:2:1+2+5', 'C4+E4+G4:4:1+3+5'],
        L: ['C3:4:5', 'F3:4:2', 'G3:4:1', 'C3:4:5'],
      }),
    },
  ];

  // ısınmalar sadeleştirilmez: her notası ve parmağı alıştırmanın kendisidir
  for (const w of NO.WARM) { const f = w.make; w.make = () => Object.assign(f(), { fixed: true }); }

  /* Nota bul: rastgele notalar; adları gizlidir, okuyup basman gerekir.
     weight(midi): karıştırılan notalar daha sık sorulsun; extra: aralığın dışındaki zorlanılan notalar */
  const NM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  NO.quiz = function (kind, weight, extra) {
    const POOL = { R: [60, 62, 64, 65, 67, 69, 71, 72], L: [48, 50, 52, 53, 55, 57, 59] };
    for (const m of extra || []) { const h = m >= 60 ? 'R' : 'L'; if (m >= 36 && m <= 84 && !POOL[h].includes(m)) POOL[h].push(m); }
    const R = [], L = [];
    let last = 0;
    for (let i = 0; i < 12; i++) {
      const h = kind === 'both' ? (Math.random() < 0.5 ? 'R' : 'L') : kind;
      const p = POOL[h].filter((x) => x !== last), w = p.map((m) => (weight ? weight(m) : 1));
      let r = Math.random() * w.reduce((a, b) => a + b, 0), k = 0;
      while (k < p.length - 1 && (r -= w[k]) > 0) k++;
      last = p[k];
      const t = NM[last % 12] + (Math.floor(last / 12) - 1) + ':1';
      (h === 'R' ? R : L).push(t); (h === 'R' ? L : R).push('r:1');
    }
    const bars = (a) => [0, 4, 8].map((i) => a.slice(i, i + 4).join(' '));
    return build({ title: 'Nota bul', tempo: 60, R: bars(R), L: bars(L) });
  };

  NO.buildSong = build;
})(window.NO = window.NO || {});
