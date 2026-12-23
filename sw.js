// Siłka (dawniej GREG Gym) — service worker: trzyma pliki aplikacji w pamięci telefonu, żeby działała offline.
// Po każdej zmianie plików aplikacji podbij VERSION (tu i w app.js) — inaczej iPhone nie pobierze nowej wersji.
'use strict';
const VERSION = '3.0.0';
// BUILD: ukryty numer wgrania. Greg nie chce dopisków do wersji (2026-12-11) — gdy poprawka idzie pod tym samym
// numerem, podbij BUILD (tu i w app.js). Inaczej sw.js się nie zmienia i iPhone zostaje na starych plikach.
const BUILD = 21;
const CACHE = 'greg-gym-' + VERSION + '-' + BUILD;
const FILES = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './exercises.js',
  './body.js',
  './body3d.js',
  './profile.js',
  './share.js',
  './strength.js',
  './medal.js', './eggs.js',
  './figure.bin',
  './voice.js',
  // BUILD 21: sprzęt 3D (folder gear)
  ...('b2500 b2000 b1500 b1000 b500 bar c250 c125 c50 c25 clamp s2500 s2000 s1500 s1000 s500 chb chf hb2500 hb2000 hb1500 hb1000 hb500 hc250 hc125 hc50 hc25 hs2500 hs2000 hs1500 hs1000 hs500 k4 k6 k8 k10 k12 k14 k16 k18 k20 k22 k24 k26 k28 k32 k36 k40 k44 k48 d10 d20 d30 d40 d50 d60 d70 d80 d90 d100 d125 d150 d175 d200 d225 d250 d275 d300 d325 d350 d375 d400 d425 d450 d475 d500 g5 g10 g15 g20 g25 g35 r0 r1 ra rf rh rp mk md mg').split(' ').map((k) => `./gear/${k}.webp`),
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];
// Znacznik wgrania: numer, pod którym plik ostatnio się zmienił (jest też w samym pliku). Zmieniasz plik → nowy numer w nim i tutaj.
// Gdy na stronie leży stary plik, nowa wersja się nie instaluje — telefon zostaje na poprzedniej i spróbuje po dograniu.
const MARKS = {
  './': '3.0.0-19',
  './index.html': '3.0.0-19',
  './app.css': '3.0.0-21',
  './app.js': `const BUILD = ${BUILD};`,
  './body.js': '3.0.0-18',
  './body3d.js': '3.0.0-18',
  './profile.js': '3.0.0-18',
  './medal.js': '3.0.0-17',
  './exercises.js': '3.0.0-17',
  './share.js': '3.0.0-17',
  './strength.js': '3.0.0-17',
  './eggs.js': '3.0.0-17',
  './voice.js': '3.0.0-17',
};
async function download(f) {
  // v1.15.1: pliki prosto z serwera (cache: 'reload') — GitHub Pages pozwala trzymać pliki 10 min, a wtedy nowa wersja
  // mogłaby zapisać się ze starym app.js i iPhone zostałby na starej wersji do kolejnej aktualizacji.
  const r = await fetch(new Request(f, { cache: 'reload' }));
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  if (MARKS[f] && !(await r.clone().text()).includes(MARKS[f])) throw new Error(`${f}: stary plik`);
  return [f, r];
}

self.addEventListener('install', (event) => {
  // Najpierw wszystko pobrane i sprawdzone, dopiero potem zapis do pamięci.
  event.waitUntil(Promise.all(FILES.map(download)).then((got) => caches.open(CACHE).then((c) => Promise.all(got.map(([f, r]) => c.put(f, r))))).then(() => self.skipWaiting()));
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
      return fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    })
  );
});
