/* Uygulama: arayüz, çalma, bekleme modu, çalışma planı */
(function (NO) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const HAND_TR = { R: 'Sağ el', L: 'Sol el', both: 'İki el' };
  const FINGER_TR = { 1: 'başparmak', 2: 'işaret parmağı', 3: 'orta parmak', 4: 'yüzük parmağı', 5: 'serçe parmak' };

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };

  const S = Object.assign({
    level: 'easy', hand: 'both', tempoPct: 70, micStrict: 'normal', wait: false, other: true, metro: false,
    names: true, fingers: true, nameStyle: 'solfege', unroll: true, kbSize: '88',
  }, store.get('kn-prefs', {}));
  S.selection = null;
  // kayıtlı ayarlar bozuk ya da eski sürümden kalmışsa varsayılana dön
  (function sanitize() {
    const D = { level: 'easy', hand: 'both', tempoPct: 70, nameStyle: 'solfege', kbSize: '88', wait: false, other: true, metro: false, names: true, fingers: true, unroll: true };
    if (!NO.LEVELS[S.level]) S.level = D.level;
    if (!['R', 'L', 'both'].includes(S.hand)) S.hand = D.hand;
    S.tempoPct = Math.round(+S.tempoPct / 5) * 5;
    if (!(S.tempoPct >= 25 && S.tempoPct <= 120)) S.tempoPct = D.tempoPct;
    if (!['solfege', 'letter'].includes(S.nameStyle)) S.nameStyle = D.nameStyle;
    S.kbSize = String(S.kbSize);
    if (!['49', '61', '76', '88', 'auto'].includes(S.kbSize)) S.kbSize = D.kbSize;
    if (!['easy', 'normal', 'strict'].includes(S.micStrict)) S.micStrict = 'normal';
    for (const k of ['wait', 'other', 'metro', 'names', 'fingers', 'unroll']) if (typeof S[k] !== 'boolean') S[k] = D[k];
  })();

  const APP_VERSION = '18';
  (function checkUpdate() {
    if (!/^https?:$/.test(location.protocol) || /claude\.ai|claudeusercontent/.test(location.host)) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || !j.v || j.v === APP_VERSION) return;
        let tried = null;
        try { tried = sessionStorage.getItem('kn-upd'); } catch (e) { /* yok */ }
        if (tried === j.v) return;
        try { sessionStorage.setItem('kn-upd', j.v); } catch (e) { /* yok */ }
        location.replace(location.pathname + '?v=' + j.v);
      })
      .catch(() => {});
  })();
  for (const el of document.querySelectorAll('.appver')) el.textContent = 'Sürüm ' + APP_VERSION;

  const KB_RANGES = { 49: [36, 84], 61: [36, 96], 76: [28, 103], 88: [21, 108] };
  let outOfRange = [];
  let base = null, score = null, notes = [], analysis = null, maxDur = 4;
  let positions = { R: [], L: [] }, posOf = new Map(), shiftNotes = [], lastStatus = '';
  let resumeBeat = 0, lastBeat = 0, raf = 0;
  let wait = null;
  let octaveShift = 0;

  const DOCK_DEFAULT = $('dockStatus').textContent;
  const audio = new NO.Audio();
  const player = new NO.Player(audio);
  const renderer = new NO.Renderer($('score'));
  const keyboard = new NO.Keyboard($('keyboard'), onKeyDown, onKeyUp);

  function savePrefs() {
    const { selection, ...p } = S;
    store.set('kn-prefs', p);
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.tm);
    toast.tm = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ---------- yükleme ---------- */
  function showError(msg) {
    const e = $('loadError');
    e.textContent = msg;
    e.classList.toggle('hidden', !msg);
  }

  async function readScore(file) {
    const { score: sc } = await NO.loadFile(file);
    if (!sc.notes.length) throw new Error('Dosyada çalınacak nota bulunamadı.');
    sc.title = prettyTitle(sc.title || file.name);
    return sc;
  }

  function prettyTitle(t) {
    let x = String(t).replace(/\.(mid|midi|kar|mxl|xml|musicxml)$/i, '').replace(/[_]+/g, ' ').replace(/\s+\d{8,}$/, '').replace(/\s+/g, ' ').trim();
    return x ? x.charAt(0).toUpperCase() + x.slice(1) : 'Şarkım';
  }

  async function handleFile(file, noOpen) {
    showError('');
    try {
      const sc = await readScore(file);
      saveLast(file);
      await addToLib(file, sc, noOpen);
      if (!noOpen) openScore(sc);
      return true;
    } catch (err) {
      console.error(err);
      showError((file.name ? file.name + ': ' : '') + (err.message || 'Dosya açılamadı.'));
      return false;
    }
  }

  async function handleFiles(list, addOnly) {
    const files = [...list];
    if (files.length === 1 && !addOnly) return handleFile(files[0]);
    const before = store.get('kn-lib', []).length;
    for (const f of files) await handleFile(f, true);
    const n = store.get('kn-lib', []).length;
    const ok = n - before;
    if (ok > 0) toast((ok === 1 ? '“' + prettyTitle(files[0].name) + '” eklendi.' : ok + ' şarkı eklendi.') + ' Şarkılarım listesinde şimdi ' + n + ' şarkı var.');
    $('myCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Şarkılarım: yüklenen dosyalar bu cihazda saklanır, zorluğa göre sıralanır ---------- */
  function toB64(buf) {
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function fromB64(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  // zorluk puanı: orijinal hâlin ortalama zorluğu + kolay hâlin zorluğu + uzunluk
  function difficultyOf(sc) {
    const avgAt = (lv) => {
      const ns = NO.simplify(sc, lv);
      NO.assignFingers(ns);
      return { a: NO.analyze(sc, ns, 'solfege'), n: ns.length };
    };
    const o = avgAt('original'), e = avgAt('easy');
    const score = o.a.avg + e.a.avg * 0.5 + Math.min(2, sc.notes.length / 1000);
    return { score, overall: o.a.overall, easyOverall: e.a.overall, notes: sc.notes.length, measures: sc.measures.length };
  }

  async function addToLib(file, sc, noToast) {
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.length > 2e6) return;
      const lib = store.get('kn-lib', []);
      const id = file.name + ':' + buf.length;
      if (lib.some((x) => x.id === id)) { if (noToast) toast('“' + sc.title + '” zaten listede.'); return; }
      const d = difficultyOf(sc);
      lib.push({ id, name: file.name, title: sc.title, data: toB64(buf), added: Date.now(), ...d });
      if (!store.set('kn-lib', lib)) toast('Tabletin hafızası dolu, şarkı listeye kaydedilemedi.');
      else if (!noToast) setTimeout(() => { if (!$('app').classList.contains('hidden')) toast('Şarkılarım listesine eklendi. Listede ' + lib.length + ' şarkı var.'); }, 2700);
      renderMyList();
    } catch (e) { /* liste olmadan da çalışır */ }
  }

  function renderMyList() {
    const lib = store.get('kn-lib', []).filter((x) => x && x.data);
    lib.sort((a, b) => a.score - b.score);
    const box = $('myList');
    box.innerHTML = '';
    if (!lib.length) box.innerHTML = '<p class="muted small">Henüz şarkı yok. “+ Şarkı ekle”ye bas ve MIDI ya da MusicXML dosyanı seç. Birden fazla dosyayı tek tek ekleyebilirsin.</p>';
    lib.forEach((it, i) => {
      const row = document.createElement('div');
      row.className = 'myitem';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'song';
      const lv = it.overall === 'Zor' ? 'l2' : it.overall === 'Orta' ? 'l1' : 'l0';
      b.innerHTML = '<span class="snum"></span><span class="sbody"><span class="stitle"></span><span class="slevel ' + lv + '"></span><span class="sdesc small"></span></span>';
      b.querySelector('.snum').textContent = NO.SONGS.length + i + 1;
      b.querySelector('.stitle').textContent = it.title;
      b.querySelector('.slevel').textContent = (i === 0 ? 'Önce bunu çal · ' : '') + 'Orijinali: ' + it.overall;
      b.querySelector('.sdesc').textContent = it.measures + ' ölçü · ' + it.notes + ' nota. Kolay seviyeden başla, sonra Orta ve Orijinal.';
      b.onclick = async () => {
        showError('');
        try { openScore(await readScore(new File([fromB64(it.data)], it.name))); } catch (e) { showError('Bu şarkı açılamadı: ' + (e.message || '')); }
      };
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ghost small mydel';
      del.title = 'Listeden sil';
      del.setAttribute('aria-label', it.title + ' şarkısını listeden sil');
      del.textContent = '✕';
      del.onclick = () => {
        if (!confirm('“' + it.title + '” listeden silinsin mi?')) return;
        store.set('kn-lib', store.get('kn-lib', []).filter((x) => x.id !== it.id));
        renderMyList();
      };
      row.append(b, del);
      box.appendChild(row);
    });
  }

  async function saveLast(file) {
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.length > 3e6) return;
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      store.set('kn-last', { name: file.name, data: btoa(bin) });
    } catch (e) { /* önemli değil */ }
  }

  function loadLast() {
    const last = store.get('kn-last', null);
    if (!last || !last.data) return;
    try {
      const bin = atob(last.data);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      handleFile(new File([arr], last.name || 'nota'));
    } catch (e) {
      store.set('kn-last', null);
      $('btnLast').classList.add('hidden');
      showError('Son açılan dosya okunamadı. Dosyayı yeniden seç.');
    }
  }

  audio.onProgress = (done, total, failed) => {
    if (done < total) { $('loadInfo').textContent = 'Piyano sesi yükleniyor ' + Math.round((done / total) * 100) + '%'; return; }
    $('loadInfo').textContent = '';
    if (failed >= total) toast('Gerçek piyano sesi yüklenemedi, basit ses kullanılıyor. İnternet bağlantını kontrol et.');
    else toast('Gerçek piyano sesi hazır 🎹');
  };

  function openScore(sc) {
    audio.loadPiano();
    stopAll();
    base = sc;
    score = pickView();
    S.selection = null;
    resumeBeat = 0;
    lastBeat = 0;
    $('dockStatus').textContent = DOCK_DEFAULT;
    $('welcome').classList.add('hidden');
    $('app').classList.remove('hidden');
    $('keyboardDock').classList.remove('hidden');
    $('btnNew').classList.remove('hidden');
    document.body.classList.add('has-dock');
    switchTab('score');
    recompute();
    window.scrollTo(0, 0);
  }

  function pickView() {
    return base.hasRepeats && !S.unroll ? base.written : base;
  }

  /* ---------- hesapla ve çiz ---------- */
  function recompute() {
    stopAll();
    notes = NO.simplify(score, S.level);
    NO.assignFingers(notes);
    computePositions();
    maxDur = notes.reduce((a, n) => Math.max(a, n.dur), 0.1);
    analysis = NO.analyze(score, notes, S.nameStyle);
    const all = notes.map((n) => n.midi);
    const r = KB_RANGES[S.kbSize];
    if (r) keyboard.build(r[0], r[1], S.nameStyle, true);
    else keyboard.build(Math.min(48, ...all), Math.max(83, ...all), S.nameStyle);
    outOfRange = r ? notes.filter((n) => n.midi < r[0] || n.midi > r[1]) : [];
    if (outOfRange.length) toast('Dikkat: bu şarkıda ' + S.kbSize + ' tuşlu klavyende olmayan ' + outOfRange.length + ' nota var. O notaları bir oktav içeride çal.');
    draw();
    renderMeta();
    renderPlan();
    renderTips();
  }

  function draw() {
    renderer.render(score, notes, analysis, {
      nameStyle: S.nameStyle, showNames: S.names, showFingers: S.fingers, hand: S.hand, selection: S.selection, unrolled: score === base && !!base.hasRepeats,
    });
    syncControls();
    renderMeasureInfo();
    renderGuide();
    if (!player.playing && !wait) { renderer.setCursor(resumeBeat > 0 ? resumeBeat : null); clearHighlights(); }
  }

  function renderMeta() {
    $('songTitle').textContent = score.title;
    const bpm = Math.round(score.tempo);
    $('songMeta').textContent = [
      score.measures.length + ' ölçü',
      'Tempo ' + bpm,
      NO.keyDescription(score.fifths),
      'Zorluk: ' + analysis.overall,
      base.hasRepeats ? (S.unroll ? 'Tekrarlar açık: ' + base.measures.length + ' ölçü çalınır (yazılı ' + base.written.measures.length + ')' : 'Tekrarlar kapalı: yazıldığı gibi') : 'Tekrar işareti yok',
      'Nota sayısı: ' + score.notes.length + ' → ' + notes.length + ' (' + NO.LEVELS[S.level].label + ')',
    ].join(' · ');
  }

  function syncControls() {
    for (const [id, v] of [['segLevel', S.level], ['segHand', S.hand]]) {
      for (const b of $(id).querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === v);
    }
    $('tempo').value = S.tempoPct;
    const bpm = score ? Math.round((score.tempo * S.tempoPct) / 100) : '';
    $('tempoVal').textContent = '%' + S.tempoPct + (score ? ' · ' + bpm + ' BPM' : '');
    $('optWait').checked = S.wait;
    $('optOther').checked = S.other;
    $('optOther').parentElement.classList.toggle('hidden', S.hand === 'both');
    $('optMetro').checked = S.metro;
    $('optNames').checked = S.names;
    $('optFingers').checked = S.fingers;
    $('optUnroll').checked = S.unroll;
    $('chipUnroll').classList.toggle('hidden', !(base && base.hasRepeats));
    $('optNameStyle').value = S.nameStyle;
    $('optKb').value = S.kbSize;
    const playing = player.playing || !!wait;
    $('btnPlay').textContent = playing ? '■ Durdur' : S.wait ? '▶ Başla' : '▶ Çal';
    $('btnPlay2').textContent = playing ? '■' : '▶';
    $('btnPlay').classList.toggle('active', playing);

    const parts = [];
    parts.push('<b>' + HAND_TR[S.hand] + '</b> çalışıyorsun');
    parts.push(NO.LEVELS[S.level].label + ' seviye');
    parts.push('%' + S.tempoPct + ' hız');
    if (S.wait) parts.push('<b>Bekleme modu:</b> doğru tuşa basınca nota ilerler');
    if (S.selection) parts.push('<b>Döngü:</b> ölçü ' + score.measures[S.selection[0]].number + (S.selection[1] > S.selection[0] ? '–' + score.measures[S.selection[1]].number : '') + ' tekrar tekrar çalar');
    $('hint').innerHTML = parts.join(' · ');
  }

  /* ---------- el pozisyonları ve Orta Do rehberi ---------- */
  function computePositions() {
    posOf = new Map();
    positions = { R: NO.Hands.positionsOf(notes, 'R'), L: NO.Hands.positionsOf(notes, 'L') };
    for (const h of ['R', 'L']) for (const p of positions[h]) for (const n of p.notes) posOf.set(n.id, p);
    shiftNotes = notes.filter((n) => n.shift).sort((a, b) => a.start - b.start);
  }

  // o anda (beat) elin durduğu pozisyon
  function positionAt(hand, beat) {
    const list = positions[hand];
    if (!list.length) return null;
    let p = list[0];
    for (const q of list) if (q.start <= beat + 1e-6) p = q; else break;
    return p;
  }

  function refBeat() {
    return S.selection ? score.measures[S.selection[0]].start : resumeBeat;
  }

  const FNAME = { 1: 'başparmak', 2: 'işaret', 3: 'orta', 4: 'yüzük', 5: 'serçe' };
  const keyName = (m) => NO.midiName(m, S.nameStyle, score.fifths, false);

  function describePos(p) {
    const k1 = p.keys.get(1), k5 = p.keys.get(5);
    const parts = [];
    if (k1) parts.push('başparmak (1) <b>' + keyName(k1.midi) + '</b>');
    if (k5) parts.push('serçe (5) <b>' + keyName(k5.midi) + '</b>');
    const anchor = k1 || k5 || [...p.keys.values()][0];
    return parts.join(', ') + ' üstünde. Yeri: ' + NO.Hands.whereFromMiddleC(anchor.midi) + '.';
  }

  function shiftText(n) {
    return 'Ölçü ' + score.measures[NO.measureIndexAt(score, n.start)].number + ': ' + HAND_TR[n.hand].toLowerCase() + ' kayar → ' + n.finger + '. parmağını ' + keyName(n.midi) + ' tuşuna koy (' + NO.Hands.whereFromMiddleC(n.midi) + ')';
  }

  function renderGuide() {
    const box = $('handGuide');
    if (!score || !notes.length) { box.innerHTML = ''; return; }
    const hands = activeHands();
    const beat = refBeat();
    const marks = new Map();
    const lines = [];
    for (const h of hands) {
      const p = positionAt(h, beat);
      if (!p) continue;
      const firstStart = p.notes.find((n) => n.start >= beat - 1e-6) || p.notes[0];
      const first = p.notes.filter((n) => Math.abs(n.start - firstStart.start) < 1e-6);
      for (const [f, k] of p.keys) if (!marks.has(k.midi)) marks.set(k.midi, { hand: h, finger: f, plays: first.some((n) => n.midi === k.midi) });
      lines.push('<li class="handline"><i class="dotc ' + h + '"></i><span><b>' + HAND_TR[h] + ':</b> ' + describePos(p) +
        ' İlk basacağın: <b>' + first.map((n) => keyName(n.midi) + ' (' + n.finger + '. parmak)').join(' + ') + '</b>.</span></li>');
    }
    const upcoming = shiftNotes.filter((n) => hands.includes(n.hand) && n.start > beat + 1e-6);
    const seen = new Set();
    const next = [];
    for (const n of upcoming) { const k = n.hand + n.start; if (seen.has(k)) continue; seen.add(k); next.push(n); if (next.length >= 4) break; }
    const cnt = (h) => positions[h].filter((p) => p.moved).length;
    const open = S.guide !== false;
    box.classList.toggle('closed', !open);
    box.innerHTML =
      '<div class="guide-head"><h3>✋ Elini nereye koyacaksın?</h3><button id="btnGuide" class="ghost small" type="button">' + (open ? 'Gizle' : 'Göster') + '</button></div>' +
      '<div class="guide-body">' +
      '<p class="small"><b>Orta Do’yu bul:</b> ' + esc(NO.Hands.middleCHelp(S.kbSize)) + ' Klavyende kaç tuş olduğundan emin değilsen beyaz tuşları say: 52 beyaz = 88 tuş, 44 = 76, 36 = 61, 29 = 49.</p>' +
      '<div class="kbwrap">' + NO.Hands.miniKeyboard(marks, { nameStyle: S.nameStyle, label: 'Başlangıçta ellerin' }) + '</div>' +
      '<p class="small muted">Mor ok = Orta Do. Koyu renkli tuşlara ilk basarsın; açık renkliler, parmağın bekleyeceği tuşlar. Daire içindeki sayı = parmak numarası.</p>' +
      '<ul class="small">' + lines.join('') + '</ul>' +
      (next.length ? '<p class="small"><b>Sıradaki el kaydırmalar:</b></p><ul class="small">' + next.map((n) => '<li>' + esc(shiftText(n)) + '</li>').join('') + '</ul>' : '') +
      '<p class="small muted">Bu seviyede el ' + hands.map((h) => HAND_TR[h].toLowerCase() + ' ' + cnt(h) + ' kez').join(', ') + ' yer değiştiriyor. Notada parmak numarası <i class="fsw">2</i> sarı daire içindeyse orada eli yeni yere koy.</p>' +
      '</div>';
    $('btnGuide').onclick = () => { S.guide = !open; savePrefs(); renderGuide(); };
  }

  /* ---------- ölçü bilgisi ---------- */
  function renderMeasureInfo() {
    const box = $('measureInfo');
    if (!S.selection || !analysis) { box.classList.add('hidden'); return; }
    const [a, b] = S.selection;
    const entries = analysis.perMeasure.slice(a, b + 1);
    const key = S.hand === 'both' ? 'both' : S.hand;
    const worst = Math.max(...entries.map((e) => e.level[key]));
    const lvl = ['Kolay', 'Biraz zor', 'Zor'][worst];
    const seen = new Set();
    const tips = [];
    for (const e of entries) for (const t of e.tips) {
      if (S.hand !== 'both' && t.text.startsWith(HAND_TR[S.hand === 'R' ? 'L' : 'R'])) continue;
      if (!seen.has(t.text)) { seen.add(t.text); tips.push(t.text); }
    }
    const label = 'Ölçü ' + score.measures[a].number + (b > a ? '–' + score.measures[b].number : '');
    box.innerHTML =
      '<div class="minfo-head"><div><b>' + label + '</b> seçili · <span class="lvl l' + worst + '">' + lvl + '</span></div>' +
      '<button class="ghost small" id="btnClearSel" type="button">Seçimi kaldır ✕</button></div>' +
      (tips.length ? '<ul>' + tips.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '<p class="small muted">Bu kısımda özel bir zorluk yok. Yavaş ve düzenli çalman yeterli.</p>') +
      '<p class="small muted">Çal’a basınca bu kısım tekrar tekrar çalar. Başka bir ölçüye dokunursan aralık seçilir.</p>';
    box.classList.remove('hidden');
    $('btnClearSel').onclick = () => { S.selection = null; stopAll(); resumeBeat = 0; draw(); };
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  renderer.onMeasureClick = (mi) => {
    const sel = S.selection;
    if (!sel) S.selection = [mi, mi];
    else if (sel[0] === sel[1] && sel[0] === mi) S.selection = null;
    else if (sel[0] === sel[1]) S.selection = [Math.min(sel[0], mi), Math.max(sel[0], mi)];
    else S.selection = [mi, mi];
    stopAll();
    resumeBeat = S.selection ? score.measures[S.selection[0]].start : 0;
    draw();
    if (S.selection) $('measureInfo').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  /* ---------- çalma ---------- */
  function activeHands() {
    return S.hand === 'both' ? ['R', 'L'] : [S.hand];
  }

  function spb() {
    return 60 / ((score.tempo * S.tempoPct) / 100);
  }

  function rangeBeats() {
    if (!S.selection) return [0, score.endBeat];
    const a = score.measures[S.selection[0]], b = score.measures[S.selection[1]];
    return [a.start, b.start + b.length];
  }

  function ticks() {
    const out = [];
    for (const m of score.measures) {
      const step = m.beatType === 8 && m.beats % 3 === 0 ? 1.5 : 4 / m.beatType;
      for (let t = 0; t < m.length - 1e-6; t += step) out.push({ beat: m.start + t, accent: t === 0 });
    }
    return out;
  }

  function togglePlay() {
    if (player.playing || wait) { pause(); return; }
    audio.ensure();
    if (S.wait) startWait(); else startPlayback();
  }

  function startPlayback() {
    const hands = activeHands();
    const events = [];
    for (const n of notes) {
      if (hands.includes(n.hand)) events.push({ start: n.start, dur: n.dur, midi: n.midi, vel: 1 });
      else if (S.other) events.push({ start: n.start, dur: n.dur, midi: n.midi, vel: 0.3 });
    }
    const [a, b] = rangeBeats();
    lastStatus = '';
    let from = resumeBeat;
    if (from < a - 1e-6 || from >= b - 1e-6) from = a;
    player.play({
      events, from, end: score.endBeat, loop: S.selection ? [a, b] : null, spb: spb(),
      metronome: S.metro, ticks: ticks(),
      onEnd: () => { resumeBeat = 0; lastBeat = 0; clearHighlights(); renderer.setCursor(null); syncControls(); toast('Bitti! Bir daha çalmak için ▶ Çal’a bas.'); },
    });
    syncControls();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function soundingAt(beat) {
    // notes başlangıca göre sıralı
    let lo = 0, hi = notes.length - 1, idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (notes[mid].start <= beat) { idx = mid; lo = mid + 1; } else hi = mid - 1;
    }
    const out = [];
    for (let i = idx; i >= 0 && notes[i].start >= beat - maxDur - 1e-6; i--) {
      const n = notes[i];
      if (beat < n.start + n.dur - 0.02) out.push(n);
    }
    return out;
  }

  function frame() {
    if (!player.playing) return;
    const beat = player.currentBeat();
    if (beat != null) {
      lastBeat = beat;
      renderer.setCursor(beat, true);
      const hands = activeHands();
      const sounding = soundingAt(beat).filter((n) => hands.includes(n.hand));
      const map = new Map();
      for (const n of sounding) map.set(n.midi, { cls: 'hl-' + n.hand, finger: S.fingers ? n.finger : '', name: NO.noteName(n, S.nameStyle) });
      keyboard.setHighlights(map);
      keyboard.scrollTo(sounding.map((n) => n.midi));
      renderer.setPlaying(new Set(sounding.map((n) => n.id)));
      const nx = shiftNotes.find((n) => hands.includes(n.hand) && n.start > beat - 0.05 && n.start < beat + 2.5);
      const msg = nx ? '✋ Az sonra ' + shiftText(nx) : 'Çalıyor · ölçü ' + score.measures[NO.measureIndexAt(score, beat)].number;
      if (msg !== lastStatus) { lastStatus = msg; $('dockStatus').textContent = msg; }
    }
    raf = requestAnimationFrame(frame);
  }

  /* Çalmıyorken klavyede: seçili ölçülerin notaları ya da başlangıç pozisyonu (parmak numaralarıyla) */
  function previewMap() {
    const map = new Map();
    if (!notes.length) return map;
    const hands = activeHands();
    let list = [];
    if (S.selection) {
      const [a, b] = rangeBeats();
      list = notes.filter((n) => hands.includes(n.hand) && n.start >= a - 1e-6 && n.start < b - 1e-6);
    } else {
      for (const h of hands) {
        const first = notes.find((n) => n.hand === h && n.start >= resumeBeat - 1e-6);
        if (!first) continue;
        const firsts = notes.filter((n) => n.hand === h && Math.abs(n.start - first.start) < 1e-6);
        const p = posOf.get(first.id);
        if (p) for (const [f, k] of p.keys) {
          if (map.has(k.midi)) continue;
          const isFirst = firsts.some((n) => n.midi === k.midi);
          map.set(k.midi, { cls: 'pv-' + h + (isFirst ? ' pvf' : ''), finger: S.fingers ? f : '', name: keyName(k.midi) });
        }
        list.push(...firsts);
      }
    }
    for (const n of list) if (!map.has(n.midi)) map.set(n.midi, { cls: 'pv-' + n.hand, finger: S.fingers ? n.finger : '', name: NO.noteName(n, S.nameStyle) });
    return map;
  }

  function clearHighlights() {
    const map = player.playing || wait ? new Map() : previewMap();
    keyboard.setHighlights(map);
    if (map.size) keyboard.scrollTo([...map.keys()]);
    renderer.setPlaying(new Set());
    if (!player.playing && !wait) renderGuide();
  }

  function pause() {
    const was = player.playing || !!wait;
    if (player.playing) resumeBeat = lastBeat;
    if (wait) resumeBeat = wait.groups[wait.idx] ? wait.groups[wait.idx].start : 0;
    player.stop();
    audio.silence();
    wait = null;
    cancelAnimationFrame(raf);
    clearHighlights();
    if (was) $('dockStatus').textContent = 'Durduruldu. ▶ ile kaldığın yerden devam edersin, ⏮ ile başa dönersin.';
    syncControls();
  }

  function stopAll() {
    player.stop();
    audio.silence();
    wait = null;
    cancelAnimationFrame(raf);
    if (score) clearHighlights();
    syncControlsSafe();
  }

  function syncControlsSafe() {
    if (score) syncControls();
  }

  function restart() {
    const was = player.playing || !!wait;
    stopAll();
    resumeBeat = rangeBeats()[0];
    lastBeat = resumeBeat;
    renderer.setCursor(null);
    window.scrollTo({ top: $('score').offsetTop - 80, behavior: 'smooth' });
    if (was) togglePlay();
  }

  /* ---------- bekleme modu ---------- */
  function startWait() {
    const hands = activeHands();
    const [a, b] = rangeBeats();
    const groups = [];
    for (const n of notes) {
      if (!hands.includes(n.hand) || n.start < a - 1e-6 || n.start >= b - 1e-6) continue;
      const g = groups[groups.length - 1];
      if (g && Math.abs(g.start - n.start) < 1e-6) g.notes.push(n);
      else groups.push({ start: n.start, notes: [n] });
    }
    if (!groups.length) { toast('Bu kısımda ' + HAND_TR[S.hand].toLowerCase() + ' için nota yok.'); return; }
    let idx = groups.findIndex((g) => g.start >= resumeBeat - 1e-6);
    if (idx < 0) idx = 0;
    wait = { groups, idx, ok: new Set(), range: [a, b] };
    waitSeq++;
    syncControls();
    showWaitGroup();
  }

  function showWaitGroup() {
    const g = wait.groups[wait.idx];
    const map = new Map();
    // elin tamamının durduğu yer (açık renk), basılacak tuşlar yanıp söner
    for (const n of g.notes) {
      const p = posOf.get(n.id);
      if (p) for (const [f, k] of p.keys) if (!k.plays || !g.notes.some((x) => x.midi === k.midi)) {
        if (!map.has(k.midi)) map.set(k.midi, { cls: 'pv-' + n.hand, finger: S.fingers ? f : '', name: keyName(k.midi) });
      }
    }
    for (const n of g.notes) {
      map.set(n.midi, { cls: wait.ok.has(n.midi) ? 'ok' : 'expect-' + n.hand, finger: S.fingers ? n.finger : '', name: NO.noteName(n, S.nameStyle) });
    }
    keyboard.setHighlights(map);
    keyboard.scrollTo(g.notes.map((n) => n.midi));
    renderer.setCursor(g.start, true);
    renderer.setPlaying(new Set(g.notes.map((n) => n.id)));
    const desc = g.notes.slice().reverse().map((n) => {
      const f = n.finger ? HAND_TR[n.hand].toLowerCase() + ', ' + n.finger + '. parmak · ' : HAND_TR[n.hand].toLowerCase() + ' · ';
      return '<b>' + NO.noteName(n, S.nameStyle) + '</b> <span class="muted">(' + f + esc(NO.Hands.whereShort(n.midi)) + ')</span>';
    }).join(' + ');
    const shifted = g.notes.filter((n) => n.shift);
    $('dockStatus').innerHTML = (shifted.length ? '<b class="shiftwarn">✋ Elini kaydır!</b> ' : '') + 'Bas: ' + desc;
  }

  function advanceWait(quiet) {
    const prev = wait.groups[wait.idx];
    wait.idx++;
    wait.ok = new Set();
    let next = wait.groups[wait.idx];
    waitSeq++;
    // mikrofon açıkken öteki eli çalma: uygulamanın sesi seni duymasını engeller
    if (S.other && S.hand !== 'both' && !mic.on) {
      const end = next ? next.start : wait.range[1];
      const t0 = audio.now() + 0.02;
      const other = S.hand === 'R' ? 'L' : 'R';
      for (const n of notes) {
        if (n.hand === other && n.start >= prev.start - 1e-6 && n.start < end - 1e-6) {
          audio.note(n.midi, t0 + (n.start - prev.start) * spb(), n.dur * spb(), 0.3, true);
        }
      }
    }
    if (!next) {
      if (S.selection) { wait.idx = 0; toast('Tekrar baştan! 🔁'); }
      else {
        wait = null;
        resumeBeat = 0;
        clearHighlights();
        renderer.setCursor(null);
        syncControls();
        $('dockStatus').textContent = 'Bravo, sonuna kadar geldin! 🎉';
        toast('Bravo, sonuna kadar geldin! 🎉');
        return;
      }
    }
    if (!quiet) showWaitGroup();
  }

  /* ---------- tuş girişi ---------- */
  function onKeyDown(midi, local) {
    if (local) audio.note(midi, audio.now(), 0.5, 0.9);
    if (!wait) return;
    const g = wait.groups[wait.idx];
    if (g.notes.some((n) => n.midi === midi)) {
      wait.ok.add(midi);
      if (g.notes.every((n) => wait.ok.has(n.midi))) advanceWait();
      else showWaitGroup();
    } else keyboard.flash(midi, 'wrong');
  }

  /* ---------- mikrofon ---------- */
  let heardTm = 0;
  let waitSeq = 0;
  const nameOf = (m) => NO.midiName(m, S.nameStyle, score ? score.fifths : 0, false);
  function heardText(t, cls, ms) {
    const h = $('heard');
    h.textContent = t;
    h.className = 'heard ' + (cls || '');
    clearTimeout(heardTm);
    heardTm = setTimeout(() => { h.textContent = mic.on ? 'Dinliyorum…' : ''; h.className = 'heard idle'; }, ms || 1200);
  }
  const mic = new NO.Mic(audio, {
    // beklenen nota duyuldu
    onHit(midi) {
      if (!wait) return;
      const g = wait.groups[wait.idx];
      if (!g.notes.some((n) => n.midi === midi)) return;
      wait.ok.add(midi);
      if (g.notes.every((n) => wait.ok.has(n.midi))) advanceWait();
      else showWaitGroup();
      keyboard.flash(midi, 'heardkey');
    },
    onHear(midis) {
      heardText((wait ? '✓ ' : '♪ ') + midis.map(nameOf).join(' + '), wait ? 'good' : '');
      if (!wait) midis.forEach((m) => keyboard.flash(m, 'heardkey'));
    },
    onWrong(midi) {
      keyboard.flash(midi, 'wrong');
      heardText('✗ ' + nameOf(midi) + ' duydum, o değil', 'bad', 1800);
    },
    // çalan kişi bir notayı kaçırıp devam etti: arkasından yetiş
    onSkip(n) {
      for (let i = 0; i < n && wait; i++) { advanceWait(true); if (wait && wait.idx === 0) break; }
      if (wait) showWaitGroup();
      heardText('⏩ Sana yetiştim', 'good');
    },
    getExpected() {
      if (!wait) return null;
      const G = wait.groups, i = wait.idx, u = (g) => [...new Set(g.notes.map((n) => n.midi))];
      if (!G[i]) return null;
      if (wait.seq !== waitSeq) {
        wait.seq = waitSeq;
        wait.exp = { key: waitSeq, midis: u(G[i]), prev: i ? u(G[i - 1]) : [], next: G.slice(i + 1, i + 61).map(u) };
      }
      wait.exp.ok = wait.ok;
      return wait.exp;
    },
    onLost() { stopMic(); toast('Mikrofon kapandı. Tekrar açmak için 🎤 düğmesine bas.'); },
  });

  let micRaf = 0, micHint = 0;
  function micMeter() {
    if (!mic.on) return;
    // kısık sesler de görünsün diye desibel ölçeği
    const db = 20 * Math.log10(mic.level + 1e-5);
    $('micLevel').style.transform = 'scaleX(' + Math.max(0, Math.min(1, (db + 66) / 60)).toFixed(3) + ')';
    if (!micHint && Date.now() - mic.startedAt > 6000 && mic.peak < 0.0006) {
      micHint = 1;
      heardText('Mikrofondan hiç ses gelmiyor', 'bad', 6000);
      toast('Mikrofondan ses gelmiyor. Klavyenin sesi kulaklıktan değil hoparlörden çıkmalı; başka uygulama mikrofonu kullanıyorsa kapat.');
    }
    micRaf = requestAnimationFrame(micMeter);
  }

  function stopMic() {
    mic.stop();
    cancelAnimationFrame(micRaf);
    document.body.classList.remove('mic-on');
    $('btnMic').textContent = '🎤 Piyanomu dinle';
    $('btnMicTop').textContent = '🎤 Ben çalayım, takip et';
    $('heard').textContent = '';
    fitDock();
  }

  let micBusy = false;
  async function toggleMic() {
    if (micBusy) return;
    if (mic.on) {
      stopMic();
      if (wait) pause();
      return;
    }
    micBusy = true;
    try {
      if (player.playing) pause();
      mic.setStrict(S.micStrict);
      if (!(await mic.start())) return;
      micHint = 0;
      document.body.classList.add('mic-on');
      $('btnMic').textContent = '🎤 Dinlemeyi kapat';
      $('btnMicTop').textContent = '🎤 Dinlemeyi kapat';
      if (!S.wait) { S.wait = true; savePrefs(); syncControls(); }
      heardText('Dinliyorum…', 'idle');
      micMeter();
      if (!wait) { audio.silence(); startWait(); }
      fitDock();
      toast('Dinliyorum! Yanan tuşları kendi piyanonda çal, nota sen çaldıkça ilerler.');
    } catch (e) {
      stopMic();
      toast(e && e.name === 'NotAllowedError' ? 'Mikrofon izni kapalı. Tarayıcının adres çubuğundaki kilit simgesinden mikrofona izin ver, sonra sayfayı yenile.'
        : e && e.name === 'NotReadableError' ? 'Mikrofonu başka bir uygulama kullanıyor. Onu kapatıp tekrar dene.'
          : 'Mikrofon açılamadı. Uygulamanın kendi sitesinde (Claude linkinde değil) Chrome ya da Safari ile dene.');
    } finally { micBusy = false; }
  }

  /* Piyano çalarken ekrana dokunulmaz: tablet uyumasın */
  let lock = null;
  async function keepAwake() {
    const want = (mic.on || player.playing || !!wait) && !document.hidden;
    try {
      if (want && !lock && navigator.wakeLock) {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { lock = null; });
      } else if (!want && lock) { const l = lock; lock = null; await l.release(); }
    } catch (e) { lock = null; }
  }
  setInterval(keepAwake, 3000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (mic.on || player.playing) audio.ensure();
    if (mic.on && !mic.alive()) { stopMic(); toast('Mikrofon kapandı. Tekrar açmak için 🎤 düğmesine bas.'); }
    keepAwake();
  });

  function onKeyUp() {}

  const KEYMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15 };
  const downKeys = new Map();
  document.addEventListener('keydown', (e) => {
    if (!score || $('app').classList.contains('hidden')) return;
    if (e.target.closest && e.target.closest('input[type=text], input[type=number], select, textarea, [contenteditable]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (e.repeat) return;
      // odaktaki düğme/kutucuk Space ile bir de kendisi tıklanmasın
      if (e.target !== document.body && e.target.blur) e.target.blur();
      togglePlay();
      return;
    }
    if (!e.key) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { octaveShift = Math.max(-3, octaveShift - 1); toast('Bilgisayar klavyesi: Do' + (4 + octaveShift)); return; }
    if (k === 'x') { octaveShift = Math.min(3, octaveShift + 1); toast('Bilgisayar klavyesi: Do' + (4 + octaveShift)); return; }
    if (!(k in KEYMAP) || e.repeat || downKeys.has(k)) return;
    const midi = 60 + octaveShift * 12 + KEYMAP[k];
    downKeys.set(k, midi);
    keyboard.pressVisual(midi, true);
    onKeyDown(midi, true);
  });
  document.addEventListener('keyup', (e) => {
    if (!e.key) return;
    const k = e.key.toLowerCase();
    if (!downKeys.has(k)) return;
    keyboard.pressVisual(downKeys.get(k), false);
    downKeys.delete(k);
  });
  window.addEventListener('blur', () => { for (const m of downKeys.values()) keyboard.pressVisual(m, false); downKeys.clear(); });

  async function connectMidi() {
    if (!navigator.requestMIDIAccess) { toast('Bu tarayıcı MIDI klavyeyi desteklemiyor (Chrome ya da Edge dene).'); return; }
    try {
      const access = await navigator.requestMIDIAccess();
      const bind = () => {
        let count = 0;
        access.inputs.forEach((inp) => {
          count++;
          inp.onmidimessage = (msg) => {
            const [st, d1, d2] = msg.data;
            const type = st & 0xf0;
            if (type === 0x90 && d2 > 0) { keyboard.pressVisual(d1, true); onKeyDown(d1, false); }
            else if (type === 0x80 || (type === 0x90 && d2 === 0)) keyboard.pressVisual(d1, false);
          };
        });
        return count;
      };
      const c = bind();
      access.onstatechange = bind;
      toast(c ? 'MIDI klavye bağlandı ✓' : 'MIDI klavye bulunamadı. Kabloyu takıp tekrar dene.');
      if (c) $('btnMidi').textContent = 'MIDI bağlı ✓';
    } catch (e) {
      toast('MIDI klavyeye erişilemedi.');
    }
  }

  /* ---------- çalışma planı ---------- */
  function planKey() {
    return 'kn-plan-' + score.title + '-' + score.notes.length + '-' + S.level;
  }

  function renderPlan() {
    const steps = NO.buildPlan(score, analysis, S.level);
    const done = store.get(planKey(), {});
    const list = $('planList');
    list.innerHTML = '';
    let doneCount = 0;
    steps.forEach((st, i) => {
      if (done[st.id]) doneCount++;
      const li = document.createElement('li');
      li.className = 'pstep' + (done[st.id] ? ' done' : '');
      const meta = [HAND_TR[st.hand], 'hız %' + st.tempo];
      if (st.wait) meta.push('bekleme modu');
      if (st.loop) meta.push('döngü');
      li.innerHTML =
        '<label class="pcheck"><input type="checkbox"' + (done[st.id] ? ' checked' : '') + '><span class="num">' + (i + 1) + '</span></label>' +
        '<div class="pbody"><h4>' + esc(st.title) + '</h4><p class="small">' + esc(st.text) + '</p>' +
        '<div class="pmeta small">' + meta.map((m) => '<span>' + esc(m) + '</span>').join('') + '</div></div>' +
        '<button class="secondary" type="button">Başla</button>';
      li.querySelector('input').onchange = (e) => {
        const d = store.get(planKey(), {});
        d[st.id] = e.target.checked;
        store.set(planKey(), d);
        renderPlan();
      };
      li.querySelector('button').onclick = () => startStep(st);
      list.appendChild(li);
    });
    const pct = steps.length ? Math.round((doneCount / steps.length) * 100) : 0;
    $('planBar').style.width = pct + '%';
    $('planProgress').textContent = doneCount + ' / ' + steps.length + ' adım tamamlandı (' + NO.LEVELS[S.level].label + ' seviye)';
  }

  function startStep(st) {
    S.hand = st.hand;
    S.tempoPct = st.tempo;
    S.wait = st.wait;
    S.other = true;
    S.selection = st.loop ? st.loop.slice() : null;
    resumeBeat = S.selection ? score.measures[S.selection[0]].start : 0;
    savePrefs();
    switchTab('score');
    if (st.nextLevel) { S.level = st.nextLevel; recompute(); } else { stopAll(); draw(); }
    toast(st.title + ' — hazır! ▶ ' + (S.wait ? 'Başla' : 'Çal') + '’ya bas.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- ipuçları ---------- */
  function renderTips() {
    const nm = (n) => NO.noteName(n, S.nameStyle, true);
    const hi = analysis.handInfo;
    let h = '<h3>Bu şarkı için ipuçları</h3>';
    h += '<p><b>Genel zorluk (' + NO.LEVELS[S.level].label + ' seviyede):</b> ' + analysis.overall + '. ' + esc(NO.LEVELS[S.level].desc) + '</p>';
    h += '<ul>';
    h += '<li><b>Tonalite:</b> ' + esc(NO.keyDescription(score.fifths)) + (score.fifths ? '. Bu notalar şarkı boyunca (aksi yazmadıkça) siyah tuştan çalınır. Notada her siyah tuşun önünde ♯/♭ işareti gösterilir.' : '.') + '</li>';
    for (const k of ['R', 'L']) {
      const x = hi[k];
      if (!x) continue;
      h += '<li><b>' + HAND_TR[k] + ':</b> ' + nm(x.lo) + ' ile ' + nm(x.hi) + ' arasında geziniyor';
      h += x.range > 12 ? ' (bir oktavdan geniş, el yer değiştirecek). ' : ' (el çoğunlukla aynı yerde kalır). ';
      h += 'Başlangıç: ilk nota <b>' + nm(x.first) + '</b>' + (x.first.finger ? ', ' + x.first.finger + '. parmakla (' + FINGER_TR[x.first.finger] + ')' : '') + '.';
      if (x.blacks.length) h += ' Sık kullanılan siyah tuşlar: ' + x.blacks.join(', ') + '.';
      h += '</li>';
    }
    if (base.hasRepeats) {
      const o = base.order, parts = [];
      let a = 0;
      for (let k = 1; k <= o.length; k++) {
        if (k === o.length || +o[k] !== +o[k - 1] + 1) { parts.push(o[a] === o[k - 1] ? o[a] : o[a] + '–' + o[k - 1]); a = k; }
      }
      h += '<li><b>Tekrarlar (çalma sırası):</b> ölçü ' + esc(parts.join(' → ')) + '. “Tekrarları aç” seçiliyken nota bu sırayla, tekrarlar yazılmış hâlde gösterilir; ikinci kez çalınan ölçülerde “2. kez” yazar.</li>';
    }
    h += '<li><b>Önerilen başlangıç hızı:</b> %' + (analysis.overall === 'Zor' ? 50 : analysis.overall === 'Orta' ? 60 : 70) + '. Rahatladıkça artır.</li>';
    h += '</ul>';
    $('songTips').innerHTML = h;

    let t = '<h3>Zor yerler ve nasıl çalışılır</h3>';
    const items = analysis.perMeasure.filter((e) => e.level.both >= 1 && e.tips.length);
    if (!items.length) {
      t += '<p class="muted">Bu seviyede özellikle zor bir yer yok. Sağ el, sol el, iki el sırasıyla çalışman yeterli.</p>';
    } else {
      t += '<p class="muted small">Kırmızı = zor, sarı = biraz zor. “Çalış”a basınca o ölçü seçilir ve tekrar tekrar çalar.</p><div class="hardlist">';
      for (const e of items.slice(0, 40)) {
        t += '<div class="harditem l' + e.level.both + '"><div class="hh"><b>Ölçü ' + esc(e.m.number) + '</b><span class="lvl l' + e.level.both + '">' + (e.level.both === 2 ? 'Zor' : 'Biraz zor') + '</span>' +
          '<button class="ghost small" type="button" data-m="' + e.m.index + '">Çalış →</button></div><ul class="small">' +
          e.tips.map((x) => '<li>' + esc(x.text) + '</li>').join('') + '</ul></div>';
      }
      t += '</div>';
    }
    $('hardTips').innerHTML = t;
    for (const b of $('hardTips').querySelectorAll('button[data-m]')) {
      b.onclick = () => {
        const mi = +b.dataset.m;
        S.selection = [mi, mi];
        resumeBeat = score.measures[mi].start;
        switchTab('score');
        stopAll();
        draw();
        const L = renderer.layout[mi];
        if (L) renderer.rows[L.row].svg.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    }
  }

  /* ---------- sekmeler ---------- */
  function switchTab(name) {
    for (const b of document.querySelectorAll('.tab')) b.classList.toggle('active', b.dataset.tab === name);
    for (const p of ['score', 'plan', 'tips']) $('tab-' + p).classList.toggle('hidden', p !== name);
    if (name !== 'score' && (player.playing || wait)) pause();
  }

  /* ---------- olaylar ---------- */
  let addOnly = false;
  $('file').addEventListener('change', (e) => {
    const fs = [...e.target.files];
    e.target.value = '';
    const only = addOnly;
    addOnly = false;
    if (fs.length) handleFiles(fs, only);
  });
  $('btnAddMine').onclick = () => { addOnly = true; $('file').click(); };
  window.addEventListener('focus', () => setTimeout(() => { addOnly = false; }, 1500));
  const drop = $('drop');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files); });
  const songList = $('songList');
  NO.SONGS.forEach((song, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'song';
    const lv = song.level.startsWith('Çok') ? 'l0' : song.level === 'Orta' ? 'l2' : 'l1';
    b.innerHTML = '<span class="snum">' + (i + 1) + '</span><span class="sbody"><span class="stitle"></span><span class="slevel ' + lv + '"></span><span class="sdesc small"></span></span>';
    b.querySelector('.stitle').textContent = song.title;
    b.querySelector('.slevel').textContent = song.level;
    b.querySelector('.sdesc').textContent = song.desc;
    b.onclick = () => openScore(song.make());
    songList.appendChild(b);
  });
  renderMyList();
  if (store.get('kn-last', null)) $('btnLast').classList.remove('hidden');
  $('btnLast').onclick = loadLast;
  $('btnNew').onclick = () => {
    stopAll();
    $('app').classList.add('hidden');
    $('keyboardDock').classList.add('hidden');
    $('welcome').classList.remove('hidden');
    $('btnNew').classList.add('hidden');
    document.body.classList.remove('has-dock');
    if (document.body.classList.contains('focus')) setFocus(false);
    if (store.get('kn-last', null)) $('btnLast').classList.remove('hidden');
    renderMyList();
  };

  for (const b of document.querySelectorAll('.tab')) b.onclick = () => switchTab(b.dataset.tab);

  $('segLevel').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === S.level) return;
    S.level = b.dataset.v;
    savePrefs();
    recompute();
    toast(NO.LEVELS[S.level].label + ': ' + NO.LEVELS[S.level].desc);
  });
  $('segHand').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    S.hand = b.dataset.v;
    savePrefs();
    stopAll();
    draw();
  });
  $('tempo').addEventListener('input', (e) => {
    S.tempoPct = +e.target.value;
    savePrefs();
    syncControls();
    if (player.playing) { resumeBeat = lastBeat; player.stop(); startPlayback(); }
  });
  $('btnPlay').onclick = togglePlay;
  $('btnPlay2').onclick = togglePlay;
  $('btnRestart2').onclick = restart;

  /* ---------- klavye çubuğu yüksekliği, klavyeyi gizle, tam ekran ---------- */
  const dock = $('keyboardDock');
  const fitDock = () => document.documentElement.style.setProperty('--dock-h', dock.offsetHeight + 16 + 'px');
  if (window.ResizeObserver) new ResizeObserver(fitDock).observe(dock);
  window.addEventListener('resize', fitDock);

  function setKb(show) {
    S.kb = show;
    savePrefs();
    dock.classList.toggle('kb-hidden', !show);
    $('btnKb').textContent = show ? 'Klavyeyi gizle' : 'Klavyeyi göster';
    fitDock();
  }
  setKb(S.kb !== false);
  $('btnKb').onclick = () => setKb(!S.kb);

  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function setFocus(on) {
    document.body.classList.toggle('focus', on);
    $('btnFull').textContent = on ? '✕ Tam ekrandan çık' : '⛶ Tam ekran';
    const root = document.documentElement;
    try {
      if (on && !fsEl()) {
        const req = root.requestFullscreen || root.webkitRequestFullscreen;
        if (req) { const r = req.call(root); if (r && r.catch) r.catch(() => {}); }
      } else if (!on && fsEl()) {
        const ex = document.exitFullscreen || document.webkitExitFullscreen;
        if (ex) { const r = ex.call(document); if (r && r.catch) r.catch(() => {}); }
      }
    } catch (e) { /* tarayıcı tam ekranı desteklemiyorsa sadece arayüz sadeleşir */ }
    fitDock();
    if (score && !$('app').classList.contains('hidden')) draw();
    window.scrollTo({ top: on ? $('score').getBoundingClientRect().top + window.scrollY - 8 : 0 });
  }
  $('btnFull').onclick = () => setFocus(!document.body.classList.contains('focus'));
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => {
    if (!fsEl() && document.body.classList.contains('focus')) setFocus(false);
  }));
  $('btnRestart').onclick = restart;
  $('btnMidi').onclick = connectMidi;
  $('btnMic').onclick = toggleMic;
  $('btnMicTop').onclick = toggleMic;
  $('micStrict').value = S.micStrict;
  $('micStrict').onchange = (e) => { S.micStrict = e.target.value; savePrefs(); mic.setStrict(S.micStrict); };

  const toggles = { optWait: 'wait', optOther: 'other', optMetro: 'metro', optNames: 'names', optFingers: 'fingers' };
  for (const id in toggles) {
    $(id).addEventListener('change', (e) => {
      S[toggles[id]] = e.target.checked;
      savePrefs();
      if (id === 'optNames' || id === 'optFingers') { stopAll(); draw(); }
      else if (player.playing || wait) { pause(); syncControls(); }
      else syncControls();
    });
  }
  $('optUnroll').addEventListener('change', (e) => {
    S.unroll = e.target.checked;
    savePrefs();
    score = pickView();
    S.selection = null;
    resumeBeat = 0;
    recompute();
    toast(S.unroll ? 'Tekrarlar açıldı: nota çalma sırasıyla gösteriliyor.' : 'Nota yazıldığı gibi gösteriliyor (tekrarsız çalar).');
  });
  $('optKb').addEventListener('change', (e) => {
    S.kbSize = e.target.value;
    savePrefs();
    recompute();
  });
  $('optNameStyle').addEventListener('change', (e) => {
    S.nameStyle = e.target.value;
    savePrefs();
    recompute();
  });

  let rw = window.innerWidth;
  window.addEventListener('resize', () => {
    clearTimeout(window.__rz);
    window.__rz = setTimeout(() => {
      if (!score || Math.abs(window.innerWidth - rw) < 20) return;
      rw = window.innerWidth;
      if (!$('app').classList.contains('hidden')) draw();
    }, 200);
  });

  NO.app = { openScore, audio, mic, state: S, get wait() { return wait; }, get notes() { return notes; }, get analysis() { return analysis; } };
})(window.NO = window.NO || {});
