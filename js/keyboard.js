/* Ekrandaki piyano klavyesi */
(function (NO) {
  'use strict';

  class Keyboard {
    constructor(el, onDown, onUp) {
      this.el = el;
      this.onDown = onDown;
      this.onUp = onUp;
      this.keys = new Map();
      this.hl = new Map();
    }

    build(lo, hi, nameStyle, exact) {
      if (!exact) {
        lo = lo - (((lo % 12) + 12) % 12); // Do'ya yuvarla
        hi = hi + (11 - (((hi % 12) + 12) % 12)); // Si'ye yuvarla
      }
      this.nameStyle = nameStyle;
      this.lo = lo;
      this.hi = hi;
      const el = this.el;
      el.innerHTML = '';
      this.keys.clear();
      this.hl.clear();
      const whites = [];
      for (let m = lo; m <= hi; m++) if (!NO.isBlack(m)) whites.push(m);
      const inner = document.createElement('div');
      inner.className = 'kb-inner';
      inner.style.minWidth = whites.length * (whites.length > 40 ? 24 : 26) + 'px';
      el.appendChild(inner);
      const ww = 100 / whites.length;
      let wi = 0;
      for (let m = lo; m <= hi; m++) {
        const k = document.createElement('div');
        const black = NO.isBlack(m);
        k.className = 'key ' + (black ? 'black' : 'white') + (m === 60 ? ' midc' : '');
        k.dataset.midi = m;
        if (black) {
          k.style.left = `calc(${wi * ww}% - ${ww * 0.32}%)`;
          k.style.width = ww * 0.64 + '%';
        } else {
          k.style.left = wi * ww + '%';
          k.style.width = ww + '%';
          const lab = document.createElement('span');
          lab.className = 'klabel' + (m % 12 === 0 ? ' c' : '') + (m === 60 ? ' mid' : '');
          lab.textContent = m === 60 ? 'Orta ' + NO.midiName(m, nameStyle, 0, false) : NO.midiName(m, nameStyle, 0, m % 12 === 0);
          k.appendChild(lab);
          wi++;
        }
        const fin = document.createElement('span');
        fin.className = 'kfinger';
        k.appendChild(fin);
        if (black) {
          const nm = document.createElement('span');
          nm.className = 'kname';
          k.appendChild(nm);
        }
        this.keys.set(m, k);
        inner.appendChild(k);
      }
      // dokunma / tıklama
      const active = new Map();
      inner.addEventListener('pointerdown', (e) => {
        const k = e.target.closest('.key');
        if (!k) return;
        e.preventDefault();
        const m = +k.dataset.midi;
        active.set(e.pointerId, m);
        k.classList.add('down');
        this.onDown(m, true);
      });
      const up = (e) => {
        const m = active.get(e.pointerId);
        if (m == null) return;
        active.delete(e.pointerId);
        const k = this.keys.get(m);
        if (k) k.classList.remove('down');
        this.onUp(m);
      };
      inner.addEventListener('pointerup', up);
      inner.addEventListener('pointercancel', up);
      inner.addEventListener('pointerleave', up);
    }

    /* map: midi -> {cls, finger} */
    setHighlights(map) {
      for (const [m, prev] of this.hl) {
        const n = map.get(m);
        if (!n || n.cls !== prev.cls || n.finger !== prev.finger) {
          const k = this.keys.get(m);
          if (k) { k.classList.remove(...prev.cls.split(' ')); k.querySelector('.kfinger').textContent = ''; const nm = k.querySelector('.kname'); if (nm) nm.textContent = ''; }
        }
      }
      for (const [m, n] of map) {
        const prev = this.hl.get(m);
        if (prev && prev.cls === n.cls && prev.finger === n.finger) continue;
        const k = this.keys.get(m);
        if (k) {
          k.classList.add(...n.cls.split(' '));
          k.querySelector('.kfinger').textContent = n.finger || '';
          const nm = k.querySelector('.kname');
          if (nm) nm.textContent = n.name || NO.midiName(m, this.nameStyle, 0);
        }
      }
      this.hl = new Map(map);
    }

    pressVisual(m, on) {
      const k = this.keys.get(m);
      if (k) k.classList.toggle('down', on);
    }

    flash(m, cls) {
      const k = this.keys.get(m);
      if (!k) return;
      k.classList.remove(cls);
      void k.offsetWidth;
      k.classList.add(cls);
      setTimeout(() => k.classList.remove(cls), 450);
    }

    scrollTo(midis) {
      if (!midis.length) return;
      const lo = Math.min(...midis), hi = Math.max(...midis);
      const a = this.keys.get(lo), b = this.keys.get(hi);
      if (!a || !b) return;
      const el = this.el;
      if (el.scrollWidth <= el.clientWidth) return;
      const left = a.offsetLeft, right = b.offsetLeft + b.offsetWidth;
      if (left < el.scrollLeft + 10 || right > el.scrollLeft + el.clientWidth - 10) {
        el.scrollTo({ left: (left + right) / 2 - el.clientWidth / 2, behavior: 'smooth' });
      }
    }
  }

  NO.Keyboard = Keyboard;
})(window.NO = window.NO || {});
