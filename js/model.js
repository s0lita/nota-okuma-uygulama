/* Nota modeli ve dosya okuyucular (MusicXML, MXL, MIDI) */
(function (NO) {
  'use strict';

  const STEP_IDX = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
  const STEP_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SHARP_SPELL = [['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0]];
  const FLAT_SPELL = [['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]];

  const SOLFEGE = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

  function stepToMidi(step, alter, octave) {
    return (octave + 1) * 12 + STEP_SEMI[step] + alter;
  }

  function spell(midi, fifths) {
    const pc = ((midi % 12) + 12) % 12;
    const [step, alter] = (fifths < 0 ? FLAT_SPELL : SHARP_SPELL)[pc];
    const octave = Math.floor((midi - alter) / 12) - 1;
    return { step, alter, octave };
  }

  function diatonic(n) {
    return n.octave * 7 + STEP_IDX[n.step];
  }

  function noteName(n, style, withOctave) {
    const base = style === 'letter' ? n.step : SOLFEGE[n.step];
    const acc = n.alter > 0 ? '♯'.repeat(n.alter) : n.alter < 0 ? '♭'.repeat(-n.alter) : '';
    return base + acc + (withOctave ? n.octave : '');
  }

  function midiName(midi, style, fifths, withOctave) {
    return noteName(spell(midi, fifths || 0), style, withOctave);
  }

  function isBlack(midi) {
    return [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
  }

  function keyDescription(fifths) {
    if (!fifths) return 'Diyez/bemol yok (Do majör / La minör gibi)';
    const sharps = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
    const flats = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
    if (fifths > 0) {
      const list = sharps.slice(0, fifths).map((s) => SOLFEGE[s] + '♯').join(', ');
      return fifths + ' diyez: ' + list;
    }
    const list = flats.slice(0, -fifths).map((s) => SOLFEGE[s] + '♭').join(', ');
    return -fifths + ' bemol: ' + list;
  }

  /* ---------- yardımcılar ---------- */
  function kids(el, name) {
    if (!el) return [];
    return Array.from(el.children).filter((c) => c.localName === name);
  }
  function kid(el, name) {
    if (!el) return null;
    for (const c of el.children) if (c.localName === name) return c;
    return null;
  }
  function txt(el) {
    return el ? el.textContent.trim() : null;
  }

  function measureIndexAt(score, beat) {
    const ms = score.measures;
    let lo = 0, hi = ms.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (ms[mid].start <= beat + 1e-6) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  }

  function finalize(score) {
    const notes = score.notes
      .filter((n) => n.dur > 0.001 && n.midi >= 12 && n.midi <= 120)
      .sort((a, b) => a.start - b.start || a.midi - b.midi);
    notes.forEach((n, i) => {
      n.id = i;
      if (n.step == null) Object.assign(n, spell(n.midi, score.fifths || 0));
    });
    score.notes = notes;
    let end = 0;
    for (const n of notes) end = Math.max(end, n.start + n.dur);
    if (!score.measures.length) {
      score.measures.push({ index: 0, number: '1', start: 0, length: 4, beats: 4, beatType: 4 });
    }
    let last = score.measures[score.measures.length - 1];
    while (last.start + last.length < end - 1e-6) {
      const m = { index: score.measures.length, number: String(score.measures.length + 1), start: last.start + last.length, length: last.length, beats: last.beats, beatType: last.beatType };
      score.measures.push(m);
      last = m;
    }
    // sondaki boş ölçüleri at
    while (score.measures.length > 1) {
      const lm = score.measures[score.measures.length - 1];
      if (lm.start >= end - 1e-6) score.measures.pop(); else break;
    }
    score.measures.forEach((m, i) => (m.index = i));
    score.endBeat = score.measures.reduce((a, m) => Math.max(a, m.start + m.length), 0);
    score.tempo = score.tempo && score.tempo > 10 && score.tempo < 400 ? score.tempo : 100;
    score.fifths = score.fifths || 0;
    return score;
  }

  /* Dosyada yazılı pedal: [{t, on}] vuruş olarak -> [[bas, kaldır]]. Uç uca gelenler "yenile" demektir. */
  function readPedal(ev, notes, end) {
    const on = [], out = [], starts = notes.map((n) => n.start);
    let a = null;
    for (const e of ev) { if (e.on) { if (a == null) a = e.t; } else if (a != null) { on.push([a, e.t]); a = null; } }
    if (a != null) on.push([a, end]);
    for (const s of on) {
      // ayak notadan hemen sonra basar: işaret notanın kendisine yazılır
      let k = null; for (const t of starts) if (t > s[0] - 0.5 && t <= s[0] + 0.1 && (k == null || t > k)) k = t;
      const p = out[out.length - 1], from = k == null ? s[0] : k;
      if (p && from - p[1] < 0.35) p[1] = from; // kısa kalkış = yenileme
      if (p && p[1] - p[0] < 0.4) { p[1] = s[1]; continue; }
      if (s[1] - from >= 0.4) out.push([from, Math.min(end, s[1])]);
    }
    return out.reduce((x, s) => x + s[1] - s[0], 0) > end * 0.15 ? out : null; // birkaç basış pedal yazılmış sayılmaz
  }

  /* ---------- MusicXML ---------- */
  function parseMusicXML(text, fileName) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('MusicXML dosyası okunamadı (bozuk olabilir).');
    const root = doc.documentElement;
    if (root.localName === 'score-timewise') throw new Error('Bu MusicXML türü desteklenmiyor. Dosyayı MuseScore ile açıp tekrar MusicXML olarak dışa aktarmayı dene.');
    if (root.localName !== 'score-partwise') throw new Error('Bu geçerli bir MusicXML dosyası değil.');

    let title = txt(kid(kid(root, 'work'), 'work-title')) || txt(kid(root, 'movement-title')) || '';
    if (!title) {
      for (const cw of root.getElementsByTagName('credit-words')) {
        const t = cw.textContent.trim();
        if (t && t.length < 80) { title = t; break; }
      }
    }

    const parts = kids(root, 'part').map((el) => {
      let st = 1;
      for (const s of el.getElementsByTagName('staves')) st = Math.max(st, parseInt(s.textContent, 10) || 1);
      return { el, staves: st };
    });
    if (!parts.length) throw new Error('Dosyada hiç nota bölümü bulunamadı.');
    const piano = parts.filter((p) => p.staves >= 2);
    const used = piano.length ? [piano[0]] : parts;

    const measures = [];
    const marks = [];
    const endingState = { cur: null };
    const raw = [];
    let tempo = null, fifths = null;
    const ped = {};

    used.forEach((pi, pIdx) => {
      let div = 1, beats = 4, beatType = 4, mStart = 0;
      kids(pi.el, 'measure').forEach((m, mi) => {
        if (pIdx > 0 && measures[mi]) mStart = measures[mi].start;
        let pos = 0, maxPos = 0, chordStart = 0;
        for (const c of m.children) {
          switch (c.localName) {
            case 'attributes': {
              const d = kid(c, 'divisions');
              if (d) div = parseFloat(d.textContent) || div;
              const t = kid(c, 'time');
              if (t) {
                const b = kid(t, 'beats'), bt = kid(t, 'beat-type');
                if (b && bt) {
                  beats = b.textContent.split('+').reduce((a, x) => a + (parseInt(x, 10) || 0), 0) || 4;
                  beatType = parseInt(bt.textContent, 10) || 4;
                }
              }
              const k = kid(c, 'key');
              if (k && fifths === null) {
                const f = kid(k, 'fifths');
                if (f) fifths = parseInt(f.textContent, 10) || 0;
              }
              break;
            }
            case 'direction': {
              const pd = pIdx === 0 && c.getElementsByTagName('pedal')[0], pt = pd && pd.getAttribute('type');
              if (pt) (ped[mi] = ped[mi] || []).push({ off: Math.max(0, pos + (parseFloat(txt(kid(c, 'offset'))) || 0) / div), type: pt });
              const s = c.getElementsByTagName('sound')[0];
              if (tempo === null && s && s.getAttribute('tempo')) tempo = parseFloat(s.getAttribute('tempo'));
              if (tempo === null) {
                const pm = c.getElementsByTagName('per-minute')[0];
                const bu = c.getElementsByTagName('beat-unit')[0];
                if (pm && parseFloat(pm.textContent)) {
                  const unit = { half: 2, quarter: 1, eighth: 0.5, whole: 4 }[txt(bu)] || 1;
                  const dotted = c.getElementsByTagName('beat-unit-dot').length ? 1.5 : 1;
                  tempo = parseFloat(pm.textContent) * unit * dotted;
                }
              }
              break;
            }
            case 'sound':
              if (tempo === null && c.getAttribute('tempo')) tempo = parseFloat(c.getAttribute('tempo'));
              break;
            case 'backup':
              pos -= (parseFloat(txt(kid(c, 'duration'))) || 0) / div;
              if (pos < 0) pos = 0;
              break;
            case 'forward':
              pos += (parseFloat(txt(kid(c, 'duration'))) || 0) / div;
              maxPos = Math.max(maxPos, pos);
              break;
            case 'note': {
              if (kid(c, 'grace')) break;
              const isChord = !!kid(c, 'chord');
              const d = (parseFloat(txt(kid(c, 'duration'))) || 0) / div;
              const start = isChord ? chordStart : pos;
              if (!isChord) { chordStart = pos; pos += d; }
              maxPos = Math.max(maxPos, pos);
              if (kid(c, 'rest') || kid(c, 'cue')) break;
              const p = kid(c, 'pitch');
              if (!p) break;
              const step = txt(kid(p, 'step'));
              if (!(step in STEP_IDX)) break;
              const alter = Math.round(parseFloat(txt(kid(p, 'alter')) || '0')) || 0;
              const octave = parseInt(txt(kid(p, 'octave')), 10);
              const staff = parseInt(txt(kid(c, 'staff')) || '1', 10) || 1;
              const ties = kids(c, 'tie').map((t) => t.getAttribute('type'));
              const fg = parseInt(txt(c.getElementsByTagName('fingering')[0]) || '', 10);
              raw.push({
                fix: fg >= 1 && fg <= 5 ? fg : 0,
                group: pIdx + ':' + staff, part: pIdx, staff, step, alter, octave,
                midi: stepToMidi(step, alter, octave), start: mStart + start, dur: d, mi, off: start,
                tieStart: ties.includes('start'), tieStop: ties.includes('stop'),
              });
              break;
            }
          }
        }
        const tsLen = (beats * 4) / beatType;
        let len = tsLen;
        if (pIdx === 0) {
          if (m.getAttribute('implicit') === 'yes' && maxPos > 0 && maxPos < tsLen) len = maxPos;
          if (maxPos > len + 1e-6) len = maxPos;
          measures.push({ index: mi, number: m.getAttribute('number') || String(mi + 1), start: mStart, length: len, beats, beatType });
          marks.push(measureMarks(m, endingState));
        } else if (measures[mi]) {
          len = measures[mi].length;
        }
        mStart += len;
      });
    });

    const byM = {};
    for (const r of raw) (byM[r.mi] = byM[r.mi] || []).push(r);
    const direct = (n) => (used.length === 1 && used[0].staves >= 2 ? (n.staff === 1 ? 'R' : 'L') : null);
    const base = { title: title || stripExt(fileName) || 'Adsız şarkı', tempo: tempo || 100, fifths: fifths || 0, source: 'MusicXML' };
    const build = (order) => {
      const ms = [];
      const seen = {};
      let t = 0;
      for (const wi of order) {
        const w = measures[wi];
        seen[wi] = (seen[wi] || 0) + 1;
        ms.push(Object.assign({}, w, { index: ms.length, start: t, written: wi, pass: seen[wi], marks: marks[wi] }));
        t += w.length;
      }
      const list = [];
      for (const m of ms) for (const r of byM[m.written] || []) list.push(Object.assign({}, r, { start: m.start + r.off }));
      const notes = mergeTies(list);
      assignHands(notes, direct);
      const score = finalize(Object.assign({}, base, { notes, measures: ms })), pe = [];
      for (const m of ms) for (const e of ped[m.written] || []) {
        if (e.type === 'stop' || e.type === 'change' || e.type === 'discontinue') pe.push({ t: m.start + e.off, on: false });
        if (e.type === 'start' || e.type === 'change' || e.type === 'resume') pe.push({ t: m.start + e.off, on: true });
      }
      const pedals = pe.length ? readPedal(pe, score.notes, score.endBeat) : null;
      if (pedals) score.pedals = pedals;
      return score;
    };

    const identity = measures.map((m, i) => i);
    const order = expandRepeats(marks);
    const hasRepeats = order.length !== identity.length || order.some((x, k) => x !== k);
    const score = build(hasRepeats ? order : identity);
    if (hasRepeats) {
      score.written = build(identity);
      score.hasRepeats = true;
      score.order = order.map((i) => measures[i].number);
    }
    return score;
  }

  function mergeTies(raw) {
    raw.sort((a, b) => a.start - b.start);
    const open = {};
    const notes = [];
    for (const r of raw) {
      const key = r.group + '-' + r.midi;
      const o = open[key];
      if (r.tieStop && o && Math.abs(o.start + o.dur - r.start) < 0.02) {
        o.dur += r.dur;
        if (!r.tieStart) delete open[key];
        continue;
      }
      const n = { midi: r.midi, step: r.step, alter: r.alter, octave: r.octave, start: r.start, dur: r.dur, group: r.group, staff: r.staff, part: r.part, fix: r.fix };
      notes.push(n);
      if (r.tieStart) open[key] = n; else delete open[key];
    }
    return notes;
  }

  /* Bir ölçüdeki tekrar işaretleri: |: :|, 1. / 2. son, D.C., D.S., Fine, Segno, Coda */
  function measureMarks(m, st) {
    const mk = { fwd: false, bwd: false, times: 2, ending: null, segno: false, coda: false, tocoda: false, fine: false, dc: false, ds: false, text: [] };
    let stopAfter = false;
    for (const b of kids(m, 'barline')) {
      const rep = kid(b, 'repeat');
      if (rep) {
        if (rep.getAttribute('direction') === 'forward') mk.fwd = true;
        if (rep.getAttribute('direction') === 'backward') { mk.bwd = true; mk.times = parseInt(rep.getAttribute('times'), 10) || 2; }
      }
      const e = kid(b, 'ending');
      if (e) {
        const type = e.getAttribute('type');
        if (type === 'start') st.cur = (e.getAttribute('number') || '1').trim();
        if (type === 'stop' || type === 'discontinue') stopAfter = true;
        if (!st.cur && (type === 'stop' || type === 'discontinue')) mk.ending = (e.getAttribute('number') || '1').trim();
      }
    }
    if (st.cur) mk.ending = st.cur;
    if (stopAfter) st.cur = null;
    const sounds = Array.from(m.getElementsByTagName('sound'));
    for (const s of sounds) {
      if (s.getAttribute('dacapo') === 'yes') mk.dc = true;
      if (s.getAttribute('dalsegno')) mk.ds = true;
      if (s.getAttribute('segno')) mk.segno = true;
      if (s.getAttribute('tocoda')) mk.tocoda = true;
      if (s.getAttribute('coda')) mk.coda = true;
      if (s.getAttribute('fine')) mk.fine = true;
    }
    if (m.getElementsByTagName('segno').length) mk.segno = true;
    for (const w of m.getElementsByTagName('words')) {
      const t = w.textContent.trim();
      if (!t || t.length > 40) continue;
      if (/^d\.?\s*c\.?/i.test(t) || /da capo/i.test(t)) { mk.dc = true; mk.text.push(t); }
      else if (/^d\.?\s*s\.?/i.test(t) || /dal segno/i.test(t)) { mk.ds = true; mk.text.push(t); }
      else if (/^fine$/i.test(t)) { mk.fine = true; }
      else if (/to coda/i.test(t)) { mk.tocoda = true; }
      else if (/^coda$/i.test(t)) { mk.coda = true; }
    }
    if (!mk.tocoda && !mk.coda && m.getElementsByTagName('coda').length) mk.coda = true;
    return mk;
  }

  /* Çalma sırası: tekrarları, 1./2. sonları, D.C./D.S. al Fine/Coda'yı açar. */
  function expandRepeats(marks) {
    const n = marks.length;
    const nums = marks.map((m) => (m.ending ? m.ending.split(/[^0-9]+/).map((x) => parseInt(x, 10)).filter((x) => x > 0) : null));
    const isLast = new Array(n).fill(false);
    for (let i = 0; i < n;) {
      if (!nums[i] || !nums[i].length) { i++; continue; }
      let j = i;
      while (j < n && nums[j] && nums[j].length) j++;
      const mx = Math.max(...[].concat(...nums.slice(i, j)));
      for (let k = i; k < j; k++) isLast[k] = nums[k].includes(mx);
      i = j;
    }
    const segno = marks.findIndex((m) => m.segno);
    const coda = marks.findIndex((m) => m.coda);
    const order = [];
    const cnt = {};
    let i = 0, start = 0, pass = 1, jumped = false, codaDone = false, guard = 0;
    while (i < n && guard++ < 4000) {
      const m = marks[i];
      if (m.fwd && i !== start && !jumped) { start = i; pass = 1; }
      if (nums[i] && nums[i].length) {
        const ok = jumped ? isLast[i] : nums[i].includes(pass);
        if (!ok) { i++; continue; }
      }
      order.push(i);
      if (jumped && m.fine) break;
      if (m.bwd && !jumped) {
        const c = cnt[i] || 1;
        if (c < m.times) { cnt[i] = c + 1; pass++; i = start; continue; }
        start = i + 1;
        if (!nums[i]) pass = 1;
      }
      if (!jumped && (m.dc || m.ds)) { jumped = true; i = m.ds && segno >= 0 ? segno : 0; continue; }
      if (jumped && m.tocoda && coda > i && !codaDone) { codaDone = true; i = coda; continue; }
      i++;
      if (i < n && nums[i - 1] && !nums[i] && !jumped) { pass = 1; start = i; }
    }
    return order.length ? order : marks.map((_, k) => k);
  }

  function assignHands(notes, direct) {
    const groups = {};
    for (const n of notes) {
      const d = direct(n);
      if (d) { n.hand = d; continue; }
      (groups[n.group] = groups[n.group] || []).push(n);
    }
    const keys = Object.keys(groups);
    if (!keys.length) return;
    if (keys.length === 1) {
      for (const n of groups[keys[0]]) n.hand = n.midi >= 60 ? 'R' : 'L';
      return;
    }
    const avg = keys.map((k) => ({ k, a: groups[k].reduce((s, n) => s + n.midi, 0) / groups[k].length }));
    avg.sort((a, b) => b.a - a.a);
    avg.forEach((g, i) => groups[g.k].forEach((n) => (n.hand = i === 0 ? 'R' : 'L')));
  }

  function stripExt(name) {
    return (name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  }

  /* ---------- MXL (sıkıştırılmış MusicXML) ---------- */
  async function parseMXL(buffer, fileName) {
    if (!window.JSZip) throw new Error('Sıkıştırılmış dosya açıcı yüklenemedi. İnternet bağlantını kontrol et.');
    const zip = await window.JSZip.loadAsync(buffer).catch(() => { throw new Error('Dosya bozuk ya da yarım inmiş. Yeniden indirip dene.'); });
    let path = null;
    const container = zip.file('META-INF/container.xml');
    if (container) {
      const x = new DOMParser().parseFromString(await container.async('string'), 'application/xml');
      const rf = x.getElementsByTagName('rootfile')[0];
      if (rf) path = rf.getAttribute('full-path');
    }
    if (!path || !zip.file(path)) {
      path = Object.keys(zip.files).find((p) => !p.startsWith('META-INF') && /\.(xml|musicxml)$/i.test(p));
    }
    if (!path) throw new Error('MXL dosyasının içinde nota bulunamadı.');
    return parseMusicXML(await zip.file(path).async('string'), fileName);
  }

  /* ---------- MIDI ---------- */
  function parseMIDI(buffer, fileName) {
    const b = new Uint8Array(buffer);
    let p = 0;
    const str = (n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(b[p++]); return s; };
    const u32 = () => { const v = ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0; p += 4; return v; };
    const u16 = () => { const v = (b[p] << 8) | b[p + 1]; p += 2; return v; };
    const vlq = () => { let v = 0, c; do { c = b[p++]; v = (v << 7) | (c & 0x7f); } while (c & 0x80 && p < b.length); return v; };

    if (str(4) !== 'MThd') throw new Error('Bu geçerli bir MIDI dosyası değil.');
    const hl = u32();
    u16(); // format
    const ntr = u16();
    let division = u16();
    p = 8 + hl;
    if (division & 0x8000) division = 480;

    const cc = {}, raw = [], timesigs = [], tempos = [], keysigs = [];
    for (let t = 0; t < ntr && p + 8 <= b.length; t++) {
      const id = str(4);
      const len = u32();
      const end = Math.min(p + len, b.length);
      if (id !== 'MTrk') { p = end; continue; }
      let tick = 0, status = 0;
      const open = {};
      while (p < end) {
        tick += vlq();
        let s = b[p];
        if (s & 0x80) { p++; if (s < 0xf0) status = s; } else s = status;
        if (s === 0xff) {
          const type = b[p++];
          const l = vlq();
          const data = b.subarray(p, p + l);
          p += l;
          if (type === 0x51 && l >= 3) tempos.push({ tick, mpq: (data[0] << 16) | (data[1] << 8) | data[2] });
          else if (type === 0x58 && l >= 2) timesigs.push({ tick, num: data[0], den: Math.pow(2, data[1]) });
          else if (type === 0x59 && l >= 1) keysigs.push({ tick, sf: (data[0] << 24) >> 24 });
          else if (type === 0x2f) break;
        } else if (s === 0xf0 || s === 0xf7) {
          p += vlq();
        } else {
          const type = s & 0xf0, ch = s & 0x0f;
          const d1 = b[p++];
          const d2 = type === 0xc0 || type === 0xd0 ? 0 : b[p++];
          if (type === 0xb0 && d1 === 64) { const k = t + ':' + ch; (cc[k] = cc[k] || []).push({ tick, on: d2 >= 64 }); }
          if (type === 0x90 && d2 > 0) {
            const k = ch * 128 + d1;
            (open[k] = open[k] || []).push({ tick, vel: d2 });
          } else if (type === 0x80 || (type === 0x90 && d2 === 0)) {
            const arr = open[ch * 128 + d1];
            if (arr && arr.length) {
              const st = arr.shift();
              if (ch !== 9) raw.push({ track: t, ch, midi: d1, s: st.tick, e: tick, vel: st.vel });
            }
          }
        }
      }
      p = end;
    }
    if (!raw.length) throw new Error('MIDI dosyasında çalınacak nota bulunamadı.');

    const Q = 12; // 1/12 vuruşluk ızgara (onaltılık ve triole uyar)
    const q = (x) => Math.round((x / division) * Q) / Q;
    const notes = raw.map((r) => {
      const start = q(r.s);
      const dur = Math.max(1 / Q, q(r.e) - start);
      return { midi: r.midi, start, dur, group: r.track + ':' + r.ch, vel: r.vel };
    });
    assignHands(notes, () => null);

    const fifths = keysigs.length ? keysigs[0].sf : 0;
    let end = 0;
    for (const n of notes) end = Math.max(end, n.start + n.dur);
    timesigs.sort((a, b) => a.tick - b.tick);
    if (!timesigs.length || timesigs[0].tick > 0) timesigs.unshift({ tick: 0, num: 4, den: 4 });
    const measures = [];
    let cur = 0, i = 0;
    while (cur < end - 1e-6 || !measures.length) {
      while (i + 1 < timesigs.length && timesigs[i + 1].tick / division <= cur + 1e-6) i++;
      const s = timesigs[i];
      const len = (s.num * 4) / s.den || 4;
      measures.push({ index: measures.length, number: String(measures.length + 1), start: cur, length: len, beats: s.num, beatType: s.den });
      cur += len;
      if (measures.length > 5000) break;
    }
    const tempo = tempos.length ? 60000000 / tempos.sort((a, b) => a.tick - b.tick)[0].mpq : 120;
    const score = finalize({ title: stripExt(fileName) || 'MIDI şarkısı', notes, measures, tempo, fifths, source: 'MIDI' });
    const pe = Object.values(cc).sort((x, y) => y.length - x.length)[0]; // aynı pedal birkaç kanala yazılmış olabilir
    const pedals = pe ? readPedal(pe.map((e) => ({ t: q(e.tick), on: e.on })), score.notes, score.endBeat) : null;
    if (pedals) score.pedals = pedals;
    return score;
  }

  /* ---------- Demo: Neşeye Övgü (Beethoven, telifsiz) ---------- */
  function demoScore() {
    const notes = [];
    const N = (name) => {
      const m = /^([A-G])([#b]?)(\d)$/.exec(name);
      return stepToMidi(m[1], m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0, +m[3]);
    };
    const add = (hand, list, start) => {
      let t = start;
      for (const item of list) {
        const [names, d] = item;
        for (const nm of names.split('+')) notes.push({ midi: N(nm), start: t, dur: d, hand });
        t += d;
      }
    };
    const melody = [
      [['E4+C4', 1], ['E4', 1], ['F4', 1], ['G4', 1]],
      [['G4+D4', 1], ['F4', 1], ['E4', 1], ['D4', 1]],
      [['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1]],
      [['E4+C4', 1.5], ['D4', 0.5], ['D4+B3', 2]],
      [['E4+C4', 1], ['E4', 1], ['F4', 1], ['G4', 1]],
      [['G4+D4', 1], ['F4', 1], ['E4', 1], ['D4', 1]],
      [['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1]],
      [['D4+B3', 1.5], ['C4', 0.5], ['C4', 2]],
    ];
    const C = ['C3', 'G3', 'E3', 'G3'], G = ['G2', 'D3', 'B2', 'D3'];
    const bass = [C.concat(C), G.concat(G), C.concat(C), G.concat(G), C.concat(C), G.concat(G), C.concat(C), G.concat(C)];
    melody.forEach((bar, i) => add('R', bar, i * 4));
    bass.forEach((bar, i) => add('L', bar.map((n) => [n, 0.5]), i * 4));
    const measures = [];
    for (let i = 0; i < 8; i++) measures.push({ index: i, number: String(i + 1), start: i * 4, length: 4, beats: 4, beatType: 4 });
    return finalize({ title: 'Neşeye Övgü (Beethoven)', notes, measures, tempo: 100, fifths: 0, source: 'Demo' });
  }

  async function loadFile(file) {
    const name = file.name || '';
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (['mid', 'midi', 'kar'].includes(ext)) return { score: parseMIDI(await file.arrayBuffer(), name), kind: 'mid' };
    if (ext === 'mxl') return { score: await parseMXL(await file.arrayBuffer(), name), kind: 'mxl' };
    if (['xml', 'musicxml'].includes(ext)) return { score: parseMusicXML(await file.text(), name), kind: 'xml' };
    if (ext === 'pdf' || ['png', 'jpg', 'jpeg', 'webp', 'heic'].includes(ext)) {
      throw new Error('PDF veya fotoğraf nota dosyası doğrudan okunamıyor. Aynı şarkının MIDI ya da MusicXML sürümünü indir (aşağıdaki “Nota dosyasını nereden bulurum?” bölümüne bak).');
    }
    if (ext === 'mscz' || ext === 'mscx') {
      throw new Error('MuseScore dosyası doğrudan açılamıyor. MuseScore’da aç → Dosya → Dışa aktar → MusicXML (.mxl) seç, sonra onu yükle.');
    }
    throw new Error('Bu dosya türü desteklenmiyor. .musicxml, .mxl, .xml veya .mid dosyası yükle.');
  }

  Object.assign(NO, {
    STEP_IDX, SOLFEGE, stepToMidi, spell, diatonic, noteName, midiName, isBlack, keyDescription,
    measureIndexAt, parseMusicXML, parseMXL, parseMIDI, demoScore, loadFile, finalize,
  });
})(window.NO = window.NO || {});
