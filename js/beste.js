/* "Sessiz Fırtına": bu uygulama için yazılmış özgün beste. La minör, 41 ölçü.
   Fikir: kısa-kısa-kısa-uzun motif + iç çeken iki nota; aynı akor dizisi her dönüşte bir kat büyür, en gür yerde susar ve fısıltıyla döner.
   Sol el baştan sona tek el şekli kullanır: serçe kök seste, başparmak beşlisinde. Şekil aynı kalır, sadece yeri değişir. */
(function (NO) {
  'use strict';

  // 1–8: Sessizlik. Sol el önce basar, sağ el cevap verir (parmaklar: Re'de 1, La'da 5)
  const R1 = ['r:1 E4:1:2 E4:1:2 E4:1:2', 'F4:2:3 E4:2:2', 'r:1 G4:1:4 G4:1:4 G4:1:4', 'A4:2:5 G4:2:4', 'r:1 A4:1:5 A4:1:5 A4:1:5', 'G4:2:4 F4:2:3', 'r:1 F4:1:3 F4:1:3 F4:1:3', 'F4:2:3 E4:2:2'];
  // 9–16: Adımlar. Motif yürümeye başlar (La'da 1, Mi'de 5)
  const R2 = ['A4:1:1 A4:1:1 A4:1:1 B4:1:2', 'C5:2:3 A4:2:1', 'C5:1:3 C5:1:3 C5:1:3 D5:1:4', 'D5:2:4 B4:2:2', 'E5:2:5 D5:1:4 C5:1:3', 'A4:2:1 C5:2:3', 'D5:1:5 C5:1:4 B4:1:3 A4:1:2', 'B4:2:3 G#4:2:1'];
  // 17–24: Dalga. Kırık akorlar; en üstteki notalar gizli bir ezgi söyler: Do Si Do Do Do Re Si Re Do Do Do Re Re Re Si Re
  const W = [['E4', 'A4', 'C5', 'B4', 135, 134], ['F4', 'A4', 'C5', 'C5', 135, 135], ['E4', 'G4', 'C5', 'D5', 125, 125], ['D4', 'G4', 'B4', 'D5', 135, 125], ['E4', 'A4', 'C5', 'C5', 135, 135], ['F4', 'A4', 'C5', 'D5', 135, 125], ['F4', 'A4', 'D5', 'D5', 125, 125], ['E4', 'G#4', 'B4', 'D5', 135, 125]];
  const wave = (d) => W.map(([a, b, c, e, f, g]) => { const q = (t, x) => { const [i, j, k] = String(x); return `${a}:${d}:${i} ${b}:${d}:${j} ${t}:${d}:${k} ${b}:${d}:${j}`; }; return d === 1 ? q(e === 'B4' ? c : e, e === 'B4' ? f : g) : q(c, f) + ' ' + q(e, g); });
  // 25–32: Fırtına. Motif bir oktav yukarıda; son ölçü birden susar
  const R4 = ['E5:1:3 E5:1:3 E5:1:3 D5:1:2', 'C5:2:1 F5:2:4', 'E5:1:3 E5:1:3 E5:1:3 F5:1:4', 'G5:2:5 D5:2:2', 'A5:3:5 G5:1:4', 'F5:2:3 E5:2:2', 'D5:1:1 E5:1:2 F5:1:3 D5:1:1', 'E5:1:2 E5:1:2 E5:1:2 r:1'];
  // 33–41: Yankı. Baştaki fısıltı döner; en sonda Do diyez: minör, majöre açılır
  const R5 = ['r:1 E4:1:2 E4:1:2 E4:1:2', 'F4:2:3 E4:2:2', 'r:1 G4:1:4 G4:1:4 G4:1:4', 'A4:2:5 G4:2:4', 'r:1 A4:1:5 A4:1:5 A4:1:5', 'A4:2:5 F4:2:3', 'E4:2:1 G#4:2:3', 'r:1 E4:1:1 A4:1:2 C#5:1:3', 'E5:4:5'];

  const ROOT = { A: ['A2', 'E3', 'C3'], F: ['F2', 'C3', 'A2'], C: ['C3', 'G3', 'E3'], G: ['G2', 'D3', 'B2'], D: ['D3', 'A3', 'F3'], E: ['E3', 'B3', 'G#3'] };
  const LOOP = 'AFCGAFDE', END = 'AFCGFDEAA';
  const one = (k) => ROOT[k][0] + ':4:5', two = (k) => `${ROOT[k][0]}:2:5 ${ROOT[k][1]}:2:1`;
  const hush = (k, i) => (i === 7 ? `${ROOT[k][0]}:2:5 ${ROOT[k][1]}:1:1 r:1` : two(k)); // fırtınanın son vuruşu iki elde de sus
  const four = (k, i) => `${ROOT[k][0]}:1:5 ${ROOT[k][1]}:1:1 ${ROOT[k][2]}:1:3 ` + (i === 7 ? 'r:1' : ROOT[k][1] + ':1:1');
  const part = (keys, f) => [...keys].map(f);

  // ölçü ölçü gürlük (dinlerken)
  const DYN = [0.34, 0.34, 0.36, 0.38, 0.4, 0.4, 0.38, 0.36, 0.46, 0.5, 0.52, 0.56, 0.62, 0.58, 0.6, 0.55, 0.5, 0.54, 0.58, 0.62, 0.66, 0.72, 0.78, 0.86, 0.94, 0.94, 0.96, 1, 1, 0.98, 1, 1, 0.3, 0.3, 0.31, 0.33, 0.34, 0.32, 0.3, 0.32, 0.36];

  function arrange(lv) {
    const R = [...R1, ...R2, ...wave(lv === 'easy' ? 1 : 0.5), ...R4, ...R5];
    const L = [...part(LOOP, one), ...part(LOOP, lv === 'easy' ? one : two), ...part(LOOP, lv === 'original' ? two : one), ...part(LOOP, lv === 'original' ? four : hush), ...part(END, one)];
    const s = NO.buildSong({ title: 'Sessiz Fırtına', tempo: 72, R, L });
    for (const n of s.notes) {
      const i = NO.measureIndexAt(s, n.start), w = i >= 16 && i < 24, top = n.hand === 'R' && (!w || (n.start - s.measures[i].start) % (lv === 'easy' ? 4 : 2) === (lv === 'easy' ? 2 : 1));
      n.ring = n.hand === 'L' || w ? s.measures[i].start + (i === 31 ? 3 : 4) - n.start : n.dur; // pedal: ezgi temiz kalır, eşlik çınlar
      n.vel = DYN[i] * (top ? 1 : w && n.hand === 'R' ? 0.66 : 0.78);
    }
    return s;
  }

  NO.BESTE = {
    id: 'firtina', title: 'Sessiz Fırtına', level: 'Senin için', desc: 'Senin seviyene göre yazılmış özgün beste. Fısıltıyla başlar, fırtınaya döner, umutla biter. Kolay seviyeden başla.',
    make() {
      const s = arrange('original');
      s.pedal = true; // dinlerken ring ve vel kullanılır
      s.arr = { easy: () => arrange('easy').notes, medium: () => arrange('medium').notes };
      s.levelDesc = { easy: 'Sol el her ölçüde tek nota, sağ elde ezgi. Bütün parça bu hâliyle de çalınır.', medium: 'Sağ elde dalgalar sekizlik akar, sol el kök ve beşliye geçer.', original: 'Tam hâli: fırtınada sol el dört vuruş yürür.' };
      s.parts = [[0, 'Sessizlik'], [8, 'Adımlar'], [16, 'Dalga'], [24, 'Fırtına'], [32, 'Yankı']];
      return s;
    },
  };
})(window.NO = window.NO || {});
