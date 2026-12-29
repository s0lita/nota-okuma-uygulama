/* Kolay Nota: ekranlar ve akış */
(function (NO) {
  'use strict';

  const VERSION = '39';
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
  const DEF = { names: 'solfege', oct: 'on', fingers: 'on', hint: 'on', pedal: 'both', strict: 'normal', time: 'easy', size: '88', color: 'dark', kb: 'on' };
  const OK = { names: ['solfege', 'letter', 'off'], oct: ['on', 'all', 'off'], fingers: ['on', 'off'], hint: ['on', 'stuck', 'off'], pedal: ['both', 'on', 'off'], strict: ['easy', 'normal', 'strict'], time: ['easy', 'strict'], size: ['88', '76', '61'], color: ['dark', 'warm', 'light'], kb: ['on', 'off'] };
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
  const kKeys = new NO.Keys($('kKeys'), $('kStrip'), { down: (m) => { audio.note(m, audio.now(), 0.8); ders.press(m); } });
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
      if (cur === 'kurs') return $('sheet').hidden && $('settings').hidden ? ders.expected() : null;
      const l = L.lesson; if (!l || L.halt || L.mode === 'demo' || !$('sheet').hidden || !$('settings').hidden) return null;
      if (L.mode === 'tempo') { hitBeat = beatNow() - age / l.spb; const x = l.expected(hitBeat); if (x && L.step.rhythm) x.solo = true; return x; }
      if (L.step.echo) { const x = l.expected(); if (x) x.next = []; return x; } // kulaktan çalarken yanlış basmak doğaldır: ileri atladı sanma
      return l.expected();
    },
    onHit(m, i) {
      if (cur === 'calib') return calib.hit(m, i);
      if (cur === 'kurs') return ders.hit(m);
      if (L.lesson) { L.src = 'mic'; L.age = i.age || 0; L.lesson.hit(m, L.mode === 'tempo' ? hitBeat : undefined, i.key); }
    },
    onWrong(m) {
      if (cur === 'calib') return calib.wrong(m);
      if (cur === 'kurs') return ders.wrong(m);
      if (L.lesson && $('sheet').hidden && L.mode !== 'demo') { L.src = 'mic'; L.lesson.wrong(m, L.mode === 'tempo' ? hitBeat : undefined); }
    },
    onSkip(n) { if (L.lesson && L.mode === 'wait') { L.src = 'mic'; L.lesson.skip(n); } },
    onHear(ms) { if (cur === 'kurs' && $('settings').hidden) ders.hear(ms); },
    onLevel: (r, sec) => { if (pt) pedFeed(r, sec); else listenRelease(r, sec); },
    onLost() { mic.stop(); earUI(); if (cur === 'kurs') toast('Mikrofon kapandı. Sarı düğmeye dokun.'); if (cur === 'lesson') say('Mikrofon kapandı. Sarı düğmeye dokun.', 'bad'); },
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
            if (t === 0xb0 && m === 64) pedCable(v >= 64); else if (t === 0x90 && v > 0) { keys.down(m, true); kKeys.down(m, true); if (cur === 'kurs') { if ($('settings').hidden) ders.press(m); } else press(m); } else if (t === 0x80 || t === 0x90) { keys.down(m, false); kKeys.down(m, false); release(m); }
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
    const yeni = !store.get('kn2-prog', null) && !ders.started(); // yeni başlayana önce Do'yu öğret, klavye tanıtma 3. derste
    $('needCal').hidden = !!(midiN || c) || yeni || (tab === 'dersler' && !ders.started()); b.hidden = yeni && !midiN && !c;
    $('midiInfo').textContent = midiN ? 'Bağlı' : 'En kesin yol: mikrofona gerek kalmaz (Android, Chrome)';
    $('calInfo').textContent = c ? new Date(c.at).toLocaleDateString('tr') + ' tarihinde tanındı' : 'Daha tanıtılmadı';
  }

  function earUI() {
    const on = mic.on || midiN > 0, t = midiN ? 'Kablo' : mic.on ? 'Dinliyorum' : 'Mikrofonu aç';
    for (const [e, x] of [['ear', 'earT'], ['kEar', 'kEarT']]) { $(e).classList.toggle('off', !on); $(x).textContent = t; }
  }

  /* ---------- ekran geçişleri (tabletin geri tuşu da çalışır) ---------- */
  function show(name, back) {
    if (name === cur) return;
    if (cur === 'lesson') stopRun();
    hush(); rec.drop(); keepTini();
    cur = name;
    if (name !== 'kurs' && name !== 'lesson') ders.leave();
    for (const p of ['home', 'song', 'kurs', 'lesson']) $(p).hidden = p !== name;
    if (name !== 'lesson') { if (name !== 'kurs') { mic.stop(); awake(false); } $('sheet').hidden = true; }
    pt = null;
    if (!back) try { history.pushState({ p: name }, ''); } catch (e) { /* gömülü sayfa */ }
    window.scrollTo(0, 0);
  }
  try { history.replaceState({ p: 'home' }, ''); } catch (e) { /* gömülü sayfa */ }
  let kursOk = null; // parça bitti: geri dönünce sıradaki karta geç
  function goBack() {
    if (cur === 'lesson' && L.step && L.step.kurs) { const k = kursOk; kursOk = null; show('kurs', true); awake(true); earUI(); frame(); return ders.back(k); }
    if (cur === 'lesson' && !(L.step && (L.step.quiz || L.step.sight != null))) { show('song', true); songUI(); } else { show('home', true); home(); }
  }
  function kursBack(k) { kursOk = k; back(); }
  // ekrandaki geri düğmesi ile tabletin geri tuşu aynı yolu izlesin
  function back() { let s = null; try { s = history.state; } catch (e) { /* gömülü sayfa */ } if (s && s.p === cur && cur !== 'home') history.back(); else goBack(); }
  window.addEventListener('popstate', () => {
    const stay = () => { if (cur !== 'home') try { history.pushState({ p: cur }, ''); } catch (e) { /* yok */ } };
    if (cur === 'calib') { closeCal(); return stay(); }
    if (!$('settings').hidden) { $('settings').hidden = true; resume(); return stay(); }
    if (cur === 'home') { $('sheet').hidden = true; hush(); pedOff(); ku.off(); home(); }
    if (cur !== 'home') goBack();
  });
  // ana sayfada açılan pencere: geri tuşu uygulamadan çıkmasın, pencereyi kapatsın
  function over() { if (cur === 'home') try { if (!history.state || history.state.p !== 'over') history.pushState({ p: 'over' }, ''); } catch (e) { /* yok */ } }
  function unOver() { if (cur === 'home') try { if (history.state && history.state.p === 'over') history.replaceState({ p: 'home' }, ''); } catch (e) { /* yok */ } }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-back],[data-open],[data-close]'); if (!t) return;
    if (t.dataset.back != null) { kursOk = null; back(); }
    if (t.dataset.open === 'settings') { over(); stopRun(); setUI(); connUI(); $('settings').hidden = false; }
    if (t.dataset.open === 'calib') openCal();
    if (t.dataset.close != null) { if (t.closest('#calib')) closeCal(); else { $('settings').hidden = true; resume(); } unOver(); }
  });

  /* ---------- klavye tanıtma ---------- */
  let calFrom = 'home';
  function cSay(t, p, k) { $('cT').textContent = t; $('cP').textContent = p; $('cK').innerHTML = k; }
  /* pencere kapanınca derse kaldığı yerden dön; duran çalma/tempo ise baştan başlar */
  function resume() { if (cur === 'kurs') { ders.draw(); earUI(); return frame(); } if (cur !== 'lesson' || !$('sheet').hidden) return; L.last = performance.now(); if (L.step.cal && L.pz != null) { frame(); if (!L.pzU) devam(); return; } if (L.look) { L.look = performance.now(); return frame(); } if (L.halt && L.step.echo && L.ph >= 0 && L.lesson) { frame(); return echoPlay(L.ph); } if (L.halt) run(L.want === 'demo' ? 'wait' : L.want || 'wait'); else frame(); }
  function openCal() {
    over();
    calFrom = cur === 'calib' ? calFrom : cur; stopRun(); $('settings').hidden = true; $('calib').hidden = false; cur = 'calib';
    cSay('Klavyemi tanıt', 'Tableti piyanonun hoparlörüne 30–50 cm uzağa koy. Piyano sesi (Grand Piano) seçili olsun, sesi yarının biraz üstüne aç. Televizyonu ve müziği kapat.', '');
    $('cH').textContent = ''; $('cSkip').hidden = true; $('cGo').hidden = false; $('cGo').textContent = 'Başla';
  }
  function closeCal() {
    calib.stop(); $('calib').hidden = true; cur = calFrom; mic.loadProf(store.get('kn2-tini', null)); mic.apply(store.get('kn2-cal', null)); connUI();
    if (cur !== 'lesson' && cur !== 'kurs') mic.stop(); else resume();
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
    const q = !!(L.step && (L.step.quiz || L.step.sight != null));
    stage.opts = { names: S.names !== 'off' && !q, fingers: S.fingers === 'on' && !q, style: style(), oct: S.oct };
    const kr = cur === 'lesson' && L.step && L.step.kurs ? L.step : null;
    if (kr && kr.names === 0) stage.opts.names = false; if (kr && kr.fingers === 0) stage.opts.fingers = false;
    if (L.step && L.step.rhythm) Object.assign(stage.opts, { count: true, names: true, fingers: false });
    kKeys.oct = false; kKeys.style = style();
    keys.oct = S.oct !== 'off';
    const hide = S.kb === 'off', b = $('btnKeys'); $('lesson').classList.toggle('nokb', hide);
    b.setAttribute('aria-label', hide ? 'Büyük klavyeyi göster' : 'Büyük klavyeyi gizle'); b.querySelector('span').textContent = hide ? 'Klavyeyi göster' : 'Klavyeyi gizle';
    keys.style = style(); keys.size = { 88: [21, 108], 76: [28, 103], 61: [36, 96] }[S.size]; keys.lo = null; kKeys.size = keys.size; kKeys.lo = null; if (cur === 'kurs') ders.draw();
    if (cur === 'lesson' && L.lesson) { stage.ped = pedOf(L.step); stage.resize(true); showKeys(); L.dirty = true; }
  }

  /* ---------- şarkı kitaplığı ---------- */
  const prog = () => store.get('kn2-prog', {});
  const starsOf = (key, lv) => (prog()[key] || {})[lv] || {};
  const starTxt = (n) => '<span class="stars" aria-label="' + (n || 0) + ' yıldız">' + '<i>★</i>'.repeat(n || 0) + '★'.repeat(3 - (n || 0)) + '</span>';
  const clean = (t) => { const x = String(t || '').replace(/\.(mid|midi|kar|mxl|xml|musicxml)$/i, '').replace(/_+/g, ' ').replace(/\s+\d{8,}$/, '').replace(/\s+/g, ' ').trim(); return x ? x[0].toUpperCase() + x.slice(1) : 'Şarkım'; };
  const libSort = (x) => (x.gr ? x.gr.original + x.gr.easy * 0.3 : x.score || 0);
  const lib = () => store.get('kn-lib', []).filter((x) => x && x.data).sort((a, b) => libSort(a) - libSort(b));
  const unB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const toB64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const keyOf = (sc) => sc.title + '|' + sc.notes.length;

  function doneShare(key) {
    const p = prog()[key]; if (!p) return 0;
    let best = 0; for (const lv in p) { const t = (p._n || {})[lv]; if (t) best = Math.max(best, Object.values(p[lv]).filter((s) => s > 0).length / t); }
    return Math.min(1, best);
  }

  function card(title, sub, key, onOpen, onDel, id, onPlay) {
    const d = document.createElement('div'); d.className = 'item'; if (id) d.dataset.id = id;
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<b>${esc(title)}</b><span>${esc(sub)}</span><div class="meter"><i style="width:${Math.round(doneShare(key) * 100)}%"></i></div>`;
    b.onclick = onOpen; d.append(b);
    if (onDel) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'del'; x.textContent = '✕'; x.setAttribute('aria-label', title + ' şarkısını sil');
      x.onclick = () => { if (x.classList.contains('sure')) return onDel(); x.classList.add('sure'); x.textContent = 'Silinsin mi?'; setTimeout(() => { x.classList.remove('sure'); x.textContent = '✕'; }, 3000); };
      d.append(x);
    }
    if (onPlay) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'cal1'; x.textContent = '▶ Çal'; x.setAttribute('aria-label', title + ' şarkısını direkt çal');
      x.onclick = onPlay; d.classList.add('cp'); d.append(x);
    }
    return d;
  }

  const wrap = (s) => ({ s, key: keyOf(s.make()) });
  const songs = NO.SONGS.map(wrap), warm = NO.WARM.map(wrap), rhythm = NO.RHYTHM.map(wrap), pedal = NO.PEDAL.map(wrap), beste = wrap(NO.BESTE), beste2 = wrap(NO.BESTE2), besteler = [beste2, beste], eser = NO.ESERLER.map(wrap), tek = NO.TEKNIK.map(wrap), starters = warm.concat(rhythm, pedal, songs, eser, besteler, tek);
  const starter = ({ s, key }, title, desc) => card(title || s.title, desc || s.desc, key, () => openScore(s.make(), { type: 'starter', id: s.id }), null, s.id, s.level && !s.steps && songs.concat(besteler).some((x) => x.s === s) ? () => { openScore(s.make(), { type: 'starter', id: s.id }); playSong(); } : null);
  const okItem = (x) => doneShare(x.key) >= 0.6; // adımların çoğu bitti

  /* ---------- zorluk: hangi şarkı bana göre? ---------- */
  const NUM = (g) => String(g).replace('.', ','), gm = new Map();
  const gradeAt = (sc, lv) => { const ns = NO.simplify(sc, lv); return NO.grade(sc, ns); };
  function gradeOf(x, lv) { // x: şarkı kaydı
    if (lv === 'original' && x.s.grade) return x.s.grade;
    const k = x.key + '|' + lv; if (!gm.has(k)) gm.set(k, gradeAt(x.s.make(), lv)); return gm.get(k);
  }
  /* bitirdiğin en zor şarkı (adımlarının çoğu yıldızlı) */
  function myLevel() {
    const P = prog(); let best = { g: 0, t: '' };
    const look = (key, t, gr) => { const p = P[key]; if (!p || !p._n) return; for (const lv of ['easy', 'medium', 'original']) if (p[lv] && p._n[lv] && Object.values(p[lv]).filter((v) => v > 0).length / p._n[lv] >= 0.6) { const g = gr(lv); if (g > best.g) best = { g, t }; } };
    for (const x of songs.concat(eser, besteler)) look(x.key, x.s.title, (lv) => gradeOf(x, lv));
    for (const it of lib()) if (it.gr) look(clean(it.title) + '|' + it.notes, clean(it.title), (lv) => it.gr[lv] || 0);
    return best;
  }
  /* sıradaki şarkılar: bitmemiş olanlardan zorluğu sana en yakın olanlar */
  function nextSongs(n, not) {
    const me = Math.max(0.5, myLevel().g), l = songs.concat(eser).filter((x) => !okItem(x) && x.key !== not).map((x) => ({ x, g: gradeOf(x, 'original') })).sort((a, b) => a.g - b.g);
    const up = l.filter((q) => q.g >= me && q.g <= me + 1.5); return (up.length ? up : l.filter((q) => q.g < me).reverse().concat(l.filter((q) => q.g > me + 1.5))).slice(0, n);
  }
  const eserSub = (x) => x.s.who + ' · zorluk ' + NUM(x.s.grade) + '. ' + x.s.desc;
  const openEser = (x) => openScore(x.s.make(), { type: 'starter', id: x.s.id }, (prog()[x.key] || {})._lv || (gradeOf(x, 'original') <= Math.max(1, myLevel().g) + 1.5 ? 'original' : 'easy'));
  const eserCard = (x, t) => card(t || x.s.title, eserSub(x), x.key, () => openEser(x), null, x.s.id, () => { openEser(x); playSong(); });
  const anyCard = (x) => (x.s.who ? eserCard(x) : starter(x, null, 'Zorluk ' + NUM(gradeOf(x, 'original')) + '. ' + x.s.desc));
  function eserUI() {
    const me = myLevel(), nx = nextSongs(3);
    $('sana').textContent = me.g ? `Şimdiye kadar bitirdiğin en zor şarkı: ${me.t} (${NUM(me.g)}/10). Bunlar bir adım ötesi.` : 'Bir şarkının adımlarını bitirdikçe burası sana göre değişir.';
    $('onerilen').replaceChildren(...nx.map((q) => anyCard(q.x)));
    const box = $('eser'), was = new Map([...box.children].map((d) => [d.dataset.lv, d.open])), fit = nx.find((q) => q.x.s.who) || { x: eser[0] }, KAT = [['Zorluk 1–2', 0, 2], ['Zorluk 2,5', 2.5, 2.5], ['Zorluk 3', 3, 3], ['Zorluk 3,5–4', 3.5, 4], ['Zorluk 4,5–5', 4.5, 5], ['Zorluk 5,5–7', 5.5, 10]];
    box.replaceChildren(...KAT.map(([lv, a, z]) => [lv, eser.filter((x) => x.s.grade >= a && x.s.grade <= z)]).filter((a) => a[1].length).map(([lv, l]) => {
      const d = document.createElement('details'), m = document.createElement('summary'), b = document.createElement('div'); d.dataset.lv = lv;
      m.innerHTML = `${lv}<span>${l.filter(okItem).length}/${l.length}</span>`; b.className = 'grid'; b.append(...l.map((x) => eserCard(x)));
      d.open = was.has(lv) ? was.get(lv) : l.includes(fit.x); d.append(m, b); return d;
    }));
  }
  /* eskiden eklenmiş şarkıların zorluğu bir kez hesaplanıp saklanır */
  let grading = false;
  async function gradeLib() {
    if (grading) return; grading = true; let n = 0;
    try {
      for (const it of lib()) {
        if (it.gr) continue;
        let gr = null; try { const sc = await parse(new File([unB64(it.data)], it.name)); gr = libGrade(sc); } catch (e) { continue; }
        const all = store.get('kn-lib', []), q = all.find((x) => x.id === it.id); if (!q) continue;
        q.gr = gr; if (!store.set('kn-lib', all)) break; n++;
        await new Promise((ok) => setTimeout(ok, 60));
      }
    } finally { grading = false; }
    if (n && cur === 'home') home();
  }
  const libGrade = (sc) => ({ easy: gradeAt(sc, 'easy'), medium: gradeAt(sc, 'medium'), original: gradeAt(sc, 'original') });
  function home() {
    tabUI(); ders.homeUI(); mixUI(); roadUI();
    $('kulak').replaceChildren(...ku.cards());
    $('sight').replaceChildren(...NO.SIGHT.map(sightCard));
    $('bilgi').replaceChildren(...NO.BILGI.map(bilgiCard));
    const open = [...$('tek').children].map((d) => d.open), at = NO.TEKNIK_G.findIndex((_, g) => tek.some((x) => x.s.g === g && !okItem(x)));
    $('tek').replaceChildren(...NO.TEKNIK_G.map((t, g) => {
      const d = document.createElement('details'), m = document.createElement('summary'), b = document.createElement('div'), l = tek.filter((x) => x.s.g === g);
      m.innerHTML = `${esc(t)}<span>${l.filter(okItem).length}/${l.length}</span>`; b.className = 'grid'; b.append(...l.map((x) => starter(x)));
      d.open = open.length ? open[g] : g === Math.max(0, at); d.append(m, b); return d;
    }));
    $('beste').replaceChildren(...besteler.map((x) => starter(x)));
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
    eserUI();
    const mine = lib(); if (mine.some((x) => !x.gr)) gradeLib();
    $('mine').replaceChildren(...mine.map((it) => card(clean(it.title), (it.gr ? 'Zorluk ' + NUM(it.gr.original) + ' (kolay sürümü ' + NUM(it.gr.easy) + ')' : 'Orijinali: ' + (it.overall || '?')) + ' · ' + (it.measures || '?') + ' ölçü', clean(it.title) + '|' + it.notes, () => openLib(it), () => { store.set('kn-lib', store.get('kn-lib', []).filter((x) => x.id !== it.id)); home(); }, null, async () => { if (await openLib(it)) playSong(); })));
    $('home').classList.toggle('own', mine.length > 0); // kendi şarkıları varsa en üstte dursun
    if (!mine.length) $('mine').innerHTML = '<p class="mut">Henüz şarkı eklemedin.</p>';
    const r = store.get('kn2-last', null), box = $('resume');
    const src = r && r.src && (r.src.type === 'starter' ? starters.some((x) => x.s.id === r.src.id) : mine.some((x) => x.id === r.src.id));
    box.hidden = !src;
    if (src) {
      box.innerHTML = `<div><p>Kaldığın yer</p><h2>${esc(r.title)}</h2><p>${esc(r.next)}${r.plan ? ' · ' + esc(r.plan) : ''}</p></div><div class="hb"><button class="btn" type="button" data-r="devam">Devam et</button><button class="btn line" type="button" data-r="cal">▶ Şarkıyı çal</button></div>`;
      box.onclick = async (e) => {
        const q = e.target.closest('[data-r]'); if (!q) return;
        level = r.level;
        if (r.src.type === 'starter') openScore(starters.find((x) => x.s.id === r.src.id).s.make(), r.src, r.level); else await openLib(mine.find((x) => x.id === r.src.id), r.level);
        if (cur === 'song') { if (q.dataset.r === 'cal') playSong(); else openStep(nextStep()); }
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
    return t ? 'Bugün ' + min + ' dakika çalıştın' + (v.run > 1 ? ' · ' + v.run + ' gün üst üste' : '') : y ? v.run + ' gündür çalışıyorsun, bugün de çal' : '';
  }

  /* ---------- ana sayfa sekmeleri ---------- */
  let tab = store.get('kn3-tab', 'dersler');
  const BOLUM = { kulak: 'kulak', teknik: 'teknik', bilgi: 'bilgi', bugun: 'gun', oku: 'oku', ritim: 'ritim', pedal: 'pedal', yol: 'yol' };
  function tabUI() {
    if (!document.querySelector(`[data-tab="${tab}"]`)) tab = 'dersler';
    document.querySelectorAll('[data-tab]').forEach((x) => { x.hidden = x.dataset.tab !== tab; });
    [...$('tabs').children].forEach((b) => { if (b.dataset.t === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  function goTab(t) {
    const b = BOLUM[t]; tab = b ? 'alistirma' : t; store.set('kn3-tab', tab); if (cur !== 'home') show('home'); home(); window.scrollTo(0, 0);
    if (b) { const d = document.querySelector(`[data-b="${b}"]`); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } }
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) goTab(b.dataset.t); };

  /* ---------- günün çalışması: her gün biraz teknik, kulak, şarkı, okuma ve bilgi; karışık ---------- */
  function mixGet() {
    const d = dayKey(new Date()); let m = store.get('kn2-mix', null);
    if (!m || m.d !== d) {
      const n = ((m && m.n) || 0) + 1, x = warm.concat(tek).find((q) => !okItem(q)) || tek[n % tek.length], b = NO.BILGI.find((q) => !bil()[q.id]);
      m = { d, n, ok: {}, tek: x.s.id, bilgi: b ? b.id : NO.BILGI[n % NO.BILGI.length].id }; store.set('kn2-mix', m);
    }
    return m;
  }
  function mark(kind) { const m = mixGet(); if (m.ok[kind]) return; m.ok[kind] = 1; store.set('kn2-mix', m); if (mixRows(m).every((r) => m.ok[r.k])) toast('Günün çalışması bitti, eline sağlık!'); }
  const allSongs = () => songs.concat(eser, besteler);
  function songNow() {
    const r = store.get('kn2-song', null) || store.get('kn2-last', null), l = r && r.src && r.src.type === 'lib' ? lib().find((x) => x.id === r.src.id) : null;
    if (l) return { t: clean(l.title), go: () => openLib(l) };
    const x = (r && r.src && allSongs().find((q) => q.s.id === r.src.id && doneShare(q.key) < 1)) || (nextSongs(1)[0] || {}).x || songs[0];
    return { t: x.s.title, go: () => (x.s.who ? openEser(x) : openScore(x.s.make(), { type: 'starter', id: x.s.id })) };
  }
  function mixRows(m) {
    const x = warm.concat(tek).find((q) => q.s.id === m.tek) || tek[0], b = NO.BILGI.find((q) => q.id === m.bilgi) || NO.BILGI[0], so = songNow(), sl = sightLv(), read = m.n % 2 === 0;
    return [
      { k: 'tek', t: 'Teknik', s: x.s.title, d: '4 dk', go: () => openScore(x.s.make(), { type: 'starter', id: x.s.id }) },
      { k: 'kulak', t: 'Kulak', s: 'Günün kulağı: karışık 10 soru', d: '3 dk', go: () => ku.open('gun') },
      { k: 'sarki', t: 'Şarkı', s: so.t, d: '8 dk', go: so.go },
      read ? { k: 'oku', t: 'Nota okuma', s: 'İlk bakışta çal: ' + NO.SIGHT[sl].t, d: '3 dk', go: () => startSight(sl) } : { k: 'oku', t: 'Nota okuma', s: 'Nota bul: 12 soru', d: '3 dk', go: quizAsk },
      { k: 'bilgi', t: 'Bilgi', s: b.t, d: '2 dk', go: () => bilgiPage(b, 0) },
    ];
  }
  function mixUI() {
    const m = mixGet(), rows = mixRows(m), left = rows.filter((r) => !m.ok[r.k]);
    $('mix').innerHTML = `<p>${left.length ? 'Yaklaşık 20 dakika, beş küçük parça. Sırayla yap; konu değiştirmek öğrendiğini kalıcı yapar.' : 'Bugünlük bitti, eline sağlık! Yarın yenisi hazır olacak. İstersen şarkına devam et.'}</p>` + rows.map((r, i) => `<button type="button" class="mixr${m.ok[r.k] ? ' ok' : r === left[0] ? ' nx' : ''}" data-i="${i}"><i>${m.ok[r.k] ? '✓' : i + 1}</i><div><b>${r.t}</b><small>${esc(r.s)}</small></div><small>${r.d}</small></button>`).join('');
    $('mix').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { fail(''); rows[+b.dataset.i].go(); } };
  }

  /* ---------- yol haritası ---------- */
  const YOL = [
    { t: 'Başlangıç', d: 'Beş parmak yerinde, iki anahtarı okuyorsun, ana sesi duyuyorsun.', kulak: [['yon', 0], ['ev', 0], ['derece', 0], ['yanki', 0]], sight: [0, 1], bilgi: ['kulak', 'klavye', 'porte', 'sure', 'durus', 'calisma'], songs: [['Çok kolay'], 2] },
    { t: '1. basamak', d: 'Başparmak geçişi, üç ana akor, iki el birlikte kolay şarkılar.', kulak: [['ev', 1], ['derece', 1], ['akor', 0], ['olcu', 0], ['yaz', 0], ['fark', 0], ['yanki', 1]], sight: [2], bilgi: ['olcu', 'isaret', 'major', 'desifre'], songs: [['Kolay'], 2] },
    { t: '2. basamak', d: 'İki oktav gamlar, pedal, iki elle ilk bakışta okuma.', kulak: [['derece', 2], ['akor', 1], ['aralik', 1], ['yaz', 1], ['yuru', 1], ['anlat', 0], ['yanki', 2]], sight: [3], bilgi: ['minor', 'aralik', 'akor', 'anlatim'], songs: [['Kolay–Orta'], 2] },
    { t: '3. basamak', d: 'Diyezli ve bemollü tonlar, eşlik kalıpları, orta seviye eserler.', kulak: [['akor', 2], ['aralik', 2], ['yaz', 2], ['yuru', 2], ['fark', 2], ['anlat', 1], ['yanki', 3]], sight: [4], bilgi: ['islev'], songs: [['Orta', 'Zor'], 3] },
  ];
  function roadUI() {
    let at = -1;
    $('yol').replaceChildren(...YOL.map((y, g) => {
      const T = (g ? [] : warm).concat(tek.filter((x) => x.s.g === g)), sg = songs.concat(eser).filter((x) => y.songs[0].includes(x.s.level) && okItem(x)).length;
      const rows = [['teknik', 'Teknik', T.filter(okItem).length, T.length], ['kulak', 'Kulak', y.kulak.filter(([id, l]) => ku.best(id, l) >= 2).length, y.kulak.length], ['teknik', 'İlk bakışta çal', y.sight.filter((l) => sightOk(l)).length, y.sight.length], ['sarki', 'Şarkı', Math.min(sg, y.songs[1]), y.songs[1]], ['bilgi', 'Bilgi', y.bilgi.filter((b) => bil()[b]).length, y.bilgi.length]];
      const p = rows.reduce((a, r) => a + r[2] / r[3], 0) / rows.length; if (p < 1 && at < 0) at = g;
      const e = document.createElement('section'); if (at === g) e.className = 'at';
      e.innerHTML = `<h3>${y.t}<span>${p >= 1 ? '✓ bitti' : '%' + Math.floor(p * 100)}</span></h3><p>${y.d}</p><div class="meter"><i style="width:${Math.round(p * 100)}%"></i></div>${rows.map((r) => `<button type="button" class="yl${r[2] >= r[3] ? ' ok' : ''}" data-t="${r[0]}"><b>${r[1]}</b><span>${r[2] >= r[3] ? '✓' : r[2] + '/' + r[3]}</span></button>`).join('')}`;
      e.onclick = (v) => { const b = v.target.closest('[data-t]'); if (b) goTab(b.dataset.t); };
      return e;
    }));
  }

  /* ---------- müzik bilgisi ---------- */
  const bil = () => store.get('kn2-bilgi', {});
  function bilgiCard(b) {
    const d = card(b.t, b.s, 'b:' + b.id, () => bilgiPage(b, 0), null, b.id); d.querySelector('.meter').remove();
    if (bil()[b.id]) { const s = document.createElement('span'); s.className = 'bok'; s.textContent = '✓ bitti'; d.querySelector('button').append(s); }
    return d;
  }
  function bilgiPage(b, i, a) {
    over(); const n = b.p.length, tot = n + b.q.length, nxt = NO.BILGI[NO.BILGI.indexOf(b) + 1];
    const top = `<p class="mut">${esc(b.t)} · ${i + 1}/${tot}</p>`, back1 = `<button class="btn line" data-a="${i ? 'prev' : 'x'}">${i ? 'Geri' : 'Kapat'}</button>`;
    const act = (k) => {
      if (k === 'x') { unOver(); home(); return; }
      if (k === 'prev') return bilgiPage(b, i - 1);
      if (k === 'next') { if (i + 1 < tot) return bilgiPage(b, i + 1); return bilgiEnd(b, nxt); }
      if (a == null) bilgiPage(b, i, +k); else bilgiPage(b, i, a);
    };
    if (i < n) { sheet(`${top}<h2>${b.p[i][0]}</h2>${b.p[i][1]()}<div class="row end">${back1}<button class="btn" data-a="next">${i === n - 1 ? 'Sorulara geç' : 'İleri'}</button></div>`, act); $('sheetIn').scrollTop = 0; return; }
    const [q, o, r, why] = b.q[i - n], done = a != null;
    sheet(`${top}<h2>${q}</h2><div class="kopt">${o.map((t, k) => `<button type="button" class="ko${done ? (k === r ? ' ok' : k === a ? ' no' : ' dim') : ''}" data-a="${k}">${t}</button>`).join('')}</div><p class="heardbig" role="status" style="color:var(--${a === r ? 'ok' : 'bad'})">${done ? (a === r ? '✓ Doğru. ' : '✗ ') + why : ''}</p><div class="row end">${back1}${done ? `<button class="btn" data-a="next">${i + 1 < tot ? 'Sıradaki' : 'Bitir'}</button>` : ''}</div>`, act);
  }
  function bilgiEnd(b, nxt) {
    const v = bil(); v[b.id] = 1; store.set('kn2-bilgi', v); mark('bilgi'); home();
    sheet(`<h2>“${esc(b.t)}” bitti</h2><p>${nxt ? 'Sıradaki ders: ' + esc(nxt.t) + '. Bugünlük bu kadar da yeter; yarın devam edebilirsin.' : 'Bütün dersleri bitirdin. Arada bir dönüp bakmak iyi gelir.'}</p><div class="row end"><button class="btn${nxt ? ' line' : ''}" data-a="x">Tamam</button>${nxt ? '<button class="btn" data-a="n">Sıradaki ders</button>' : ''}</div>`, (k) => { if (k === 'n') bilgiPage(nxt, 0); else unOver(); });
  }

  /* ---------- müzik kulağı ---------- */
  const ku = NO.Kulak.UI({
    store, over, unOver, stars: (n) => starTxt(n), day: (s) => dayAdd(s),
    sheet(h, a) { sheet(h, a); },
    play(ev, end) { hush(); audio.ensure(); L.play = true; player.play({ events: ev, ticks: [], from: 0, end, spb: 1, onEnd: () => { L.play = false; } }); },
    card(t, d, fn, best, id) { const c = card(t, d, 'k:' + id, fn, null, id); c.querySelector('.meter').remove(); if (best) c.querySelector('button').insertAdjacentHTML('beforeend', `<span>${Array.from({ length: id === 'yanki' ? NO.ECHO_LV.length : 3 }, (_, i) => starTxt(best[i])).join(' ')}</span>`); return c; },
    echo: (lv) => startEcho(lv),
    saved(id) { if (id) mark('kulak'); home(); },
  });
  function startEcho(lv) {
    base = NO.echoSong(lv); base.src = null; songKey = ''; prepare('original');
    const st = { id: null, quiz: 'echo', echo: true, lv, title: 'Yankı · ' + NO.ECHO_LV[lv], sec: -2, hand: 'R', from: 0, to: base.endBeat, mode: 'wait', pct: 100 };
    plan = { sections: [], steps: [st], whole: [] }; L.ph = -1;
    openStep(st, true); begin('wait');
  }
  /* Yankı: sıradaki ezgiyi çal, sonra dinle */
  function echoPlay(i, key) {
    const st = L.step, l = L.lesson; if (!l || l.done) return;
    clearTimeout(L.et); player.stop(); L.ph = i; L.halt = true; const m = base.measures[i], T = base.tonic, k = base.min ? 3 : 4, spb = 60 / base.tempo, ev = [];
    let t = 0; if (key) { ev.push(...NO.Kulak.cadence(T, base.min)); t = 2.9; }
    for (const n of L.notes) if (n.start >= m.start - 0.01 && n.start < m.start + m.length - 0.01) ev.push({ midi: n.midi, start: t + (n.start - m.start) * spb, dur: n.dur * spb, vel: 1 });
    echoUI(); say('');
    player.play({ events: ev, ticks: [], from: 0, end: t + m.length * spb, spb: 1, onEnd: () => { if (L.step === st && L.lesson === l && cur === 'lesson' && L.ph === i && $('settings').hidden) { L.halt = false; L.last = performance.now(); echoUI(); } } });
  }
  function echoUI() {
    const l = L.lesson, m = base.measures[L.ph]; if (!m || !l) return;
    const gs = l.groups.filter((g) => g.start >= m.start - 0.01 && g.start < m.start + m.length - 0.01), first = gs[0];
    $('cover').innerHTML = `<p>${L.halt ? 'Dinle…' : 'Şimdi sen çal'}</p><div>${gs.map((g) => `<i class="${g.state === 1 ? 'ok' : g === l.cur && !L.halt ? 'at' : ''}">${g.state ? esc(nm(g.midis[0])) : g === first || (g === l.cur && L.help) ? esc(nm(g.midis[0])) : '?'}</i>`).join('')}</div><p class="mut" style="font-size:16px">Ezgi ${L.ph + 1}/${base.measures.length} · ${base.keyTr}</p>`;
    $('now').textContent = L.halt ? 'Önce kulağınla takip et, içinden söyle' : l.cur === first ? 'İlk nota: ' + nm(first.midis[0], true) + '. Gerisini kulağınla bul' : 'Sıradaki yukarıda mı, aşağıda mı?';
    L.markKey = ''; L.dirty = true;
  }

  /* ---------- ilk bakışta çal (deşifre) ---------- */
  const sightSt = () => store.get('kn2-sight', {}); // seviye -> art arda iyi çalınan parça sayısı (3 olunca bitti)
  const sightOk = (l) => (sightSt()[l] || 0) >= 3;
  const sightLv = () => { const i = NO.SIGHT.findIndex((_, l) => !sightOk(l)); return i < 0 ? NO.SIGHT.length - 1 : i; };
  function sightCard(x, l) {
    const c = card(x.t, x.d, 's:' + l, () => startSight(l), null, 'd' + l); c.querySelector('.meter').remove();
    c.querySelector('button').insertAdjacentHTML('beforeend', `<span${sightOk(l) ? ' class="bok"' : ''}>${sightOk(l) ? '✓ üç iyi okuma' : (sightSt()[l] || 0) + '/3 iyi okuma'}</span>`);
    return c;
  }
  function startSight(l) {
    base = NO.sightSong(l); base.src = null; songKey = ''; prepare('original');
    const both = base.notes.some((n) => n.hand === 'L') && base.notes.some((n) => n.hand === 'R');
    const st = { id: null, sight: l, title: NO.SIGHT[l].t + ' · ' + base.keyTr, sec: -2, hand: both ? 'both' : 'R', from: 0, to: base.endBeat, mode: 'tempo', pct: 100 };
    plan = { sections: [], steps: [st], whole: [] };
    openStep(st, true); $('speed').value = '100'; spdUI(); audio.ensure(); say(''); $('lProg').style.width = '0';
    sheet(`<h2>İlk bakışta çal</h2><p>Bu parçayı daha önce hiç görmedin. <b>30 saniye bak</b>, sonra durmadan çal. Yanlış bassan da geri dönme: vuruş hiç durmasın.</p><ul class="pl"><li>Ton: <b>${base.keyTr}</b>${base.fifths ? ' (' + Math.abs(base.fifths) + (base.fifths > 0 ? ' diyez' : ' bemol') + ')' : ''}</li><li>Ölçü: <b>${base.measures[0].beats}/4</b></li><li>Parmak numarası yalnız ilk notada yazar; elin yerinden kalkmaz.</li></ul><div class="row end"><button class="btn line" data-a="x">Vazgeç</button><button class="btn" data-a="go">Bakmaya başla</button></div>`, (a) => { if (a === 'x') return back(); L.look = performance.now(); $('btnPass').hidden = false; $('btnPass').textContent = 'Hazırım ›'; showFirst(); if (!midiN) openMic(); frame(); });
  }
  /* bakarken: ellerin duracağı ilk tuşlar */
  function showFirst() { const f = ['L', 'R'].map((h) => L.notes.find((n) => n.hand === h)).filter(Boolean); L.first = f; }
  function lookEnd() { if (!L.look) return; L.look = 0; $('btnPass').textContent = 'Atla ›'; $('btnPass').hidden = true; begin('tempo'); }
  const LOOK = ['Donanıma bak: hangi sesler siyah tuş?', 'İlk notayı bul, elini koy', 'Adım adım mı gidiyor, atlıyor mu?', 'En zor ölçünün ritmini içinden say', 'Parmakların hazır, nefes al'];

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
  function noteHear(b) {
    const on = b.textContent !== b.dataset.t; hush(); if (on) return;
    const x = NO.parsePlay(b.dataset.n); audio.ensure(); b.textContent = '■ Durdur'; L.play = true;
    player.play({ events: x.events, ticks: [], from: 0, end: x.end, spb: 1, onEnd: () => hush() });
  }
  let pt = null;
  function pedOff() { pt = null; if (cur === 'home' || cur === 'kurs') mic.stop(); }
  const ptSay = (t, h, cls) => { if (t) $('ptT').innerHTML = t; $('ptH').textContent = h || ''; $('ptH').style.color = cls ? 'var(--' + cls + ')' : ''; };
  async function pedTry() {
    const go = $('ptGo');
    if (midiN) { pt = { cable: 0 }; ptSay('Şimdi pedala bas.', ''); return; }
    ptSay('Mikrofon açılıyor…'); go.disabled = true;
    const ok = await openMic(); if (!$('ptGo') || $('ptGo') !== go || ($('sheet').hidden && cur !== 'kurs')) { pedOff(); return; } // bu arada sayfa değişti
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
  function quizAsk() {
      over(); sheet('<h2>Nota bul</h2><p>Sarı çizgideki notayı oku ve tuşuna bas. Yanlış basarsan ya da takılırsan doğru tuşu gösteririm.</p>' + (weakest().length ? '<p>En çok karıştırdıkların: <b>' + weakest().map((m) => esc(nm(m, true))).join(', ') + '</b>. Bunları daha sık soracağım.</p>' : '') + '<div class="row end"><button class="btn line" data-a="x">Vazgeç</button><button class="btn line" data-a="both">Karışık</button><button class="btn line" data-a="L">Sol el (Fa anahtarı)</button><button class="btn" data-a="R">Sağ el (Sol anahtarı)</button></div>', (k) => { unOver(); if (k !== 'x') startQuiz(k); });
  }
  function quizCard() {
    const d = card('Nota bul', 'Notanın adı ve tuşu gizli: oku, doğru tuşu bul. 12 soru. Nota okumayı en hızlı bu öğretir.', 'quiz', quizAsk);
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
    try { const sc = await parse(new File([unB64(it.data)], it.name)); sc.title = clean(it.title); openScore(sc, { type: 'lib', id: it.id }, lv); return true; } catch (e) { fail('Bu şarkı açılamadı: ' + (e.message || '')); }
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
        all.push({ id, name: f.name, title: sc.title, data: toB64(buf), added: Date.now(), score: o.avg + z.avg * 0.5 + Math.min(2, sc.notes.length / 1000), overall: o.overall, easyOverall: z.overall, gr: libGrade(sc), notes: sc.notes.length, measures: sc.measures.length });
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
    NO.assignFingers(L.notes, lv !== 'original' || base.sade);
    L.ped = NO.pedalSpans(base, L.notes); L.ring = NO.pedalRing(L.ped, L.notes);
    L.pos = { R: NO.Hands.positionsOf(L.notes, 'R', base.fifths), L: NO.Hands.positionsOf(L.notes, 'L', base.fifths) };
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
  const saveLast = () => {
    const v = { src: base.src, title: base.title, level, next: stepName(nextStep()), plan: planText() }; store.set('kn2-last', v);
    if (v.src && (v.src.type === 'lib' || allSongs().some((x) => x.s.id === v.src.id))) store.set('kn2-song', v); // günün çalışmasında hep aynı şarkıya dönülsün
  };

  const nextStep = () => { const t = today(); if (t && t.next) return t.next; const s = starsOf(songKey, level); return plan.steps.find((x) => !s[x.id]) || plan.steps[plan.steps.length - 1]; };
  const stepName = (st) => (st.title ? st.title : st.sec >= 0 ? 'Bölüm ' + (st.sec + 1) + ' · ' + HAND[st.hand] : st.mode === 'wait' ? 'Tamamı · seni beklerim' : 'Tamamı · tempoda %' + st.pct);
  /* klavyenin tamamı; telefonda uçları kesilir ki yazı okunsun */
  function keyMap(mk) {
    let [lo, hi] = { 88: [21, 108], 76: [28, 103], 61: [36, 96] }[S.size]; const ms = [...mk.keys()];
    if (window.innerWidth < 700) { lo = Math.max(lo, Math.min(36, Math.floor(Math.min(...ms) / 12) * 12)); hi = Math.min(hi, Math.max(84, Math.ceil(Math.max(...ms) / 12) * 12)); }
    return NO.Hands.doMap(mk, { lo, hi, style: style() });
  }
  /* her şarkıda: hangi tuşlar kullanılıyor, eller nereden başlıyor, yazan Do'lar piyanoda hangileri */
  function whereUI() {
    const ns = L.notes, box = $('doYer'); box.hidden = !!base.rhythm || !ns.length; if (box.hidden) return;
    const mk = new Map(), D = S.names === 'letter' ? 'C' : 'Do'; for (const h of ['L', 'R']) for (const n of ns) if (n.hand === h) mk.set(n.midi, { hand: h, soft: true });
    const first = ['L', 'R'].map((h) => { const f = ns.filter((n) => n.hand === h), t = Math.min(...f.map((n) => n.start)); return f.filter((n) => n.start < t + 0.04).sort((a, b) => a.midi - b.midi); }).filter((x) => x.length);
    for (const f of first) for (const n of f) mk.set(n.midi, { hand: n.hand, name: f.length === 1 ? esc(NO.noteName(n, style())) : '' });
    const dos = [...new Set(ns.map((n) => n.midi))].filter((m) => m % 12 === 0).sort((a, b) => a - b);
    box.innerHTML = `<h2>Hangi tuşlar?</h2>${keyMap(mk)}<div class="yer">${first.map((f) => `<p><em class="${f[0].hand}">${HAND[f[0].hand]} başlarken: ${f.map((n) => esc(NO.noteName(n, style()) + ' ' + n.octave)).join(' + ')}</em> ${esc(NO.Hands.whereLong(f[0].midi, style()))}${f[0].finger ? ' ' + f[0].finger + '. parmak.' : ''}</p>`).join('')}</div>${dos.length ? `<p class="mut">Bu şarkıdaki ${D}’lar: ${dos.map((m) => m === 60 ? `<b>${D} 4</b> Orta ${D}` : `<b>${D} ${NO.Hands.doNo(m)}</b> ${esc(NO.Hands.whereShort(m, style()))}`).join(' · ')}</p>` : ''}`;
  }

  /* şarkı bitirdiklerinden çok daha zorsa söyle, ara basamak öner */
  function hardUI() {
    const box = $('zor'); box.hidden = true; if (base.rhythm || base.fixed) return '';
    const st = allSongs().find((x) => base.src && x.s.id === base.src.id), ov = level === 'original' && st ? gradeOf(st, level) : NO.grade(base, L.notes), me = myLevel(), dif = ov - Math.max(1, me.g);
    if (dif <= 1.5 || doneShare(songKey) >= 0.6) return ov;
    const nx = nextSongs(1, songKey)[0], ez = level === 'easy' ? null : NO.grade(base, NO.simplify(base, 'easy'));
    box.innerHTML = `<p><b>Bu sana şimdilik zor olabilir.</b> Zorluğu ${NUM(ov)}; ${me.g ? 'bitirdiğin en zor şarkı ' + NUM(me.g) + ' (' + esc(me.t) + ').' : 'henüz bitirdiğin bir şarkı yok.'} Yine de çalabilirsin, ama yavaş yavaş.</p><div class="row wrap">${ez != null && ez < ov ? `<button class="btn line" type="button" data-z="easy">Kolay sürümünü çal (${NUM(ez)})</button>` : ''}${nx ? `<button class="btn line" type="button" data-z="next">Önce şunu çal: ${esc(nx.x.s.title)} (${NUM(nx.g)})</button>` : ''}</div>`;
    box.hidden = false;
    box.onclick = (e) => { const b = e.target.closest('[data-z]'); if (!b) return; if (b.dataset.z === 'easy') { setLevel('easy'); songUI(); } else if (nx.x.s.who) openEser(nx.x); else openScore(nx.x.s.make(), { type: 'starter', id: nx.x.s.id }); window.scrollTo(0, 0); };
    return ov;
  }
  /* ---------- şarkıyı çal: alıştırma, bölüm, açıklama yok; baştan sona, istediğin hızda ---------- */
  const elVar = (h) => L.notes.some((n) => n.hand === h);
  const calGet = () => Object.assign({ pct: 60, hand: 'both', mode: 'tempo' }, store.get('kn3-cal', {})[songKey + '|' + level]);
  const calPut = (o) => { const a = store.get('kn3-cal', {}); a[songKey + '|' + level] = Object.assign(calGet(), o); store.set('kn3-cal', a); };
  function playSong() {
    const o = calGet(), e = base.measures[base.measures.length - 1], hand = elVar('R') && elVar('L') ? o.hand : elVar('R') ? 'R' : 'L';
    saveLast(); openStep({ id: null, cal: true, title: 'Baştan sona', sec: -2, hand, from: 0, to: e.start + e.length, mode: o.mode, pct: o.pct }, true); begin(o.mode);
  }
  const SPEEDS = [...$('speed').options].map((x) => +x.value);
  const yanHiz = (v, d) => SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(v) + d))];
  function calUI() {
    const o = calGet(), iki = elVar('R') && elVar('L'); $('calK').hidden = !!(base.rhythm || base.drill); if ($('calK').hidden) return;
    $('calHiz').textContent = '%' + o.pct; $('calEl').hidden = !iki;
    [...$('calEl').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === o.hand));
    $('calM').disabled = o.pct === SPEEDS[0]; $('calP').disabled = o.pct === SPEEDS[SPEEDS.length - 1];
  }
  $('btnCal').onclick = () => playSong();
  $('calM').onclick = () => { calPut({ pct: yanHiz(calGet().pct, -1) }); calUI(); };
  $('calP').onclick = () => { calPut({ pct: yanHiz(calGet().pct, 1) }); calUI(); };
  $('calEl').onclick = (e) => { const b = e.target.closest('button'); if (b) { calPut({ hand: b.dataset.v }); calUI(); } };

  function songUI() {
    whereUI(); calUI(); const zor = hardUI();
    $('sTitle').textContent = base.title;
    [...$('segLevel').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === level));
    $('segLevel').hidden = !!(base.rhythm || base.fixed);
    $('sInfo').textContent = base.rhythm ? 'Tek tuş: Orta Do. Bütün iş zamanında basmak ve yeterince tutmak.' : base.drill ? base.tip.replace(/<[^>]+>/g, '') : base.fixed ? 'Alıştırma: her notayı yazan parmakla çal.' : ((base.levelDesc || {})[level] || NO.LEVELS[level].desc) + ' ' + base.measures.length + ' ölçü.' + (S.pedal !== 'off' && L.ped.length ? ' Pedal işaretli.' : '') + (zor ? ' Zorluk ' + NUM(zor) + '/10.' : '');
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
    L.look = 0; clearTimeout(L.et); $('btnPass').textContent = 'Atla ›'; $('cover').hidden = !st.echo; $('btnRe').textContent = st.echo ? 'Tekrar dinle' : 'Baştan'; $('cover').textContent = '';
    if (st.sight != null || st.first) { const f = new Set(); for (const n of L.notes) { if (f.has(n.hand)) n.finger = 0; f.add(n.hand); } }
    L.halt = true; // "başla" denip mikrofon açılana kadar basışlar sayılmaz
    $('lTitle').textContent = base.title; $('lSub').textContent = stepName(st) + (st.sec >= 0 ? ' · ölçü ' + base.measures[plan.sections[st.sec].a].number + '–' + base.measures[plan.sections[st.sec].b].number : '');
    const eski = L.pct; $('speed').value = st.mode === 'tempo' || st.cal ? String(st.pct) : (!st.kurs && L.pct) || '60'; L.pct = st.kurs || st.cal ? eski : st.mode === 'tempo' ? L.pct : $('speed').value;
    applyLook(); stage.set(base, L.notes, st.hand, st.from, st.to, pedOf(st));
    L.lesson = new NO.Lesson({ mode: 'wait', groups: NO.makeGroups(L.notes, st.hand, st.from, st.to) });
    $('segMode').hidden = !!(st.quiz || st.rhythm || st.sight != null || st.kurs); document.querySelector('.spd').hidden = !!(st.quiz || st.rhythm || st.sight != null || (st.kurs && st.mode !== 'tempo'));
    $('now').textContent = ''; L.pz = null; L.from = st.from; pbUI(); spdUI();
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
  const pedOf = (st) => (st && !st.quiz && !st.rhythm && st.sight == null && L.ped && (base.drill || S.pedal === 'on' || (S.pedal === 'both' && st.hand === 'both')) ? L.ped : []);
  /* Pedallı yerde "Beni bekle" de akar: basınca nota süresi kadar yürür (ayak ne zaman basılı, ne zaman kalkar görülür), sıradaki notada durup bekler */
  const flows = () => L.mode === 'wait' && !!L.step && !!L.step.cal || L.mode === 'wait' && !!L.step && pedOf(L.step).some((p) => p.a < L.step.to - 0.01 && p.b > L.step.from + 0.01);
  /* akış nereye kadar: sıradaki nota, o yoksa son sesin ya da pedalın bittiği yer */
  function flowEnd(l) {
    if (l.cur) return l.cur.start;
    const g = l.groups[l.groups.length - 1], p = L.ped.find((x) => x.a <= g.start + 0.05 && x.b > g.start + 0.05);
    return Math.min(L.step.to, Math.max(...g.notes.map((n) => n.start + n.dur), p ? p.b : 0));
  }
  /* pedal dersinde akarken ayağa ne yapacağını söyle; sıradaki notayı bir vuruş kala göster */
  function flowSay(l, beat) {
    const u = 4 / base.measures[0].beatType, left = flowEnd(l) - beat;
    return !base.drill || beat <= l.groups[0].start + 0.001 || left < (l.cur ? u + 0.01 : 0.01) ? '' : NO.pedalAt(L.ped, beat + 0.06) === 'hold' ? 'hold' : 'up';
  }
  const partOf = (i) => { const p = (base.parts || []).filter((x) => x[0] <= i).pop(); return p ? ' · ' + p[1] : ''; };
  const FNAME = ['', 'başparmak', 'işaret', 'orta', 'yüzük', 'serçe'];
  const elPic = (st) => {
    const hs = st.hand === 'both' ? ['L', 'R'] : [st.hand], all = new Map(); // derste iki el tek klavyede gösterilir
    return hs.map((h) => {
      const f = inStep().find((n) => n.hand === h); if (!f) return '';
      const p = L.pos[h].find((x) => x.notes.includes(f)); if (!p) return '';
      const mk = new Map(); p.keys.forEach((v, fg) => mk.set(v.midi, { hand: h, finger: fg, plays: v.midi === f.midi }));
      mk.forEach((v, m) => all.set(m, v));
      return `<div><h3>${HAND[h]}: ${f.finger}. parmak (${FNAME[f.finger]}) ${f.midi === 60 ? 'Orta Do' : nm(f.midi)} tuşunda. <span class="mut">${esc(f.midi === 60 ? '' : cap(st.kurs ? NO.Hands.whereLong(f.midi, style()) : NO.Hands.whereFromMiddleC(f.midi, style())))}</span></h3>${st.kurs ? '' : NO.Hands.miniKeyboard(mk, { nameStyle: style() })}</div>`;
    }).join('') + (st.kurs && all.size ? NO.Hands.miniKeyboard(all, { nameStyle: style() }) : '');
  };
  function intro() {
    const st = L.step, hs = st.hand === 'both' ? ['L', 'R'] : [st.hand], kb = elPic(st);
    sheet(`<h2>${esc(stepName(st))}</h2><p>${st.mode === 'tempo' ? 'Önce bir ölçü sayacağım, sonra nota akacak. Çizgiye gelen notayı çal.' : 'Sen doğru tuşa basana kadar beklerim.' + (flows() ? ' Basınca nota akar, sıradaki notada yine dururum: çizgiye gelmeden basma.' : '')} ${st.rhythm ? 'Notanın altındaki sayı, basacağın vuruş. “2-3” yazıyorsa 2’de bas, 3 bitene kadar tut. “ve”, iki vuruşun tam ortası. Sesli sayarak çal.' : 'Parmaklar: başparmak 1, serçe 5.' + (hs.includes('L') ? ' <b>Sol elde sıra tersinedir:</b> serçe (5) en solda, başparmak (1) en sağda durur.' : '')}</p>${base.tip ? `<p class="tipbox">${base.tip}</p>` : pedOf(st).some((p) => p.a < st.to && p.b > st.from) ? '<p class="tipbox"><b>Pedal:</b> alttaki mor çizgi boyunca ayağın basılı durur, “yenile” yazan yerde kaldırıp hemen geri basarsın. Zor gelirse önce pedalsız çal.</p>' : ''}${st.hand === 'both' && base.fixed && !base.drill && !midiN && !Object.keys(store.get('kn2-tini', null) || {}).length ? '<p class="tipbox">Piyanonun sesini daha tanımıyorum. Önce sağ ve sol eli ayrı ayrı çal, sonra iki eli birlikte daha doğru duyarım.</p>' : ''}<div class="hands">${kb}</div><div class="row end"><button class="btn line" data-a="demo">Önce dinle</button><button class="btn" data-a="go">Elim hazır, başla</button></div>`, (a) => begin(a === 'demo' ? 'demo' : st.mode));
  }
  function sheet(html, act) {
    $('sheetIn').innerHTML = html; $('sheet').hidden = false;
    $('sheetIn').onclick = (e) => { const q = e.target.closest('[data-p]'); if (q) return listen(q); const h = e.target.closest('[data-h]'); if (h) return pedHear(h); const x = e.target.closest('[data-n]'); if (x) return noteHear(x); const b = e.target.closest('[data-a]'); if (b) { hush(); $('sheet').hidden = true; act(b.dataset.a); } };
    const f = $('sheetIn').querySelector('.row .btn:last-child'); if (f) f.focus({ preventScroll: true });
  }

  async function begin(mode, at) {
    audio.ensure(); const st = L.step; L.want = mode;
    if (mode !== 'demo' && !midiN) { say('Mikrofon açılıyor…'); await openMic(); }
    if (cur !== 'lesson' || L.step !== st) return;
    run(mode, at);
    if (!$('settings').hidden) stopRun(); // bu arada ayarlar açıldıysa çalma onu beklesin
  }

  function stopRun() { if (L.step && L.step.cal && L.mode !== 'wait' && !L.halt) return dur(false); player.stop(); $('count').hidden = true; if (L.mode !== 'wait' && L.lesson) L.halt = true; }

  /* çalma yeri: durdur, devam et, ölçüye git */
  const olcu = (b) => NO.measureIndexAt(base, Math.max(0, b));
  function dur(user) {
    if (L.halt || L.pz != null) return;
    L.pz = player.playing ? player.currentBeat() : L.beat; L.pzU = user; player.stop(); L.halt = true; $('count').hidden = true; pbUI(); if (user) say('Durdu');
  }
  function devam() {
    if (L.pz == null) return; const b = Math.max(L.step.from, L.pz), l = L.lesson; audio.ensure();
    if (L.mode === 'demo' || !l) return begin(L.mode, base.measures[olcu(b)].start);
    L.pz = null; L.halt = false; L.last = performance.now(); say('');
    if (L.mode === 'tempo') { // ölçünün başından, sayarak gir
      const m = Math.max(L.from, base.measures[olcu(b)].start); L.aim = null;
      l.groups.forEach((g) => { if (g.start >= m - 0.01) { g.state = 0; g.ok = new Set(); g.off = g.err = null; g.part = false; g.notes.forEach((n) => L.marks.delete(n.id)); } });
      l.idx = Math.max(0, l.groups.findIndex((g) => g.start >= m - 0.01)); l.done = false; L.from = m; tempoPlay(m); prompt();
    }
    pbUI(); frame(); if (!midiN && !mic.on) openMic();
  }
  const pbG = { i: -1 };
  function pbUI() {
    const st = L.step, on = !!(st && st.cal); $('pBar').hidden = !on; $('lesson').classList.toggle('calan', on); if (!on) return;
    const b = $('pDur'), p = L.pz != null; b.textContent = p ? '▶ Devam' : '❚❚ Dur'; b.classList.toggle('line', !p);
    $('pYer').max = base.measures.length - 1; pbG.i = -1; pbYer(L.beat);
    $('segEl').hidden = !(elVar('R') && elVar('L')); [...$('segEl').children].forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === st.hand));
  }
  function pbYer(beat) { const i = olcu(beat); if (i === pbG.i || pbG.tut) return; pbG.i = i; $('pYer').value = i; $('pOl').textContent = 'Ölçü ' + base.measures[i].number + '/' + base.measures[base.measures.length - 1].number; }
  $('pDur').onclick = () => { if (L.pz != null) devam(); else if (!L.halt) dur(true); };
  $('pYer').oninput = () => { // sürüklerken nota da gitsin
    const i = +$('pYer').value; pbG.tut = false; pbG.i = -1; if (!L.halt) dur(true); player.stop(); L.beat = base.measures[i].start; L.pz = L.beat; pbYer(L.beat); pbG.tut = true; L.dirty = true; frame();
  };
  $('pYer').onchange = () => { pbG.tut = false; begin(L.mode, base.measures[+$('pYer').value].start); };
  $('segEl').onclick = (e) => {
    const x = e.target.closest('button'); if (!x || !L.step.cal || x.dataset.v === L.step.hand) return;
    const at = burasi(); L.step.hand = x.dataset.v; calPut({ hand: x.dataset.v }); player.stop(); L.halt = true;
    applyLook(); stage.set(base, L.notes, L.step.hand, L.step.from, L.step.to, pedOf(L.step)); showKeys(); begin(L.mode, at);
  };
  /* şu anki ölçünün başı */
  const burasi = () => { const b = L.pz != null ? L.pz : player.playing ? player.currentBeat() : L.beat; return base.measures[olcu(Math.max(L.from, b))].start; };

  const kabul = (spb) => (S.time === 'easy' ? Math.max(0.35, Math.min(0.5, spb * 0.45)) : 0.3);
  /* hız: çalarken de değişir, şarkı kaldığı yerden sürer */
  function setSpeed(v) {
    $('speed').value = String(v); if (L.step && L.step.cal) calPut({ pct: +v }); else L.pct = String(v);
    L.low = Math.min(L.low || 999, +v); spdUI();
    if (!$('sheet').hidden || !L.step) return;
    const spb = 60 / (base.tempo * +v / 100); if (L.lesson) { L.lesson.spb = spb; if (L.mode === 'tempo') L.lesson.win = kabul(spb); }
    if (player.playing && (L.mode === 'tempo' || L.mode === 'demo')) player.setSpeed(spb);
  }
  function spdUI() { const v = +$('speed').value; $('spdM').disabled = v === SPEEDS[0]; $('spdP').disabled = v === SPEEDS[SPEEDS.length - 1]; }

  function tempoPlay(at) {
    const ms = base.measures, st = L.step, spb = L.lesson.spb, m = ms[NO.measureIndexAt(base, at)], full = Math.max(...ms.slice(0, 3).map((x) => x.length)), u = 4 / m.beatType >= 1 ? 4 / m.beatType : full >= 1.5 && m.beats % 3 === 0 ? 1.5 : 0.5;
    const n = Math.max(2, Math.round(full / u)), from = at - n * u - (m.length < full ? m.length % u : 0), ticks = [];
    for (let i = 0; i < n; i++) ticks.push({ beat: at - (n - i) * u, accent: i === 0 });
    // mikrofon dinlerken metronom sesi karışmasın: sadece baştaki sayma duyulur, sonrası ekranda atar
    if (midiN) for (let i = 0; ; i++) { const b = at + i * u; if (b >= st.to - 0.01) break; ticks.push({ beat: b, accent: i % n === 0 }); }
    L.unit = u; L.beat = from;
    player.play({ events: [], ticks, metronome: true, from, end: st.to + 8 / spb, spb });
  }

  function run(mode, at) {
    player.stop(); hush(); rec.drop(); L.hold = null; $('count').hidden = true;
    const st = L.step; if (!st) return; L.from = at == null ? st.from : at; L.pz = null; if (st.cal) calPut({ mode });
    L.mode = L.want = mode; L.halt = false; L.aim = null; L.fin = null; L.fs = ''; L.at = -1e9; L.marks = new Map(); L.last = performance.now(); L.dirty = true; L.help = false; L.src = '';
    [...$('segMode').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === mode));
    $('btnPass').hidden = mode !== 'wait'; $('btnYer').hidden = mode !== 'wait' || !!(st.quiz || st.echo || st.rhythm || st.sight != null || (st.kurs && st.names === 0));
    const pct = +$('speed').value, spb = 60 / (base.tempo * pct / 100); L.low = pct;
    say('');
    if (mode === 'demo') {
      L.lesson = null; L.beat = L.from;
      player.play({ events: inStep().filter((n) => n.start >= L.from - 0.01).map((n) => sound(n, st.hand === 'both')), ticks: [], from: L.from, end: st.to, spb, onEnd: () => { if (cur === 'lesson' && L.mode === 'demo') { if (st.cal) { L.halt = true; L.pz = L.beat = st.from; L.pzU = true; L.dirty = true; return pbUI(); } toast('Şimdi sıra sende'); begin(st.mode); } } });
    } else {
      L.lesson = new NO.Lesson({ mode, spb, lag: midiN || !mic.on ? 0.03 : store.get('kn2-lag', null) ?? 0.1, win: kabul(spb), groups: NO.makeGroups(L.notes, st.hand, L.from, st.to), cb: { onHit, onWrong, onAdvance, onDone } });
      if (mode === 'tempo') {
        tempoPlay(L.from);
      } else L.beat = st.cal ? L.from : L.lesson.cur ? L.lesson.cur.start : st.from;
    }
    if (mode !== 'demo') rec.start();
    if (st.echo) { $('btnPass').hidden = true; echoPlay(Math.max(0, L.ph < 0 ? 0 : L.lesson.cur ? NO.measureIndexAt(base, L.lesson.cur.start) : 0), true); }
    pbUI(); prompt(); frame();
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
  function hush() { if (tape) { tape.pause(); tape = null; } if (L.play) { L.play = false; player.stop(); } document.querySelectorAll('[data-p],[data-h],[data-n]').forEach((b) => { b.textContent = b.dataset.t; }); }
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

  /* tuş ipucu: ders ne diyorsa o; ama ayarlardaki daha az yardım isteniyorsa ona uy */
  const HL = ['on', 'stuck', 'off'], hintOf = () => (L.step && L.step.kurs && L.step.ip ? HL[Math.max(HL.indexOf(S.hint), HL.indexOf(L.step.ip))] : S.hint);
  const gizli = () => !!(L.step.kurs && L.step.names === 0 && !L.step.rhythm);
  function prompt() {
    const l = L.lesson, g = l && target(l), hint = $('now');
    $('lProg').style.width = (l ? (l.idx / Math.max(1, l.groups.length)) * 100 : 0) + '%';
    if (!g) { hint.textContent = L.mode === 'demo' ? 'Dinle ve notayı gözünle takip et' : ''; return; }
    if (L.step.echo) { echoUI(); return; }
    if (L.step.sight != null) { hint.textContent = 'Durma, gözün hep bir sonraki notada'; return; }
    if (L.step.quiz && !L.help) { hint.textContent = 'Bu hangi nota? Oku ve tuşuna bas'; return; }
    if (gizli() && !L.help) { hint.textContent = L.mode === 'tempo' ? 'Oku ve durmadan çal, gözün bir sonraki notada' : 'Notayı oku ve çal'; return; }
    if (L.step.rhythm) { const n = g.notes[0], u = 4 / base.measures[0].beatType, d = n.dur / u; hint.innerHTML = `<div><em class="R">${esc(NO.countLabel(base, n))}</em> <small>${d >= 1.5 ? 'bas ve ' + String(d).replace('.', ',') + ' vuruş tut' : d === 1 ? 'bir vuruş' : 'kısa'}</small></div>`; return; }
    if (L.fs) { hint.innerHTML = `<div><em class="P">Ayak: ${L.fs === 'hold' ? 'tut' : 'kaldır'}</em> <small>${L.fs === 'hold' ? 'pedal basılı kalsın, sesi dinle' : 'ayağını gevşet, ses sussun'}</small></div>`; return; }
    const parts = [], iki = ['L', 'R'].every((h) => g.notes.some((n) => n.hand === h));
    for (const h of ['L', 'R']) {
      const ns = g.notes.filter((n) => n.hand === h); if (!ns.length) continue;
      const f = ns.map((n) => n.finger).filter(Boolean), one = ns.length === 1 ? ns[0] : null, git = l.idx > 0 || L.from > L.step.from ? kayma(h, ns) : 0;
      const tip = one && one.cross === 'under' ? 'başparmağını alttan geçir' : one && one.cross === 'over' ? 'başparmağın üstünden geçir' : git ? (git < 0 ? '◀ elini sola kaydır' : 'elini sağa kaydır ▶') : iki ? '' : NO.Hands.whereShort(ns[0].midi, style());
      parts.push(`<div><em class="${h}">${HAND[h]}: ${ns.map((n) => esc(NO.noteName(n, style()) + (S.oct !== 'off' && n.midi % 12 === 0 ? ' ' + n.octave : ''))).join(' + ')}</em> <small>${f.length ? `<b>${f.length > 1 ? 'parmaklar ' + f.join('-') : f[0] + '. parmak'}</b>` + (f.length > 1 || iki ? '' : ' (' + FNAME[f[0]] + ')') + (tip ? ' · ' : '') : ''}${esc(tip)}</small></div>`);
    }
    if (base.drill && parts.length < 2) { const a = NO.pedalAt(L.ped, g.start); parts.push(`<div><em class="P">Ayak</em> <small>${a === 'change' ? 'notaya basarken kaldır, hemen geri bas' : (g.start > L.step.from + 0.01 ? 'ayağın kalksın; ' : '') + 'çal, hemen ardından pedala bas'}</small></div>`); }
    hint.innerHTML = parts.join(''); hint.classList.toggle('tek', parts.length === 1);
  }

  /* bu anda elin durduğu yer. El işini bitirdiyse sıradaki yer: önceden oraya git */
  function elYeri(h, t) {
    const P = L.pos[h]; let i = 0; while (i + 1 < P.length && P[i + 1].start <= t + 0.01) i++;
    const p = P[i]; if (!p) return null;
    if (P[i + 1] && p.end == null) p.end = Math.max(...p.notes.map((n) => n.start + n.dur));
    return P[i + 1] && p.end <= t + 0.01 && P[i + 1].start < L.step.to - 0.01 ? P[i + 1] : p;
  }
  /* el yeni yere mi gidiyor: -1 sola, 1 sağa, 0 yerinde */
  function kayma(h, ns) { if (!ns.some((n) => n.shift)) return 0; const P = L.pos[h], i = P.findIndex((p) => p.first.includes(ns[0])); return i > 0 ? Math.sign(P[i].anchor - P[i - 1].anchor) : 0; }
  /* bekleyen parmaklar ve tutulan tuşlar da gösterilsin mi: yalnız her notada tuş gösterilirken */
  const elGoster = () => { const st = L.step; return hintOf() === 'on' && S.fingers === 'on' && !st.quiz && !st.echo && !st.rhythm && st.sight == null && !L.look && !(st.kurs && (st.fingers === 0 || st.names === 0)); };

  /* basılacak tuşları boya */
  function markKeys(ids) {
    const map = new Map(), l = L.lesson, g = l && target(l), st = L.step, zone = {};
    const koy = (n, x) => map.set(n.midi, Object.assign({ hand: n.hand, finger: n.finger, name: NO.noteName(n, style()) }, x));
    if (ids) ids.forEach((n) => koy(n));
    else if (L.fs) { /* akarken sıradaki tuşu erken gösterme */ } else if (L.look || (g && st.sight != null)) { if (L.look) for (const n of L.first || []) koy(n); } else if (g && !(st.echo && L.halt) && (st.quiz ? L.help || (st.echo && g.start % base.measures[0].length < 0.01) : hintOf() === 'on' || (L.help && (hintOf() === 'stuck' || (st.kurs && S.hint !== 'off'))))) for (const n of g.notes) koy(n, { ok: g.ok.has(n.midi) });
    if (elGoster() && (ids || g || L.fs)) {
      const t = ids || !g ? L.beat : g.start, now = L.mode === 'wait' && !flows() ? t : L.beat, hs = st.hand === 'both' ? ['L', 'R'] : [st.hand], dolu = { L: new Set(), R: new Set() };
      for (const v of map.values()) dolu[v.hand].add(v.finger);
      // basılı kalması gereken tuşlar
      if (l) for (let i = l.idx - 1; i >= Math.max(0, l.idx - 24); i--) for (const n of l.groups[i].notes) if (n.start + n.dur > now + 0.06 && n.start < t - 0.01 && n.start + n.dur > (L.mode === 'wait' ? t : now) + 0.06 && L.marks.get(n.id) === 'ok' && !map.has(n.midi) && !(n.finger && dolu[n.hand].has(n.finger))) { koy(n, { kind: 'tut' }); dolu[n.hand].add(n.finger); }
      for (const h of hs) {
        const p = elYeri(h, t); if (!p) continue;
        const ms = [...map].filter(([, v]) => v.hand === h).map(([m]) => m);
        p.keys.forEach((v, f) => { if (!map.has(v.midi) && !dolu[h].has(f)) map.set(v.midi, { hand: h, finger: f, kind: 'dur' }); ms.push(v.midi); });
        zone[h] = [Math.min(...ms), Math.max(...ms)];
      }
    }
    const k = [...map].map(([m, v]) => m + v.hand + v.finger + (v.kind || '') + !!v.ok).join() + '|' + JSON.stringify(zone);
    if (k !== L.markKey) { L.markKey = k; keys.mark(map, zone); }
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
    if (L.step.echo && g) { t = '✗ ' + nm(m) + (g.midis[0] > m ? ': daha ince, sağda' : ': daha kalın, solda'); if (g.bad < 3) L.help = false; } // yönünü söyle, yerini hemen gösterme
    if (g && L.step.kurs && hintOf() === 'off' && g.bad < 2) L.help = false;
    say(t, 'bad'); L.dirty = true; if (L.step.quiz || gizli()) prompt();
  }
  function onAdvance(g, how) {
    if (how !== 'skip') { dayAdd(Math.min(10, (performance.now() - (L.adv || performance.now())) / 1000)); L.adv = performance.now(); } // sadece gerçekten çalınan süre
    if (how === 'skip') { g.notes.forEach((n) => { if (L.marks.get(n.id) !== 'ok') L.marks.set(n.id, 'bad'); }); } else g.notes.forEach((n) => L.marks.set(n.id, 'ok'));
    if (L.mode === 'wait' && !L.step.rhythm && !L.step.echo) { const k = L.step.quiz ? 1 : 0.5, bad = how === 'skip' || g.bad > 0; if (g.midis.length === 1) weakAdd(g.midis[0], bad, k); }
    L.last = performance.now(); L.help = false; L.dirty = true;
    if (flows()) {
      const l = L.lesson, early = (g.start - L.beat) * l.spb;
      L.at = how === 'skip' ? flowEnd(l) : g.start; L.fs = how === 'skip' ? '' : flowSay(l, g.start + 0.01);
      if (base.drill && how !== 'skip' && early > 0.6) say('✓ ' + nm(g.midis[0]) + ' · erken: çizgiye gelmesini bekle', 'ok');
    }
    prompt();
    if (L.step.echo && L.lesson.cur) { const i = NO.measureIndexAt(base, L.lesson.cur.start); if (i !== L.ph) { L.halt = true; const l = L.lesson; say(g.bad ? 'Buldun' : '✓ Aynısını çaldın', 'ok'); L.et = setTimeout(() => { if (L.lesson === l && cur === 'lesson' && $('settings').hidden) echoPlay(i); }, 1100); } }
  }
  function onDone(r) {
    if (flows() && !r.flow) { r.flow = true; L.fin = r; return; } // son nota da sonuna kadar aksın, ayak kalksın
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
      if (st.mode === 'wait' || L.low >= st.pct) { a[st.id] = Math.max(a[st.id] || 0, r.stars); if (!a[st.id]) delete a[st.id]; store.set('kn2-prog', p); if (r.stars) dayDone = planDone(st.id); }
    }
    if (st.cal && r.stars && L.lesson.groups[0] && plan.whole.length && st.hand === plan.whole[0].hand && r.total === NO.makeGroups(L.notes, st.hand, st.from, st.to).length) { // baştan sona çalmak “Şarkının tamamı” adımlarına da sayılır
      const p = prog(), a = ((p[songKey] = p[songKey] || {})[level] = p[songKey][level] || {});
      for (const w of plan.whole) if (L.mode === w.mode && (w.mode === 'wait' || L.low >= w.pct)) a[w.id] = Math.max(a[w.id] || 0, r.stars);
      store.set('kn2-prog', p);
    }
    const td = st.id ? today() : null, nx = !st.id ? null : td && td.next && td.next !== st ? td.next : plan.steps[plan.steps.indexOf(st) + 1], spot = st.cal ? null : hardSpot(st);
    if (st.id) saveLast();
    if (r.stars && !st.kurs) { const id = base.src && base.src.type === 'starter' ? base.src.id : ''; mark(st.echo ? 'kulak' : st.quiz || st.sight != null ? 'oku' : warm.concat(tek, rhythm, pedal).some((x) => x.s.id === id) ? 'tek' : 'sarki'); }
    let upTo = -1;
    if (st.echo && ku.echoDone(st.lv, r.stars)) upTo = st.lv + 1;
    if (st.sight != null) { const v = sightSt(), was = sightOk(st.sight); if (!was) { v[st.sight] = r.stars >= 2 ? (v[st.sight] || 0) + 1 : 0; store.set('kn2-sight', v); } if (!was && sightOk(st.sight) && st.sight + 1 < NO.SIGHT.length) upTo = st.sight + 1; }
    $('lProg').style.width = '100%';
    const t = r.stars === 3 ? 'Harika çaldın!' : r.stars === 2 ? 'Güzel oldu' : r.stars === 1 ? 'Bitirdin' : 'Bir daha deneyelim';
    const more = [];
    if (L.mode === 'tempo') { const o = L.lesson.groups.filter((g) => g.off != null); o.forEach((g) => { if (g.mic) g.off = g.err - L.lesson.lag; }); if (o.some((g) => g.mic) && o.length >= 6) store.set('kn2-lag', +L.lesson.lag.toFixed(3)); const e = o.filter((g) => g.off < -tol()).length, l = o.filter((g) => g.off > tol()).length; if (r.part) more.push(r.part + ' yerde birlikte basılacak tuşlardan biri eksik kaldı.'); if (o.length > 2) more.push(e + l === 0 ? 'Zamanlaman çok iyi.' : e > l ? e + ' nota erken: acele etme, sayarak bekle.' : l > e ? l + ' nota geç: elini bir sonraki tuşa önceden hazırla.' : e + ' nota erken, ' + l + ' nota geç.'); }
    if (st.rhythm) { const u = 4 / base.measures[0].beatType, lg = L.lesson.groups.filter((g) => g.state === 1 && g.notes[0].dur >= 2 * u - 0.01), s = lg.filter((g) => g.short).length; if (lg.length) more.push(s ? lg.length + ' uzun notadan ' + s + ' tanesini erken bıraktın.' : 'Uzun notaları tam tuttun.'); }
    if (st.echo) more.push(upTo >= 0 ? 'Yeni seviye açıldı: ' + NO.ECHO_LV[upTo] + '.' : 'İlk seferde bulduğun her nota, kulağının parmağına yol gösterdiği andır.');
    if (st.sight != null) more.push(sightOk(st.sight) ? (upTo >= 0 ? 'Bu seviyede art arda üç iyi okuma: sıradaki seviyeye hazırsın.' : 'Bu seviyeyi rahat okuyorsun.') : r.stars >= 2 ? sightSt()[st.sight] + '/3 iyi okuma. Üst üste üç olunca seviye tamam.' : 'Vuruşu korumak doğru notadan önemli. Yeni bir parçayla dene.');
    if (st.quiz && !st.echo && weakest().length) more.push('Karıştırdıkların: ' + weakest().map((m) => nm(m, true)).join(', ') + '. Bir dahaki sefere daha sık soracağım.');
    if (dayDone) more.push('Bugünün planı bitti, eline sağlık!');
    const pct = +$('speed').value, slow = L.mode === 'tempo' && r.stars < 2 && pct > 40 && !st.rhythm && st.sight == null ? pct - 20 : 0; // zor geldiyse yavaşlat
    if (slow) more.push('Bu hız şimdilik zor geldi. Önce %' + slow + ' hızda rahatça çal, sonra hızlanırsın.');
    const line = L.mode === 'tempo' ? `${r.total} notadan ${r.hit} tanesi zamanında.` : `${r.total} notadan ${r.clean} tanesi ilk seferde doğru.`;
    keepTini();
    const strip = timeStrip();
    if (st.kurs) return setTimeout(() => {
      if (cur !== 'lesson' || L.step !== st || !L.halt) return;
      const o = ders.result(r, { mode: L.mode, pct, spot, back: st.back }), ozel = more.filter((x) => !x.startsWith('Bu hız'));
      if (o.x) ozel.push(o.x);
      sheet(`<p class="big3">${starTxt(r.stars)}</p><h2 style="text-align:center">${esc(o.t)}</h2><p style="text-align:center">${line}${ozel.length ? '<br>' + ozel.map(esc).join('<br>') : ''}</p>${strip}<div class="row mid wrap">${tapeOk ? '<button class="btn line" type="button" data-p="me" data-t="▶ Çaldığını dinle"' + (rec.mr ? ' disabled' : '') + '>▶ Çaldığını dinle</button>' : ''}<button class="btn line" type="button" data-p="orig" data-t="▶ Aslını dinle">▶ Aslını dinle</button></div><div class="row end">${o.b.map((x, i) => `<button class="btn${i < o.b.length - 1 ? ' line' : ''}" data-a="${i}">${esc(x[0])}</button>`).join('')}</div>`, (i) => {
        const a = o.b[+i][1];
        if (a === 'next') return kursBack(r.stars >= 2 ? 'ok' : 'gec');
        if (a === 'spot') { openStep(spot, true); return begin('wait'); }
        if (a === 'ret') { openStep(st.back, true); return begin(st.back.mode); }
        if (a.pct) { $('speed').value = String(a.pct); spdUI(); }
        begin(L.mode);
      });
    }, 650);
    setTimeout(() => {
      if (cur !== 'lesson' || L.step !== st || !L.halt) return;
      sheet(`<p class="big3">${starTxt(r.stars)}</p><h2 style="text-align:center">${t}</h2><p style="text-align:center">${line}${more.length ? '<br>' + more.map(esc).join('<br>') : ''}</p>${strip}${st.quiz ? '' : `<div class="row mid wrap">${tapeOk ? '<button class="btn line" type="button" data-p="me" data-t="▶ Çaldığını dinle"' + (rec.mr ? ' disabled' : '') + '>▶ Çaldığını dinle</button>' : ''}<button class="btn line" type="button" data-p="orig" data-t="▶ Aslını dinle">▶ Aslını dinle</button></div>`}<div class="row end"><button class="btn line" data-a="list">${st.quiz || st.sight != null ? 'Ana sayfa' : st.cal ? 'Kapat' : 'Bölümler'}</button>${spot ? '<button class="btn line" data-a="spot">Zorlandığın yeri çalış</button>' : ''}${st.back ? '<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="ret">Bölüme dön</button>' : slow ? `<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="slow">%${slow} hızda çal</button>` : upTo >= 0 ? `<button class="btn line" data-a="${st.sight != null ? 'new' : 'again'}">${st.sight != null ? 'Bu seviyede yeni parça' : 'Tekrar'}</button><button class="btn" data-a="up">Yeni seviye</button>` : st.sight != null ? '<button class="btn line" data-a="again">Aynısını çal</button><button class="btn" data-a="new">Yeni parça</button>' : r.stars && nx ? `<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="next">Sıradaki: ${esc(stepName(nx))}</button>` : st.cal && L.mode === 'tempo' && r.stars === 3 && yanHiz(pct, 1) > pct ? `<button class="btn line" data-a="again">Tekrar çal</button><button class="btn" data-a="hizli">%${yanHiz(pct, 1)} hızda çal</button>` : '<button class="btn" data-a="again">Tekrar çal</button>'}</div>`, (a) => { if (a === 'slow' || a === 'hizli') { setSpeed(a === 'slow' ? slow : yanHiz(pct, 1)); begin('tempo'); return; } if (a === 'new') return startSight(st.sight); if (a === 'up') return st.echo ? startEcho(upTo) : startSight(upTo); if (a === 'next') openStep(nx); else if (a === 'again') { if (st.echo) startEcho(st.lv); else if (st.quiz) startQuiz(st.quiz); else begin(L.mode); } else if (a === 'spot') openStep(spot); else if (a === 'ret') openStep(st.back); else back(); });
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
    if (st.quiz || st.rhythm || st.back || st.sight != null || !L.lesson) return null;
    const cnt = new Map(), ms = base.measures;
    for (const g of L.lesson.groups) if (g.bad || g.state === 2) { const i = NO.measureIndexAt(base, g.start); cnt.set(i, (cnt.get(i) || 0) + 1); }
    if (!cnt.size) return null;
    const i = [...cnt].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0], lastI = NO.measureIndexAt(base, st.to - 0.01), j = Math.min(i + 1, lastI);
    return { id: null, back: st, title: 'Zorlandığın yer · ölçü ' + ms[i].number + (j > i ? '–' + ms[j].number : ''), sec: -2, hand: st.hand, from: ms[i].start, to: ms[j].start + ms[j].length, mode: 'wait', pct: 100, kurs: st.kurs, ip: st.kurs && 'on' };
  }

  $('segMode').onclick = (e) => { const b = e.target.closest('button'); if (b) begin(b.dataset.v, L.step.cal ? burasi() : undefined); };
  $('speed').onchange = () => setSpeed(+$('speed').value);
  $('spdM').onclick = () => setSpeed(yanHiz(+$('speed').value, -1));
  $('spdP').onclick = () => setSpeed(yanHiz(+$('speed').value, 1));
  $('btnRe').onclick = () => { if (L.step && L.step.echo && L.lesson && !L.lesson.done && L.ph >= 0) { audio.ensure(); return echoPlay(L.ph); } if (L.look) return lookEnd(); begin(L.mode); };
  /* "Hangi tuş?": sıradaki notanın gerçek piyanodaki yeri */
  $('btnYer').onclick = () => {
    const l = L.lesson, g = l && target(l); if (!g || L.halt || !$('sheet').hidden) return;
    const mk = new Map(), full = (n) => NO.noteName(n, style()) + ' ' + n.octave; g.notes.forEach((n) => mk.set(n.midi, { hand: n.hand, name: esc(NO.noteName(n, style())) }));
    const D = S.names === 'letter' ? 'C' : 'Do';
    sheet(`<h2>Hangi tuş?</h2>${keyMap(mk)}<div class="yer">${g.notes.map((n) => `<p><em class="${n.hand}">${HAND[n.hand]}: ${esc(full(n))}</em> ${esc(NO.Hands.whereLong(n.midi, style()))}${n.finger ? ' ' + n.finger + '. parmak.' : ''}</p>`).join('')}</div><p class="tipbox"><b>Orta ${D} nerede?</b> Piyanonun ortasında, marka yazısının altında. İkili siyah tuşların hemen solundaki beyaz tuş hep ${D}’dur. Piyanoda numara yazmaz: 4 = Orta ${D}, sayı büyürse sağa, küçülürse sola git.</p><div class="row end"><button class="btn" data-a="ok">Buldum</button></div>`, () => { L.last = performance.now(); L.dirty = true; });
  };
  $('btnPass').onclick = () => { if (L.look) return lookEnd(); if (L.lesson && L.mode === 'wait' && !L.halt) L.lesson.pass(); };
  $('ear').onclick = async () => { if (midiN) return; if (mic.on) { mic.stop(); earUI(); } else if (await openMic()) say('Dinliyorum, çalabilirsin', 'ok'); };
  $('btnKeys').onclick = () => { S.kb = S.kb === 'off' ? 'on' : 'off'; store.set('kn2-set', S); setUI(); applyLook(); };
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
    if (cur === 'kurs') { if (mic.on) { $('kLvl').style.transform = 'scaleX(' + Math.min(1, Math.sqrt(mic.level) * 1.3).toFixed(2) + ')'; listenGuard(t); } if ($('sheet').hidden && $('settings').hidden) ders.tick(t, () => { const p = mic.peak; mic.peak = 0; return p < 0.006; }); return frame(); }
    if (cur !== 'lesson') return;
    frame();
    const dt = Math.min(100, t - (loop.t || t)); loop.t = t;
    if (mic.on) $('lvl').style.transform = 'scaleX(' + Math.min(1, Math.sqrt(mic.level) * 1.3).toFixed(2) + ')';
    const l = L.lesson; let pulse = 0, beat = L.beat;
    if (mic.on) listenGuard(t);
    if (L.look) {
      const s = (t - L.look) / 1000, q = $('sheet').hidden && $('settings').hidden; if (!q) L.look += dt; else if (s > 30) lookEnd(); else {
        $('now').textContent = 'Bak: ' + Math.max(1, Math.ceil(30 - s)) + ' sn · ' + LOOK[Math.min(4, Math.floor(s / 6))]; markKeys();
        beat = s < 6 ? 0 : s < 24 ? ((s - 6) / 18) * L.step.to : 0; // nota yavaşça sona kadar kayar, sonra başa döner
      }
    } else if (L.halt) { if (l && L.mode === 'wait') markKeys(); } else if (L.mode === 'demo') {
      const b = player.currentBeat(); if (b != null) { beat = b; markKeys(inStep().filter((n) => n.start <= b + 0.01 && n.start + n.dur * 0.92 > b)); }
    } else if (L.mode === 'tempo' && l) {
      const b = player.currentBeat();
      if (b != null) {
        beat = b; const f = b / L.unit; pulse = Math.max(0, 1 - (f - Math.floor(f)) * 3);
        const left = Math.ceil((L.from - b) / L.unit - 0.02), c = $('count'); c.hidden = left <= 0; if (left > 0) c.textContent = left;
        l.tick(b, midiN || !mic.on ? 0 : 0.45); // mikrofonun kararı basıştan sonra biraz sürer
        if (!L.halt) { const a = aim(l, b); if (a !== L.aim) { L.aim = a; prompt(); } markKeys(); }
      }
    } else if (l) {
      const fl = flows(), to = fl ? flowEnd(l) : l.cur ? l.cur.start : L.step.to, near = fl ? Math.min(to, Math.max(L.at, L.beat)) : to, d = near - L.beat;
      beat = Math.abs(d) < 0.004 ? near : L.beat + d * (1 - Math.exp(-dt / 70));
      if (fl) {
        // çalınan notaya yetişince dinletirkenki hızla ak
        if (beat >= L.at && $('sheet').hidden && $('settings').hidden) beat = Math.min(to, Math.max(beat, L.beat + (dt / 1000) * (base.tempo * +$('speed').value / 6000)));
        if (beat < to - 0.004) L.last = t; else if (L.fin) { const r = L.fin; L.fin = null; onDone(r); }
        const f = flowSay(l, beat); if (f !== L.fs) { L.fs = f; L.dirty = true; prompt(); }
      }
      markKeys();
      const wait = t - L.last;
      if (wait > (L.step.quiz ? 8000 : hintOf() === 'off' && L.step.kurs ? 10000 : 4000) && !L.help && $('sheet').hidden) { L.help = true; if (l.cur && L.step.kurs && hintOf() === 'off') l.cur.bad++; if (L.step.quiz || gizli()) prompt(); }
      if (wait > 9000 && $('sheet').hidden && l.cur) { L.last = t; const pk = mic.peak; mic.peak = 0; if (mic.on) say(pk < 0.006 ? 'Ses gelmiyor: piyanonun sesini aç ya da tableti yaklaştır' : 'Bastıysan duyamadım. Bir daha, biraz daha güçlü bas', ''); else if (!midiN) say('Mikrofon kapalı. Sarı düğmeye dokun.', 'bad'); }
    }
    if (L.step.cal && !pbG.tut) pbYer(Math.max(L.from, beat));
    if (beat !== L.beat || L.dirty || pulse) { L.beat = beat; L.dirty = false; stage.draw({ beat, state: L.marks, pulse }); }
  }

  if (window.ResizeObserver) new ResizeObserver(() => { if (cur === 'lesson' && L.score) { stage.resize(); keys.lo = null; showKeys(); L.dirty = true; } }).observe($('stageBox'));
  window.addEventListener('resize', () => { if (cur === 'kurs' && !$('kKeys').hidden && ders.P && kKeys.lo) { const m = kKeys.marks, l = [kKeys.lo, kKeys.hi]; kKeys.lo = null; kKeys.show(l); kKeys.marks = new Map(); kKeys.mark(m); } });
  if (!window.ResizeObserver) window.addEventListener('resize', () => { if (cur === 'lesson') { stage.resize(); keys.lo = null; showKeys(); L.dirty = true; } });
  stage.ready.then(() => { L.dirty = true; });

  /* ekran kararmasın; başka uygulamaya geçince mikrofon kapansın, dönünce geri açılsın */
  let lock = null;
  async function awake(on) {
    try { if (on && navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!on && lock) { await lock.release(); lock = null; } } catch (e) { lock = null; }
  }
  let micWas = false;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { micWas = mic.on; mic.stop(); if (cur === 'lesson' && L.mode !== 'wait') stopRun(); if (cur === 'calib') closeCal(); return; }
    if (cur === 'kurs') { awake(true); audio.ensure(); if (micWas && !midiN) await openMic(); return earUI(); }
    if (cur !== 'lesson') return;
    awake(true); audio.ensure(); L.last = performance.now(); if (L.look) L.look = performance.now();
    if (L.halt && L.step && L.step.echo && $('sheet').hidden && $('settings').hidden && L.lesson && !L.lesson.done) { if (micWas && !midiN) await openMic(); earUI(); return resume(); }
    if (micWas && !midiN) await openMic();
    if (L.step && L.step.cal) return earUI(); // durdu; “Devam” der
    if (L.halt && L.mode !== 'wait' && $('sheet').hidden && $('settings').hidden) run('wait');
    earUI();
  });

  /* ---------- ders yolu ---------- */
  const songById = (id) => allSongs().find((x) => x.s.id === id);
  const ders = NO.Ders({
    store, esc, $, toast, hand: HAND, home: () => { if (cur !== 'home') back(); else home(); }, cur: () => cur, tab: (t) => goTab(t), dayText, weakest, weak: (m, bad) => weakAdd(m, bad, 1),
    show() { fail(''); unOver(); show('kurs'); awake(true); earUI(); frame(); },
    old: () => Object.keys(prog()).length > 0,
    name: (m, full) => nm(m, full), pedal: PSTEP, pedTry: () => pedTry(), pedOff: () => pedOff(),
    cal: () => !!(midiN || store.get('kn2-cal', null)), openCal: () => openCal(),
    hush, hear: (b) => noteHear(b), input: () => mic.on || midiN > 0,
    media(e) { const h = e.target.closest('[data-h]'), n = e.target.closest('[data-n]'); if (h) pedHear(h); else if (n) noteHear(n); return !!(h || n); },
    listen() { audio.ensure(); if (!midiN && !mic.on) openMic().then((ok) => { if (ok && cur !== 'kurs' && cur !== 'lesson' && cur !== 'calib') mic.stop(); }); },
    keysShow(ms, blank) { kKeys.lo = null; kKeys.show(ms); kKeys.mark(new Map()); $('kurs').classList.toggle('blank', blank); }, keysMark: (m) => kKeys.mark(m), keysNames: (on) => $('kurs').classList.toggle('blank', !on), flash: (m, c) => kKeys.flash(m, c),
    songOf(id) { const x = songById(id); return x && { id, t: x.s.title, d: (x.s.who ? x.s.who + ' · ' : '') + x.s.desc, share: doneShare(x.key) }; },
    okSong: (id) => { const x = songById(id); return !!x && okItem(x); },
    song(id) { const x = songById(id); if (x.s.who) openEser(x); else openScore(x.s.make(), { type: 'starter', id }, besteler.includes(x) ? undefined : (prog()[x.key] || {})._lv || 'easy'); },
    ask(h, a) { over(); sheet(h, (k) => { unOver(); a(k); }); },
    /* parça kartı → çalınacak adım */
    prep(k) {
      if (k.k === 'desifre') { k.sc = k.sc || NO.sightSong(k.lv); base = k.sc; } else base = k.k === 'vur' ? NO.kursRitim(k) : NO.KURS_S[k.s]();
      base.src = null; songKey = ''; level = 'original'; prepare('original'); info = null;
      const ms = base.measures, br = k.k === 'cal' && k.b, b = br || [0, ms.length - 1], one = (h) => L.notes.some((n) => n.hand === h), hand = k.k === 'desifre' ? (one('L') && one('R') ? 'both' : 'R') : k.hand || 'R';
      const st = { id: null, kurs: true, title: k.t || base.title, sec: -2, hand, from: ms[b[0]].start, to: ms[b[1]].start + ms[b[1]].length, mode: k.k === 'vur' ? 'tempo' : k.m, pct: k.pct || 100, ip: k.k === 'desifre' ? 'off' : k.ip, names: k.k === 'desifre' ? 0 : k.names, fingers: k.fingers };
      if (k.k === 'vur') st.rhythm = true; if (k.k === 'desifre') st.first = 1;
      plan = { sections: [], steps: [st], whole: [] }; L.step = st;
      return { st, title: base.title + (br ? ' · ölçü ' + ms[b[0]].number + '–' + ms[b[1]].number : ''), fig: st.rhythm ? '<div class="kx">' + k.b.slice(0, 2).map((x) => NO.ritimSvg(x.split(' ').map(Number))).join('') + '</div>' : '<div class="hands">' + elPic(st) + '</div>' };
    },
    play(st, mode) { openStep(st, true); begin(mode); },
  });
  $('kEar').onclick = async () => { if (midiN) return; if (mic.on) { mic.stop(); earUI(); } else await openMic(); };

  // Neşeye Övgü'nün notaları düzeltildi (v25): eski yıldızlar kaybolmasın
  { const p = prog(), k = keyOf(NO.demoScore()), o = 'Neşeye Övgü (Beethoven)|104'; if (p[o] && !p[k] && k !== o) { p[k] = p[o]; delete p[o]; store.set('kn2-prog', p); } }
  audio.loadPiano();
  $('ver').textContent = 'Sürüm ' + VERSION + '.';
  setUI(); applyLook(); home(); earUI();
  NO.app = { ders, kKeys, startQuiz, startSight, startEcho, ku, goTab, get base() { return base; }, L, S, mic, audio, player, stage, keys, calib, openStep, openScore, run, get plan() { return plan; }, get cur() { return cur; } };
})(window.NO = window.NO || {});
