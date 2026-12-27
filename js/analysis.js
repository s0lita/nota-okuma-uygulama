/* Zorluk analizi, ipuçları ve çalışma planı */
(function (NO) {
  'use strict';

  const HAND_TR = { R: 'Sağ el', L: 'Sol el' };

  function groupsOf(list) {
    const groups = [];
    for (const n of list) {
      const g = groups[groups.length - 1];
      if (g && Math.abs(g.start - n.start) < 1e-6) g.notes.push(n);
      else groups.push({ start: n.start, notes: [n] });
    }
    return groups;
  }

  function handStats(notes, m, hand, prevGroup, tempo) {
    const list = notes.filter((n) => n.hand === hand && n.start >= m.start - 1e-6 && n.start < m.start + m.length - 1e-6);
    const st = { hand, count: list.length, onsets: 0, shortest: Infinity, maxLeap: 0, leapFrom: null, leapTo: null, chord: 1, span: 0, crossings: 0, black: 0, density: 0 };
    if (!list.length) return st;
    const groups = groupsOf(list);
    st.onsets = groups.length;
    st.density = groups.length / m.length;
    let prev = prevGroup;
    for (const g of groups) {
      const mids = g.notes.map((n) => n.midi);
      st.chord = Math.max(st.chord, g.notes.length);
      st.span = Math.max(st.span, Math.max(...mids) - Math.min(...mids));
      for (const n of g.notes) {
        st.shortest = Math.min(st.shortest, n.dur);
        if (NO.isBlack(n.midi)) st.black++;
      }
      const lead = hand === 'R' ? g.notes[g.notes.length - 1] : g.notes[0];
      if (prev) {
        const pl = hand === 'R' ? prev.notes[prev.notes.length - 1] : prev.notes[0];
        const leap = Math.abs(lead.midi - pl.midi);
        if (leap > st.maxLeap) { st.maxLeap = leap; st.leapFrom = pl; st.leapTo = lead; }
        if (g.notes.length === 1 && prev.notes.length === 1 && pl.finger && lead.finger && pl.midi !== lead.midi) {
          let d = lead.midi - pl.midi;
          if (hand === 'L') d = -d;
          const fd = lead.finger - pl.finger;
          if (d * fd < 0) st.crossings++;
        }
      }
      prev = g;
    }
    st.lastGroup = prev;
    const sec = 60 / (tempo || 100); // bir vuruş kaç saniye
    st.shortSec = st.shortest * sec;
    st.perSec = st.density / sec;
    return st;
  }

  function scoreOf(st) {
    if (!st.count) return 0;
    let s = Math.min(3.5, st.perSec * 0.55);
    if (st.shortSec <= 0.2) s += 1.6; else if (st.shortSec <= 0.3) s += 0.9; else if (st.shortSec <= 0.45) s += 0.4;
    if (st.maxLeap > 12) s += 1.8; else if (st.maxLeap > 9) s += 0.9;
    if (st.chord >= 3) s += 1.3; else if (st.chord === 2) s += 0.5;
    if (st.span > 12) s += 2;
    s += Math.min(2, st.crossings * 0.7);
    s += Math.min(1, st.black * 0.15);
    return s;
  }

  function coordination(notes, m) {
    const inM = notes.filter((n) => n.start >= m.start - 1e-6 && n.start < m.start + m.length - 1e-6);
    const R = new Set(inM.filter((n) => n.hand === 'R').map((n) => n.start.toFixed(3)));
    const L = new Set(inM.filter((n) => n.hand === 'L').map((n) => n.start.toFixed(3)));
    if (!R.size || !L.size) return 0;
    let only = 0;
    for (const x of R) if (!L.has(x)) only++;
    for (const x of L) if (!R.has(x)) only++;
    return only / m.length;
  }

  function tipsFor(ms, nameStyle, fifths) {
    const tips = [];
    const nm = (n) => NO.noteName(n, nameStyle, true);
    for (const st of [ms.R, ms.L]) {
      if (!st.count) continue;
      const h = HAND_TR[st.hand];
      if (st.shortSec <= 0.3 || st.perSec >= 3.5) {
        tips.push({ kind: 'speed', text: h + ': notalar hızlı. Önce “Beni bekle” ile öğren, sonra “Tempoda” %40 hızla çal. Takılmadan 3 kez çalınca hızı artır.' });
      } else if (st.shortest <= 0.5 && st.density >= 2) {
        tips.push({ kind: 'speed', text: h + ': sekizlik notalar var. İçinden “bir-ve-iki-ve” diye sayarak, yavaş çal.' });
      }
      if (st.maxLeap > 9 && st.leapFrom) {
        tips.push({ kind: 'leap', text: h + ': büyük atlama var (' + nm(st.leapFrom) + ' → ' + nm(st.leapTo) + '). Atlamadan önce gözünle hedef tuşa bak, elini erken kaydır. Sadece bu iki notayı 5 kez çalış.' });
      }
      if (st.span > 12) {
        tips.push({ kind: 'span', text: h + ': akor bir oktavdan geniş — elin yetişmeyebilir. Notaları aşağıdan yukarı hızlıca sırayla bas (arpej) ya da Kolay seviyeye geç.' });
      } else if (st.chord >= 3) {
        tips.push({ kind: 'chord', text: h + ': ' + st.chord + ' sesli akor var. Önce sadece akoru bas-kaldır: parmaklar şekli ezberlesin, sonra ritme koy.' });
      } else if (st.chord === 2) {
        tips.push({ kind: 'chord', text: h + ': aynı anda iki nota basılıyor. İki parmağın da aynı güçte basmasına dikkat et.' });
      }
      if (st.crossings > 0) {
        tips.push({ kind: 'cross', text: h + ': parmak geçişi var (başparmak altından geçiş ya da parmağın başparmak üstünden aşması). Bileğini sabit tut, başparmağı önceden hazırla. Notanın üstündeki parmak numaralarına uy.' });
      }
      if (st.black >= 3) {
        tips.push({ kind: 'black', text: h + ': siyah tuşlar çok. Elini tuşların biraz daha içine (siyah tuşlara yakın) yerleştir; başparmağı mümkünse beyaz tuşlarda tut.' });
      }
    }
    if (ms.coord >= 1) {
      tips.push({ kind: 'coord', text: 'Eller farklı ritimde çalıyor. Önce her eli ayrı ayrı ezberle, sonra iki eli birlikte çok yavaş çal. Hangi notaların aynı anda basıldığına dikkat et.' });
    }
    return tips;
  }

  NO.analyze = function (score, notes, nameStyle) {
    const perMeasure = [];
    let prevR = null, prevL = null;
    for (const m of score.measures) {
      const R = handStats(notes, m, 'R', prevR, score.tempo);
      const L = handStats(notes, m, 'L', prevL, score.tempo);
      if (R.lastGroup) prevR = R.lastGroup;
      if (L.lastGroup) prevL = L.lastGroup;
      const coord = coordination(notes, m);
      const sR = scoreOf(R), sL = scoreOf(L);
      const both = Math.max(sR, sL) + Math.min(sR, sL) * 0.35 + coord * 0.4;
      const level = (s) => (s >= 5 ? 2 : s >= 3.3 ? 1 : 0);
      const entry = { m, R, L, coord, score: { R: sR, L: sL, both }, level: { R: level(sR), L: level(sL), both: level(both) } };
      entry.tips = tipsFor(entry, nameStyle, score.fifths);
      perMeasure.push(entry);
    }

    // zor bölümler (art arda zor ölçüler)
    const sections = [];
    perMeasure.forEach((e, i) => {
      if (e.level.both >= 2) {
        const last = sections[sections.length - 1];
        if (last && last.to === i - 1) last.to = i; else sections.push({ from: i, to: i });
      }
    });
    // çok uzun bölümleri 4 ölçülük parçalara böl
    const split = [];
    for (const s of sections) {
      for (let a = s.from; a <= s.to; a += 4) split.push({ from: a, to: Math.min(s.to, a + 3) });
    }

    const handInfo = {};
    for (const h of ['R', 'L']) {
      const hn = notes.filter((n) => n.hand === h);
      if (!hn.length) { handInfo[h] = null; continue; }
      const lo = hn.reduce((a, n) => (n.midi < a.midi ? n : a));
      const hi = hn.reduce((a, n) => (n.midi > a.midi ? n : a));
      const first = hn[0];
      const blackCount = {};
      for (const n of hn) if (n.alter) { const k = NO.noteName(n, nameStyle); blackCount[k] = (blackCount[k] || 0) + 1; }
      const blacks = Object.entries(blackCount).sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
      handInfo[h] = { lo, hi, first, count: hn.length, blacks, range: hi.midi - lo.midi };
    }

    const avg = perMeasure.reduce((a, e) => a + e.score.both, 0) / Math.max(1, perMeasure.length);
    const share = (lv) => perMeasure.filter((e) => e.level.both >= lv).length / Math.max(1, perMeasure.length);
    const overall = avg >= 5 || share(2) >= 0.3 ? 'Zor' : avg >= 3.3 || share(1) >= 0.3 ? 'Orta' : 'Kolay';
    return { perMeasure, sections: split, handInfo, overall, avg };
  };

  /* Zorluk ölçüsü (0-10). Elimdeki 700'den fazla piyano eserinden 68 tanesinin bilinen sınav basamağına bakılarak ayarlandı:
     3 ≈ ilk sonatinler, 5 ≈ Für Elise, 8 ≈ son sınıf eserleri. Hiç görmediği eserde ortalama yanılması 0,7 basamak (docs/analiz.md). */
  const GW = {hiz: 1.03, ort: 0.51, akor: 1.15, acik: 0.2, siyah: 1.48, tutma: 3.82, kayma: 0.17, cesit: 0.42, boy: 0.72, ses: 0.87}, G0 = -4.56;
  NO.gradeFeat = function (score, notes) {
    const sec = 60 / (score.tempo || 100), at = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
    const G = {}, chord = [], span = [], M = score.measures; let held = 0, shift = 0;
    for (const h of ['R', 'L']) {
      const g = G[h] = []; let c = null;
      for (const n of notes) if (n.hand === h) { const p = g[g.length - 1]; if (p && Math.abs(p.t - n.start) < 0.01) p.n.push(n); else g.push({ t: n.start, n: [n] }); }
      g.forEach((x, i) => {
        const ms = x.n.map((n) => n.midi), lo = Math.min(...ms), hi = Math.max(...ms); chord.push(ms.length); if (ms.length > 1) span.push(hi - lo);
        if (i && g[i - 1].n.some((n) => n.start + n.dur > x.t + 0.05)) held++; // bir ses tutulurken öteki yürüyor
        if (c == null || hi > c + 9 || lo < c - 2) { if (c != null) shift++; c = lo; }
      });
    }
    const per = M.map((m) => Math.max(...['R', 'L'].map((h) => G[h].filter((x) => x.t >= m.start - 1e-6 && x.t < m.start + m.length - 1e-6).length / (m.length * sec)))), midi = notes.map((n) => n.midi);
    return {
      hiz: Math.log2(1 + at(per, 0.85)), ort: Math.log2(1 + at(per, 0.5)), akor: chord.reduce((a, b) => a + b, 0) / Math.max(1, chord.length) - 1, acik: at(span, 0.9) / 12,
      siyah: notes.filter((n) => NO.isBlack(n.midi)).length / Math.max(1, notes.length), tutma: held / Math.max(1, chord.length), kayma: shift / Math.max(1, M.length),
      cesit: Math.log2(new Set(notes.map((n) => n.dur.toFixed(2))).size || 1), boy: Math.log2(1 + (score.endBeat * sec) / 15), ses: (at(midi, 0.98) - at(midi, 0.02)) / 24,
    };
  };
  NO.grade = function (score, notes) { const f = NO.gradeFeat(score, notes); let g = G0; for (const k in GW) g += GW[k] * f[k]; return Math.round(Math.max(0.5, Math.min(10, g)) * 2) / 2; };
  NO.gradeName = (g) => (g < 1.5 ? 'Çok kolay' : g < 2.5 ? 'Kolay' : g < 3.5 ? 'Kolay–Orta' : g < 5.5 ? 'Orta' : 'Zor');

  /* Adım adım çalışma planı: önce sağ el, sonra sol el, sonra iki el */
  NO.buildPlan = function (score, analysis, level) {
    const steps = [];
    const lvl = NO.LEVELS[level].label;
    const hasR = !!analysis.handInfo.R, hasL = !!analysis.handInfo.L;
    const mm = (s) => 'ölçü ' + score.measures[s.from].number + (s.to > s.from ? '–' + score.measures[s.to].number : '');
    if (hasR) {
      steps.push({ id: 'r1', title: 'Sağ eli tanı', hand: 'R', tempo: 60, wait: true, text: 'Sadece sağ el. Bekleme modu açık: doğru tuşa basana kadar nota ilerlemez. Acele etme, parmak numaralarına bak.' });
      steps.push({ id: 'r2', title: 'Sağ el – akıcı çal', hand: 'R', tempo: 75, wait: false, text: 'Sağ eli müzikle birlikte çal. Sol el kısık sesle arkada çalar, ritmi duyarsın. 3 kez hatasız çalınca sonraki adıma geç.' });
    }
    if (hasL) {
      steps.push({ id: 'l1', title: 'Sol eli tanı', hand: 'L', tempo: 60, wait: true, text: 'Sadece sol el, bekleme modunda. Sol el genelde akorun temel notasını basar: elin şekline alış.' });
      steps.push({ id: 'l2', title: 'Sol el – akıcı çal', hand: 'L', tempo: 75, wait: false, text: 'Sol eli müzikle birlikte çal; sağ el kısık sesle melodiyi çalar. Sol el ezberlenince iki el çok daha kolay olur.' });
    }
    analysis.sections.slice(0, 6).forEach((s, i) => {
      steps.push({ id: 'h' + i + '-' + s.from, title: 'Zor bölüm: ' + mm(s), hand: 'both', tempo: 50, wait: false, loop: [s.from, s.to], text: 'Bu ölçüler tekrar tekrar çalınır. Önce elleri ayrı, sonra birlikte, çok yavaş. İpuçları için ölçüye dokun.' });
    });
    if (hasR && hasL) {
      steps.push({ id: 'b1', title: 'İki el – adım adım', hand: 'both', tempo: 50, wait: true, text: 'İki el birlikte, bekleme modunda. İki elin notalarını aynı anda bulmaya çalış.' });
      steps.push({ id: 'b2', title: 'İki el – yavaş', hand: 'both', tempo: 65, wait: false, text: 'İki el birlikte, yavaş tempoda. Hata yapsan da durma, devam etmeyi öğren.' });
      steps.push({ id: 'b3', title: 'İki el – tam tempo', hand: 'both', tempo: 100, wait: false, text: 'Hazır hissedince tam tempoya çık. Tebrikler, şarkıyı ' + lvl + ' seviyede çalıyorsun!' });
    }
    if (level !== 'original') {
      steps.push({ id: 'next', title: 'Bir sonraki seviye', hand: 'R', tempo: 60, wait: true, nextLevel: level === 'easy' ? 'medium' : 'original', text: 'Bu seviye bitti mi? ' + (level === 'easy' ? 'Orta' : 'Orijinal') + ' seviyeye geç ve aynı sırayı tekrarla: sağ el → sol el → iki el.' });
    }
    return steps;
  };
})(window.NO = window.NO || {});
