// Siłka (dawniej GREG Gym) — service worker: trzyma pliki aplikacji w pamięci telefonu, żeby działała offline.
// Po każdej zmianie plików aplikacji podbij VERSION (tu i w app.js) — inaczej iPhone nie pobierze nowej wersji.
'use strict';
const VERSION = '3.0.0';
// BUILD: ukryty numer wgrania. Greg nie chce dopisków do wersji (2026-12-11) — gdy poprawka idzie pod tym samym
// numerem, podbij BUILD (tu i w app.js). Inaczej sw.js się nie zmienia i iPhone zostaje na starych plikach.
const BUILD = 44;
const CACHE = 'greg-gym-' + VERSION + '-' + BUILD;
const FILES = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './sync.js',
  './exercises.js',
  './body.js',
  './body3d.js',
  './profile.js',
  './share.js',
  './strength.js',
  './medal.js', './eggs.js',
  './figure.bin',
  './voice.js',
  './medals.bin', // BUILD 37: talerze kamieni (tools/export_medals.sh)
  './gear.bin', // BUILD 22: obrazy sprzętu 3D w jednym pliku (tools/pack_gear.py)
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];
const WOMAN = './figure-f.bin'; // sylwetka kobiety: pobiera się przy pierwszym użyciu i zostaje w telefonie (11 MB)
// Znacznik wgrania: numer, pod którym plik ostatnio się zmienił (jest też w samym pliku). Zmieniasz plik → nowy numer w nim i tutaj.
// Gdy na stronie leży stary plik, nowa wersja się nie instaluje — telefon zostaje na poprzedniej i spróbuje po dograniu.
const MARKS = {
  './': '3.0.0-41',
  './index.html': '3.0.0-41',
  './sync.js': '3.0.0-41',
  './app.css': '3.0.0-44',
  './gear.bin': '3.0.0-39',
  './app.js': `const BUILD = ${BUILD};`,
  './body.js': '3.0.0-41',
  './body3d.js': '3.0.0-44',
  './profile.js': '3.0.0-41',
  './medal.js': '3.0.0-37',
  './medals.bin': '3.0.0-37',
  './exercises.js': '3.0.0-41',
  './share.js': '3.0.0-41',
  './strength.js': '3.0.0-17',
  './eggs.js': '3.0.0-37',
  './voice.js': '3.0.0-41',
};
const SIZE = { './figure.bin': 11634407, './figure-f.bin': 10972484 }; // plik bez tekstu: stary poznaję po wielkości (po `tools/pack_figure.py` wpisz nową)
async function download(f) {
  // v1.15.1: pliki prosto z serwera (cache: 'reload') — GitHub Pages pozwala trzymać pliki 10 min, a wtedy nowa wersja
  // mogłaby zapisać się ze starym app.js i iPhone zostałby na starej wersji do kolejnej aktualizacji.
  const r = await fetch(new Request(f, { cache: 'reload' }));
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  if (MARKS[f] && !(await r.clone().text()).includes(MARKS[f])) throw new Error(`${f}: stary plik`);
  if (SIZE[f] && (await r.clone().arrayBuffer()).byteLength !== SIZE[f]) throw new Error(`${f}: stary plik`);
  return [f, r];
}

self.addEventListener('install', (event) => {
  // Najpierw wszystko pobrane i sprawdzone, dopiero potem zapis do pamięci. Kobieca sylwetka tylko tam, gdzie była używana.
  event.waitUntil(caches.match(WOMAN).then((had) => Promise.all((had ? [...FILES, WOMAN] : FILES).map(download))).then((got) => caches.open(CACHE).then((c) => Promise.all(got.map(([f, r]) => c.put(f, r))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('greg-gym-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Najpierw pamięć telefonu (działa bez zasięgu), sieć tylko dla brakujących plików.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((r) => {
        if (r.ok && req.url.endsWith(WOMAN.slice(1))) { const copy = r.clone(); event.waitUntil(caches.open(CACHE).then((c) => c.put(WOMAN, copy))); }
        return r;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    })
  );
});
