/* "Sessiz Fırtına": bu uygulama için yazılmış özgün beste. La minör, 58 ölçü.
   Fikir: kısa-kısa-kısa vuruş, altılı sıçrayış, iç çekerek iniş. Ezgi önce fısıltıyla gelir, sonra bir oktav yukarıda bütün gücüyle döner.
   Umut bölümü majördür ama sonunda La yarım ses düşer (La bemol); aynı siyah tuş bitişte Sol diyez olup eve götürür.
   Sol el baştan sona tek el şekli kullanır: serçe kök seste, başparmak beşlisinde. Şekil aynı kalır, sadece yeri değişir. */
(function (NO) {
  'use strict';

  // 1–8 Sessizlik: başparmak Mi'de; 6. ölçüde el yukarı kayar (Do'da 3)
  const R1 = ['r:1 E4:1:1 E4:1:1 E4:1:1', 'C5:3:5 B4:1:4', 'B4:2:4 G4:2:2', 'A4:3:3 G4:1:2', 'r:1 E4:1:1 E4:1:1 E4:1:1', 'C5:2:3 D5:2:4', 'E5:2:5 D5:2:4', 'C5:2:3 B4:2:2'];
  // 9–16 Adımlar: motif yürümeye başlar (La'da 1, Mi'de 5)
  const R2 = ['A4:1:1 A4:1:1 A4:1:1 B4:1:2', 'C5:2:3 A4:2:1', 'C5:1:3 C5:1:3 C5:1:3 D5:1:4', 'D5:2:4 B4:2:2', 'E5:1:5 E5:1:5 E5:1:5 D5:1:4', 'C5:3:3 A4:1:1', 'A4:1:1 B4:1:2 C5:1:3 D5:1:4', 'C5:2:3 B4:2:2'];
  // 17–24 Dalga: kırık akorlar; en üstteki notalar gizli bir ezgi söyler
  const W = [['E4', 'A4', 'C5', 'B4', 135, 134], ['F4', 'A4', 'C5', 'C5', 135, 135], ['E4', 'G4', 'C5', 'D5', 125, 125], ['D4', 'G4', 'B4', 'D5', 135, 125], ['E4', 'A4', 'C5', 'C5', 135, 135], ['F4', 'A4', 'C5', 'D5', 135, 125], ['F4', 'A4', 'D5', 'D5', 125, 125], ['E4', 'G#4', 'B4', 'D5', 135, 125]];
  const wave = (d) => W.map(([a, b, c, e, f, g]) => { const q = (t, x) => { const [i, j, k] = String(x); return `${a}:${d}:${i} ${b}:${d}:${j} ${t}:${d}:${k} ${b}:${d}:${j}`; }; return d === 1 ? q(e === 'B4' ? c : e, e === 'B4' ? f : g) : q(c, f) + ' ' + q(e, g); });
  // 25–28 Yükseliş: motif her ölçüde bir basamak çıkar; sonda sağ el tırmanır, sol el uçuruma iner ve susmadan fırtınaya akar
  const R4 = ['A4:1:1 A4:1:1 A4:1:1 C5:1:3', 'B4:1:1 B4:1:1 B4:1:1 D5:1:3', 'C5:1:1 C5:1:1 C5:1:1 E5:1:3', 'B4:1:1 C5:1:2 D5:1:3 E5:1:4'];
  // 29–40 Fırtına: baştaki ezgi bir oktav yukarıda; son ölçüde sönerek Umut'a bağlanır. Çift sesler yalnız Orijinal'de; ötekilerde üstteki nota (ezgi) kalır
  const R5 = ['E5:1:1 E5:1:1 E5:2:1', 'F5+C6:3:1+5 B5:1:4', 'E5+B5:2:1+4 G5:2:2', 'D5+A5:3:1+5 G5:1:4', 'E5:1:1 E5:1:1 E5:2:1', 'F5+C6:3:1+5 B5:1:4', 'F5+A5:3:1+3 G5:1:2', 'E5+G#5:2:1+3 B5:2:5', 'F5+C6:2:1+5 A5:2:3', 'C5+G5:2:1+5 E5:2:3', 'D5+A5:2:1+5 F5:2:3', 'E5:2:5 D5:1:4 B4:1:2'];
  // 41–48 Umut: ezgi majörde yükselir; son iki ölçüde yalnız 2. parmak La'dan La bemole kayar
  const R6 = ['E4:1:1 G4:1:2 C5:2:5', 'B4:3:4 G4:1:2', 'A4:1:3 B4:1:4 C5:2:5', 'A4:3:3 G4:1:2', 'E4:1:1 G4:1:2 E5:2:5', 'D5:3:5 B4:1:3', 'C5:2:4 A4:2:2', 'C5:2:4 Ab4:2:2'];
  // 49–58 Yankı: fısıltı döner; önce Do (minör), bir ölçü sonra Do diyez (majör): umut geç gelir
  const R7 = ['E4:1:1 E4:1:1 E4:2:1', 'C5:3:5 B4:1:4', 'B4:2:4 G4:2:2', 'A4:3:3 G4:1:2', 'A4:1:3 A4:1:3 C5:2:5', 'C5:2:4 Ab4:2:2', 'B4:2:4 G#4:2:2', 'E4:1:1 A4:1:2 C5:2:3', 'C#5:2:3 E5:2:5', 'C#5:4:3'];
  const melody = (bar) => bar.replace(/\S+\+(\S+?):(\S+?):\d\+(\d)/g, '$1:$2:$3');

  const ROOT = { A: ['A2', 'E3', 'C3'], F: ['F2', 'C3', 'A2'], C: ['C3', 'G3', 'E3'], G: ['G2', 'D3', 'B2'], D: ['D3', 'A3', 'F3'], E: ['E3', 'B3', 'G#3'], e: ['E2', 'B2', 'G#2'], f: ['F2', 'C3', 'Ab2'] };
  const LOOP = 'AFCGAFDE';
  const one = ([r]) => r + ':4:5', two = ([r, f]) => `${r}:2:5 ${f}:2:1`, five = ([r, f]) => `${r}+${f}:4:5+1`;
  const drive = ([r, f, t]) => `${r}+${f}:2:5+1 ${t}:1:3 ${f}:1:1`; // kalın beşli, sonra yürüyüş
  const plunge = ([r, f, t], both) => `${f}:1:1 ${t}:1:3 ` + (both ? `${r}+${f}:2:5+1` : r + ':2:5'); // uçuruma iniş
  const fill = (keys, bars) => [...keys].map((k, i) => (bars[i].split(' ').length < 3 ? two : one)(ROOT[k])); // sağ el uzun tutarken sol el boşluğu doldurur
  const flow = ([r, f, t]) => `${r}:1:5 ${f}:1:1 ${t}:1:3 ${f}:1:1`;
  const part = (keys, f) => [...keys].map((k) => f(ROOT[k]));

  // ölçü ölçü gürlük (dinlerken)
  const DYN = [
    0.32, 0.36, 0.36, 0.34, 0.34, 0.4, 0.44, 0.38, 0.44, 0.48, 0.5, 0.52, 0.58, 0.56, 0.58, 0.54, 0.46, 0.5, 0.54, 0.58, 0.62, 0.66, 0.7, 0.72,
    0.66, 0.74, 0.82, 0.9, 0.96, 1, 1, 0.97, 0.98, 1, 1, 1, 1, 0.92, 0.82, 0.66, 0.46, 0.46, 0.5, 0.48, 0.56, 0.58, 0.5, 0.42, 0.32, 0.34, 0.34, 0.31, 0.33, 0.36, 0.32, 0.3, 0.3, 0.34];

  function arrange(lv) {
    const easy = lv === 'easy', orig = lv === 'original';
    const R = [...R1, ...R2, ...wave(easy ? 1 : 0.5), ...R4, ...(orig ? R5 : R5.map(melody)), ...R6, ...R7];
    const L = [...fill(LOOP, R1), ...(easy ? fill(LOOP, R2) : part(LOOP, two)), ...part(LOOP, orig ? two : one), ...part('FGA', easy ? one : two), plunge(ROOT.e, !easy),
      ...part(LOOP + 'FCD', orig ? drive : easy ? five : ([r, f]) => `${r}+${f}:2:5+1 ${f}:2:1`), two(ROOT.e),
      ...(easy ? fill('CGAFCGFf', R6) : part('CGAFCGFf', orig ? flow : two)), ...fill('AFCGFfEAA', R7), orig ? five(ROOT.A) : one(ROOT.A)];
    const s = NO.buildSong({ title: 'Sessiz Fırtına', tempo: 72, R, L });
    const tops = new Map();
    for (const n of s.notes) if (n.hand === 'R') tops.set(n.start, Math.max(tops.get(n.start) || 0, n.midi));
    for (const n of s.notes) {
      const i = NO.measureIndexAt(s, n.start), from = n.start - s.measures[i].start, w = i >= 16 && i < 24;
      const top = n.hand === 'R' && n.midi === tops.get(n.start) && (!w || from % (easy ? 4 : 2) === (easy ? 2 : 1));
      n.ring = n.hand === 'L' || w ? 4 - from : n.dur; // pedal: ezgi temiz kalır, eşlik çınlar
      n.vel = DYN[i] * (top ? 1 : n.hand === 'R' ? 0.66 : i >= 27 && i < 40 ? 0.95 : 0.78);
    }
    return s;
  }

  NO.BESTE = {
    id: 'firtina', title: 'Sessiz Fırtına', level: 'Senin için', desc: 'Senin seviyene göre yazılmış özgün beste. Fısıltıyla başlar, fırtınaya döner, içi acıyarak umut eder. Kolay seviyeden başla.',
    make() {
      const s = arrange('original');
      s.pedal = true; // dinlerken ring ve vel kullanılır
      s.pedals = s.measures.map((m) => [m.start, m.start + m.length]); // her ölçü başında yenile
      s.arr = { easy: () => arrange('easy').notes, medium: () => arrange('medium').notes };
      s.levelDesc = { easy: 'Sağ elde tek tek ezgi, sol elde kök ve beşli; fırtınada sol el iki tuşa birden basar.', medium: 'Sağ elde dalgalar sekizlik akar, sol el kök ve beşliye geçer.', original: 'Tam hâli: fırtınada sağ el de çift ses basar, sol el yürür.' };
      s.parts = [[0, 'Sessizlik'], [8, 'Adımlar'], [16, 'Dalga'], [24, 'Yükseliş'], [28, 'Fırtına'], [40, 'Umut'], [48, 'Yankı']];
      return s;
    },
  };
})(window.NO = window.NO || {});
