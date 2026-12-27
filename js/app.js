/* Kolay Nota: ekranlar ve akış */
(function (NO) {
  'use strict';

  const VERSION = '30';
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
  const DEF = { names: 'solfege', oct: 'on', fingers: 'on', hint: 'on', pedal: 'both', strict: 'normal', time: 'easy', size: '88', color: 'dark' };
  const OK = { names: ['solfege', 'letter', 'off'], oct: ['on', 'all', 'off'], fingers: ['on', 'off'], hint: ['on', 'stuck', 'off'], pedal: ['both', 'on', 'off'], strict: ['easy', 'normal', 'strict'], time: ['easy', 'strict'], size: ['88', '76', '61'], color: ['dark', 'warm', 'light'] };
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
  const keys = new NO.Keys($('keys'), $('strip'), { down: (m) => { audio.note(m, audio.now(), 0.8); press(m); }, up: (m) => release(m) });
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
        store.set('kn2-cal', p); store.set('kn2-lag', null); mic.apply(p); const t = mic.saveProf(); if (t) store.set('kn2-tini', t); // yeni klavye: tınıyı baştan öğren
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
      if (L.mode === 'tempo') { hitBeat = beatNow() - age / l.spb; const x = l.expected(hitBeat); if (x && L.step.rhythm) x.solo = true; return x; }
      return l.expected();
    },
    onHit(m, i) {
      if (cur === 'calib') return calib.hit(m, i);
      if (L.lesson) { L.src = 'mic'; L.age = i.age || 0; L.lesson.hit(m, L.mode === 'tempo' ? hitBeat : undefined, i.key); }
    },
    onWrong(m) {
      if (cur === 'calib') return calib.wrong(m);
      if (L.lesson && $('sheet').hidden && L.mode !== 'demo') { L.src = 'mic'; L.lesson.wrong(m, L.mode === 'tempo' ? hitBeat : undefined); }
    },
    onSkip(n) { if (L.lesson && L.mode === 'wait') { L.src = 'mic'; L.lesson.skip(n); } },
    onHear() {},
    onLevel: (r, sec) => { if (pt) pedFeed(r, sec); else listenRelease(r, sec); },
    onLost() { mic.stop(); earUI(); if (cur === 'lesson') say('Mikrofon kapandı. Sarı düğmeye dokun.', 'bad'); },
  });
  mic.loadProf(store.get('kn2-tini', null)); mic.setStrict(S.strict); mic.apply(store.get('kn2-cal', null));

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
            if (t === 0xb0 && m === 64) pedCable(v >= 64); else if (t === 0x90 && v > 0) { keys.down(m, true); press(m); } else if (t === 0x80 || t === 0x90) { keys.down(m, false); release(m); }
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
    hush(); rec.drop(); keepTini();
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
    if (cur === 'home') { $('sheet').hidden = true; hush(); pedOff(); }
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
    calib.stop(); $('calib').hidden = true; cur = calFrom; mic.loadProf(store.get('kn2-tini', null)); mic.apply(store.get('kn2-cal', null)); connUI();
    if (cur !== 'lesson') mic.stop(); else resume();
  }
  $('cGo').onclick = async () => {
    if (!(await openMic()) || cur !== 'calib') return;
    mic.loadProf(null); mic.apply({ minPiano: 1, minLevel: 0, tune: 1 }); mic.fol.strict = 'normal';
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
    if (L.step && L.step.rhythm) Object.assign(stage.opts, { count: true, names: true, fingers: false });
    keys.oct = S.oct !== 'off';
    keys.style = style(); keys.size = { 88: [21, 108], 76: [28, 103], 61: [36, 96] }[S.size]; keys.lo = null;
    if (cur === 'lesson' && L.lesson) { stage.ped = pedOf(L.step); stage.resize(true); showKeys(); L.dirty = true; }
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

  function card(title, sub, key, onOpen, onDel, id) {
    const d = document.createElement('div'); d.className = 'item'; if (id) d.dataset.id = id;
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
  const songs = NO.SONGS.map(wrap), warm = NO.WARM.map(wrap), rhythm = NO.RHYTHM.map(wrap), pedal = NO.PEDAL.map(wrap), beste = wrap(NO.BESTE), starters = warm.concat(rhythm, pedal, songs, [beste]);
  const starter = ({ s, key }, title, desc) => card(title || s.title, desc || s.desc, key, () => openScore(s.make(), { type: 'starter', id: s.id }), null, s.id);
  function home() {
    $('beste').replaceChildren(starter(beste));
    $('warm').replaceChildren(...warm.map((x) => starter(x)), quizCard());
    $('rhythm').replaceChildren(...rhythm.map((x) => starter(x)));
    $('pedal').replaceChildren(pedalCard(), ...pedal.map((x) => starter(x)));
    $('today').textContent = dayText();
    let no = 0;
    $('songs').replaceChildren(...NO.LEVEL_NAMES.flatMap((lv) => {
      const h = document.createElement('h3'), g = document.createElement('div'); h.textContent = lv; g.className = 'grid';
      g.append(...songs.filter((x) => x.s.level === lv).map((x) => starter(x, ++no + '. ' + x.s.title)));
      return [h, g];
    }));
    const mine = lib();
    $('mine').replaceChildren(...mine.map((it) => card(clean(it.title), 'Orijinali: ' + (it.overall || '?') + ' · ' + (it.measures || '?') + ' ölçü', clean(it.title) + '|' + it.notes, () => openLib(it), () => { store.set('kn-lib', store.get('kn-lib', []).filter((x) => x.id !== it.id)); home(); })));
    $('home').classList.toggle('own', mine.length > 0); // kendi şarkıları varsa en üstte dursun
    if (!mine.length) $('mine').innerHTML = '<p class="mut">Henüz şarkı eklemedin.</p>';
    const r = store.get('kn2-last', null), box = $('resume');
    const src = r && r.src && (r.src.type === 'starter' ? starters.some((x) => x.s.id === r.src.id) : mine.some((x) => x.id === r.src.id));
    box.hidden = !src;
    if (src) {
      box.innerHTML = `<div><p>Kaldığın yer</p><h2>${esc(r.title)}</h2><p>${esc(r.next)}${r.plan ? ' · ' + esc(r.plan) : ''}</p></div><button class="btn" type="button">Devam et</button>`;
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

  /* ---------- pedal dersi ---------- */
  const FOOT = (st) => `<svg class="foot3" viewBox="0 0 360 150" role="img" aria-label="Topuk yerde, ayak ucu sağ pedalda"><path d="M10 132H350" class="fl"/><g class="pd ${st}"><path d="M196 118 L300 112 Q312 111 312 119 Q312 126 300 126 L196 126 Z"/></g><path d="M300 132V60H340V132Z" class="bx"/><g class="ft ${st}"><path d="M70 130 Q58 128 60 108 L66 40 Q92 30 112 42 L116 82 Q150 92 214 98 Q240 102 238 114 Q236 120 220 120 L120 122 Q112 130 100 130 Z"/></g><text x="60" y="147">topuk hep yerde</text><text x="226" y="147">ayak ucu basar</text></svg>`;
  const PSTEP = [
    ['Pedal ne işe yarar?', () => '<p>Pedala basınca <b>parmağını kaldırsan bile ses sürer.</b> Notalar birbirine bağlanır, müzik dolu ve duygusal duyulur.</p><p>Dinle, farkı hemen duyarsın:</p><div class="row mid wrap"><button class="btn line" type="button" data-h="dry" data-t="▶ Pedalsız">▶ Pedalsız</button><button class="btn line" type="button" data-h="ped" data-t="▶ Pedallı">▶ Pedallı</button><button class="btn line" type="button" data-h="mud" data-t="▶ Yanlış pedal">▶ Yanlış pedal</button></div><p class="mut">Yanlış pedalda ayak hiç kalkmıyor: bütün sesler birbirine karışıyor. Onun için pedal arada yenilenir.</p>'],
    ['Pedalı tak', () => '<p><b>1.</b> Klavyeyi kapat.</p><p><b>2.</b> Pedalın kablosunu klavyenin arkasındaki <b>SUSTAIN</b>, <b>PEDAL</b> ya da <b>DAMPER</b> yazan deliğe tak. Kulaklık deliğine takma.</p><p><b>3.</b> Pedala basmadan klavyeyi aç.</p><p>Pedal yere kaymasın diye altına kaymaz bir şey koy. Üç pedallı bir ayaklığın varsa kullanacağın <b>en sağdaki</b>.</p><p class="tipbox">Pedalın yoksa: klavyelerin çoğuna “sustain pedalı” diye satılan basit bir pedal takılır, girişi genelde 6,3 mm’dir. O gelene kadar Ayarlar’dan pedal çizgisini gizleyebilirsin.</p>'],
    ['Ayağını koy', () => FOOT('mv') + '<p>Sağ ayağını kullan. <b>Topuğun hep yerde</b> kalır, pedala yalnız ayak ucunla basarsın.</p><p>Vurma, yumuşakça it. Kaldırırken de ayağın pedaldan ayrılmasın, sadece gevşet.</p>'],
    ['Deneyelim', () => '<p id="ptT">Ayağını pedaldan çek. “Dene”ye basınca Do 3 tuşuna iki kez basacaksın.</p><div class="mt wide"><i id="ptL"></i></div><p id="ptH" class="heardbig" role="status"></p>'],
    ['Ne zaman basılır?', () => '<p><b>Önce nota, sonra ayak.</b> Parmağın tuşa basar, hemen ardından ayağın pedala basar.</p><p><b>Yenilemek:</b> yeni notaya bastığın anda ayağını kaldır, hemen geri bas. Eski ses silinir, yenisi sürer.</p><p>Şarkılarda notanın altında <b class="ptx">mor çizgi</b> görürsün:</p><ul class="pl"><li><b>bas:</b> çizgi başlıyor, ayağını bas</li><li><b>yenile:</b> sivri yer, kaldır ve hemen geri bas</li><li><b>kaldır:</b> çizgi bitti, ayağını kaldır</li></ul><p>Şimdi üç kısa alıştırma var. Sırayla yap, sonra şarkılara geç.</p>'],
  ];
  function pedalCard() {
    const d = card('Pedal dersi', 'Hiç kullanmadıysan buradan başla: takması, ayağın yeri, basma zamanı. 3 dakika.', 'pedal', () => { over(); pedalPage(0); });
    d.querySelector('.meter').remove(); return d;
  }
  function pedalPage(i) {
    pedOff(); const last = i === PSTEP.length - 1, test = i === 3;
    sheet(`<p class="mut">Pedal dersi · ${i + 1}/${PSTEP.length}</p><h2>${PSTEP[i][0]}</h2>${PSTEP[i][1]()}<div class="row end"><button class="btn line" data-a="${i ? 'prev' : 'x'}">${i ? 'Geri' : 'Kapat'}</button>${test ? '<button class="btn line" data-a="next">Geç</button><button id="ptGo" class="btn" type="button">Dene</button>' : `<button class="btn" data-a="${last ? 'go' : 'next'}">${last ? 'İlk alıştırma' : 'İleri'}</button>`}</div>`, (a) => {
      if (a === 'next') return pedalPage(i + 1);
      if (a === 'prev') return pedalPage(i - 1);
      pedOff(); unOver();
      if (a === 'go') openScore(NO.PEDAL[0].make(), { type: 'starter', id: 'p1' });
    });
    if (test) $('ptGo').onclick = pedTry;
  }
  function pedHear(b) {
    const on = b.textContent !== b.dataset.t; hush(); if (on) return;
    audio.ensure(); b.textContent = '■ Durdur'; L.play = true;
    player.play({ events: NO.pedalDemo(b.dataset.h), ticks: [], from: 0, end: 16.5, spb: 0.62, onEnd: () => hush() });
  }
  let pt = null;
  function pedOff() { pt = null; if (cur === 'home') mic.stop(); }
  const ptSay = (t, h, cls) => { if (t) $('ptT').innerHTML = t; $('ptH').textContent = h || ''; $('ptH').style.color = cls ? 'var(--' + cls + ')' : ''; };
  async function pedTry() {
    const go = $('ptGo');
    if (midiN) { pt = { cable: 0 }; ptSay('Şimdi pedala bas.', ''); return; }
    ptSay('Mikrofon açılıyor…'); go.disabled = true;
    const ok = await openMic(); if (!$('ptGo') || $('ptGo') !== go || $('sheet').hidden) { pedOff(); return; } // bu arada sayfa değişti
    go.disabled = false; if (!ok) return ptSay('Mikrofon açılamadı. Bu adımı geçebilirsin.');
    go.textContent = 'Baştan'; pt = new NO.PedalTest(); ptSay('Bir saniye sessiz ol…');
  }
  function pedFeed(r, sec) {
    if (!pt || !pt.feed || !$('ptL')) return;
    $('ptL').style.transform = 'scaleX(' + Math.min(1, Math.sqrt(r) * 2).toFixed(2) + ')';
    const e = pt.feed(r, sec);
    if (e === 'ready') ptSay('<b>1. Pedala basma.</b> Do 3 tuşuna (Orta Do’nun solundaki Do) kısaca bas ve hemen bırak.');
    if (e === 'heard') ptSay('', 'Duydum, bekle…');
    if (e === 'one') ptSay('<b>2. Pedala bas ve basılı tut.</b> Aynı tuşa yine kısaca bas, <b>parmağını hemen kaldır</b>, ayağın kalsın.', 'Güzel, sıra ikincide', 'ok');
    if (e === 'done') {
      const x = pt.result(); pt = null; $('ptGo').textContent = 'Bir daha dene';
      if (x === 'ok') ptSay('Parmağını kaldırdığın halde ses sürdü.', '✓ Pedalın çalışıyor!', 'ok');
      else if (x === 'reverse') ptSay('Klavyeyi kapat, <b>pedala basmadan</b> yeniden aç. Pedalın altında küçük bir düğme varsa onu öbür yana çek. Sonra bir daha dene.', 'Pedalın ters çalışıyor', 'bad');
      else if (x === 'long') ptSay('İlk seferde pedalsızken de ses uzun sürdü. Tuşu hemen bırak. Yine olursa klavyendeki “Sustain” ya da “Reverb” ayarını kapat.', 'Farkı ayıramadım', 'bad');
      else ptSay('İkinci seferde ses sürmedi. Pedala sonuna kadar bas ve ayağını kaldırma. Yine olmazsa kablonun SUSTAIN deliğine tam girdiğine bak.', 'Pedalı duyamadım', 'bad');
    }
  }
  function pedCable(on) {
    if (!pt || pt.cable == null || !$('ptT')) return;
    if (!pt.cable) { pt.cable = 1; if (on) ptSay('Şimdi ayağını kaldır.', 'Bastığını gördüm', 'ok'); else { pt = null; ptSay('Klavyeyi kapat, <b>pedala basmadan</b> yeniden aç.', 'Pedalın ters çalışıyor', 'bad'); } } else if (!on) { pt = null; ptSay('Bastığını da kaldırdığını da gördüm.', '✓ Pedalın çalışıyor!', 'ok'); }
  }

  /* ---------- nota bul ---------- */
  function quizCard() {
    const d = card('Nota bul', 'Notanın adı ve tuşu gizli: oku, doğru tuşu bul. 12 soru. Nota okumayı en hızlı bu öğretir.', 'quiz', () => {
      over(); sheet('<h2>Nota bul</h2><p>Sarı çizgideki notayı oku ve tuşuna bas. Yanlış basarsan ya da takılırsan doğru tuşu gösteririm.</p>' + (weakest().length ? '<p>En çok karıştırdıkların: <b>' + weakest().map((m) => esc(nm(m, true))).join(', ') + '</b>. Bunları daha sık soracağım.</p>' : '') + '<div class="row end"><button class="btn line" data-a="x">Vazgeç</button><button class="btn line" data-a="both">Karışık</button><button class="btn line" data-a="L">Sol el (Fa anahtarı)</button><button class="btn" data-a="R">Sağ el (Sol anahtarı)</button></div>', (k) => { unOver(); if (k !== 'x') startQuiz(k); });
    });
    d.querySelector('.meter').remove(); return d;
  }
  /* hangi notalar karıştırılıyor: her basış eskileri biraz unutturur, düzelen nota listeden çıkar */
  function weakAdd(m, bad, k) { const w = store.get('kn2-weak', {}), a = w[m] || [0, 0]; w[m] = [+(a[0] * 0.93 + (bad ? 0 : k)).toFixed(2), +(a[1] * 0.93 + (bad ? k : 0)).toFixed(2)]; store.set('kn2-weak', w); }
  function weakW(m) { const a = store.get('kn2-weak', {})[m] || [0, 0]; return 1 + (6 * a[1]) / (a[0] + a[1] + 1); }
  function weakest() { return Object.entries(store.get('kn2-weak', {})).filter(([, a]) => a[1] >= 0.8 && a[1] / (a[0] + a[1]) >= 0.25).sort((x, y) => y[1][1] / (y[1][0] + y[1][1]) - x[1][1] / (x[1][0] + x[1][1])).slice(0, 4).map(([m]) => +m); }

  function startQuiz(kind) {
    base = NO.quiz(kind, weakW, weakest()); base.src = null; songKey = ''; prepare('original');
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
    L.ped = NO.pedalSpans(base, L.notes); L.ring = NO.pedalRing(L.ped, L.notes);
    L.pos = { R: NO.Hands.positionsOf(L.notes, 'R'), L: NO.Hands.positionsOf(L.notes, 'L') };
  }
  function setLevel(lv) {
    if (base.rhythm || base.fixed) lv = 'original';
    if (base.fixed) { // eskiden Kolay/Orta'da kazanılan yıldızlar kaybolmasın
      const p = prog(), a = p[songKey];
      if (a && (a.easy || a.medium)) { a.original = a.original || {}; for (const k of ['easy', 'medium']) { for (const s in a[k] || {}) a.original[s] = Math.max(a.original[s] || 0, a[k][s]); delete a[k]; } store.set('kn2-prog', p); }
    }
    level = lv; prepare(lv);
    info = NO.analyze(base, L.notes, 'solfege');
    plan = base.rhythm ? rhythmPlan() : NO.buildSteps(base, L.notes);
    const p = prog(); p[songKey] = p[songKey] || {}; p[songKey]._lv = lv; (p[songKey]._n = p[songKey]._n || {})[lv] = plan.steps.length; store.set('kn2-prog', p);
  }
  function rhythmPlan() {
    const steps = [[60, 'Yavaş'], [80, 'Orta hız'], [100, 'Tam hız']].map(([pct, t]) => ({ id: 'r-' + pct, sec: 0, rhythm: true, title: t, hand: 'R', from: 0, to: base.endBeat, mode: 'tempo', pct }));
    return { sections: [{ k: 0, a: 0, b: base.measures.length - 1, from: 0, to: base.endBeat, steps }], steps, whole: [] };
  }

  /* ---------- bugünün planı: uzun şarkıyı günlük parçalara böler ---------- */
  function today() {
    if (!songKey || !plan || base.rhythm || plan.sections.length < 3) return null;
    const all = store.get('kn2-plan', {}), k = songKey + '|' + level, d = dayKey(new Date()), s = starsOf(songKey, level);
    let p = all[k];
    if (!p || p.d !== d) {
      const left = plan.steps.filter((x) => !s[x.id]); if (!left.length) return null;
      const old = plan.steps.filter((x) => s[x.id] && s[x.id] < 3).slice(-1); // en son zorlanılan adım: önce onu tazele
      let n = left.filter((x) => x.sec === left[0].sec).length; if (n < 2) n = Math.min(3, left.length); // başlanan bölüm bitsin
      p = all[k] = { d, ids: old.concat(left.slice(0, n)).map((x) => x.id), ok: [] };
      store.set('kn2-plan', all);
    }
    const steps = p.ids.map((id) => plan.steps.find((x) => x.id === id)).filter(Boolean);
    return { steps, ok: p.ok, next: steps.find((x) => !p.ok.includes(x.id)) || null };
  }
  function planDone(id) {
    const t = today(); if (!t || t.ok.includes(id) || !t.steps.some((x) => x.id === id)) return false;
    const all = store.get('kn2-plan', {}), p = all[songKey + '|' + level]; p.ok.push(id); store.set('kn2-plan', all);
    return !today().next;
  }
  const planText = () => { const t = today(); return t ? (t.next ? 'Bugünün planı: ' + t.steps.filter((x) => t.ok.includes(x.id)).length + '/' + t.steps.length : 'Bugünün planı bitti') : ''; };
  const saveLast = () => store.set('kn2-last', { src: base.src, title: base.title, level, next: stepName(nextStep()), plan: planText() });

  const nextStep = () => { const t = today(); if (t && t.next) return t.next; const s = starsOf(songKey, level); return plan.steps.find((x) => !s[x.id]) || plan.steps[plan.steps.length - 1]; };
  const stepName = (st) => (st.title ? st.title : st.sec >= 0 ? 'Bölüm ' + (st.sec + 1) + ' · ' + HAND[st.hand] : st.mode === 'wait' ? 'Tamamı · seni beklerim' : 'Tamamı · tempoda %' + st.pct);
  function songUI() {
    $('sTitle').textContent = base.title;
    [...$('segLevel').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === level));
    $('segLevel').hidden = !!(base.rhythm || base.fixed);
    $('sInfo').textContent = base.rhythm ? 'Tek tuş: Orta Do. Bütün iş zamanında basmak ve yeterince tutmak.' : base.drill ? base.tip.replace(/<[^>]+>/g, '') : base.fixed ? 'Alıştırma: her notayı yazan parmakla çal.' : ((base.levelDesc || {})[level] || NO.LEVELS[level].desc) + ' ' + base.measures.length + ' ölçü.' + (S.pedal !== 'off' && L.ped.length ? ' Pedal işaretli.' : '');
    const done = starsOf(songKey, level), nx = nextStep(), all = plan.steps.every((s) => done[s.id]);
    $('btnGo').textContent = all ? 'Hepsi bitti! Baştan sona tekrar çal' : (Object.keys(done).length ? 'Devam et: ' : 'Başla: ') + stepName(nx);
    $('btnGo').onclick = () => openStep(nx);
    const btn = (s, t) => `<button type="button" class="st${s === nx ? ' nx' : ''}" data-s="${plan.steps.indexOf(s)}">${t}${starTxt(done[s.id])}</button>`;
    const num = (i) => base.measures[i].number;
    const t = today(), left = plan.steps.filter((s) => !done[s.id]).length;
    $('plan').hidden = !t;
    if (t) $('plan').innerHTML = `<div><h2>Bugünün planı</h2><p>${t.next ? t.ok.length + '/' + t.steps.length + ' bitti.' : 'Bugünlük bitti, eline sağlık! İstersen devam edebilirsin.'}${left ? ' Her gün bir plan bitirirsen şarkı yaklaşık ' + Math.ceil(left / 3) + ' günde tamam.' : ''}</p></div><div class="sts">${t.steps.map((s) => `<button type="button" class="st${s === t.next ? ' nx' : ''}" data-s="${plan.steps.indexOf(s)}">${esc(stepName(s))}<small>${t.ok.includes(s.id) ? '✓ bitti' : done[s.id] ? 'tekrar' : 'yeni'}</small></button>`).join('')}</div>`;
    $('steps').innerHTML = plan.sections.map((c) => {
      let hard = null; for (let i = c.a; i <= c.b; i++) { const e = info.perMeasure[i]; if (e && e.level.both === 2 && e.tips.length && (!hard || e.score.both > hard.score.both)) hard = e; }
      return `<section class="sec"><div><h3>Bölüm ${c.k + 1}</h3><p>Ölçü ${num(c.a)}–${num(c.b)}${partOf(c.a)}</p></div><div class="sts">${c.steps.map((s) => btn(s, s.title || HAND[s.hand])).join('')}</div>${hard && !base.rhythm ? `<p class="tip">Zor yer (ölçü ${hard.m.number}): ${esc(hard.tips[0].text)}</p>` : ''}</section>`;
    }).join('') + (!plan.whole.length ? '' : `<section class="sec"><div><h3>Şarkının tamamı</h3><p>Bölümler bitince</p></div><div class="sts">${plan.whole.map((s) => btn(s, s.mode === 'wait' ? 'Seni beklerim' : 'Tempoda %' + s.pct)).join('')}</div></section>`);
    saveLast();
  }
  $('plan').onclick = $('steps').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) openStep(plan.steps[+b.dataset.s]); };
  $('segLevel').onclick = (e) => { const b = e.target.closest('button'); if (b) { setLevel(b.dataset.v); songUI(); } };

  /* ---------- ders ---------- */
  function openStep(st, quick) {
    show('lesson'); L.step = st; L.score = base;
    L.lesson = null; L.mode = L.want = 'wait'; L.beat = st.from; L.marks = new Map();
    L.halt = true; // "başla" denip mikrofon açılana kadar basışlar sayılmaz
    $('lTitle').textContent = base.title; $('lSub').textContent = stepName(st) + (st.sec >= 0 ? ' · ölçü ' + base.measures[plan.sections[st.sec].a].number + '–' + base.measures[plan.sections[st.sec].b].number : '');
    $('speed').value = st.mode === 'tempo' ? String(st.pct) : L.pct || '60'; L.pct = st.mode === 'tempo' ? L.pct : $('speed').value;
    applyLook(); stage.set(base, L.notes, st.hand, st.from, st.to, pedOf(st));
    L.lesson = new NO.Lesson({ mode: 'wait', groups: NO.makeGroups(L.notes, st.hand, st.from, st.to) });
    $('segMode').hidden = document.querySelector('.spd').hidden = !!(st.quiz || st.rhythm);
    $('now').textContent = '';
    showKeys(); if (!quick) intro(); earUI(); awake(true); frame();
  }
  const inStep = () => L.notes.filter((n) => (L.step.hand === 'both' || n.hand === L.step.hand) && n.start >= L.step.from - 0.01 && n.start < L.step.to - 0.01);
  function showKeys() { keys.show(inStep().map((n) => n.midi)); keys.mark(new Map()); L.markKey = ''; }

  /* ders öncesi: el nereye konur */
  /* dinletirken: bestede gürlük ve pedal yazılıdır, ötekilerde sol el hafif çalınır */
  function sound(n, both) {
    if (!base.pedal) { const d = pedOf(L.step).length ? L.ring.get(n.id) || n.dur : n.dur; return { midi: n.midi, start: n.start, dur: d, vel: n.hand === 'L' && both ? 0.7 : 1, sing: d > n.dur + 0.01 }; }
    return { midi: n.midi, start: n.start, dur: n.ring || n.dur, vel: n.vel, sing: true };
  }
  /* bu adımda pedal gösterilir mi: önce eller tek tek öğrenilir, pedal iki elde eklenir */
  const pedOf = (st) => (st && !st.quiz && !st.rhythm && L.ped && (base.drill || S.pedal === 'on' || (S.pedal === 'both' && st.hand === 'both')) ? L.ped : []);
  const partOf = (i) => { const p = (base.parts || []).filter((x) => x[0] <= i).pop(); return p ? ' · ' + p[1] : ''; };
  const FNAME = ['', 'başparmak', 'işaret', 'orta', 'yüzük', 'serçe'];
  function intro() {
    const st = L.step, hs = st.hand === 'both' ? ['L', 'R'] : [st.hand];
    const kb = hs.map((h) => {
      const f = inStep().find((n) => n.hand === h); if (!f) return '';
      const p = L.pos[h].find((x) => x.notes.includes(f)); if (!p) return '';
      const mk = new Map(); NO.Hands.fillHand(p.map, h).forEach((v, fg) => mk.set(v.midi, { hand: h, finger: fg, plays: v.midi === f.midi }));
      return `<div><h3>${HAND[h]}: ${f.finger}. parmak (${FNAME[f.finger]}) ${f.midi === 60 ? 'Orta Do' : nm(f.midi)} tuşunda. <span class="mut">${esc(f.midi === 60 ? '' : cap(NO.Hands.whereFromMiddleC(f.midi, style())))}</span></h3>${NO.Hands.miniKeyboard(mk, { nameStyle: style() })}</div>`;
    }).join('');
    sheet(`<h2>${esc(stepName(st))}</h2><p>${st.mode === 'tempo' ? 'Önce bir ölçü sayacağım, sonra nota akacak. Çizgiye gelen notayı çal.' : 'Sen doğru tuşa basana kadar beklerim.'} ${st.rhythm ? 'Notanın altındaki sayı, basacağın vuruş. “2-3” yazıyorsa 2’de bas, 3 bitene kadar tut. “ve”, iki vuruşun tam ortası. Sesli sayarak çal.' : 'Parmaklar: başparmak 1, serçe 5.' + (hs.includes('L') ? ' <b>Sol elde sıra tersinedir:</b> serçe (5) en solda, başparmak (1) en sağda durur.' : '')}</p>${base.tip ? `<p class="tipbox">${base.tip}</p>` : pedOf(st).some((p) => p.a < st.to && p.b > st.from) ? '<p class="tipbox"><b>Pedal:</b> alttaki mor çizgi boyunca ayağın basılı durur, “yenile” yazan yerde kaldırıp hemen geri basarsın. Zor gelirse önce pedalsız çal.</p>' : ''}<div class="hands">${kb}</div><div class="row end"><button class="btn line" data-a="demo">Önce dinle</button><button class="btn" data-a="go">Elim hazır, başla</button></div>`, (a) => begin(a === 'demo' ? 'demo' : st.mode));
  }
  function sheet(html, act) {
    $('sheetIn').innerHTML = html; $('sheet').hidden = false;
    $('sheetIn').onclick = (e) => { const q = e.target.closest('[data-p]'); if (q) return listen(q); const h = e.target.closest('[data-h]'); if (h) return pedHear(h); const b = e.target.closest('[data-a]'); if (b) { hush(); $('sheet').hidden = true; act(b.dataset.a); } };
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
    player.stop(); hush(); rec.drop(); L.hold = null; $('count').hidden = true;
    const st = L.step, ms = base.measures; if (!st) return;
    L.mode = L.want = mode; L.halt = false; L.aim = null; L.marks = new Map(); L.last = performance.now(); L.dirty = true; L.help = false; L.src = '';
    [...$('segMode').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === mode));
    $('btnPass').hidden = mode !== 'wait';
    const pct = +$('speed').value, spb = 60 / (base.tempo * pct / 100);
    say('');
    if (mode === 'demo') {
      L.lesson = null; L.beat = st.from;
      player.play({ events: inStep().map((n) => sound(n, st.hand === 'both')), ticks: [], from: st.from, end: st.to, spb, onEnd: () => { if (cur === 'lesson' && L.mode === 'demo') { toast('Şimdi sıra sende'); begin(st.mode); } } });
    } else {
      L.lesson = new NO.Lesson({ mode, spb, lag: midiN || !mic.on ? 0.03 : store.get('kn2-lag', null) ?? 0.1, win: S.time === 'easy' ? Math.max(0.35, Math.min(0.5, spb * 0.45)) : 0.3, groups: NO.makeGroups(L.notes, st.hand, st.from, st.to), cb: { onHit, onWrong, onAdvance, onDone } });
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
    if (mode !== 'demo') rec.start();
    prompt(); frame();
  }

  /* ---------- kendini dinle: çalarken kaydeder. Kayıt tablette, bellekte durur; yeni çalışta silinir ---------- */
  const rec = {
    drop() { const r = this.mr; this.mr = null; if (r && r.state !== 'inactive') try { r.stop(); } catch (e) { /* bitmiş */ } clearTimeout(this.lim); if (this.url) URL.revokeObjectURL(this.url); this.url = ''; this.ev = []; this.stream = null; },
    start() {
      this.t0 = performance.now();
      if (!mic.on || !mic.stream || !window.MediaRecorder) return;
      try {
        const r = new MediaRecorder(mic.stream, { audioBitsPerSecond: 96000 }), parts = [];
        r.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
        r.onstop = () => { if (this.mr === r && this.keep) { this.url = URL.createObjectURL(new Blob(parts, { type: r.mimeType })); this.mr = null; const b = document.querySelector('[data-p="me"]'); if (b) b.disabled = false; } };
        this.keep = false; this.mr = r; this.stream = mic.stream; r.start(1000);
        this.lim = setTimeout(() => { if (this.mr === r) this.drop(); }, 480000); // 8 dakikadan uzun kayıt tableti yorar
      } catch (e) { this.mr = null; }
    },
    key(m) { this.ev.push({ midi: m, start: (performance.now() - this.t0) / 1000, dur: 0.5, vel: 1 }); },
    keyUp(m) { for (let i = this.ev.length - 1; i >= 0; i--) if (this.ev[i].midi === m) { this.ev[i].dur = Math.max(0.15, Math.min(6, (performance.now() - this.t0) / 1000 - this.ev[i].start)); return; } },
    /* bitti: dinlenecek bir şey var mı */
    end() { clearTimeout(this.lim); if (this.mr && this.stream === mic.stream && this.mr.state !== 'inactive') { this.keep = true; const r = this.mr; setTimeout(() => { if (this.mr === r && r.state !== 'inactive') r.stop(); }, 450); return true; } return this.ev.length > 2; },
  };
  rec.ev = [];
  let tape = null;
  function hush() { if (tape) { tape.pause(); tape = null; } if (L.play) { L.play = false; player.stop(); } document.querySelectorAll('[data-p],[data-h]').forEach((b) => { b.textContent = b.dataset.t; }); }
  function listen(b) {
    const on = b.textContent !== b.dataset.t; hush(); if (on) return;
    const end = () => hush();
    b.textContent = '■ Durdur';
    if (b.dataset.p === 'me' && rec.url) { const a = tape = new window.Audio(rec.url); a.onended = () => { if (tape === a) hush(); }; a.play().catch(() => { hush(); toast('Kayıt açılamadı.'); }); return; }
    const st = L.step, own = b.dataset.p === 'me', spb = own ? 1 : 60 / (base.tempo * +$('speed').value / 100), t0 = own ? rec.ev[0].start : st.from;
    const events = own ? rec.ev.slice() : inStep().map((n) => sound(n, st.hand === 'both'));
    L.play = true; player.play({ events, ticks: [], from: t0, end: own ? Math.max(...events.map((e) => e.start + e.dur)) : st.to, spb, onEnd: end });
  }

  /* ---------- ritim: nota yeterince tutuldu mu ---------- */
  function holdFrom(m, g) { const n = g.notes[0]; L.hold = { m, g, n, need: n.dur * L.lesson.spb, t0: performance.now() - (L.src === 'mic' ? L.age * 1000 : 0), lv: [], max: 0 }; }
  function release(m) {
    rec.keyUp(m);
    const h = L.hold; if (!h || (L.src === 'mic' && m !== 'mic')) return;
    L.hold = null;
    const u = 4 / base.measures[0].beatType; if (h.n.dur < 2 * u - 0.01 || cur !== 'lesson') return;
    const got = (performance.now() - h.t0) / 1000;
    if (got < h.need * 0.6) { h.g.short = true; say('Erken bıraktın: ' + h.n.dur / u + ' vuruş tut', 'bad'); }
  }
  /* mikrofonla: tuş bırakılınca ses birden düşer, çınlarken ise yavaş yavaş azalır */
  function listenRelease(r, sec) {
    const h = L.hold; if (!h || L.src !== 'mic') return;
    h.lv.push(r); h.max = Math.max(h.max, r);
    const k = Math.max(3, Math.round(0.13 / sec)), a = h.lv[h.lv.length - 1 - k];
    if (a != null && a > h.max * 0.1 && r < a * 0.35) { h.t0 += 90; release('mic'); }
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
    if (L.step.rhythm) { const n = g.notes[0], u = 4 / base.measures[0].beatType, d = n.dur / u; hint.innerHTML = `<div><em class="R">${esc(NO.countLabel(base, n))}</em> <small>${d >= 1.5 ? 'bas ve ' + String(d).replace('.', ',') + ' vuruş tut' : d === 1 ? 'bir vuruş' : 'kısa'}</small></div>`; return; }
    const parts = [];
    for (const h of ['L', 'R']) {
      const ns = g.notes.filter((n) => n.hand === h); if (!ns.length) continue;
      const f = ns.map((n) => n.finger).filter(Boolean), one = ns.length === 1 ? ns[0] : null;
      const tip = one && one.cross === 'under' ? 'Başparmağını alttan geçir' : one && one.cross === 'over' ? one.finger + '. parmağını başparmağın üstünden geçir' : (ns.some((n) => n.shift) && l.idx > 0 ? 'Elini kaydır: ' : '') + NO.Hands.whereShort(ns[0].midi, style());
      parts.push(`<div><em class="${h}">${HAND[h]}: ${ns.map((n) => esc(NO.noteName(n, style()) + (S.oct !== 'off' && n.midi % 12 === 0 ? ' ' + n.octave : ''))).join(' + ')}</em> <small>${f.length ? (f.length > 1 ? 'parmaklar ' + f.join('-') : f[0] + '. parmak (' + FNAME[f[0]] + ')') + ' · ' : ''}${esc(tip)}</small></div>`);
    }
    if (base.drill && parts.length < 2) { const a = NO.pedalAt(L.ped, g.start); parts.push(`<div><em class="P">Ayak</em> <small>${a === 'change' ? 'notaya basarken kaldır, hemen geri bas' : (g.start > L.step.from + 0.01 ? 'ayağın kalksın; ' : '') + 'çal, hemen ardından pedala bas'}</small></div>`); }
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
    L.src = 'key'; rec.key(m); if (L.step.rhythm) m = 60; // ritimde hangi tuşa basıldığı önemli değil
    L.lesson.press(m, L.mode === 'tempo' ? beatNow() : undefined);
  }
  function keepTini() { const t = mic.saveProf(); if (t) store.set('kn2-tini', t); }
  /* ne kadar kayma "zamanında" sayılır (sn) */
  const tol = () => (S.time === 'easy' ? Math.max(0.16, Math.min(0.22, L.lesson.spb * 0.2)) : 0.12);
  /* akorun bir kısmı duyuldu, gerisi gelmedi: hangi tuşun eksik olduğunu söyle */
  function waitRest(g) {
    if (L.mode !== 'wait' || g.midis.length < 2 || g.midis.every((m) => g.ok.has(m))) return;
    const l = L.lesson, n = g.ok.size;
    setTimeout(() => { if (L.lesson === l && l.cur === g && g.ok.size === n && cur === 'lesson') say('Eksik: ' + g.midis.filter((m) => !g.ok.has(m)).map((m) => nm(m, true)).join(' ve ') + '. Birlikte bas', ''); }, 900);
  }
  function onHit(m, g) {
    keys.flash(m, 'good'); g.notes.forEach((n) => { if (n.midi === m) L.marks.set(n.id, 'ok'); });
    if (L.step.rhythm) holdFrom(m, g);
    let t = '✓ ' + (L.step.rhythm ? NO.countLabel(base, g.notes[0]) : nm(m));
    if (L.mode === 'tempo' && g.err != null) { const e = g.err - (L.src === 'mic' ? L.lesson.lag : 0); t += e < -tol() ? ' · biraz erken' : e > tol() ? ' · biraz geç' : ' · tam zamanında'; g.off = e; g.mic = L.src === 'mic'; }
    say(t, 'ok'); waitRest(g); L.last = performance.now(); L.help = false; L.dirty = true;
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
    if (L.mode === 'wait' && !L.step.rhythm) { const k = L.step.quiz ? 1 : 0.5, bad = how === 'skip' || g.bad > 0; if (g.midis.length === 1) weakAdd(g.midis[0], bad, k); }
    L.last = performance.now(); L.help = false; L.dirty = true; prompt();
  }
  function onDone(r) {
    // ritimde son nota da sonuna kadar tutulmalı: sonucu o zaman göster
    if (L.step.rhythm && L.hold && !r.late) {
      const l = L.lesson, h = L.hold; r.late = true;
      setTimeout(() => { if (L.lesson === l && cur === 'lesson' && !L.halt) onDone(r); }, Math.max(0, h.t0 + h.need * 1000 - performance.now()) + 200);
      return;
    }
    const st = L.step; player.stop(); L.halt = true; const tapeOk = rec.end(); let dayDone = false;
    if (st.id && (L.mode === st.mode || st.mode === 'wait')) {
      const p = prog(), a = ((p[songKey] = p[songKey] || {})[level] = p[songKey][level] || {});
      // istenen hızdan yavaş çalınırsa adım bitmiş sayılmaz
      if (st.mode === 'wait' || +$('speed').value >= st.pct) { a[st.id] = Math.max(a[st.id] || 0, r.stars); if (!a[st.id]) delete a[st.id]; store.set('kn2-prog', p); if (r.stars) dayDone = planDone(st.id); }
    }
    const td = st.id ? today() : null, nx = !st.id ? null : td && td.next && td.next !== st ? td.next : plan.steps[plan.steps.indexOf(st) + 1], spot = hardSpot(st);
    if (st.id) saveLast();
    $('lProg').style.width = '100%';
    const t = r.stars === 3 ? 'Harika çaldın!' : r.stars === 2 ? 'Güzel oldu' : r.stars === 1 ? 'Bitirdin' : 'Bir daha deneyelim';
    const more = [];
    if (L.mode === 'tempo') { const o = L.lesson.groups.filter((g) => g.off != null); o.forEach((g) => { if (g.mic) g.off = g.err - L.lesson.lag; }); if (o.some((g) => g.mic) && o.length >= 6) store.set('kn2-lag', +L.lesson.lag.toFixed(3)); const e = o.filter((g) => g.off < -tol()).length, l = o.filter((g) => g.off > tol()).length; if (r.part) more.push(r.part + ' yerde birlikte basılacak tuşlardan biri eksik kaldı.'); if (o.length > 2) more.push(e + l === 0 ? 'Zamanlaman çok iyi.' : e > l ? e + ' nota erken: acele etme, sayarak bekle.' : l > e ? l + ' nota geç: elini bir sonraki tuşa önceden hazırla.' : e + ' nota erken, ' + l + ' nota geç.'); }
    if (st.rhythm) { const u = 4 / base.measures[0].beatType, lg = L.lesson.groups.filter((g) => g.state === 1 && g.notes[0].dur >= 2 * u - 0.01), s = lg.filter((g) => g.short).length; if (lg.length) more.push(s ? lg.length + ' uzun notadan ' + s + ' tanesini erken bıraktın.' : 'Uzun notaları tam tuttun.'); }
    if (st.quiz && weakest().length) more.push('Karıştırdıkların: ' + weakest().map((m) => nm(m, true)).join(', ') + '. Bir dahaki sefere daha sık soracağım.');
    if (dayDone) more.push('Bugünün planı bitti, eline sağlık!');
    const pct = +$('speed').value, slow = L.mode === 'tempo' && r.stars < 2 && pct > 40 && !st.rhythm ? pct - 20 : 0; // zor geldiyse yavaşlat
    if (slow) more.push('Bu hız şimdilik zor geldi. Önce %' + slow + ' hızda rahatça çal, sonra hızlanırsın.');
    const line = L.mode === 'tempo' ? `${r.total} notadan ${r.hit} tanesi zamanında.` : `${r.total} notadan ${r.clean} tanesi ilk seferde doğru.`;
    keepTini();
    const strip = timeStrip();
    setTimeout(() => {
      if (cur !== 'lesson' || L.step !== st || !L.halt) return;
      sheet(`<p class="big3">${starTxt(r.stars)}</p><h2 style="text-align:center">${t}</h2><p style="text-align:center">${line}${more.length ? '<br>' + more.map(esc).join('<br>') : ''}</p>${strip}${st.quiz ? '' : `<div class="row mid wrap">${tapeOk ? '<button class="btn line" type="button" data-p="me" data-t="▶ Çaldığını dinle"' + (rec.mr ? ' disabled' : '') + '>▶ Çaldığını dinle</button>' : ''}<button class="btn line" type="button" data-p="orig" data-t="▶ Aslını dinle">▶ Aslını dinle</button></div>`}<div class="row end"><button class="btn line" data-a="list">${st.quiz ? 'Ana sayfa' : 'Bölümler'}</button>${spot ? '<button class="btn line" data-a="spot">Zorlandığın yeri çalış</button>' : ''}${st.back ? '<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="ret">Bölüme dön</button>' : slow ? `<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="slow">%${slow} hızda çal</button>` : r.stars && nx ? `<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="next">Sıradaki: ${esc(stepName(nx))}</button>` : '<button class="btn" data-a="again">Tekrar çal</button>'}</div>`, (a) => { if (a === 'slow') { $('speed').value = L.pct = String(slow); begin('tempo'); return; } if (a === 'next') openStep(nx); else if (a === 'again') { if (st.quiz) startQuiz(st.quiz); else begin(L.mode); } else if (a === 'spot') openStep(spot); else if (a === 'ret') openStep(st.back); else back(); });
    }, 650);
  }

  /* zamanlamanın resmi: her nota bir nokta; çizginin üstü geç, altı erken */
  function timeStrip() {
    const gs = L.mode === 'tempo' ? L.lesson.groups : []; if (gs.length < 4) return '';
    const W = 420, x = (i) => 46 + ((W - 56) * i) / Math.max(1, gs.length - 1), y = (o) => 30 - Math.max(-1, Math.min(1, o / 0.4)) * 22, t = tol(), r = gs.length > 60 ? 2.5 : 4;
    return `<svg class="strip" viewBox="0 0 ${W} 60" role="img" aria-label="Her notanın zamanı"><rect x="40" y="${y(t)}" width="${W - 44}" height="${y(-t) - y(t)}" rx="4"/><text x="0" y="13">geç</text><text x="0" y="55">erken</text>${gs.map((g, i) => (g.off != null && g.state === 1 ? `<circle cx="${x(i).toFixed(1)}" cy="${y(g.off).toFixed(1)}" r="${r}" class="${Math.abs(g.off) <= t ? 'ok' : 'of'}"/>` : `<path d="M${(x(i) - 3).toFixed(1)} 27l6 6m0-6l-6 6"/>`)).join('')}</svg><p class="mut" style="text-align:center;font-size:13px">Yeşil: zamanında · sarı: erken ya da geç · ×: kaçan</p>`;
  }

  /* en çok hata yapılan ölçü ve bir sonraki: küçük bir çalışma parçası */
  function hardSpot(st) {
    if (st.quiz || st.rhythm || st.back || !L.lesson) return null;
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

  // Neşeye Övgü'nün notaları düzeltildi (v25): eski yıldızlar kaybolmasın
  { const p = prog(), k = keyOf(NO.demoScore()), o = 'Neşeye Övgü (Beethoven)|104'; if (p[o] && !p[k] && k !== o) { p[k] = p[o]; delete p[o]; store.set('kn2-prog', p); } }
  audio.loadPiano();
  $('ver').textContent = 'Sürüm ' + VERSION + '.';
  setUI(); applyLook(); home(); earUI();
  NO.app = { startQuiz, L, S, mic, audio, player, stage, keys, calib, openStep, openScore, run, get plan() { return plan; }, get cur() { return cur; } };
})(window.NO = window.NO || {});
