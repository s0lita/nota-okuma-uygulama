/* "Yok Bir Şey": bu uygulama için yazılmış özgün beste. Mi minör vals, 100 ölçü.
   Fikir: "yok bir şey" diye geçiştirilen üç nota (Si-Do-Si) ve düştüğü Sol.
   Rüya hissi altı akorluk bir halkadan gelir: Mi minör, Do majör, Do minör, La bemol, Sol diyez minör, Mi majör. Komşu akorlar arasında tek ses yarım basamak oynar;
   halkanın iki ucu (Mi minör ile La bemol majör) en yabancı çifttir ama el neredeyse yerinden kalkmaz.
   Sonda aynı üç nota hiç değişmeden döner, altındaki akor değişir: Sol majör. İlk cevap da sol elden gelir; biri duymuştur. */
(function (NO) {
  'use strict';

  // 1–20 Oda: sol el sallanır, ezgi içini çeker
  const R1 = ['r:3', 'r:3', 'r:2 B4:1:3', 'C5:3:4',
    'B4:1:3 C5:1:4 B4:1:3', 'G4:3:1', 'B4:1:3 C5:1:4 B4:1:3', 'G4:2:1 A4:1:2', 'C5:1:4 D5:1:5 C5:1:4', 'A4:3:2', 'B4:1:4 A4:1:3 G4:1:2', 'F#4:3:1',
    'B4:1:3 C5:1:4 B4:1:3', 'G4:1:1 Eb5:2:4', 'E5:1:5 D5:1:4 C5:1:3', 'B4:3:2', 'A4:1:1 B4:1:2 C5:1:3', 'B4:2:2 G4:1:1', 'A4:1:2 G4:1:1 F#4:1:3', 'E4:3:2'];
  // 21–36 Maske: aynı cümle majörde, müzik kutusu gibi; dört ölçüde bir gülümseme kayar
  const R2 = ['D5:1:2 E5:1:3 D5:1:2', 'G5:2:5 E5:1:3', 'D5:1:2 E5:1:3 D5:1:2', 'D5:3:2', 'C5:1:1 D5:1:2 E5:1:3', 'D5:2:2 B4:1:1', 'C5:1:2 B4:1:1 A4:1:3', 'A4:3:3',
    'D5:1:2 E5:1:3 D5:1:2', 'G5:2:5 E5:1:3', 'E5:1:3 F#5:1:4 G5:1:5', 'Eb5:3:3', 'Eb5:1:3 D5:1:2 C5:1:1', 'D5:3:2', 'C5:1:1 B4:1:3 A4:1:2', 'B4:3:3'];
  // 37–52 Çatlak: bas yarım yarım iner, ezgi aynı notadan kurtulamaz, sonra tırmanır
  const R3 = ['B4:1:3 B4:1:3 C5:1:4', 'B4:2:3 A4:1:2', 'B4:1:3 B4:1:3 D5:1:5', 'C#5:2:4 A4:1:2', 'C5:1:2 C5:1:2 E5:1:4', 'D5:2:3 B4:1:1', 'C5:1:2 C5:1:2 E5:1:4', 'D#5:2:3 F#5:1:5',
    'E5:1:3 E5:1:3 F#5:1:4', 'F#5:2:4 D#5:1:2', 'G5:1:3 G5:1:3 A5:1:4', 'A5:2:4 E5:1:1', 'G5:1:3 F#5:1:2 E5:1:1', 'D5:2:3 B4:1:1', 'C5:1:2 D5:1:3 E5:1:4', 'D#5:3:3'];
  // 53–68 Rüya: halka döner. [a,b,c,parmaklar] kırık akor; metin olanlar ezgi (aynı üç nota, hep başka yerde)
  const R4 = [['C5', 'Eb5', 'Ab5', 125], 'G5:1:4 Ab5:1:5 G5:1:4', 'Eb5:3:2', ['C5', 'E5', 'G5', 135], ['B4', 'E5', 'G#5', 135], 'D#5:1:3 E5:1:4 D#5:1:3', 'B4:3:1', ['B4', 'E5', 'G5', 135],
    'B5:1:3 C6:1:4 B5:1:3', 'G5:3:1', ['C5', 'Eb5', 'Ab5', 125], ['C5', 'Eb5', 'G5', 135], ['C5', 'E5', 'G5', 135], ['B4', 'E5', 'G5', 135], ['C5', 'E5', 'A5', 125], ['B4', 'D#5', 'F#5', 135]];
  const dream = (x, d) => { if (typeof x === 'string') return x; const [a, b, c, f] = x, [i, j, k] = String(f); return d === 1 ? `${a}:1:${i} ${b}:1:${j} ${c}:1:${k}` : `${a}:0.5:${i} ${b}:0.5:${j} ${c}:0.5:${k} ${b}:0.5:${j} ${c}:0.5:${k} ${b}:0.5:${j}`; };
  // 69–84 Taşma: baştaki ezgi bir oktav yukarıda. Çift sesler yalnız Orijinal'de. Son ölçü eve varmaz: Do majöre düşer
  const R5 = ['E5+B5:1:1+4 C6:1:5 B5:1:4', 'G5:3:2', 'E5+B5:1:1+4 C6:1:5 B5:1:4', 'E5+G5:2:1+3 A5:1:4', 'E5+C6:1:1+4 D6:1:5 C6:1:4', 'F5+A5:3:1+3', 'B5:1:5 A5:1:4 G5:1:3', 'D#5+F#5:3:1+2',
    'E5+B5:1:1+4 C6:1:5 B5:1:4', 'G5:1:1 Eb6:2:4', 'E6:1:5 D6:1:4 C6:1:3', 'G5+B5:3:1+2', 'A5:1:1 B5:1:2 C6:1:3', 'E5+B5:2:1+5 G5:1:3', 'A5:1:4 G5:1:3 F#5:1:2', 'E5:3:1'];
  // 85–100 Biri duyunca: cümleyi bu kez sol el söyler, sağ el dinler; sonra birlikte
  const R6 = ['D5:3:5', 'B4:2:3 D5:1:5', 'B4:1:3 C5:1:4 B4:1:3', 'G4:3:1', 'C5:1:4 D5:1:5 C5:1:4', 'A4:3:2', 'B4:1:1 D5:1:2 G5:1:5', 'E5:3:3',
    'Eb5:3:3', 'D5:3:2', 'C5:1:1 B4:1:3 A4:1:2', 'A4:2:2 F#4:1:1', 'B4:1:3 C5:1:4 B4:1:3', 'G4:3:1', 'G4:1:1 B4:1:2 D5:1:3', 'G5:3:5'];
  // tek sesli hâlde (Kolay, Orta) parmaklar baştaki ezgiyle aynı kalsın
  const TEK = { 5: 'A5:3:2', 6: 'B5:1:4 A5:1:3 G5:1:2', 7: 'F#5:3:1', 11: 'B5:3:2', 13: 'B5:2:2 G5:1:1', 14: 'A5:1:2 G5:1:1 F#5:1:3', 15: 'E5:3:2' };
  const melody = (bar, i) => TEK[i] || bar.replace(/\S+?\+(\S+?):(\S+?):\d\+(\d)/g, '$1:$2:$3');

  // sol el: [serçe, başparmak, orta parmak]
  const C = { e: ['E3', 'B3', 'G3'], E: ['E2', 'B2', 'G2'], a: ['Eb3', 'C4', 'Ab3', 2], A: ['Ab2', 'Eb3', 'C3'], c: ['C3', 'G3', 'E3'], m: ['A2', 'E3', 'C3'], f: ['F2', 'C3', 'A2'], b: ['B2', 'F#3', 'D#3'], g: ['G2', 'D3', 'B2'], h: ['B2', 'G3', 'D3'], d: ['D3', 'A3', 'F#3'],
    1: ['G3', 'D4', 'B3'], 2: ['G3', 'E4', 'C4', 2], 3: ['G3', 'Eb4', 'Bb3'], 4: ['E3', 'C4', 'G3'], 5: ['D3', 'B3', 'G3', 2], 6: ['C3', 'A3', 'E3'], 7: ['G3', 'E4', 'B3'], 8: ['Ab3', 'Eb4', 'C4'], 9: ['G3', 'Eb4', 'C4', 2],
    x: ['D#3', 'B3', 'F#3'], y: ['C#3', 'A3', 'E3'], k: ['C3', 'G3', 'Eb3'], M: ['E3', 'B3', 'G#3'], s: ['G#2', 'D#3', 'B2'] };
  const L1 = 'eaea' + 'eaecmfbb' + 'eachmebe', L2 = '1213456d' + '127891mb', L3 = 'ex5ychmb' + 'ex5ychmb', L4 = 'AkAcMsMe' + 'eAAkcemb', L5 = 'EAEcmfbb' + 'EAchmEbc';
  const L6 = [null, null, 'c', 'g', 'm', 'd', 'h', 'c', 'a', 5, 'm', 'd', 'c', 'g', 'g', null];
  const one = ([r]) => r + ':3:5', two = ([r, f]) => `${r}:1:5 ${f}:2:1`, roll = ([r, f, t, k]) => `${r}:1:5 ${f}:1:1 ${t}:1:${k || 3}`;
  const fifth = ([r, f]) => `${r}+${f}:3:5+1`, storm = ([r, f, t, k]) => `${r}+${f}:1:5+1 ${t}:1:${k || 3} ${f}:1:1`;
  const busy = (bar) => bar.split(' ').length > 2;

  // ölçü ölçü gürlük (dinlerken)
  const DYN = [0.3, 0.3, 0.34, 0.36, 0.42, 0.4, 0.43, 0.42, 0.47, 0.46, 0.44, 0.4, 0.46, 0.54, 0.56, 0.5, 0.48, 0.46, 0.42, 0.36,
    0.44, 0.48, 0.44, 0.38, 0.46, 0.46, 0.44, 0.4, 0.46, 0.5, 0.54, 0.4, 0.42, 0.4, 0.4, 0.4,
    0.46, 0.46, 0.5, 0.52, 0.56, 0.56, 0.6, 0.64, 0.66, 0.68, 0.74, 0.76, 0.76, 0.7, 0.66, 0.52,
    0.36, 0.38, 0.36, 0.4, 0.42, 0.42, 0.38, 0.42, 0.46, 0.42, 0.46, 0.5, 0.58, 0.66, 0.76, 0.86,
    0.96, 0.9, 0.96, 0.94, 1, 0.94, 0.92, 0.88, 0.98, 1, 1, 0.94, 0.94, 0.86, 0.74, 0.56,
    0.4, 0.4, 0.42, 0.4, 0.46, 0.46, 0.52, 0.5, 0.36, 0.42, 0.44, 0.42, 0.42, 0.38, 0.36, 0.34];

  function arrange(lv) {
    const easy = lv === 'easy', orig = lv === 'original';
    const R = [...R1, ...R2, ...R3, ...R4.map((x) => dream(x, orig ? 0.5 : 1)), ...(orig ? R5 : R5.map(melody)), ...R6];
    const keys = [...L1, ...L2, ...L3, ...L4, ...L5, ...L6], L = keys.map((k, i) => {
      if (i === 84) return 'B3:1:2 C4:1:1 B3:1:2'; // sol el konuşur
      if (i === 85) return 'G3:3:4';
      if (i === 99) return easy ? 'G2:3:5' : fifth(C.g);
      const c = C[k], big = i >= 68 && i < 83;
      if (big) return orig ? storm(c) : easy ? (busy(R[i]) ? one(c) : two(c)) : busy(R[i]) ? fifth(c) : roll(c);
      if (i < 4 || !busy(R[i])) return easy && i >= 4 && R[i].split(' ').length > 1 ? two(c) : roll(c); // sağ el uzun tutarken sol el sallanır
      return orig ? roll(c) : easy ? one(c) : two(c);
    });
    const s = NO.buildSong({ title: 'Yok Bir Şey', tempo: 96, beats: 3, fifths: 1, R, L });
    const tops = new Map();
    for (const n of s.notes) if (n.hand === 'R') tops.set(n.start, Math.max(tops.get(n.start) || 0, n.midi));
    for (const n of s.notes) {
      const i = NO.measureIndexAt(s, n.start), from = n.start - s.measures[i].start, w = i >= 52 && i < 68 && typeof R4[i - 52] !== 'string';
      n.ring = n.hand === 'L' || w ? 3 - from : n.dur; // pedal: ezgi temiz kalır, eşlik çınlar
      const lead = n.hand === 'L' && (i === 84 || i === 85), top = n.hand === 'R' && n.midi === tops.get(n.start) && i !== 84 && i !== 85;
      n.vel = DYN[i] * (lead ? 1.1 : w ? (from % 1 === 0 && n.midi >= 79 ? 1 : 0.74) : top ? 1 : n.hand === 'R' ? 0.62 : i >= 68 && i < 84 ? (from ? 0.7 : 0.95) : from ? 0.58 : 0.74);
    }
    return s;
  }

  NO.BESTE2 = {
    id: 'yokbirsey', title: 'Yok Bir Şey', level: 'Senin için', desc: 'İçin doluyken “yok bir şey” demenin valsi. Gülümser, çatlar, gerçek dışı bir rüyaya dalar, taşar; sonunda biri duyar. Kolay seviyeden başla.',
    make() {
      const s = arrange('original');
      s.pedal = true;
      s.pedals = s.measures.map((m) => [m.start, m.start + m.length]);
      s.arr = { easy: () => arrange('easy').notes, medium: () => arrange('medium').notes };
      s.levelDesc = { easy: 'Sağ elde tek tek ezgi; sol el çoğu ölçüde tek tuş, sağ el dururken sallanır.', medium: 'Sol el her ölçüde iki tuş; rüyada sağ el kırık akor çalar.', original: 'Tam hâli: sol el hep sallanır, rüya sekizlik akar, taşmada çift sesler.' };
      s.parts = [[0, 'Oda'], [20, 'Maske'], [36, 'Çatlak'], [52, 'Rüya'], [68, 'Taşma'], [84, 'Biri duyunca']];
      return s;
    },
  };
})(window.NO = window.NO || {});
