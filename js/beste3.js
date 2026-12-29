/* Bu uygulama için yazılmış iki özgün beste.
   "Tavana Bakarken" (re minör, 80 ölçü): yatakta aynı La'ya takılan biri. Üç notalık "alışkanlık" ezgisi (Re-Do-La) altındaki akor ne olursa olsun aynı kalır;
   çocukluk bölümünde aynı ezgi re majörde uçar, en sonda takılı La bir oktav yukarıda, majör akorun üstünde bulunur.
   "Sanrı" (la minör, 96 ölçü): 3+3+2 vuran takıntılı bas. Ezgi Do'nun çevresinde aynalanabilir yazıldı: Ayna bölümünde sağ el onu ters çalar, sonra iki el aynı anda
   aynı parmaklarla birbirinin aynası olur. Girdap küçük üçlülerle döner: La, Do, Mi bemol, Fa diyez, yine La. */
(function (NO) {
  'use strict';

  const rep = (a, n) => Array(n).fill(a);
  const one = (c) => `${c[0]}:4:5`;

  /* ölçü ölçü gürlük, pedal ve öne çıkan ses */
  function shape(s, dyn, ayna) {
    const tops = new Map();
    for (const n of s.notes) if (n.hand === 'R') tops.set(n.start, Math.max(tops.get(n.start) || 0, n.midi));
    for (const n of s.notes) {
      const i = NO.measureIndexAt(s, n.start), from = n.start - s.measures[i].start, dry = ayna && ayna(i);
      n.ring = n.hand === 'L' && !dry ? 4 - from : n.dur; // pedal: ezgi temiz kalır, eşlik çınlar
      const top = n.hand === 'R' && n.midi === tops.get(n.start);
      n.vel = Math.min(1, dyn[i] * (top ? 1 : n.hand === 'R' ? 0.62 : dry ? 0.92 : from ? 0.6 : 0.8));
    }
    return s;
  }
  const pedals = (s, dry) => s.measures.filter((m, i) => !(dry && dry(i))).map((m) => [m.start, m.start + 4]);
  function piece(o, arrange, ayna) {
    return Object.assign(o, {
      level: 'Senin için',
      make() {
        const s = arrange('original');
        s.pedal = true;
        s.pedals = pedals(s, ayna);
        s.arr = { easy: () => arrange('easy').notes, medium: () => arrange('medium').notes };
        s.levelDesc = o.levelDesc;
        s.parts = o.parts;
        return s;
      },
    });
  }

  /* ---------- Tavana Bakarken ---------- */
  // [kök, üçlü, beşli, oktav]
  const A = { d: ['D3', 'F3', 'A3', 'D4'], b: ['Bb2', 'D3', 'F3', 'Bb3'], f: ['F2', 'A2', 'C3', 'F3'], c: ['C3', 'E3', 'G3', 'C4'], g: ['G2', 'Bb2', 'D3', 'G3'], a: ['A2', 'C#3', 'E3', 'A3'],
    D: ['D3', 'F#3', 'A3', 'D4'], G: ['G2', 'B2', 'D3', 'G3'], B: ['B2', 'D3', 'F#3', 'B3'], x: ['Bb2', 'Db3', 'F3', 'Bb3'] };
  const aL = 'ddbbggaa' + 'dbfcdbga' + 'dbfcgdga' + 'fcdbfcxf' + 'dgcfbgaa' + 'dbfcgdga' + 'bfga' + 'DGDaBGaD' + 'DBGaGDga' + 'dbfcgdbgaDDD';
  const run = (peak, f = 54321) => ({ n: peak.split(' '), f: String(f) }); // dökülen beş ses
  const aR = [
    // 1–8 Yatak
    'r:4', 'r:2 A4:1:3 A4:1:3', 'A4:3:3 G4:1:2', 'F4:4:1', 'r:2 A4:1:4 A4:1:4', 'Bb4:2:5 A4:1:4 G4:1:3', 'A4:3:4 G4:1:3', 'E4:4:1',
    // 9–24 Alışkanlık
    'D5:1:5 C5:1:4 A4:2:2', 'D5:1:5 C5:1:4 A4:2:2', 'D5:1:5 C5:1:4 A4:2:2', 'C5:1:4 Bb4:1:3 G4:2:1', 'D5:1:5 C5:1:4 A4:2:2', 'Bb4:1:3 C5:1:4 D5:2:5', 'D5:1:5 C5:1:4 Bb4:2:3', 'A4:4:2',
    'A5:1:5 G5:1:4 F5:2:3', 'A5:1:5 G5:1:4 D5:2:1', 'A5:1:5 G5:1:4 F5:2:3', 'G5:1:4 F5:1:3 E5:2:2', 'D5:1:1 F5:1:3 G5:2:4', 'A5:1:5 G5:1:4 F5:2:3', 'G5:1:4 F5:1:3 E5:1:2 D5:1:1', 'E5:2:3 C#5:2:2',
    // 25–32 “İyiyim”: neşeli ama 31. ölçüde yüzü düşer
    'C5:1:1 F5:1:4 F5:1:4 G5:1:5', 'E5:3:3 C5:1:1', 'D5:1:2 F5:1:4 F5:1:4 G5:1:5', 'F5:3:4 D5:1:2', 'C5:1:1 F5:1:4 F5:1:4 G5:1:5', 'E5:2:3 G5:2:5', 'F5:2:4 Db5:2:2', 'C5:4:1',
    // 33–48 Dökülüyor
    run('A5 G5 F5 E5 D5'), run('Bb5 A5 G5 F5 D5'), run('C6 Bb5 A5 G5 E5'), run('C6 Bb5 A5 G5 F5'), run('D6 C6 Bb5 A5 F5'), run('D6 C6 Bb5 A5 G5'), 'E6:2:5 C#6:2:3', 'A5:4:1',
    run('D6 C6 A5 G5 F5'), run('D6 C6 Bb5 A5 F5'), run('C6 Bb5 A5 G5 F5'), run('Bb5 A5 G5 F5 E5'), run('Bb5 A5 G5 F5 D5'), run('A5 G5 F5 E5 D5'), run('G5 F5 E5 D5 Bb4'), 'C#5:2:3 A4:2:1',
    // 49–52 Kimseye söyleme
    'r:2 A4:1:3 A4:1:3', 'A4:4:3', 'r:2 Bb4:1:4 A4:1:3', 'G4:2:2 E4:2:1',
    // 53–68 Çocukken
    'A5:1:5 F#5:1:3 D5:1:1 F#5:1:3', 'G5:2:4 D5:2:1', 'F#5:1:3 A5:1:5 F#5:1:3 D5:1:1', 'E5:4:2', 'D5:1:1 F#5:1:3 A5:1:5 F#5:1:3', 'G5:2:1 B5:2:3', 'A5:1:2 B5:1:3 C#6:1:4 A5:1:2', 'D6:4:5',
    'F#5+D6:1:1+5 C#6:1:4 A5:2:2', 'F#5+D6:1:1+5 C#6:1:4 A5:2:2', 'G5+D6:1:1+5 C#6:1:4 B5:2:3', 'E5+C#6:1:1+5 B5:1:4 A5:2:3', 'B5:1:4 A5:1:3 G5:2:2', 'A5:1:3 G5:1:2 F#5:2:1', 'G5:2:4 D5:2:1', 'E5:4:2',
    // 69–80 Hâlâ orada
    'D5:1:5 C5:1:4 A4:2:2', 'D5:1:5 C5:1:4 A4:2:2', 'D5:1:5 C5:1:4 A4:2:2', 'C5:1:4 Bb4:1:3 G4:2:1', 'D5:1:5 C5:1:4 Bb4:2:3', 'A4:4:2', 'r:2 A4:1:1 A4:1:1', 'A4:2:1 Bb4:2:2', 'A4:4:1', 'A4:1:1 A4:1:1 A4:1:1 D5:1:3', 'F#5:4:5', 'A5:4:5'];
  const solo = (bar) => bar.replace(/\S+?\+(\S+?):(\S+?):\d\+(\d)/g, '$1:$2:$3');
  const pour = (x, easy) => x.n.map((n, i) => (easy ? (i % 2 ? '' : `${n}:${i === 4 ? 2 : 1}:${x.f[i]}`) : `${n}:${i === 4 ? 2 : 0.5}:${x.f[i]}`)).filter(Boolean).join(' ');
  const aDyn = [0.3, 0.32, 0.36, 0.34, 0.36, 0.4, 0.38, 0.32, 0.42, 0.42, 0.44, 0.42, 0.44, 0.46, 0.44, 0.4, 0.54, 0.54, 0.56, 0.54, 0.54, 0.58, 0.54, 0.46,
    0.5, 0.52, 0.5, 0.52, 0.52, 0.56, 0.36, 0.32, 0.56, 0.6, 0.64, 0.68, 0.74, 0.8, 0.9, 0.84, 1, 0.98, 0.94, 0.9, 0.86, 0.8, 0.7, 0.54,
    0.28, 0.3, 0.3, 0.28, 0.38, 0.4, 0.42, 0.4, 0.44, 0.5, 0.56, 0.6, 0.74, 0.74, 0.76, 0.72, 0.68, 0.62, 0.42, 0.36,
    0.4, 0.38, 0.38, 0.36, 0.38, 0.34, 0.3, 0.32, 0.32, 0.36, 0.42, 0.34];

  function tavan(lv) {
    const easy = lv === 'easy', orig = lv === 'original', R = aR.map((x) => (typeof x !== 'string' ? pour(x, easy) : orig ? x : solo(x)));
    const L = [...aL].map((k, i) => {
      const [r, t, f, o] = A[k], still = i >= 48 && i < 52, few = R[i].split(' ').length < 3; // sağ el uzun tutuyor
      if (i === 79) return easy ? 'D3:4:5' : 'D3+A3:4:5+1';
      if (still) return easy ? one(A[k]) : `${r}+${f}:4:5+1`;
      if (typeof aR[i] !== 'string' && orig) return `${r}:2:5 ${t}:0.5:3 ${f}:0.5:2 ${o}:0.5:1 ${f}:0.5:2`; // sağ el dökülür, sol el geri tırmanır
      if (easy) return few && i > 0 ? `${r}:2:5 ${f}:2:1` : one(A[k]);
      return orig ? `${r}:1:5 ${f}:1:2 ${o}:1:1 ${f}:1:2` : `${r}:2:5 ${f}:2:1`;
    });
    return shape(NO.buildSong({ title: 'Tavana Bakarken', tempo: 88, fifths: -1, R, L }), aDyn);
  }
  NO.BESTE3 = piece({
    id: 'tavan', title: 'Tavana Bakarken', desc: 'Yataktan kalkamadığın günün şarkısı. Aynı notaya takılır, “iyiyim” der, dökülür, susar; sonra çocukken kurduğu hayalleri hatırlar. Kolay seviyeden başla.',
    levelDesc: { easy: 'Sağ elde tek tek ezgi, sol elde ölçü başına bir iki tuş.', medium: 'Dökülen yerlerde sağ el sekizlik iner; sol el iki tuşla yürür.', original: 'Tam hâli: sol el oktava açılır, dökülen yerlerde iki el dalga gibi iner çıkar.' },
    parts: [[0, 'Yatak'], [8, 'Alışkanlık'], [24, '“İyiyim”'], [32, 'Dökülüyor'], [48, 'Kimseye söyleme'], [52, 'Çocukken'], [68, 'Hâlâ orada']],
  }, tavan);

  /* ---------- Sanrı ---------- */
  // [kök, orta, üst]; üçüncü sesi duyulması gerekenlerde orta ses üçlüdür (parmak 3)
  const S = { a: ['A2', 'E3', 'A3'], f: ['F2', 'C3', 'F3'], d: ['D3', 'A3', 'D4'], e: ['E3', 'G#3', 'B3', 3], b: ['Bb2', 'F3', 'Bb3'], g: ['G2', 'D3', 'G3'], c: ['C3', 'G3', 'C4'], A: ['A2', 'C#3', 'E3', 3],
    C: ['C3', 'Eb3', 'G3', 3], E: ['Eb3', 'Gb3', 'Bb3', 3], F: ['F#2', 'A2', 'C#3', 3], m: ['A2', 'C3', 'E3', 3] };
  const T = ['A4:1:1 C5:1:3 E5:2:5', 'E5:1:5 D5:1:4 C5:2:3', 'D5:1:4 E5:1:5 D5:1:4 C5:1:3', 'B4:4:2', 'A4:1:1 C5:1:3 E5:2:5', 'F5:2:5 D5:2:3', 'E5:1:5 D5:1:4 C5:1:3 B4:1:2', 'A4:4:1'];
  // aynası: La↔Mi, Si↔Re, Do yerinde; parmaklar da 1↔5, 2↔4
  const M = ['E5:1:5 C5:1:3 A4:2:1', 'A4:1:1 B4:1:2 C5:2:3', 'B4:1:2 A4:1:1 B4:1:2 C5:1:3', 'D5:4:4', 'E5:1:5 C5:1:3 A4:2:1', 'G4:2:1 B4:2:3', 'A4:1:1 B4:1:2 C5:1:3 D5:1:4', 'E5:4:5'];
  // sol elin aynası: sağ elle aynı parmaklar
  const ML = ['E4:1:1 C4:1:3 A3:2:5', 'A3:1:5 B3:1:4 C4:2:3', 'B3:1:4 A3:1:5 B3:1:4 C4:1:3', 'D4:4:2', 'E4:1:1 C4:1:3 A3:2:5', 'G3:2:5 B3:2:3', 'A3:1:5 B3:1:4 C4:1:3 D4:1:2', 'E4:4:1'];
  const K1 = ['A5:2:3 C6:2:5', 'B5:3:4 G5:1:2', 'G5:1:2 A5:1:3 B5:1:4 C6:1:5', 'A5:4:3', 'A5:2:3 C6:2:5', 'D6:3:5 B5:1:3'];
  const TAC = [...K1, 'C6:2:4 B5:2:3', 'A5:4:2', ...K1, 'D6:2:5 Bb5:2:3', 'C#6:4:4'];
  const up = (bar) => bar.replace(/([A-G][#b]?)(\d)/g, (_, n, o) => n + (+o + 1));
  const T2 = T.map(up), T3 = ['A5:1:1 C6:1:3 A5+E6:2:1+5', 'A5+E6:1:1+5 D6:1:4 C6:2:3', T2[2], 'G#5+B5:4:2+4', 'A5:1:1 C6:1:3 A5+E6:2:1+5', 'Bb5+F6:2:1+5 D6:2:3', T2[6], T2[7]];
  const turn = (a, b, c) => ({ t: [a, b, c] }); // girdap: 1-3-5-3
  const G = [turn('A4', 'C5', 'E5'), turn('A4', 'C5', 'E5'), turn('C5', 'Eb5', 'G5'), turn('C5', 'Eb5', 'G5'), turn('Eb5', 'Gb5', 'Bb5'), turn('Eb5', 'Gb5', 'Bb5'), turn('F#5', 'A5', 'C#6'), turn('F#5', 'A5', 'C#6'),
    turn('A5', 'C6', 'E6'), turn('F#5', 'A5', 'C#6'), turn('Eb5', 'Gb5', 'Bb5'), turn('C5', 'Eb5', 'G5'), 'B4:1:1 D5:1:2 E5:1:3 G#5:1:5', 'B4:1:1 D5:1:2 E5:1:3 G#5:1:5', 'D5:1:1 E5:1:2 G#5:1:3 B5:1:5', 'E5:1:1 G#5:1:2 B5:2:4'];
  const spin = (x, orig) => { if (typeof x === 'string') return x; const [a, b, c] = x.t; return orig ? rep(`${a}:0.5:1 ${b}:0.5:3 ${c}:0.5:5 ${b}:0.5:3`, 2).join(' ') : `${a}:1:1 ${b}:1:3 ${c}:1:5 ${b}:1:3`; };
  const END = ['A4:1:1 C5:1:3 E5:2:5', 'r:4', 'E5:1:5 C5:1:3 A4:2:1', 'r:4', 'D5:1:4 E5:1:5 D5:1:4 C5:1:3', 'B4:4:2', 'D5:4:4', 'C5:4:3', 'A4:1:1 C5:1:3 E5:2:5', 'r:4', 'A5:1:1 C#6:1:3 E6:2:5', 'r:4'];
  const sL = 'aaaa' + 'afdeabea' + 'fdbefbea' + 'fgcafgea' + 'fgcafgbA' + 'afgbagfa' + '........' + 'mmCCEEFFmFECeeee' + 'afdeabea' + 'fgcafgbA' + 'aaffdebaaaA.';
  const ayna = (i) => i >= 44 && i < 52;
  const sDyn = [0.4, 0.44, 0.48, 0.5, 0.46, 0.46, 0.48, 0.46, 0.5, 0.56, 0.52, 0.46, 0.56, 0.56, 0.58, 0.54, 0.6, 0.66, 0.62, 0.54,
    0.74, 0.76, 0.78, 0.7, 0.76, 0.84, 0.76, 0.68, 0.84, 0.86, 0.88, 0.8, 0.88, 0.94, 1, 1, 0.34, 0.34, 0.36, 0.36, 0.38, 0.36, 0.4, 0.42,
    0.4, 0.42, 0.44, 0.42, 0.46, 0.5, 0.5, 0.42, 0.42, 0.44, 0.48, 0.5, 0.56, 0.6, 0.66, 0.7, 0.8, 0.74, 0.68, 0.62, 0.66, 0.74, 0.84, 0.94,
    1, 1, 1, 0.98, 1, 1, 0.98, 0.94, 0.94, 0.96, 0.98, 0.94, 0.98, 1, 1, 1, 0.36, 0.3, 0.36, 0.3, 0.38, 0.34, 0.36, 0.32, 0.3, 0.26, 0.26, 0.24];

  function sanri(lv) {
    const easy = lv === 'easy', orig = lv === 'original';
    const R = [...rep('r:4', 4), ...T, ...T, ...TAC, ...M, ...T, ...G.map((x) => spin(x, orig)), ...(orig ? T3 : T2), ...TAC.slice(8), ...END];
    const L = [...sL].map((k, i) => {
      if (ayna(i)) return ML[i - 44];
      if (i === 95) return easy ? 'A2:4:5' : 'A2+E3:4:5+1';
      const [r, m, o, t] = S[k], f = t || 2, turnBar = i >= 52 && i < 64, few = R[i].split(' ').length < 3;
      if (easy) return i < 4 || few ? `${r}:2:5 ${t ? o : m}:2:1` : one([r]);
      if (orig && i >= 68 && i < 84) return `${r}:0.5:5 ${m}:0.5:${f} ${o}:0.5:1 ${r}:0.5:5 ${m}:0.5:${f} ${o}:0.5:1 ${m}:0.5:${f} ${o}:0.5:1`; // patlama: 3+3+2 sekizlik
      if (orig ? !turnBar : i < 4 || few) return `${r}:1.5:5 ${m}:1.5:${f} ${o}:1:1`;
      return turnBar && orig ? `${r}+${o}:4:5+1` : `${r}:2:5 ${t ? o : m}:2:1`;
    });
    return shape(NO.buildSong({ title: 'Sanrı', tempo: 126, R, L }), sDyn, ayna);
  }
  NO.BESTE4 = piece({
    id: 'sanri', title: 'Sanrı', desc: 'Kendini dünyanın kralı sanan bir aklın içi. Takıntılı bir bas, taç giyen bir ezgi, iki elin birbirinin aynası olduğu bir bölüm, sonra girdap ve patlama. Kolay seviyeden başla.',
    levelDesc: { easy: 'Sağ elde ezgi, sol elde ölçü başına bir iki tuş. Ayna bölümünde iki el aynı parmaklarla çalar.', medium: 'Sol el uzun notalarda 3+3+2 vurur, diğer yerlerde iki tuşla yürür.', original: 'Tam hâli, zordur: takıntılı bas hiç durmaz, girdap ve patlama sekizlik akar.' },
    parts: [[0, 'Bir ses var'], [20, 'Taç'], [36, 'Ayna'], [52, 'Girdap'], [68, 'Patlama'], [84, 'Uyanış']],
  }, sanri, ayna);
})(window.NO = window.NO || {});
