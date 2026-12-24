/* Kolay Nota: ekranlar ve akış */
(function (NO) {
  'use strict';

  const VERSION = '24';
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };

  // yeni sürüm yayınlandıysa sayfayı bir kez tazele
  if (/^https?:$/.test(location.protocol) && !/claude/.test(location.host)) {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j || !j.v || j.v === VERSION || cur !== 'home') return;
      try { if (sessionStorage.getItem('kn-upd') === j.v) return; sessionStorage.setItem('kn-upd', j.v); } catch (e) { return; }
      location.replace(location.pathname + '?v=' + j.v);
    }).catch(() => {});
  }

  // internet yokken de açılsın
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/claude/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => {});

  /* ---------- ayarlar ---------- */
  const DEF = { names: 'solfege', oct: 'on', fingers: 'on', hint: 'on', strict: 'normal', size: '88', color: 'dark' };
  const OK = { names: ['solfege', 'letter', 'off'], oct: ['on', 'all', 'off'], fingers: ['on', 'off'], hint: ['on', 'stuck', 'off'], strict: ['easy', 'normal', 'strict'], size: ['88', '76', '61'], color: ['dark', 'warm', 'light'] };
  const S = Object.assign({}, DEF, store.get('kn2-set', {}));
  for (const k in DEF) if (!OK[k].includes(S[k])) S[k] = DEF[k];
  const style = () => (S.names === 'letter' ? 'letter' : 'solfege');
  // Do'lar numarayla söylenir (Do 4 = Orta Do); full: her nota numarayla
  const nm = (m, full) => NO.midiName(m, style(), L.score ? L.score.fifths : 0) + (full || (S.oct !== 'off' && m % 12 === 0) ? ' ' + NO.Hands.doNo(m) : '');
  const HAND = { R: 'Sağ el', L: 'Sol el', both: 'İki el' };

  const cap = (t) => t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);

  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 3200); }

  /* ---------- durum ---------- */
  const L = { score: null, notes: [], step: null, lesson: null, mode: 'wait', beat: 0, marks: new Map() };
  let base = null, songKey = '', level = 'easy', plan = null, info = null, cur = 'home';

  const audio = new NO.Audio(), player = new NO.Player(audio), stage = new NO.Stage($('stage'));
  const keys = new NO.Keys($('keys'), $('strip'), { down: (m) => { audio.note(m, audio.now(), 0.8); press(m); } });
  const calib = new NO.Calib({
    noise() { cSay('3 saniye sessiz ol', 'Odanın sesini dinliyorum. Hiçbir tuşa basma.', ''); },
    step(i, n, m) {
      const mk = new Map([[m, { hand: 'R', finger: '●', plays: true }]]);
      cSay((i + 1) + '/' + n + ' · ' + (m === 60 ? 'Orta Do' : nm(m, true)) + ' tuşuna bas', m === 60 ? NO.Hands.middleCHelp(+S.size) : cap(NO.Hands.whereFromMiddleC(m, style())) + '. Normal güçte bas ve bir saniye basılı tut.', NO.Hands.miniKeyboard(mk, { nameStyle: style() }));
      $('cSkip').hidden = false;
    },
    heard(m, how, d) {
      const t = $('cH'); t.style.color = how === 'ok' ? 'var(--ok)' : 'var(--bad)';
      t.textContent = how === 'slow' ? 'Bu tuşu duyamadım. Biraz daha güçlü bas. Bastığın halde olmuyorsa klavyenin sesini aç, “Octave” ve “Transpose” ayarını sıfırla.' : how === 'ok' ? '✓ ' + nm(m) + ' duydum' : how === 'shift' ? 'Hep ' + nm(m) + ' duyuyorum. Doğru tuşa bastıysan klavyende “Transpose” ya da “Octave” açık olabilir; sıfırla.' : nm(m) + ' duydum, istediğim bu değil. Bir daha dene.';
    },
    done(p) {
      $('cSkip').hidden = true; $('cGo').hidden = false; $('cGo').textContent = 'Baştan yap';
      if (p) {
        store.set('kn2-cal', p); mic.apply(p);
        cSay('Tamam, klavyeni tanıdım', p.n + '/6 tuşu duydum.' + (p.noisy ? ' Oda biraz gürültülü ya da piyano kısık: sesini aç, tableti piyanoya yaklaştır.' : ' Tableti hep bu yerde tut.'), '');
      } else cSay('Yeterince duyamadım', 'Piyanonun sesini aç, tableti hoparlörüne yaklaştır (30–50 cm) ve bir daha dene. Kulaklık takılıysa çıkar.', '');
      home();
    },
  });

  /* ---------- mikrofon ---------- */
  const beatNow = () => player.currentBeat() ?? L.beat;
  let hitBeat = 0;
  const mic = new NO.Mic(audio, {
    getExpected(age) {
      if (cur === 'calib') return calib.expected();
      const l = L.lesson; if (!l || L.halt || L.mode === 'demo' || !$('sheet').hidden || !$('settings').hidden) return null;
      if (L.mode === 'tempo') { hitBeat = beatNow() - age / l.spb; return l.expected(hitBeat); }
      return l.expected();
    },
    onHit(m, i) {
      if (cur === 'calib') return calib.hit(m, i);
      if (L.lesson) { L.src = 'mic'; L.lesson.hit(m, L.mode === 'tempo' ? hitBeat : undefined, i.key); }
    },
    onWrong(m) {
      if (cur === 'calib') return calib.wrong(m);
      if (L.lesson && $('sheet').hidden && L.mode !== 'demo') { L.src = 'mic'; L.lesson.wrong(m, L.mode === 'tempo' ? hitBeat : undefined); }
    },
    onSkip(n) { if (L.lesson && L.mode === 'wait') { L.src = 'mic'; L.lesson.skip(n); } },
    onHear() {},
    onLost() { mic.stop(); earUI(); if (cur === 'lesson') say('Mikrofon kapandı. Sarı düğmeye dokun.', 'bad'); },
  });
  mic.setStrict(S.strict); mic.apply(store.get('kn2-cal', null));

  let opening = null;
  function openMic() {
    if (mic.on) { audio.ensure(); return Promise.resolve(true); }
    if (opening) return opening;
    opening = mic.start().then((r) => r !== false).catch((e) => {
      const no = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      toast(no ? 'Mikrofona izin yok. Adres çubuğundaki kilit simgesinden mikrofona izin ver, sayfayı yenile.' : e && e.message === 'unsupported' ? 'Bu sayfada mikrofon açılamıyor. Uygulamayı kendi adresinden, Chrome ya da Safari ile aç.' : 'Mikrofon açılamadı. Başka bir uygulama kullanıyor olabilir.');
      return false;
    }).then((ok) => { opening = null; earUI(); return ok; });
    return opening;
  }

  /* ---------- USB MIDI ---------- */
  let midi = null, midiN = 0;
  async function openMidi(quiet) {
    if (!navigator.requestMIDIAccess) { if (!quiet) toast('Bu tarayıcı kabloyla bağlantıyı desteklemiyor. Android tablette Chrome kullan; iPad’de mikrofonla devam et.'); return; }
    try {
      midi = midi || await navigator.requestMIDIAccess();
      const bind = () => {
        const was = midiN; midiN = 0;
        midi.inputs.forEach((p) => {
          if (p.state === 'disconnected') return;
          midiN++;
          p.onmidimessage = (e) => {
            const [st, m, v] = e.data, t = st & 0xf0;
            if (t === 0x90 && v > 0) { keys.down(m, true); press(m); } else if (t === 0x80 || t === 0x90) keys.down(m, false);
          };
        });
        if (midiN && !was) { mic.stop(); toast('Klavye kabloyla bağlandı. Artık her tuş kesin duyulur.'); }
        earUI(); connUI();
      };
      midi.onstatechange = bind; bind();
      if (!midiN && !quiet) toast('Klavye bulunamadı. USB kabloyu tablete tak (gerekirse OTG çevirici), klavyeyi aç, tekrar dene.');
    } catch (e) { if (!quiet) toast('Kabloyla bağlantıya izin verilmedi.'); }
  }
  if (navigator.permissions && navigator.requestMIDIAccess) navigator.permissions.query({ name: 'midi' }).then((p) => { if (p.state === 'granted') openMidi(true); }).catch(() => {});

  function connUI() {
    const c = store.get('kn2-cal', null), b = $('btnConn');
    b.textContent = midiN ? 'Kablo bağlı' : c ? 'Klavyen tanındı' : 'Klavyemi tanıt';
    b.classList.toggle('on', !!(midiN || c));
    $('needCal').hidden = !!(midiN || c);
    $('midiInfo').textContent = midiN ? 'Bağlı' : 'En kesin yol: mikrofona gerek kalmaz (Android, Chrome)';
    $('calInfo').textContent = c ? new Date(c.at).toLocaleDateString('tr') + ' tarihinde tanındı' : 'Daha tanıtılmadı';
  }

  function earUI() {
    const e = $('ear'), on = mic.on || midiN > 0;
    e.classList.toggle('off', !on);
    $('earT').textContent = midiN ? 'Kablo' : mic.on ? 'Dinliyorum' : 'Mikrofonu aç';
  }

  /* ---------- ekran geçişleri (tabletin geri tuşu da çalışır) ---------- */
  function show(name, back) {
    if (name === cur) return;
    if (cur === 'lesson') stopRun();
    cur = name;
    for (const p of ['home', 'song', 'lesson']) $(p).hidden = p !== name;
    if (name !== 'lesson') { mic.stop(); awake(false); $('sheet').hidden = true; }
    if (!back) try { history.pushState({ p: name }, ''); } catch (e) { /* gömülü sayfa */ }
    window.scrollTo(0, 0);
  }
  try { history.replaceState({ p: 'home' }, ''); } catch (e) { /* gömülü sayfa */ }
  function goBack() {
    if (cur === 'lesson' && !(L.step && L.step.quiz)) { show('song', true); songUI(); } else { show('home', true); home(); }
  }
  // ekrandaki geri düğmesi ile tabletin geri tuşu aynı yolu izlesin
  function back() { let s = null; try { s = history.state; } catch (e) { /* gömülü sayfa */ } if (s && s.p === cur && cur !== 'home') history.back(); else goBack(); }
  window.addEventListener('popstate', () => {
    const stay = () => { if (cur !== 'home') try { history.pushState({ p: cur }, ''); } catch (e) { /* yok */ } };
    if (cur === 'calib') { closeCal(); return stay(); }
    if (!$('settings').hidden) { $('settings').hidden = true; resume(); return stay(); }
    if (cur === 'home') $('sheet').hidden = true;
    if (cur !== 'home') goBack();
  });
  // ana sayfada açılan pencere: geri tuşu uygulamadan çıkmasın, pencereyi kapatsın
  function over() { if (cur === 'home') try { if (!history.state || history.state.p !== 'over') history.pushState({ p: 'over' }, ''); } catch (e) { /* yok */ } }
  function unOver() { if (cur === 'home') try { if (history.state && history.state.p === 'over') history.replaceState({ p: 'home' }, ''); } catch (e) { /* yok */ } }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-back],[data-open],[data-close]'); if (!t) return;
    if (t.dataset.back != null) back();
    if (t.dataset.open === 'settings') { over(); stopRun(); setUI(); connUI(); $('settings').hidden = false; }
    if (t.dataset.open === 'calib') openCal();
    if (t.dataset.close != null) { if (t.closest('#calib')) closeCal(); else { $('settings').hidden = true; resume(); } unOver(); }
  });

  /* ---------- klavye tanıtma ---------- */
  let calFrom = 'home';
  function cSay(t, p, k) { $('cT').textContent = t; $('cP').textContent = p; $('cK').innerHTML = k; }
  /* pencere kapanınca derse kaldığı yerden dön; duran çalma/tempo ise baştan başlar */
  function resume() { if (cur !== 'lesson' || !$('sheet').hidden) return; L.last = performance.now(); if (L.halt) run(L.want === 'demo' ? 'wait' : L.want || 'wait'); else frame(); }
  function openCal() {
    over();
    calFrom = cur === 'calib' ? calFrom : cur; stopRun(); $('settings').hidden = true; $('calib').hidden = false; cur = 'calib';
    cSay('Klavyemi tanıt', 'Tableti piyanonun hoparlörüne 30–50 cm uzağa koy. Piyano sesi (Grand Piano) seçili olsun, sesi yarının biraz üstüne aç. Televizyonu ve müziği kapat.', '');
    $('cH').textContent = ''; $('cSkip').hidden = true; $('cGo').hidden = false; $('cGo').textContent = 'Başla';
  }
  function closeCal() {
    calib.stop(); $('calib').hidden = true; cur = calFrom; mic.apply(store.get('kn2-cal', null)); connUI();
    if (cur !== 'lesson') mic.stop(); else resume();
  }
  $('cGo').onclick = async () => {
    if (!(await openMic()) || cur !== 'calib') return;
    mic.apply({ minPiano: 1, minLevel: 0, tune: 1 }); mic.fol.strict = 'normal';
    calib.tune = () => mic.fol.ear.tune;
    $('cGo').hidden = true; $('cH').textContent = ''; calib.start(performance.now()); frame();
  };
  $('cSkip').onclick = () => calib.skip();

  /* ---------- ayar penceresi ---------- */
  function setUI() { document.querySelectorAll('[data-set]').forEach((g) => [...g.children].forEach((b) => b.setAttribute('aria-pressed', S[g.dataset.set] === b.dataset.v))); }
  document.querySelectorAll('[data-set]').forEach((g) => g.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    S[g.dataset.set] = b.dataset.v; store.set('kn2-set', S); setUI(); mic.setStrict(S.strict); applyLook();
  }));
  $('btnMidi').onclick = () => openMidi();
  $('btnConn').onclick = () => { if (midiN) toast('Klavye kabloyla bağlı.'); else openCal(); };
  function applyLook() {
    document.documentElement.dataset.theme = S.color; NO.stageTheme(S.color);
    const q = !!(L.step && L.step.quiz);
    NO.Hands.firstDo = S.size === '88' ? 1 : 2;
    stage.opts = { names: S.names !== 'off' && !q, fingers: S.fingers === 'on' && !q, style: style(), oct: S.oct };
    keys.oct = S.oct !== 'off';
    keys.style = style(); keys.size = { 88: [21, 108], 76: [28, 103], 61: [36, 96] }[S.size]; keys.lo = null;
    if (cur === 'lesson' && L.lesson) { stage.resize(true); showKeys(); L.dirty = true; }
  }

  /* ---------- şarkı kitaplığı ---------- */
  const prog = () => store.get('kn2-prog', {});
  const starsOf = (key, lv) => (prog()[key] || {})[lv] || {};
  const starTxt = (n) => '<span class="stars" aria-label="' + (n || 0) + ' yıldız">' + '<i>★</i>'.repeat(n || 0) + '★'.repeat(3 - (n || 0)) + '</span>';
  const clean = (t) => { const x = String(t || '').replace(/\.(mid|midi|kar|mxl|xml|musicxml)$/i, '').replace(/_+/g, ' ').replace(/\s+\d{8,}$/, '').replace(/\s+/g, ' ').trim(); return x ? x[0].toUpperCase() + x.slice(1) : 'Şarkım'; };
  const lib = () => store.get('kn-lib', []).filter((x) => x && x.data).sort((a, b) => (a.score || 0) - (b.score || 0));
  const unB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const toB64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const keyOf = (sc) => sc.title + '|' + sc.notes.length;

  function doneShare(key) {
    const p = prog()[key]; if (!p) return 0;
    let best = 0; for (const lv in p) { const t = (p._n || {})[lv]; if (t) best = Math.max(best, Object.values(p[lv]).filter((s) => s > 0).length / t); }
    return Math.min(1, best);
  }

  function card(title, sub, key, onOpen, onDel) {
    const d = document.createElement('div'); d.className = 'item';
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<b>${esc(title)}</b><span>${esc(sub)}</span><div class="meter"><i style="width:${Math.round(doneShare(key) * 100)}%"></i></div>`;
    b.onclick = onOpen; d.append(b);
    if (onDel) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'del'; x.textContent = '✕'; x.setAttribute('aria-label', title + ' şarkısını sil');
      x.onclick = () => { if (x.classList.contains('sure')) return onDel(); x.classList.add('sure'); x.textContent = 'Silinsin mi?'; setTimeout(() => { x.classList.remove('sure'); x.textContent = '✕'; }, 3000); };
      d.append(x);
    }
    return d;
  }

  const wrap = (s) => ({ s, key: keyOf(s.make()) });
  const songs = NO.SONGS.map(wrap), warm = NO.WARM.map(wrap), starters = warm.concat(songs);
  function home() {
    $('warm').replaceChildren(...warm.map(({ s, key }) => card(s.title, s.desc, key, () => openScore(s.make(), { type: 'starter', id: s.id }))), quizCard());
    $('today').textContent = dayText();
    $('songs').replaceChildren(...songs.map(({ s, key }, i) => card(i + 1 + '. ' + s.title, s.level + '. ' + s.desc, key, () => openScore(s.make(), { type: 'starter', id: s.id }))));
    const mine = lib();
    $('mine').replaceChildren(...mine.map((it) => card(clean(it.title), 'Orijinali: ' + (it.overall || '?') + ' · ' + (it.measures || '?') + ' ölçü', clean(it.title) + '|' + it.notes, () => openLib(it), () => { store.set('kn-lib', store.get('kn-lib', []).filter((x) => x.id !== it.id)); home(); })));
    if (!mine.length) $('mine').innerHTML = '<p class="mut">Henüz şarkı eklemedin.</p>';
    const r = store.get('kn2-last', null), box = $('resume');
    const src = r && r.src && (r.src.type === 'starter' ? starters.some((x) => x.s.id === r.src.id) : mine.some((x) => x.id === r.src.id));
    box.hidden = !src;
    if (src) {
      box.innerHTML = `<div><p>Kaldığın yer</p><h2>${esc(r.title)}</h2><p>${esc(r.next)}</p></div><button class="btn" type="button">Devam et</button>`;
      box.querySelector('button').onclick = async () => {
        level = r.level;
        if (r.src.type === 'starter') openScore(starters.find((x) => x.s.id === r.src.id).s.make(), r.src, r.level); else await openLib(mine.find((x) => x.id === r.src.id), r.level);
        if (cur === 'song') openStep(nextStep());
      };
    }
    connUI();
  }

  /* ---------- günlük çalışma ---------- */
  const dayKey = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  function dayAdd(sec) {
    const now = new Date(), k = dayKey(now), y = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)), v = store.get('kn2-day', { d: '', s: 0, run: 0 });
    if (v.d !== k) { v.run = v.d === y ? v.run + 1 : 1; v.d = k; v.s = 0; }
    v.s += sec; store.set('kn2-day', v);
  }
  function dayText() {
    const v = store.get('kn2-day', null); if (!v) return '';
    const now = new Date(), t = v.d === dayKey(now), y = v.d === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    const min = Math.max(1, Math.round(v.s / 60));
    return t ? 'Bugün ' + min + ' dakika çaldın' + (v.run > 1 ? ' · ' + v.run + ' gün üst üste' : '') : y ? v.run + ' gündür çalışıyorsun, bugün de çal' : '';
  }

  /* ---------- nota bul ---------- */
  function quizCard() {
    const d = card('Nota bul', 'Notanın adı ve tuşu gizli: oku, doğru tuşu bul. 12 soru. Nota okumayı en hızlı bu öğretir.', 'quiz', () => {
      over(); sheet('<h2>Nota bul</h2><p>Sarı çizgideki notayı oku ve tuşuna bas. Yanlış basarsan ya da takılırsan doğru tuşu gösteririm.</p><div class="row end"><button class="btn line" data-a="x">Vazgeç</button><button class="btn line" data-a="both">Karışık</button><button class="btn line" data-a="L">Sol el (Fa anahtarı)</button><button class="btn" data-a="R">Sağ el (Sol anahtarı)</button></div>', (k) => { unOver(); if (k !== 'x') startQuiz(k); });
    });
    d.querySelector('.meter').remove(); return d;
  }
  function startQuiz(kind) {
    base = NO.quiz(kind); base.src = null; songKey = ''; prepare('original');
    const st = { id: null, quiz: kind, title: 'Nota bul', sec: -2, hand: kind, from: 0, to: base.endBeat, mode: 'wait', pct: 100 };
    plan = { sections: [], steps: [st], whole: [] };
    openStep(st, true); begin('wait');
  }

  function fail(t) { $('err').textContent = t; $('err').hidden = !t; }
  async function parse(file) {
    const { score } = await NO.loadFile(file);
    if (!score.notes.length) throw new Error('Dosyada çalınacak nota bulunamadı.');
    score.title = clean(score.title || file.name);
    return score;
  }
  async function openLib(it, lv) {
    fail('');
    try { const sc = await parse(new File([unB64(it.data)], it.name)); sc.title = clean(it.title); openScore(sc, { type: 'lib', id: it.id }, lv); } catch (e) { fail('Bu şarkı açılamadı: ' + (e.message || '')); }
  }
  $('btnAdd').onclick = () => $('file').click();
  $('file').onchange = async (e) => {
    const files = [...e.target.files]; e.target.value = ''; fail('');
    let added = 0; const bad = [];
    for (const f of files) {
      try {
        const buf = new Uint8Array(await f.arrayBuffer());
        if (buf.length > 2e6) throw new Error('Dosya çok büyük.');
        const sc = await parse(new File([buf], f.name)), all = store.get('kn-lib', []), id = f.name + ':' + buf.length;
        if (all.some((x) => x.id === id)) { bad.push(sc.title + ': zaten listede.'); continue; }
        const lvl = (l) => { const ns = NO.simplify(sc, l); NO.assignFingers(ns); return NO.analyze(sc, ns, 'solfege'); };
        const o = lvl('original'), z = lvl('easy');
        all.push({ id, name: f.name, title: sc.title, data: toB64(buf), added: Date.now(), score: o.avg + z.avg * 0.5 + Math.min(2, sc.notes.length / 1000), overall: o.overall, easyOverall: z.overall, notes: sc.notes.length, measures: sc.measures.length });
        if (!store.set('kn-lib', all)) throw new Error('Tabletin bu sayfaya ayırdığı yer doldu. Listeden bir şarkı silip tekrar dene.');
        added++;
      } catch (x) { bad.push(f.name + ': ' + (x.message || 'açılamadı.')); }
    }
    home(); fail(bad.join(' '));
    if (added) toast(added === 1 ? 'Şarkı eklendi.' : added + ' şarkı eklendi.');
  };

  /* ---------- şarkı ekranı ---------- */
  function openScore(sc, src, lv) {
    base = sc; base.src = src; songKey = keyOf(sc);
    const p = prog()[songKey] || {};
    level = lv || p._lv || 'easy';
    setLevel(level); show('song'); songUI();
  }
  function prepare(lv) {
    L.score = base; L.notes = NO.simplify(base, lv);
    NO.assignFingers(L.notes);
    L.pos = { R: NO.Hands.positionsOf(L.notes, 'R'), L: NO.Hands.positionsOf(L.notes, 'L') };
  }
  function setLevel(lv) {
    level = lv; prepare(lv);
    info = NO.analyze(base, L.notes, 'solfege');
    plan = NO.buildSteps(base, L.notes);
    const p = prog(); p[songKey] = p[songKey] || {}; p[songKey]._lv = lv; (p[songKey]._n = p[songKey]._n || {})[lv] = plan.steps.length; store.set('kn2-prog', p);
  }
  const nextStep = () => { const s = starsOf(songKey, level); return plan.steps.find((x) => !s[x.id]) || plan.steps[plan.steps.length - 1]; };
  const stepName = (st) => (st.title ? st.title : st.sec >= 0 ? 'Bölüm ' + (st.sec + 1) + ' · ' + HAND[st.hand] : st.mode === 'wait' ? 'Tamamı · seni beklerim' : 'Tamamı · tempoda %' + st.pct);
  function songUI() {
    $('sTitle').textContent = base.title;
    [...$('segLevel').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === level));
    $('sInfo').textContent = NO.LEVELS[level].desc + ' ' + base.measures.length + ' ölçü.';
    const done = starsOf(songKey, level), nx = nextStep(), all = plan.steps.every((s) => done[s.id]);
    $('btnGo').textContent = all ? 'Hepsi bitti! Baştan sona tekrar çal' : (Object.keys(done).length ? 'Devam et: ' : 'Başla: ') + stepName(nx);
    $('btnGo').onclick = () => openStep(nx);
    const btn = (s, t) => `<button type="button" class="st${s === nx ? ' nx' : ''}" data-s="${plan.steps.indexOf(s)}">${t}${starTxt(done[s.id])}</button>`;
    const num = (i) => base.measures[i].number;
    $('steps').innerHTML = plan.sections.map((c) => {
      let hard = null; for (let i = c.a; i <= c.b; i++) { const e = info.perMeasure[i]; if (e && e.level.both === 2 && e.tips.length && (!hard || e.score.both > hard.score.both)) hard = e; }
      return `<section class="sec"><div><h3>Bölüm ${c.k + 1}</h3><p>Ölçü ${num(c.a)}–${num(c.b)}</p></div><div class="sts">${c.steps.map((s) => btn(s, HAND[s.hand])).join('')}</div>${hard ? `<p class="tip">Zor yer (ölçü ${hard.m.number}): ${esc(hard.tips[0].text)}</p>` : ''}</section>`;
    }).join('') + `<section class="sec"><div><h3>Şarkının tamamı</h3><p>Bölümler bitince</p></div><div class="sts">${plan.whole.map((s) => btn(s, s.mode === 'wait' ? 'Seni beklerim' : 'Tempoda %' + s.pct)).join('')}</div></section>`;
    store.set('kn2-last', { src: base.src, title: base.title, level, next: stepName(nx) });
  }
  $('steps').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) openStep(plan.steps[+b.dataset.s]); };
  $('segLevel').onclick = (e) => { const b = e.target.closest('button'); if (b) { setLevel(b.dataset.v); songUI(); } };

  /* ---------- ders ---------- */
  function openStep(st, quick) {
    show('lesson'); L.step = st; L.score = base;
    L.lesson = null; L.mode = L.want = 'wait'; L.beat = st.from; L.marks = new Map();
    L.halt = true; // "başla" denip mikrofon açılana kadar basışlar sayılmaz
    $('lTitle').textContent = base.title; $('lSub').textContent = stepName(st) + (st.sec >= 0 ? ' · ölçü ' + base.measures[plan.sections[st.sec].a].number + '–' + base.measures[plan.sections[st.sec].b].number : '');
    $('speed').value = st.mode === 'tempo' ? String(st.pct) : L.pct || '60'; L.pct = st.mode === 'tempo' ? L.pct : $('speed').value;
    applyLook(); stage.set(base, L.notes, st.hand, st.from, st.to);
    L.lesson = new NO.Lesson({ mode: 'wait', groups: NO.makeGroups(L.notes, st.hand, st.from, st.to) });
    $('segMode').hidden = !!st.quiz; document.querySelector('.spd').hidden = !!st.quiz;
    $('now').textContent = '';
    showKeys(); if (!quick) intro(); earUI(); awake(true); frame();
  }
  const inStep = () => L.notes.filter((n) => (L.step.hand === 'both' || n.hand === L.step.hand) && n.start >= L.step.from - 0.01 && n.start < L.step.to - 0.01);
  function showKeys() { keys.show(inStep().map((n) => n.midi)); keys.mark(new Map()); L.markKey = ''; }

  /* ders öncesi: el nereye konur */
  function intro() {
    const st = L.step, hs = st.hand === 'both' ? ['L', 'R'] : [st.hand];
    const kb = hs.map((h) => {
      const f = inStep().find((n) => n.hand === h); if (!f) return '';
      const p = L.pos[h].find((x) => x.notes.includes(f)); if (!p) return '';
      const mk = new Map(); NO.Hands.fillHand(p.map, h).forEach((v, fg) => mk.set(v.midi, { hand: h, finger: fg, plays: v.midi === f.midi }));
      return `<div><h3>${HAND[h]}: ${f.finger}. parmak ${f.midi === 60 ? 'Orta Do' : nm(f.midi)} tuşunda. <span class="mut">${esc(f.midi === 60 ? '' : cap(NO.Hands.whereFromMiddleC(f.midi, style())))}</span></h3>${NO.Hands.miniKeyboard(mk, { nameStyle: style() })}</div>`;
    }).join('');
    sheet(`<h2>${esc(stepName(st))}</h2><p>${st.mode === 'tempo' ? 'Önce bir ölçü sayacağım, sonra nota akacak. Çizgiye gelen notayı çal.' : 'Sen doğru tuşa basana kadar beklerim.'} Parmaklar: başparmak 1, serçe 5.</p><div class="hands">${kb}</div><div class="row end"><button class="btn line" data-a="demo">Önce dinle</button><button class="btn" data-a="go">Elim hazır, başla</button></div>`, (a) => begin(a === 'demo' ? 'demo' : st.mode));
  }
  function sheet(html, act) {
    $('sheetIn').innerHTML = html; $('sheet').hidden = false;
    $('sheetIn').onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) { $('sheet').hidden = true; act(b.dataset.a); } };
    const f = $('sheetIn').querySelector('.row .btn:last-child'); if (f) f.focus({ preventScroll: true });
  }

  async function begin(mode) {
    audio.ensure(); const st = L.step; L.want = mode;
    if (mode !== 'demo' && !midiN) { say('Mikrofon açılıyor…'); await openMic(); }
    if (cur !== 'lesson' || L.step !== st) return;
    run(mode);
    if (!$('settings').hidden) stopRun(); // bu arada ayarlar açıldıysa çalma onu beklesin
  }

  function stopRun() { player.stop(); $('count').hidden = true; if (L.mode !== 'wait' && L.lesson) L.halt = true; }

  function run(mode) {
    player.stop(); $('count').hidden = true;
    const st = L.step, ms = base.measures; if (!st) return;
    L.mode = L.want = mode; L.halt = false; L.aim = null; L.marks = new Map(); L.last = performance.now(); L.dirty = true; L.help = false; L.src = '';
    [...$('segMode').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === mode));
    $('btnPass').hidden = mode !== 'wait';
    const pct = +$('speed').value, spb = 60 / (base.tempo * pct / 100);
    say('');
    if (mode === 'demo') {
      L.lesson = null; L.beat = st.from;
      player.play({ events: inStep().map((n) => ({ midi: n.midi, start: n.start, dur: n.dur, vel: n.hand === 'L' && st.hand === 'both' ? 0.7 : 1 })), ticks: [], from: st.from, end: st.to, spb, onEnd: () => { if (cur === 'lesson' && L.mode === 'demo') { toast('Şimdi sıra sende'); begin(st.mode); } } });
    } else {
      L.lesson = new NO.Lesson({ mode, spb, groups: NO.makeGroups(L.notes, st.hand, st.from, st.to), cb: { onHit, onWrong, onAdvance, onDone } });
      if (mode === 'tempo') {
        const m = ms[NO.measureIndexAt(base, st.from)], full = Math.max(...ms.slice(0, 3).map((x) => x.length)), u = 4 / m.beatType >= 1 ? 4 / m.beatType : full >= 1.5 && m.beats % 3 === 0 ? 1.5 : 0.5;
        const n = Math.max(2, Math.round(full / u)), from = st.from - n * u - (m.length < full ? m.length % u : 0), ticks = [];
        for (let i = 0; i < n; i++) ticks.push({ beat: st.from - (n - i) * u, accent: i === 0 });
        // mikrofon dinlerken metronom sesi karışmasın: sadece baştaki sayma duyulur, sonrası ekranda atar
        if (midiN) for (let i = 0; ; i++) { const b = st.from + i * u; if (b >= st.to - 0.01) break; ticks.push({ beat: b, accent: i % n === 0 }); }
        L.unit = u; L.beat = from;
        player.play({ events: [], ticks, metronome: true, from, end: st.to + 4 / spb, spb });
      } else L.beat = L.lesson.cur ? L.lesson.cur.start : st.from;
    }
    prompt(); frame();
  }

  function say(t, cls) { const h = $('heard'); h.textContent = t; h.className = cls || ''; }

  /* Şimdi çalınacak nota. Tempoda zaman beklemez: kaçan notada takılı kalma, akışla birlikte sıradakini göster */
  function target(l) { return (L.mode === 'tempo' && !l.done && L.aim) || l.cur || null; }
  function aim(l, beat) { for (let i = l.idx; i < l.groups.length; i++) { const g = l.groups[i]; if (!g.state && (g.start - beat) * l.spb > -0.15) return g; } return null; }

  function prompt() {
    const l = L.lesson, g = l && target(l), hint = $('now');
    $('lProg').style.width = (l ? (l.idx / Math.max(1, l.groups.length)) * 100 : 0) + '%';
    if (!g) { hint.textContent = L.mode === 'demo' ? 'Dinle ve notayı gözünle takip et' : ''; return; }
    if (L.step.quiz && !L.help) { hint.textContent = 'Bu hangi nota? Oku ve tuşuna bas'; return; }
    const parts = [];
    for (const h of ['L', 'R']) {
      const ns = g.notes.filter((n) => n.hand === h); if (!ns.length) continue;
      const f = ns.map((n) => n.finger).filter(Boolean), one = ns.length === 1 ? ns[0] : null;
      const tip = one && one.cross === 'under' ? 'Başparmağını alttan geçir' : one && one.cross === 'over' ? one.finger + '. parmağını başparmağın üstünden geçir' : (ns.some((n) => n.shift) && l.idx > 0 ? 'Elini kaydır: ' : '') + NO.Hands.whereShort(ns[0].midi, style());
      parts.push(`<div><em class="${h}">${HAND[h]}: ${ns.map((n) => esc(NO.noteName(n, style()) + (S.oct !== 'off' && n.midi % 12 === 0 ? ' ' + n.octave : ''))).join(' + ')}</em> <small>${f.length ? (f.length > 1 ? 'parmaklar ' + f.join('-') : f[0] + '. parmak') + ' · ' : ''}${esc(tip)}</small></div>`);
    }
    hint.innerHTML = parts.join('');
  }

  /* basılacak tuşları boya */
  function markKeys(ids) {
    const map = new Map(), l = L.lesson, g = l && target(l);
    if (ids) ids.forEach((n) => map.set(n.midi, { hand: n.hand, finger: n.finger }));
    else if (g && (L.step.quiz ? L.help : S.hint === 'on' || (S.hint === 'stuck' && L.help))) for (const n of g.notes) map.set(n.midi, { hand: n.hand, finger: n.finger, ok: g.ok.has(n.midi) });
    const k = [...map].map(([m, v]) => m + v.hand + v.finger + !!v.ok).join();
    if (k !== L.markKey) { L.markKey = k; keys.mark(map); }
  }

  function press(m) {
    if (cur !== 'lesson' || !$('sheet').hidden || !$('settings').hidden || !L.lesson || L.mode === 'demo' || L.halt) return;
    L.src = 'key'; L.lesson.press(m, L.mode === 'tempo' ? beatNow() : undefined);
  }
  function onHit(m, g) {
    keys.flash(m, 'good'); g.notes.forEach((n) => { if (n.midi === m) L.marks.set(n.id, 'ok'); });
    let t = '✓ ' + nm(m);
    if (L.mode === 'tempo' && g.err != null) { const e = g.err - (L.src === 'mic' ? L.lesson.lag : 0); t += e < -0.12 ? ' · biraz erken' : e > 0.12 ? ' · biraz geç' : ' · tam zamanında'; }
    say(t, 'ok'); L.last = performance.now(); L.help = false; L.dirty = true;
  }
  function onWrong(m, g) {
    const now = performance.now(); if (L.src === 'mic' && now - (L.lastWrong || 0) < 500) return;
    L.lastWrong = now; keys.flash(m, 'badk'); L.help = true;
    let t = '✗ ' + nm(m) + (L.src === 'mic' ? ' duydum' : ' bastın');
    if (g && L.mode === 'wait') { const left = g.midis.filter((x) => !g.ok.has(x)); if (left.length) { const c = left.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)); if (c !== m) t = '✗ ' + nm(m, (c - m) % 12 === 0) + (L.src === 'mic' ? ' duydum' : ' bastın') + ' → ' + nm(c, (c - m) % 12 === 0) + ' ' + (c > m ? 'sağda' : 'solda'); } }
    say(t, 'bad'); L.dirty = true; if (L.step.quiz) prompt();
  }
  function onAdvance(g, how) {
    if (how !== 'skip') { dayAdd(Math.min(10, (performance.now() - (L.adv || performance.now())) / 1000)); L.adv = performance.now(); } // sadece gerçekten çalınan süre
    if (how === 'skip') { g.notes.forEach((n) => { if (L.marks.get(n.id) !== 'ok') L.marks.set(n.id, 'bad'); }); } else g.notes.forEach((n) => L.marks.set(n.id, 'ok'));
    L.last = performance.now(); L.help = false; L.dirty = true; prompt();
  }
  function onDone(r) {
    const st = L.step; player.stop(); L.halt = true;
    if (st.id && (L.mode === st.mode || st.mode === 'wait')) {
      const p = prog(), a = ((p[songKey] = p[songKey] || {})[level] = p[songKey][level] || {});
      // istenen hızdan yavaş çalınırsa adım bitmiş sayılmaz
      if (st.mode === 'wait' || +$('speed').value >= st.pct) { a[st.id] = Math.max(a[st.id] || 0, r.stars); if (!a[st.id]) delete a[st.id]; store.set('kn2-prog', p); }
    }
    const nx = st.id ? plan.steps[plan.steps.indexOf(st) + 1] : null, spot = hardSpot(st);
    if (st.id) store.set('kn2-last', { src: base.src, title: base.title, level, next: stepName(nextStep()) });
    $('lProg').style.width = '100%';
    const t = r.stars === 3 ? 'Harika çaldın!' : r.stars === 2 ? 'Güzel oldu' : r.stars === 1 ? 'Bitirdin' : 'Bir daha deneyelim';
    const line = L.mode === 'tempo' ? `${r.total} notadan ${r.hit} tanesi zamanında.` : `${r.total} notadan ${r.clean} tanesi ilk seferde doğru.`;
    setTimeout(() => {
      if (cur !== 'lesson' || L.step !== st || !L.halt) return;
      sheet(`<p class="big3">${starTxt(r.stars)}</p><h2 style="text-align:center">${t}</h2><p style="text-align:center">${line}</p><div class="row end"><button class="btn line" data-a="list">${st.quiz ? 'Ana sayfa' : 'Bölümler'}</button>${spot ? '<button class="btn line" data-a="spot">Zorlandığın yeri çalış</button>' : ''}${st.back ? '<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="ret">Bölüme dön</button>' : r.stars && nx ? `<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="next">Sıradaki: ${esc(stepName(nx))}</button>` : '<button class="btn" data-a="again">Tekrar çal</button>'}</div>`, (a) => { if (a === 'next') openStep(nx); else if (a === 'again') { if (st.quiz) startQuiz(st.quiz); else begin(L.mode); } else if (a === 'spot') openStep(spot); else if (a === 'ret') openStep(st.back); else back(); });
      $('sheetIn').querySelector('.stars').style.fontSize = '52px';
    }, 650);
  }

  /* en çok hata yapılan ölçü ve bir sonraki: küçük bir çalışma parçası */
  function hardSpot(st) {
    if (st.quiz || st.back || !L.lesson) return null;
    const cnt = new Map(), ms = base.measures;
    for (const g of L.lesson.groups) if (g.bad || g.state === 2) { const i = NO.measureIndexAt(base, g.start); cnt.set(i, (cnt.get(i) || 0) + 1); }
    if (!cnt.size) return null;
    const i = [...cnt].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0], lastI = NO.measureIndexAt(base, st.to - 0.01), j = Math.min(i + 1, lastI);
    return { id: null, back: st, title: 'Zorlandığın yer · ölçü ' + ms[i].number + (j > i ? '–' + ms[j].number : ''), sec: -2, hand: st.hand, from: ms[i].start, to: ms[j].start + ms[j].length, mode: 'wait', pct: 100 };
  }

  $('segMode').onclick = (e) => { const b = e.target.closest('button'); if (b) begin(b.dataset.v); };
  $('speed').onchange = () => { L.pct = $('speed').value; if ($('sheet').hidden && L.mode !== 'wait') run(L.mode); };
  $('btnRe').onclick = () => begin(L.mode);
  $('btnPass').onclick = () => { if (L.lesson && L.mode === 'wait' && !L.halt) L.lesson.pass(); };
  $('ear').onclick = async () => { if (midiN) return; if (mic.on) { mic.stop(); earUI(); } else if (await openMic()) say('Dinliyorum, çalabilirsin', 'ok'); };
  $('btnFull').onclick = () => {
    const d = document, el = d.documentElement, on = d.fullscreenElement || d.webkitFullscreenElement;
    const f = on ? d.exitFullscreen || d.webkitExitFullscreen : el.requestFullscreen || el.webkitRequestFullscreen;
    if (!f) return toast('Tarayıcı menüsünden “Ana ekrana ekle” de, uygulama tam ekran açılsın.');
    const r = f.call(on ? d : el); if (r && r.catch) r.catch(() => toast('Tam ekran burada açılamıyor.'));
  };

  /* ---------- kare döngüsü ---------- */
  let raf = 0;
  /* mikrofon açık görünüp ses vermiyorsa (arama geldi, başka uygulama aldı) kendiliğinden yeniden bağlan */
  function listenGuard(t) {
    const gone = t - mic.fedAt; if (gone < 1500) return;
    audio.ensure();
    if (gone < 4000 || opening || t - (L.heal || -1e9) < 10000) return;
    L.heal = t; mic.stop(); openMic().then((ok) => { if (ok && cur === 'lesson') say('Mikrofon yeniden bağlandı', 'ok'); });
  }
  function frame() { if (!raf) raf = requestAnimationFrame(loop); }
  function loop(t) {
    raf = 0;
    if (cur === 'calib') { const v = mic.fol ? mic.fol.ear.level : 0; calib.tick(t, v); $('cL').style.transform = 'scaleX(' + Math.min(1, Math.sqrt(mic.level) * 1.3) + ')'; if (mic.on) frame(); return; }
    if (cur !== 'lesson') return;
    frame();
    const dt = Math.min(100, t - (loop.t || t)); loop.t = t;
    if (mic.on) $('lvl').style.transform = 'scaleX(' + Math.min(1, Math.sqrt(mic.level) * 1.3).toFixed(2) + ')';
    const l = L.lesson; let pulse = 0, beat = L.beat;
    if (mic.on) listenGuard(t);
    if (L.halt) { if (l && L.mode === 'wait') markKeys(); } else if (L.mode === 'demo') {
      const b = player.currentBeat(); if (b != null) { beat = b; markKeys(inStep().filter((n) => n.start <= b + 0.01 && n.start + n.dur * 0.92 > b)); }
    } else if (L.mode === 'tempo' && l) {
      const b = player.currentBeat();
      if (b != null) {
        beat = b; const f = b / L.unit; pulse = Math.max(0, 1 - (f - Math.floor(f)) * 3);
        const left = Math.ceil((L.step.from - b) / L.unit - 0.02), c = $('count'); c.hidden = left <= 0; if (left > 0) c.textContent = left;
        l.tick(b, midiN || !mic.on ? 0 : 0.45); // mikrofonun kararı basıştan sonra biraz sürer
        if (!L.halt) { const a = aim(l, b); if (a !== L.aim) { L.aim = a; prompt(); } markKeys(); }
      }
    } else if (l) {
      const to = l.cur ? l.cur.start : L.step.to, d = to - L.beat;
      beat = Math.abs(d) < 0.004 ? to : L.beat + d * (1 - Math.exp(-dt / 70));
      markKeys();
      const wait = t - L.last;
      if (wait > (L.step.quiz ? 8000 : 4000) && !L.help && $('sheet').hidden) { L.help = true; if (L.step.quiz) prompt(); }
      if (wait > 9000 && $('sheet').hidden && l.cur) { L.last = t; const pk = mic.peak; mic.peak = 0; if (mic.on) say(pk < 0.006 ? 'Ses gelmiyor: piyanonun sesini aç ya da tableti yaklaştır' : 'Bastıysan duyamadım. Bir daha, biraz daha güçlü bas', ''); else if (!midiN) say('Mikrofon kapalı. Sarı düğmeye dokun.', 'bad'); }
    }
    if (beat !== L.beat || L.dirty || pulse) { L.beat = beat; L.dirty = false; stage.draw({ beat, state: L.marks, pulse }); }
  }

  if (window.ResizeObserver) new ResizeObserver(() => { if (cur === 'lesson' && L.score) { stage.resize(); keys.lo = null; showKeys(); L.dirty = true; } }).observe($('stageBox'));
  else window.addEventListener('resize', () => { if (cur === 'lesson') { stage.resize(); keys.lo = null; showKeys(); L.dirty = true; } });
  stage.ready.then(() => { L.dirty = true; });

  /* ekran kararmasın; başka uygulamaya geçince mikrofon kapansın, dönünce geri açılsın */
  let lock = null;
  async function awake(on) {
    try { if (on && navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!on && lock) { await lock.release(); lock = null; } } catch (e) { lock = null; }
  }
  let micWas = false;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { micWas = mic.on; mic.stop(); if (cur === 'lesson' && L.mode !== 'wait') stopRun(); if (cur === 'calib') closeCal(); return; }
    if (cur !== 'lesson') return;
    awake(true); audio.ensure(); L.last = performance.now();
    if (micWas && !midiN) await openMic();
    if (L.halt && L.mode !== 'wait' && $('sheet').hidden && $('settings').hidden) run('wait');
    earUI();
  });

  audio.loadPiano();
  $('ver').textContent = 'Sürüm ' + VERSION + '.';
  setUI(); applyLook(); home(); earUI();
  NO.app = { startQuiz, L, S, mic, audio, player, stage, keys, calib, openStep, openScore, run, get plan() { return plan; }, get cur() { return cur; } };
})(window.NO = window.NO || {});
