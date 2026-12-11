/* Sadeleştirilmiş nota çizimi (SVG) */
(function (NO) {
  'use strict';

  const SVGNS = 'http://www.w3.org/2000/svg';
  const G = 10; // çizgi aralığı
  const H = G / 2;
  const TREBLE_TOP = 38; // Fa5
  const TREBLE_BOT = 30; // Mi4
  const BASS_TOP = 26; // La3
  const BASS_BOT = 18; // Sol2

  function el(name, attrs, parent, text) {
    const e = document.createElementNS(SVGNS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  class Renderer {
    constructor(container) {
      this.container = container;
      this.cursor = document.createElement('div');
      this.cursor.className = 'cursor';
      this.onMeasureClick = null;
    }

    render(score, notes, analysis, opts) {
      this.score = score;
      this.lastRow = -1;
      this.notes = notes;
      this.opts = opts;
      this.noteEls = new Map();
      const box = this.container;
      box.innerHTML = '';
      box.appendChild(this.cursor);
      this.cursor.style.display = 'none';

      const ms = score.measures;
      const byMeasure = ms.map(() => []);
      for (const n of notes) byMeasure[NO.measureIndexAt(score, n.start)].push(n);

      // ölçü genişlikleri
      const unit = 30;
      const widths = ms.map((m, i) => {
        const starts = [...new Set(byMeasure[i].map((n) => +n.start.toFixed(4)))].sort((a, b) => a - b);
        if (!starts.length) return 90;
        let minGap = m.length;
        const pts = starts.concat([m.start + m.length]);
        for (let k = 1; k < pts.length; k++) minGap = Math.min(minGap, pts[k] - pts[k - 1]);
        minGap = Math.max(minGap, 0.125);
        return Math.max(110, (m.length / minGap) * unit + 40);
      });

      const total = Math.max(300, box.clientWidth - 2);
      const left = 44;
      const rows = [];
      let cur = { items: [], w: 0 };
      ms.forEach((m, i) => {
        const w = Math.min(widths[i], total - left);
        if (cur.items.length && cur.w + w > total - left) { rows.push(cur); cur = { items: [], w: 0 }; }
        cur.items.push(i);
        cur.w += w;
      });
      if (cur.items.length) rows.push(cur);

      this.layout = [];
      this.rows = [];
      rows.forEach((row, ri) => {
        const last = ri === rows.length - 1;
        const stretch = !last || row.w > (total - left) * 0.6 ? (total - left) / row.w : 1;
        this.renderRow(row, ri, widths, stretch, byMeasure, analysis, left, total);
      });
    }

    renderRow(row, ri, widths, stretch, byMeasure, analysis, left, total) {
      const o = this.opts;
      const score = this.score;
      const rowNotes = [];
      row.items.forEach((i) => rowNotes.push(...byMeasure[i]));
      const R = rowNotes.filter((n) => n.hand === 'R');
      const L = rowNotes.filter((n) => n.hand === 'L');
      const dia = (n) => NO.diatonic(n);
      const maxR = R.length ? Math.max(...R.map(dia)) : TREBLE_TOP;
      const minR = R.length ? Math.min(...R.map(dia)) : TREBLE_BOT;
      const maxL = L.length ? Math.max(...L.map(dia)) : BASS_TOP;
      const minL = L.length ? Math.min(...L.map(dia)) : BASS_BOT;
      const chordMax = (list) => {
        const c = {};
        for (const n of list) c[n.start] = (c[n.start] || 0) + 1;
        return Math.max(1, ...Object.values(c));
      };
      const cR = chordMax(R), cL = chordMax(L);

      const showF = o.showFingers, showN = o.showNames;
      let y = 18; // ölçü numarası satırı
      const fingerRY = y + 12;
      if (showF) y += 13 * cR + 4;
      const trebleTop = y + 8 + Math.max(0, (maxR - TREBLE_TOP) * H + 4);
      const trebleBot = trebleTop + 4 * G;
      const belowR = trebleBot + Math.max(0, (TREBLE_BOT - minR) * H) + 6;
      const nameRY = belowR + 12;
      let y2 = showN ? nameRY + 13 * cR : belowR + 4;
      const nameLY = y2 + 8;
      if (showN) y2 = nameLY + 13 * (cL - 1) + 6;
      const bassTop = y2 + 10 + Math.max(0, (maxL - BASS_TOP) * H + 4);
      const bassBot = bassTop + 4 * G;
      const belowL = bassBot + Math.max(0, (BASS_BOT - minL) * H) + 6;
      const fingerLY = belowL + 12;
      const height = (showF ? fingerLY + 13 * cL : belowL) + 8;

      const width = total;
      const svg = el('svg', { class: 'row', width, height, viewBox: `0 0 ${width} ${height}` });
      const row_ = { svg, height, trebleTop, bassTop, items: row.items };
      this.rows.push(row_);
      this.container.appendChild(svg);

      const gBg = el('g', {}, svg);
      const gStaff = el('g', { class: 'staff' }, svg);
      const gNotes = el('g', {}, svg);

      const rowEnd = left + row.items.reduce((a, i) => a + Math.min(widths[i], total - left) * stretch, 0);
      for (let k = 0; k < 5; k++) {
        el('line', { x1: 4, x2: rowEnd, y1: trebleTop + k * G, y2: trebleTop + k * G }, gStaff);
        el('line', { x1: 4, x2: rowEnd, y1: bassTop + k * G, y2: bassTop + k * G }, gStaff);
      }
      el('line', { x1: 4, x2: 4, y1: trebleTop, y2: bassBot, class: 'bar' }, gStaff);
      el('text', { x: 8, y: trebleTop + 31, class: 'clef' }, gStaff, '𝄞');
      el('text', { x: 8, y: bassTop + 21, class: 'clef bass' }, gStaff, '𝄢');

      const yR = (n) => trebleTop + (TREBLE_TOP - dia(n)) * H;
      const yL = (n) => bassTop + (BASS_TOP - dia(n)) * H;

      let x = left;
      row.items.forEach((mi) => {
        const m = score.measures[mi];
        const w = Math.min(widths[mi], total - left) * stretch;
        const info = analysis.perMeasure[mi];
        const lv = info ? info.level[o.hand === 'both' ? 'both' : o.hand] : 0;
        const sel = o.selection && mi >= o.selection[0] && mi <= o.selection[1];
        const bg = el('rect', { x, y: trebleTop - 14, width: w, height: bassBot - trebleTop + 28, rx: 6, class: 'mbg' + (lv === 2 ? ' hard' : lv === 1 ? ' mid' : '') + (sel ? ' sel' : ''), 'data-m': mi }, gBg);
        bg.addEventListener('click', (ev) => this.onMeasureClick && this.onMeasureClick(mi, ev));
        el('line', { x1: x + w, x2: x + w, y1: trebleTop, y2: bassBot, class: 'bar' }, gStaff);
        const mk = m.marks || {};
        const lab = el('text', { x: x + 4, y: 12, class: 'mnum' }, gStaff, m.number);
        const extra = [];
        if (mk.ending) extra.push(['ending', mk.ending.replace(/\s+/g, '') + '. son']);
        if (o.unrolled && m.pass > 1) extra.push(['pass', m.pass + '. kez']);
        if (mk.segno) extra.push(['rmark', '𝄋 Segno']);
        if (mk.coda) extra.push(['rmark', '𝄌 Coda']);
        if (mk.tocoda) extra.push(['rmark', '→ Coda']);
        if (mk.fine) extra.push(['rmark', 'Fine']);
        if (mk.dc) extra.push(['rmark', 'D.C.']);
        if (mk.ds) extra.push(['rmark', 'D.S.']);
        for (const [cls, t] of extra) el('tspan', { class: cls, dx: 6 }, lab, t);
        if (mk.ending) el('path', { d: `M${x + 1} ${trebleTop - 2} V 16 H ${x + w - 3}`, class: 'volta' }, gStaff);
        const repSign = (bx, dir) => {
          const thick = dir > 0 ? bx + 1 : bx - 4;
          const thin = dir > 0 ? bx + 7 : bx - 7;
          const dx = dir > 0 ? bx + 11 : bx - 11;
          el('rect', { x: thick, y: trebleTop, width: 3, height: bassBot - trebleTop, class: 'rbar' }, gStaff);
          el('line', { x1: thin, x2: thin, y1: trebleTop, y2: bassBot, class: 'bar' }, gStaff);
          for (const top of [trebleTop, bassTop]) {
            el('circle', { cx: dx, cy: top + 1.5 * G, r: 2, class: 'rdot' }, gStaff);
            el('circle', { cx: dx, cy: top + 2.5 * G, r: 2, class: 'rdot' }, gStaff);
          }
        };
        if (mk.fwd) repSign(x, 1);
        if (mk.bwd) repSign(x + w, -1);
        if (lv === 2) {
          const b = el('g', { class: 'badge', transform: `translate(${x + w - 12},8)` }, gStaff);
          el('circle', { r: 7 }, b);
          el('text', { y: 3.5 }, b, '!');
          b.addEventListener('click', (ev) => this.onMeasureClick && this.onMeasureClick(mi, ev));
        }
        this.layout[mi] = { row: this.rows.length - 1, x, w, pad: 22, inner: w - 36 };

        const xs = (beat) => x + 22 + ((beat - m.start) / m.length) * (w - 36);
        const groups = {};
        for (const n of byMeasure[mi]) {
          const k = n.hand + n.start.toFixed(4);
          (groups[k] = groups[k] || []).push(n);
        }
        for (const k in groups) {
          const g = groups[k].sort((a, b) => a.midi - b.midi);
          const hand = g[0].hand;
          this.drawGroup(gNotes, g, xs(g[0].start), hand === 'R' ? yR : yL, hand, {
            ledgerTop: hand === 'R' ? trebleTop : bassTop,
            mid: hand === 'R' ? 34 : 22,
            nameY: hand === 'R' ? nameRY : nameLY,
            fingerY: hand === 'R' ? fingerRY : fingerLY,
            top: hand === 'R' ? TREBLE_TOP : BASS_TOP,
            bot: hand === 'R' ? TREBLE_BOT : BASS_BOT,
          });
        }
        x += w;
      });
    }

    drawGroup(parent, g, x, yOf, hand, P) {
      const o = this.opts;
      const dim = o.hand !== 'both' && o.hand !== hand;
      const grp = el('g', { class: 'ng ' + hand + (dim ? ' dim' : '') }, parent);
      const dur = Math.max(...g.map((n) => n.dur));
      const dias = g.map((n) => NO.diatonic(n));
      const avg = dias.reduce((a, b) => a + b, 0) / dias.length;
      const up = avg < P.mid;

      // yardımcı çizgiler
      const lo = Math.min(...dias), hi = Math.max(...dias);
      for (let d = P.bot - 2; d >= lo; d -= 2) {
        const yy = P.ledgerTop + (P.top - d) * H;
        el('line', { x1: x - 10, x2: x + 10, y1: yy, y2: yy, class: 'ledger' }, grp);
      }
      for (let d = P.top + 2; d <= hi; d += 2) {
        const yy = P.ledgerTop + (P.top - d) * H;
        el('line', { x1: x - 10, x2: x + 10, y1: yy, y2: yy, class: 'ledger' }, grp);
      }

      const hollow = dur >= 1.99;
      const whole = dur >= 3.99;
      let prevD = null, shifted = false;
      const ys = [];
      g.forEach((n, i) => {
        const d = dias[i];
        let hx = x;
        if (prevD !== null && d - prevD === 1 && !shifted) { hx = x + (up ? 11 : -11); shifted = true; } else shifted = false;
        prevD = d;
        const yy = yOf(n);
        ys.push(yy);
        const head = el('ellipse', { cx: hx, cy: yy, rx: 6.2, ry: 4.4, transform: `rotate(-20 ${hx} ${yy})`, class: 'head' + (hollow ? ' hollow' : '') }, grp);
        if (n.alter) el('text', { x: hx - 16, y: yy + 4, class: 'acc' }, grp, n.alter > 0 ? '♯' : '♭');
        const dotted = [0.75, 1.5, 3].some((v) => Math.abs(dur - v) < 0.01);
        if (dotted) el('circle', { cx: hx + 10, cy: yy - (d % 2 === 0 ? 0 : 0), r: 1.8, class: 'dot' }, grp);
        const arr = this.noteEls.get(n.id) || [];
        arr.push(head);
        this.noteEls.set(n.id, arr);
      });

      if (!whole) {
        const top = Math.min(...ys), bot = Math.max(...ys);
        const sx = up ? x + 5.8 : x - 5.8;
        const y1 = up ? bot : top;
        const y2 = up ? top - 34 : bot + 34;
        el('line', { x1: sx, x2: sx, y1, y2, class: 'stem' }, grp);
        const flags = dur < 0.24 ? 3 : dur < 0.49 ? 2 : dur < 0.99 ? 1 : 0;
        for (let f = 0; f < flags; f++) {
          const fy = up ? y2 + f * 7 : y2 - f * 7;
          const dy = up ? 1 : -1;
          el('path', { d: `M${sx} ${fy} q 2 ${8 * dy} 9 ${12 * dy} q 2 ${3 * dy} -1 ${10 * dy}`, class: 'flag' }, grp);
        }
      }

      const ordered = g.slice().reverse(); // üstteki nota önce
      if (o.showNames) {
        ordered.forEach((n, i) => {
          const label = NO.noteName(n, o.nameStyle);
          if (n.alter) {
            const w = label.length * 6.6 + 8;
            el('rect', { x: x - w / 2, y: P.nameY + i * 13 - 10, width: w, height: 13, rx: 4, class: 'bkpill ' + hand }, grp);
          }
          const t = el('text', { x, y: P.nameY + i * 13, class: 'nname ' + hand + (n.alter ? ' bk' : '') }, grp, label);
          const arr = this.noteEls.get(n.id);
          arr.push(t);
        });
      }
      if (o.showFingers) {
        ordered.forEach((n, i) => {
          if (!n.finger) return;
          if (n.shift) el('circle', { cx: x, cy: P.fingerY + i * 13 - 4.2, r: 7.5, class: 'fshift ' + hand }, grp);
          el('text', { x, y: P.fingerY + i * 13, class: 'finger ' + hand + (n.shift ? ' sh' : '') }, grp, n.finger);
        });
      }
    }

    xyOf(beat) {
      const score = this.score;
      const mi = NO.measureIndexAt(score, beat);
      const L = this.layout[mi];
      if (!L) return null;
      const m = score.measures[mi];
      const frac = Math.min(1, Math.max(0, (beat - m.start) / m.length));
      return { row: L.row, x: L.x + L.pad + frac * L.inner, mi };
    }

    setCursor(beat, follow) {
      if (beat == null) { this.cursor.style.display = 'none'; this.lastRow = -1; return; }
      const p = this.xyOf(beat);
      if (!p) return;
      const row = this.rows[p.row];
      const top = row.svg.getBoundingClientRect().top - this.container.getBoundingClientRect().top + row.trebleTop - 16;
      const h = row.bassTop + 4 * G - row.trebleTop + 32;
      const c = this.cursor;
      c.style.display = 'block';
      c.style.transform = `translate(${p.x - 1}px, ${top}px)`;
      c.style.height = h + 'px';
      if (follow && this.lastRow !== p.row) {
        this.lastRow = p.row;
        const r = row.svg.getBoundingClientRect();
        const kb = document.getElementById('keyboardDock');
        const bottomLimit = window.innerHeight - (kb ? kb.offsetHeight : 0) - 10;
        if (r.top < 70 || r.bottom > bottomLimit) {
          window.scrollBy({ top: r.top - 90, behavior: 'smooth' });
        }
      }
    }

    setPlaying(ids) {
      if (this.playingIds) for (const id of this.playingIds) if (!ids.has(id)) (this.noteEls.get(id) || []).forEach((e) => e.classList.remove('playing'));
      for (const id of ids) if (!this.playingIds || !this.playingIds.has(id)) (this.noteEls.get(id) || []).forEach((e) => e.classList.add('playing'));
      this.playingIds = new Set(ids);
    }
  }

  NO.Renderer = Renderer;
})(window.NO = window.NO || {});
