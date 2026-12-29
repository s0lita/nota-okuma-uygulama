/* Ekrandaki klavye: sadece çalışılan bölgeyi büyük gösterir; üstündeki ince şerit, bölgenin gerçek klavyedeki yerini gösterir. */
(function (NO) {
  'use strict';

  class Keys {
    constructor(el, strip, cb) {
      this.el = el; this.strip = strip; this.keys = new Map(); this.marks = new Map(); this.style = 'solfege'; this.size = [21, 108];
      const held = new Map();
      el.addEventListener('pointerdown', (e) => {
        const k = e.target.closest('.k'); if (!k) return;
        e.preventDefault();
        const m = +k.dataset.m; held.set(e.pointerId, k); k.classList.add('down'); cb.down(m);
      });
      const up = (e) => { const k = held.get(e.pointerId); if (k) { held.delete(e.pointerId); k.classList.remove('down'); if (cb.up) cb.up(+k.dataset.m); } };
      for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    /* gösterilecek bölgeyi seç: notaların hepsi + ekran elverirse biraz boşluk */
    show(midis) {
      const [LO, HI] = this.size, W = (m) => !NO.isBlack(m);
      let lo = Math.min(60, ...midis), hi = Math.max(60, ...midis);
      if (midis.length && Math.min(...midis) > 71) lo = Math.min(...midis);
      if (midis.length && Math.max(...midis) < 48) hi = Math.max(...midis);
      if (!W(lo)) lo--; if (!W(hi)) hi++;
      const width = this.el.clientWidth || (this.strip && this.strip.clientWidth) || 900, fit = Math.floor(width / 40);
      const count = () => { let n = 0; for (let m = lo; m <= hi; m++) if (W(m)) n++; return n; };
      for (let t = 0; count() < Math.max(14, fit) && t < 200 && (lo > LO || hi < HI); t++) { if (t % 2 ? hi < HI : lo <= LO) { hi++; if (!W(hi)) hi++; } else { lo--; if (!W(lo)) lo--; } }
      lo = Math.min(lo, 105); hi = Math.max(hi, lo + 12); if (!W(hi)) hi++;
      if (lo === this.lo && hi === this.hi && this.keys.size) return;
      this.lo = lo; this.hi = hi; this.keys.clear(); this.marks = new Map();
      const wh = []; for (let m = lo; m <= hi; m++) if (W(m)) wh.push(m);
      const u = 100 / wh.length; let i = 0, html = '';
      for (let m = lo; m <= hi; m++) {
        if (W(m)) { html += `<div class="k w${m === 60 ? ' mc' : ''}" data-m="${m}" style="left:${i * u}%;width:${u}%"><b></b><i>${m === 60 ? 'Orta ' : ''}${NO.midiName(m, this.style, 0)}${m % 12 === 0 && this.oct ? '&nbsp;' + NO.Hands.doNo(m) : ''}</i></div>`; i++; }
      }
      i = 0;
      for (let m = lo; m <= hi; m++) { if (W(m)) i++; else html += `<div class="k b" data-m="${m}" style="left:${(i - 0.31) * u}%;width:${0.62 * u}%"><b></b><i></i></div>`; }
      this.u = u; this.wi = new Map(wh.map((m, k) => [m, k])); this.zk = {};
      this.el.innerHTML = html + ['L', 'R'].map((h) => `<div class="ez ${h}" hidden><span>${h === 'R' ? 'Sağ el' : 'Sol el'}</span></div>`).join('');
      this.el.classList.toggle('tight', width / wh.length < 34);
      for (const k of this.el.querySelectorAll('.k')) this.keys.set(+k.dataset.m, k);
      this.drawStrip();
    }

    drawStrip() {
      if (!this.strip) return;
      const [LO, HI] = this.size, W = (m) => !NO.isBlack(m), pos = new Map(); let n = 0, s = '', b = '';
      for (let m = LO; m <= HI; m++) { if (W(m)) pos.set(m, n++); }
      for (let m = LO; m <= HI; m++) {
        if (W(m)) s += `<rect data-m="${m}" x="${pos.get(m) * 10 + 0.5}" y="0" width="9" height="20" class="sw${m === 60 ? ' mc' : ''}"/>`; else b += `<rect data-m="${m}" x="${pos.get(m - 1) * 10 + 7}" y="0" width="6" height="12" class="sb"/>`;
      }
      const a = pos.get(Math.max(LO, this.lo)) * 10, z = (pos.get(Math.min(HI, this.hi)) + 1) * 10;
      this.strip.innerHTML = `<svg viewBox="0 0 ${n * 10} 21" preserveAspectRatio="none" role="img" aria-label="Klavyenin tamamı; sarı tuş Orta Do">${s}${b}<rect x="${a + 0.7}" y="0.7" width="${z - a - 1.4}" height="19.6" class="win"/></svg>` + (this.oct ? '<div class="dos">' + [...pos.keys()].filter((m) => m % 12 === 0).map((m) => `<span${m === 60 ? ' class="mc"' : ''} style="left:${((pos.get(m) + 0.5) / n) * 100}%">${m === 60 ? 'Orta ' : ''}${this.style === 'letter' ? 'C' : 'Do'} ${NO.Hands.doNo(m)}</span>`).join('') + '</div>' : '');
      this.sk = new Map([...this.strip.querySelectorAll('[data-m]')].map((e) => [+e.dataset.m, e]));
    }

    /* map: midi -> {hand:'R'|'L', finger, ok, name, kind}
       kind yok: şimdi basılacak · 'tut': basılı kalacak · 'dur': parmak bu tuşun üstünde bekler
       zone: {R:[en sol, en sağ], L:…} elin durduğu yer */
    mark(map, zone) {
      for (const m of new Set([...this.marks.keys(), ...map.keys()])) {
        const a = this.marks.get(m), b = map.get(m);
        if (a && b && a.hand === b.hand && a.finger === b.finger && a.ok === b.ok && a.kind === b.kind) continue;
        const k = this.keys.get(m), s = this.sk && this.sk.get(m), now = b && !b.kind;
        if (k) {
          for (const h of ['R', 'L']) { const x = !!b && b.hand === h; k.classList.toggle(h, x && !b.kind); k.classList.toggle('dur', !!b && b.kind === 'dur'); k.classList.toggle('tut', !!b && b.kind === 'tut'); k.classList.toggle('e' + h, x && !!b.kind); }
          k.classList.toggle('ok', !!b && !!b.ok); k.firstChild.textContent = b && b.finger ? b.finger : '';
          if (NO.isBlack(m)) k.lastChild.textContent = b && b.kind !== 'dur' ? b.name || NO.midiName(m, this.style, 0) : '';
        }
        if (s) { s.classList.toggle('R', !!now && b.hand === 'R'); s.classList.toggle('L', !!now && b.hand === 'L'); }
      }
      this.marks = map; this.zone(zone || {});
    }

    /* elin durduğu yeri tuşların üstünde renkli bir çubukla göster: el kayınca çubuk da kayar */
    zone(z) {
      const both = z.R && z.L && z.L[1] >= z.R[0];
      for (const h of ['L', 'R']) {
        const e = this.el.querySelector('.ez.' + h), v = z[h], id = v ? v.join() + (both ? '+' : '') : ''; if (!e || this.zk[h] === id) continue;
        this.zk[h] = id; e.hidden = !v; if (!v) continue;
        const x = (m, end) => { const w = this.wi.get(m); if (w != null) return (w + (end ? 1 : 0)) * this.u; const q = this.wi.get(m - 1); return q == null ? (end ? 100 : 0) : (q + 1 + (end ? 0.31 : -0.31)) * this.u; };
        const a = x(v[0], false), b = x(v[1], true); e.style.left = a + '%'; e.style.width = Math.max(0, b - a) + '%'; e.classList.toggle('alt', !!both && h === 'L');
      }
    }

    flash(m, cls) {
      // ince şeritte de yansın: büyük klavye gizliyken tek gösterge odur
      for (const k of [this.keys.get(m), this.sk && this.sk.get(m)]) {
        if (!k) continue;
        k.classList.remove('good', 'badk'); void k.getBoundingClientRect(); k.classList.add(cls);
        clearTimeout(k.t); k.t = setTimeout(() => k.classList.remove(cls), 500);
      }
    }

    down(m, on) { const k = this.keys.get(m); if (k) k.classList.toggle('down', on); }
  }

  NO.Keys = Keys;
})(window.NO = window.NO || {});
