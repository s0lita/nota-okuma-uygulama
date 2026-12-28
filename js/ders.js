/* Ders oynatıcı: kurs.js'teki kartları sırayla gösterir, çalınanı dinler, unutulacakları ertesi günlere serpiştirir.
   Parça kartları (cal, vur, desifre) ders ekranında çalınır; bitince buraya dönülür. */
(function (NO) {
  'use strict';
  const GUN = [1, 3, 7, 16, 35, 90]; // aralıklı tekrar: her doğru cevapta soru daha geç gelir
  const LET = { 0: 'C', 1: 'C#', 2: 'D', 3: 'Eb', 4: 'E', 5: 'F', 6: 'F#', 7: 'G', 8: 'G#', 9: 'A', 10: 'Bb', 11: 'B' };
  const yaz = (m) => LET[m % 12] + (Math.floor(m / 12) - 1);
  const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const ALL = []; NO.KURS.forEach((u, ui) => u.L.forEach((l) => ALL.push({ u, ui, l, no: ALL.length + 1 })));
  const byId = (id) => ALL.find((x) => x.l.id === id);

  /* c: app.js'in verdikleri (store, ekran geçişi, ses, klavye, parça açma) */
  NO.Ders = function (c) {
    const $ = (id) => document.getElementById(id), esc = c.esc;
    const get = () => Object.assign({ done: {}, tek: {}, at: null, isin: 0 }, c.store.get('kn3-kurs', {}));
    const put = (f) => { const s = get(); f(s); c.store.set('kn3-kurs', s); return s; };
    let R = null, P = null, T = null, uid = 0, tok = 0;

    /* ---------- nerede kaldı ---------- */
    const isDone = (x, s) => !!s.done[x.l.id];
    const now = (s) => { const a = s.at && byId(s.at.id); return a && !isDone(a, s) ? a : ALL.find((x) => !isDone(x, s)) || null; };
    const fresh = () => { const s = get(); return !s.hi && !Object.keys(s.done).length; };
    /* şarkı sayfasında bitirilen eserlerin dersi de bitmiş sayılır */
    function sync() { const s = get(), l = ALL.filter((x) => x.l.c[0].k === 'proje' && !s.done[x.l.id] && c.okSong(x.l.c[0].id)); if (l.length) put((q) => l.forEach((x) => { q.done[x.l.id] = { d: today() }; })); }

    /* ---------- aralıklı tekrar (ısınma) ---------- */
    const add = (s, k) => { if (!s.tek[k]) s.tek[k] = [0, today() + 1]; };
    function rate(k, ok) { put((s) => { const v = s.tek[k]; if (!v) { if (!ok) s.tek[k] = [0, today() + 1]; return; } const b = ok ? Math.min(GUN.length - 1, v[0] + 1) : 0; s.tek[k] = [b, today() + GUN[b]]; }); }
    function learn(s, x) {
      (x.l.sr || []).forEach((m) => add(s, 'n:' + m));
      x.l.c.forEach((k, i) => { if (k.k === 'sor' && k.sr) add(s, 'q:' + x.l.id + ':' + i); });
      const t = x.l.c.filter((k) => k.k === 'cal' && k.m === 'tempo' && !k.b).pop(); if (t) add(s, 's:' + x.l.id + ':' + x.l.c.indexOf(t));
    }
    function due() {
      const s = get(), d = today(), l = Object.entries(s.tek).filter(([, v]) => v[1] <= d).sort((a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1]).map((e) => e[0]);
      const card = (k) => { const [, id, i] = k.split(':'), x = byId(id); return x && x.l.c[+i]; };
      const n = [...new Set(l.filter((k) => k[0] === 'n').map((k) => +k.slice(2)))].slice(0, 8), q = l.filter((k) => k[0] === 'q' && card(k)).slice(0, 3), p = l.filter((k) => k[0] === 's' && card(k)).slice(0, 1);
      if (n.length) for (const m of c.weakest()) if (n.length < 9 && !n.includes(m) && s.tek['n:' + m]) n.push(m);
      return { n, q, p, card, len: n.length + q.length + p.length * 2 };
    }
    const isinVar = () => { const s = get(); return s.isin !== today() && due().len >= 3; };

    /* ---------- oturum ---------- */
    function open(o) { R = Object.assign({ i: 0, miss: 0, pass: 0, tot: 0, skip: 0, t0: Date.now() }, o); T = null; c.show(); draw(); }
    function start(id, from) {
      const x = byId(id); if (!x) return c.home(); const cards = x.l.c.slice(), ped = (x.l.ped || []).map((i) => ({ k: 'yaz', t: c.pedal[i][0], hf: c.pedal[i][1] }));
      const all = ped.concat(cards); open({ kind: 'ders', x, title: x.l.t, cards: all, base: all.length, i: Math.min(from || 0, all.length - 1) });
      put((s) => { s.hi = 1; s.at = { id, i: R.i }; });
    }
    function go() { const s = get(), x = now(s); if (x) start(x.l.id, s.at && s.at.id === x.l.id ? s.at.i : 0); }
    function isinma() {
      const d = due(), cards = [];
      if (d.n.length) { const L = d.n.filter((m) => m < 60).length, h = !L ? 'R' : L === d.n.length ? 'L' : 'both'; cards.push({ k: 'oku', hand: h, n: d.n, list: shuffle(d.n.slice()), t: 'Oku ve bas', isin: 1 }); }
      d.q.forEach((k) => cards.push(Object.assign({}, d.card(k), { key: k })));
      d.p.forEach((k) => { const y = d.card(k); cards.push(Object.assign({}, y, { key: k, t: 'Hatırlıyor musun?', h: NO.KURS_S[y.s]().title, ip: 'stuck', names: 0 })); });
      if (!cards.length) return c.home();
      open({ kind: 'isin', title: 'Isınma', cards, base: cards.length });
    }
    function sinav(ui, zincir) { const u = NO.KURS[ui]; put((s) => { s.hi = 1; }); open({ kind: 'test', ui, zincir, title: 'Sınav: ' + u.t, cards: u.test.slice(), base: u.test.length }); }
    function hosgeldin() { open({ kind: 'hos', title: 'Kolay Nota', cards: [{ k: 'hos' }], base: 1 }); }

    /* kart bitti. ok: bu kart ilk seferde iyi miydi */
    function next(ok) {
      if (!R) return; tok++;
      if (ok != null) { R.tot++; if (ok) R.pass++; else R.miss++; }
      R.i++; T = null; P = null;
      if (R.kind === 'ders') put((s) => { s.at = { id: R.x.l.id, i: Math.min(R.i, R.base - 1) }; });
      if (R.i >= R.cards.length) finish(); else draw();
    }
    function finish() {
      const min = Math.max(1, Math.round((Date.now() - R.t0) / 60000)); let h, b;
      if (R.kind === 'isin') {
        put((s) => { s.isin = today(); }); const s = get(), x = now(s);
        h = `<p class="kbig">✓</p><h2>Isındın</h2><p>${R.miss ? 'Takıldıkların yarın yine karşına çıkacak.' : 'Hepsini hatırladın. Bunları artık daha seyrek soracağım.'}</p>`;
        b = [['Ana sayfa', () => c.home()], x ? ['Derse geç: ' + x.l.t, go] : ['Şarkılara geç', () => c.tab('sarki')]];
      } else if (R.kind === 'test') {
        const u = NO.KURS[R.ui], ok = R.pass >= R.tot - (R.tot > 3 ? 1 : 0) || (R.tot === 3 && R.pass >= 2 && !R.skip), nu = NO.KURS[R.ui + 1], ui = R.ui, z = R.zincir;
        if (ok) put((s) => { for (const x of ALL) if (x.ui === R.ui && !s.done[x.l.id]) { s.done[x.l.id] = { d: today(), x: 1 }; learn(s, x); } s.at = null; });
        h = ok ? `<p class="kbig">✓</p><h2>“${u.t}” ünitesini geçtin</h2><p>Bu dersleri atlayabilirsin. İstersen yine açıp bakabilirsin.</p>` : `<h2>Başlangıç yerin burası</h2><p>“${u.t}” ünitesi sana göre: birkaç şey eksik kalmış. ${R.ui ? 'Öncekileri geçtin.' : 'Kısa kısa derslerle tamamlarız.'}</p>`;
        b = [['Ana sayfa', () => c.home()]];
        if (ok && nu && nu.test) b.push(...(z ? [['Buradan başla', go], ['Sıradaki sınav: ' + nu.t, () => sinav(ui + 1, true)]] : [['Sıradaki ders', go]])); else if (ok) b.push(['Sıradaki ders', go]); else b.push(['Derse başla', () => start((ALL.find((x) => x.ui === ui && !get().done[x.l.id]) || u.L.map((l) => byId(l.id))[0]).l.id)]);
      } else {
        const x = R.x, was = get().done[x.l.id]; put((s) => { s.done[x.l.id] = { d: today(), m: R.miss }; if (!was || !was.d) learn(s, x); else learn(s, x); s.at = null; });
        const s = get(), nx = now(s), uni = ALL.filter((y) => y.ui === x.ui).every((y) => s.done[y.l.id]), bugun = Object.values(s.done).filter((v) => v.d === today() && !v.x).length, son = !nx, songs = uni ? (x.u.sarki || []).map(c.songOf).filter(Boolean) : [];
        h = `<p class="kbig">✓</p><h2>${son ? 'Kursu bitirdin!' : uni ? 'Ünite bitti: ' + x.u.t : 'Ders bitti: ' + x.l.t}</h2><p>${esc(x.l.d)}</p><p class="mut">${min} dakika sürdü.${R.miss || R.skip ? ' Takıldığın yerler yarınki ısınmada karşına çıkacak.' : ''}</p>${songs.length ? `<p>Artık bunları da çalabilirsin:</p><div class="row mid wrap">${songs.map((q) => `<button type="button" class="btn line" data-sg="${q.id}">${esc(q.t)}</button>`).join('')}</div>` : ''}${bugun >= 3 && !son ? `<p class="tipbox">Bugün ${bugun} ders bitirdin. Durmak istersen tam zamanı: öğrendiğin şey uykuda oturur.</p>` : ''}`;
        b = [['Ana sayfa', () => c.home()], nx ? ['Sıradaki ders: ' + nx.l.t, () => start(nx.l.id)] : ['Şarkılara geç', () => c.tab('sarki')]];
      }
      bar(1); P = T = null; const was = R; R = { kind: 'son', cards: [], title: was.title, i: 0 }; body(h, b);
    }

    /* ---------- ekran ---------- */
    let acts = [];
    const btns = (b) => { acts = b.map((x) => x[1]); $('kBtn').innerHTML = b.map((x, i) => `<button type="button" class="btn${i < b.length - 1 || x[3] ? ' line' : ''}" data-b="${i}"${x[2] ? ' disabled' : ''}>${esc(x[0])}</button>`).join(''); };
    const say = (t, cls) => { const e = $('kSay'); e.textContent = t || ''; e.className = 'heardbig' + (cls ? ' ' + cls : ''); };
    const bar = (v) => { $('kProg').style.width = Math.round(v * 100) + '%'; };
    function body(h, b, keysOn) {
      $('kTitle').textContent = R.title; $('kBody').innerHTML = '<div class="kin">' + h + '</div>'; $('kBody').scrollTop = 0; say(''); btns(b);
      $('kurs').classList.toggle('tus', !!keysOn); $('kKeys').hidden = $('kStrip').hidden = !keysOn; $('kEar').hidden = !keysOn;
    }
    const need = (k) => k.k === 'bas' || k.k === 'oku';
    function draw() {
      const k = R.cards[R.i]; if (!k) return; tok++; P = null; bar(R.i / R.cards.length);
      const zor = R.kind !== 'test';
      if (k.k === 'hos') return body(`<h2>Merhaba! Seni piyano çalmaya başlatalım.</h2><p>Kısa dersler, her gün biraz. Sen gerçek piyanonda çalarsın, ben mikrofonla dinler ve yol gösteririm.</p>${c.old() ? '<p class="tipbox">Eski yıldızların, şarkıların ve ayarların duruyor. Bu sıfırdan kurulan yeni ders yolu.</p>' : ''}<h3>Daha önce piyano çaldın mı?</h3><div class="kopt wide"><button type="button" class="ko" data-w="0">Hiç dokunmadım<small>En baştan, tuş tuş</small></button><button type="button" class="ko" data-w="1">Biraz çaldım<small>Kısa sınavla yerimi bul</small></button><button type="button" class="ko" data-w="2">Önce bakınayım<small>Ana sayfaya geç</small></button></div>`, []);
      if (k.k === 'yaz') return body(`<h2>${k.t}</h2>${k.hf ? k.hf() : k.h}`, [['Anladım, devam', () => next()]]);
      if (k.k === 'sor') return ask(k);
      if (k.k === 'liste') {
        body(`<h2>${k.t}</h2>${k.h || ''}<p class="mut">Tek tek bak, doğruysa dokun.</p><div class="klist">${k.l.map((t, i) => `<button type="button" class="mixr" data-l="${i}"><i></i><div><b>${t}</b></div></button>`).join('')}</div>`, [['Geç', () => next()], ['Hepsi tamam', () => next(), 1]]); return;
      }
      if (k.k === 'kal') return kal();
      if (k.k === 'pedal') { body(`<h2>${c.pedal[3][0]}</h2>${c.pedal[3][1]()}<div class="row mid"><button id="ptGo" class="btn" type="button">Dene</button></div>`, [['Devam', () => { c.pedOff(); next(); }]]); $('ptGo').onclick = c.pedTry; return; }
      if (k.k === 'proje') return proje(k);
      if (need(k)) return press(k);
      const a = c.prep(k); T = T && T.k === k ? T : { k, n: 0, best: 0 };
      body(`<h2>${esc(k.t || a.title)}</h2>${k.h ? `<p>${k.h}</p>` : ''}<p class="mut">${k.k === 'vur' ? '' : (a.title === k.t ? '' : esc(a.title) + ' · ') + c.hand[a.st.hand] + ' · '}${a.st.mode === 'tempo' ? 'Önce sayarım, sonra nota durmadan akar' + (a.st.pct < 100 ? ', yavaş' : '') : 'Seni beklerim, acele yok'}</p>${a.fig}`,
        (zor ? [['Geç', () => { R.skip++; fail(k); next(false); }], ['Önce dinle', () => c.play(a.st, 'demo')]] : [['Geç', () => { R.skip++; next(false); }]]).concat([['Başla', () => c.play(a.st, a.st.mode)]]));
    }
    const fail = (k) => { if (k.key) rate(k.key, false); };

    function kal() {
      const b = c.cal();
      body(b ? '<h2>Klavyeni tanıyorum</h2><p>Piyanonun sesini öğrendim. Tableti hep aynı yere koyarsan en doğru öyle duyarım.</p>' : '<h2>Klavyeni bana tanıt</h2><p>Altı tuşa basacaksın, bir dakika sürer. Senin piyanonun sesini öğrenirim; konuşmayı ve gürültüyü ayırırım.</p><p class="mut">Hangi tuşa basacağını resimle göstereceğim.</p>', b ? [['Yeniden tanıt', c.openCal], ['Devam', () => next()]] : [['Şimdilik geç', () => next()], ['Tanıtmaya başla', c.openCal]]);
    }
    function proje(k) {
      const s = c.songOf(k.id), v = Math.round(s.share * 100);
      body(`<h2>${esc(s.t)}</h2><p>${esc(s.d)}</p><div class="meter"><i style="width:${v}%"></i></div><p class="mut">${v ? 'Şu an yüzde ' + v + '. ' : ''}Parça küçük bölümlere ayrılır; her gün bir planı olur. Birkaç günde ya da haftada biter, acele etme. Yarısından çoğunu bitirince bu ders tamam olur.</p>`, [['Bitmiş say', () => next()], [v ? 'Çalışmaya devam et' : 'Çalışmaya başla', () => c.song(k.id)]]);
    }

    /* ---------- soru ---------- */
    function ask(k) {
      body(`<h2>${k.q}</h2>${k.x ? '<div class="kx">' + k.x + '</div>' : ''}${k.n ? `<div class="row mid"><button class="btn line" type="button" data-n="${k.n}" data-t="▶ Dinle">▶ Dinle</button></div>` : ''}<div class="kopt">${k.o.map((o, i) => `<button type="button" class="ko" data-o="${i}">${o}</button>`).join('')}</div>`, []);
      if (k.n) { const id = tok, b = $('kBody').querySelector('[data-n]'); setTimeout(() => { if (tok === id && b.isConnected && c.cur() === 'kurs') c.hear(b); }, 350); }
    }
    function answer(a) {
      const k = R.cards[R.i], ok = a === k.r; if ($('kBody').querySelector('.ko.ok')) return;
      c.hush();
      $('kBody').querySelectorAll('[data-o]').forEach((b, i) => b.classList.add(i === k.r ? 'ok' : i === a ? 'no' : 'dim'));
      if (k.key && !k.again) rate(k.key, ok);
      if (!ok && R.kind !== 'test' && !k.again) R.cards.push(Object.assign({}, k, { again: 1 })); // yanlışlar dersin sonunda bir kez daha
      say((ok ? '✓ Doğru. ' : '✗ ') + k.w, ok ? 'ok' : 'bad');
      btns([['Devam', () => next(k.again ? null : ok)]]);
    }

    /* ---------- tuş bulma ve nota okuma ---------- */
    function press(k) {
      const el = k.el || k.hand || 'R', hand = (m) => (el === 'both' ? (m < 60 ? 'L' : 'R') : el);
      let l = [];
      if (k.k === 'bas') l = (k.n || []).map(([m, t, f]) => ({ m: [].concat(m), t, f }));
      else if (k.list) l = k.list.map((m) => ({ m: [m] }));
      else { let last = -1; while (l.length < k.c) for (const m of shuffle(k.n.slice())) if (m !== last && l.length < k.c) { l.push({ m: [m] }); last = m; } }
      l.forEach((x) => { x.h = hand(x.m[0]); x.bad = 0; x.ok = new Set(); });
      P = { k, l, i: 0, el, got: 0, key: 'k' + ++uid, t: performance.now(), help: !!(k.goster || k.ad), n: l.length, first: 0, near: [] };
      body(`<h2>${k.t}</h2>${k.h ? `<p class="mut">${k.h}</p>` : ''}<div id="kAsk" class="kask"></div><div id="kDot" class="kdots"></div>`, [['Bunu geç', () => { R.skip++; end(true); }, 0, 1]], true);
      c.keysShow(k.any ? [48, 60, 72] : l.flatMap((x) => x.m), !(k.goster || k.ad));
      item(); c.listen();
    }
    function item() {
      const { k, l } = P, x = l[P.i];
      $('kDot').innerHTML = k.any ? Array.from({ length: k.any }, (_, i) => `<i class="${i < P.got ? 'ok' : i === P.got ? 'at' : ''}"></i>`).join('') : l.map((y, i) => `<i class="${i < P.i ? (y.bad ? 'no' : 'ok') : i === P.i ? 'at' : ''}"></i>`).join('');
      if (k.any) { $('kAsk').innerHTML = `<p class="kbig">${k.yon ? (k.yon > 0 ? 'ince →' : '← kalın') : '♪'}</p>`; return; }
      P.key = 'k' + ++uid; P.t = performance.now(); P.help = !!(k.goster || k.ad) || x.bad > 1;
      $('kAsk').innerHTML = k.k === 'oku' ? `<div class="kporte ${x.h}">${NO.porte(x.m[0] < 60 ? 'L' : 'R', yaz(x.m[0]) + ':1', k.ad ? [c.name(x.m[0])] : null)}</div>` : `<p class="kbig ${x.h}">${esc(x.t)}</p><p class="mut">${P.el === 'both' ? 'iki el birlikte' : x.f ? el(x.h) + (/parmak/.test(x.t) ? '' : ' · ' + x.f + '. parmak') : k.el ? el(x.h) : ''}</p>`;
      mark();
    }
    const el = (h) => c.hand[h];
    function mark() { const x = P && P.l[P.i], m = new Map(); if (x && P.help) for (const q of x.m) m.set(q, { hand: P.el === 'both' ? (q < 60 ? 'L' : 'R') : x.h, finger: x.f || '', ok: x.ok.has(q) }); c.keysMark(m); if (P && P.help && !P.k.goster && !P.k.ad) c.keysNames(true); else if (P && !P.k.any) c.keysNames(!!(P.k.goster || P.k.ad)); }

    const expected = () => { if (!P || P.k.any || P.end) return null; const x = P.l[P.i], y = P.l[P.i - 1]; return { key: P.key, midis: x.m, ok: x.ok, next: [], prev: y ? y.m : [] }; };
    function hear(ms) { if (P && P.k.any && !P.end) any(ms[0]); }
    function any(m) {
      const now = performance.now(); if (now - (P.last || 0) < 120) return; P.last = P.t = now;
      if (P.k.yon > 0 && m < 64) return say('Bu daha kalın bir ses. Sağa doğru git.', 'bad'); if (P.k.yon < 0 && m > 56) return say('Bu daha ince bir ses. Sola doğru git.', 'bad');
      c.flash(m, 'good'); P.got++; say('✓ Duydum: ' + c.name(m), 'ok'); item(); if (P.got >= P.k.any) end();
    }
    function hit(m) {
      if (!P || P.end) return; if (P.k.any) return any(m);
      const x = P.l[P.i]; if (!x.m.includes(m) || x.ok.has(m)) return;
      x.ok.add(m); c.flash(m, 'good'); P.t = performance.now();
      if (x.ok.size < x.m.length) { say('✓ ' + c.name(m) + '. Ötekiyle birlikte bas', 'ok'); return mark(); }
      say('✓ ' + (x.m.length > 1 ? 'Güzel' : c.name(m)), 'ok');
      if (P.k.k === 'oku' && !x.re) { c.weak(m, x.bad > 0 || x.peek); if (P.k.isin) rate('n:' + m, !x.bad && !x.peek); }
      if (x.bad || x.peek) { if (P.k.k === 'oku' && !x.re && R.kind !== 'test' && P.l.length < P.n + 4) { const y = { m: x.m, h: x.h, bad: 0, ok: new Set(), re: 1 }; P.l.splice(Math.min(P.l.length, P.i + 3), 0, y); } } else if (!x.re) P.first++;
      P.i++; if (P.i >= P.l.length) end(); else item();
    }
    function wrong(m, mic) {
      if (!P || P.end) return; if (P.k.any) return any(m);
      const now = performance.now(); if (mic && now - (P.lw || 0) < 500) return; P.lw = P.t = now;
      const x = P.l[P.i], left = x.m.filter((q) => !x.ok.has(q)), g = left.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)), yon = g > m ? 'sağda' : 'solda';
      c.flash(m, 'badk'); x.bad++;
      say((g - m) % 12 === 0 ? '✗ Bu da ' + c.name(m, true) + ', ama istediğim daha ' + yon : '✗ ' + c.name(m) + (mic ? ' duydum' : ' bastın') + '. ' + (P.k.k === 'oku' && x.bad < 2 ? 'Doğrusu daha ' + yon : c.name(g) + ' daha ' + yon), 'bad');
      if (x.bad > 1 && !P.help) { P.help = true; mark(); }
    }
    const down = (m, src) => { if (!P || P.end) return; const x = P.l[P.i]; if (P.k.any) return any(m); if (x.m.includes(m)) hit(m); else wrong(m, src === 'mic'); };
    function end(skipped) {
      if (!P || P.end) return; const k = P.k, n = P.n || 1, q = k.any ? 1 : P.first / n, ok = !skipped && (k.goster || k.ad || q >= 0.7); P.end = true; c.keysMark(new Map());
      if (skipped) return next(false);
      const t = k.any || k.goster || k.ad ? '✓ Tamam' : P.first === n ? '✓ Hepsi ilk seferde doğru!' : `${n} taneden ${P.first} tanesi ilk seferde doğru.`;
      item0(); say(t, ok ? 'ok' : ''); const id = ++tok;
      const son = !ok && R.kind === 'ders' && !k.twice;
      btns(son ? [['Devam', () => next(false)], ['Bir tur daha', () => { k.twice = 1; draw(); }]] : [['Devam', () => next(ok)]]);
      if (!son) setTimeout(() => { if (tok === id && c.cur() === 'kurs' && R) next(ok); }, 1500); // eller piyanoda: düğmeye uzanmadan geç
    }
    function item0() { $('kDot').querySelectorAll('.at').forEach((e) => { e.className = 'ok'; }); }

    /* her karede: takılınca göster, ses gelmiyorsa söyle */
    function tick(t, quiet) {
      if (!P || P.end) return; const w = t - P.t;
      if (w > 9000 && !P.k.any && !P.help) { P.help = true; P.l[P.i].peek = true; mark(); say('Yanan tuş', ''); }
      if (w > 14000) { P.t = t - 6000; say(c.input() ? (quiet() ? 'Ses gelmiyor: klavyenin sesini aç, tableti yaklaştır' : 'Bastıysan duyamadım. Biraz daha güçlü bas, tuşu tut') : 'Mikrofon kapalı. Sarı düğmeye dokun ya da ekrandaki tuşa bas.', ''); }
    }

    /* ---------- parça bitti: ne yapalım? ---------- */
    /* r: sonuç, o: {mode, pct, spot, back} → {t, x, b: [[yazı, iş]]}; iş: 'next' | 'again' | 'spot' | 'ret' | {pct} */
    function result(r, o) {
      if (!T || !R) return { t: 'Bitti', x: '', b: [['Devam', 'next']] };
      const k = T.k, ok = r.stars >= 2, want = k.k === 'vur' ? 100 : k.pct || 100;
      if (o.back) return { t: ok ? 'Zor yer oturdu' : 'Biraz daha iyi', x: '', b: [['Bir daha', 'again'], ['Şimdi tamamını çal', 'ret']] };
      T.n++; const full = o.mode !== 'tempo' || o.pct >= Math.min(want, 100);
      if (ok && full) T.ok = T.ok || T.n;
      if (T.ok && !T.said && k.key) { T.said = 1; rate(k.key, T.n === 1); }
      if (R.kind === 'test') return { t: ok ? 'Geçti' : 'Bu biraz eksik', x: '', b: [['Devam', 'next']] };
      if (T.ok) return { t: r.stars === 3 ? 'Harika çaldın!' : ok ? 'Güzel oldu' : 'Olur, bir öncekinde başarmıştın', x: '', b: [['Tekrar çal', 'again'], ['Devam', 'next']] };
      if (ok) { const p = Math.min(want, o.pct + 20); return { t: 'Yavaşta oldu', x: 'Şimdi biraz hızlandıralım.', b: T.n > 3 ? [[`%${p} hızda çal`, { pct: p }], ['Devam', 'next']] : [['Devam', 'next'], [`%${p} hızda çal`, { pct: p }]] }; }
      if (T.n >= 3) return { t: 'Bugünlük yeter', x: 'Burası yarın daha kolay gelecek, uyku yardım eder. Isınmada yeniden karşına çıkarırım.', b: [['Bir daha', 'again'], ['Devam', 'next']] };
      if (o.mode === 'tempo') { const p = o.pct - 20; return p >= 40 ? { t: 'Bu hız şimdilik çok', x: 'Yavaşlatalım; doğru çalmak hızlı çalmaktan önemli.', b: [['Şimdilik geç', 'next'], ['Bir daha', 'again'], [`%${p} hızda çal`, { pct: p }]] } : { t: 'Bir daha deneyelim', x: 'Sesli say, vuruşu ayağınla hisset.', b: [['Şimdilik geç', 'next'], ['Bir daha', 'again']] }; }
      return { t: 'Bir yeri düzeltelim', x: o.spot ? 'En çok takıldığın ölçüyü ayırdım.' : '', b: o.spot ? [['Şimdilik geç', 'next'], ['Bir daha', 'again'], ['Zor yeri çalış', 'spot']] : [['Şimdilik geç', 'next'], ['Bir daha', 'again']] };
    }
    /* ders ekranından dönüş */
    function back(done) { if (!R) return c.home(); if (done && T) { const ok = R.kind === 'test' ? done === 'ok' : !!T.ok; if (!ok && !T.ok && T.k.key && !T.said) rate(T.k.key, false); if (!ok && R.kind === 'ders') { const x = R.x, i = x.l.c.indexOf(T.k); if (i >= 0 && T.k.k === 'cal' && !T.k.b) put((s) => { s.tek['s:' + x.l.id + ':' + i] = [0, today() + 1]; }); } next(ok); } else draw(); }

    /* ---------- olaylar ---------- */
    $('kBody').addEventListener('click', (e) => {
      if (c.media(e)) return; const q = (n) => e.target.closest('[data-' + n + ']'); let b;
      if ((b = q('o'))) return answer(+b.dataset.o);
      if ((b = q('w'))) { put((s) => { s.hi = 1; }); return b.dataset.w === '0' ? start(ALL[0].l.id) : b.dataset.w === '1' ? sinav(0, true) : c.home(); }
      if ((b = q('sg'))) return c.song(b.dataset.sg);
      if ((b = q('l'))) { b.classList.toggle('ok'); b.firstChild.textContent = b.classList.contains('ok') ? '✓' : ''; const all = [...$('kBody').querySelectorAll('[data-l]')].every((x) => x.classList.contains('ok')); $('kBtn').lastChild.disabled = !all; }
    });
    $('kBtn').addEventListener('click', (e) => { const b = e.target.closest('[data-b]'); if (b && !b.disabled) { c.hush(); acts[+b.dataset.b](); } });

    /* ---------- ana sayfa ---------- */
    function homeUI() {
      sync(); const s = get(), x = now(s), n = ALL.filter((y) => isDone(y, s)).length, f = fresh(), is = !f && isinVar(), H = $('hero'), mid = x && s.at && s.at.id === x.l.id && s.at.i > 0;
      const A = f ? ['İlk ders seni bekliyor', 'Piyanoya hiç dokunmadıysan da olur. Kısa kısa derslerle, tuş tuş ilerleyeceğiz.', 'Başlayalım', hosgeldin]
        : is ? ['Önce ısınalım', 'Geçen günlerden küçük bir hatırlama, 3 dakika. Unutmadan hatırlamak öğrendiğini kalıcı yapar.', 'Isınmaya başla', isinma]
          : x ? [x.l.t, x.l.d, mid ? 'Devam et' : 'Derse başla', go] : ['Kursu bitirdin', 'Bundan sonrası şarkılar ve günlük çalışma. Alıştırma bölümünde her gün yeni bir çalışma hazırlanır.', 'Şarkılara geç', () => c.tab('sarki')];
      H.innerHTML = `<div><p>${f ? 'Hoş geldin' : is ? 'Bugün' : x ? `Ders ${x.no} / ${ALL.length} · ${x.u.t}` : 'Tebrikler'}</p><h2>${A[0]}</h2><p>${A[1]}</p></div><div class="hb"><button class="btn big" type="button">${A[2]}</button>${is && x ? `<button class="hl" type="button">Isınmayı atla, derse geç</button>` : x && !f && !is ? `<small>yaklaşık ${x.l.dk} dakika</small>` : ''}</div>`;
      H.querySelector('.btn').onclick = A[3]; const a = H.querySelector('.hl'); if (a) a.onclick = go;
      $('kDur').innerHTML = f ? '' : `<div class="meter"><i style="width:${Math.round((n / ALL.length) * 100)}%"></i></div><p class="mut">${n}/${ALL.length} ders bitti${c.dayText() ? ' · ' + c.dayText() : ''}</p>`;
      const box = $('unite'), was = new Map([...box.children].map((d) => [d.dataset.u, d.open]));
      box.replaceChildren(...NO.KURS.map((u, ui) => {
        const l = ALL.filter((y) => y.ui === ui), k = l.filter((y) => isDone(y, s)).length, at = x && x.ui === ui, d = document.createElement('details'); d.dataset.u = u.id;
        d.className = k === l.length ? 'bitti' : at ? 'at' : '';
        d.innerHTML = `<summary><i>${k === l.length ? '✓' : ui + 1}</i><div><b>${u.t}</b><small>${u.d}</small></div><span>${k}/${l.length}</span></summary><div class="kl">${l.map((y) => `<button type="button" class="yl${isDone(y, s) ? ' ok' : ''}${y === x ? ' nx' : ''}" data-d="${y.l.id}"><b>${y.no}. ${y.l.t}<small>${y.l.d}</small></b><span>${isDone(y, s) ? '✓' : y.l.dk >= 30 ? 'günlerce' : y.l.dk + ' dk'}</span></button>`).join('')}${u.test && k < l.length ? '<button type="button" class="btn line" data-s="1">Bunları biliyorum, sınavla geç</button>' : ''}</div>`;
        d.open = was.has(u.id) && was.size ? was.get(u.id) : !!at; if (at && box.dataset.at !== u.id) d.open = true;
        d.onclick = (e) => { const b = e.target.closest('[data-d]'), t = e.target.closest('[data-s]'); if (t) return sinav(ui); if (b) pick(b.dataset.d); };
        return d;
      })); if (x) box.dataset.at = x.u.id;
    }
    function pick(id) {
      const s = get(), y = byId(id), x = now(s), gap = x && !isDone(y, s) ? ALL.filter((z) => z.no < y.no && !isDone(z, s)).length : 0;
      if (gap < 2) return start(id, s.at && s.at.id === id ? s.at.i : 0);
      c.ask(`<h2>${gap} dersi atlıyorsun</h2><p>“${y.l.t}” dersi öncekilerde öğrendiklerini kullanıyor. Biliyorsan sorun değil.</p><div class="row end"><button class="btn line" data-a="go">Yine de aç</button><button class="btn" data-a="x">Sıradan devam et</button></div>`, (a) => (a === 'go' ? start(id) : go()));
    }
    return { homeUI, expected, hit, wrong: (m) => wrong(m, true), hear, press: (m) => down(m), tick, result, back, draw: () => { if (R && R.kind !== 'son') draw(); }, start, sinav, isinma, go, fresh, isinVar, ALL,
      leave() { tok++; P = null; $('kBody').innerHTML = ''; }, get R() { return R; }, get P() { return P; }, get T() { return T; }, next, started: () => { const s = get(); return !!s.done['1c'] || !!(s.done['1f']); } };
  };
})(window.NO = window.NO || {});
