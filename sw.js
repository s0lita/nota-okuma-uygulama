/* İnternet yokken de açılsın: uygulamanın son çalışan sürümü tablette saklanır.
   Sayfa önce ağdan istenir (yeni sürüm hemen gelsin); ağ yoksa ya da çok yavaşsa saklanan açılır. */
const CACHE = 'kolay-nota';
const HOME = new URL('./', self.location).href;
const PIANO = [];
for (let o = 1; o <= 7; o++) for (const n of ['C', 'Ds', 'Fs', 'A']) PIANO.push('audio/piano/' + n + o + '.mp3');
PIANO.push('audio/piano/C8.mp3');
const FIXED = PIANO.concat(['lib/jszip.min.js', 'font/knnota.woff2', 'icon-192.png', 'manifest.webmanifest']);
const url = (p) => new URL(p, HOME).href;

/* yeni sürümün bütün dosyaları inmeden eskisi silinmez: yarım sürüm hiç açılmaz */
async function keep(html) {
  const c = await caches.open(CACHE);
  const refs = [...html.matchAll(/(?:src|href)="([^":]+\?v=[^"]+)"/g)].map((m) => url(m[1]));
  if (!refs.length) return;
  for (const r of refs) if (!(await c.match(r))) await c.add(r);
  await c.put(HOME, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  for (const k of await c.keys()) if (k.url.includes('?v=') && !refs.includes(k.url)) await c.delete(k);
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const r = await fetch(HOME, { cache: 'no-cache' });
    if (r.ok) await keep(await r.text());
    const c = await caches.open(CACHE);
    await Promise.all(FIXED.map((p) => c.add(url(p)).catch(() => {})));
  })());
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function page(e) {
  const c = await caches.open(CACHE), old = await c.match(HOME);
  const net = fetch(HOME, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(r.status);
    const copy = r.clone();
    e.waitUntil(copy.text().then(keep).catch(() => {}));
    return r;
  });
  if (!old) return net;
  const slow = new Promise((res) => setTimeout(() => res(old), 4000));
  return Promise.race([net.catch(() => old), slow]);
}

self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || !q.url.startsWith(HOME) || u.pathname.endsWith('/version.json') || q.headers.has('range')) return;
  if (q.mode === 'navigate') { e.respondWith(page(e)); return; }
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(q.url);
    if (hit) return hit;
    const r = await fetch(q);
    if (r.ok && r.status === 200 && FIXED.some((p) => url(p) === q.url)) e.waitUntil(c.put(q.url, r.clone()));
    return r;
  })());
});
