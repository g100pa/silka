// Znacznik wgrania: 3.0.0-37 (sprawdza go sw.js).
// Siłka 3.0.0 — ukryte osiągnięcia: poza rangami, każde z własnym grawerem w ciemnej stali.
// Nazwa i warunek są niewidoczne do zdobycia; w gablocie widać tylko ciemny zarys. Opis = fakt, bez żartów.
// Rysunki: `tools/egg-art.js` (SVG), obrazy: `tools/export_medals.sh`.
'use strict';
/// Chwila pełni najbliższej dacie t (ms). Meeus, „Astronomical Algorithms”, rozdz. 49 — główne wyrazy, dokładność kilku minut.
function fullMoonNear(t) {
  const at = (k) => { const T = k / 1236.85, r = Math.PI / 180, M = (2.5534 + 29.1053567 * k) * r, N = (201.5643 + 385.81693528 * k) * r, F = (160.7108 + 390.67050284 * k) * r;
    const j = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.40614 * Math.sin(N) + 0.17302 * Math.sin(M) + 0.01614 * Math.sin(2 * N) + 0.01043 * Math.sin(2 * F) + 0.00734 * Math.sin(N - M) - 0.00515 * Math.sin(N + M) + 0.00209 * Math.sin(2 * M);
    return (j - 2440587.5) * 864e5 - 69e3; };
  const k0 = Math.round((t / 864e5 + 2440587.5 - 2451550.09766) / 29.530588861 - 0.5) + 0.5;
  return [k0 - 1, k0, k0 + 1].map(at).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
}
const EGG_REP_M = 0.5; // droga ciężaru w jednym powtórzeniu (m) — do Everestu
const EGG_FLOOR_M = 3; // wysokość piętra (m) — do stratosfery
const EGGS = [ // [klucz, nazwa, opis, warunek(c)] — c = stan po treningu (eggScan)
  ['orbit', 'Dookoła Ziemi', '93 minuty treningu · tyle trwa okrążenie Ziemi przez stację ISS', (c) => c.min >= 93 && c.busy],
  ['moon', 'Lot na Księżyc', '76 godzin treningów · tyle leciał tam Apollo 11', (c) => c.hours >= 76],
  ['sun', 'Dookoła Słońca', 'rok od pierwszego treningu', (c) => c.days >= 365],
  ['everest', 'Everest', '8849 m w górę · po pół metra na powtórzenie', (c) => c.reps * EGG_REP_M >= 8849],
  ['strato', 'Stratosfera', '39 km w górę po schodach · z takiej wysokości skoczył Felix Baumgartner', (c) => c.floors * EGG_FLOOR_M >= 39000],
  ['marathon', 'Z Maratonu do Aten', '42,195 km biegu w jednym miesiącu', (c) => c.kmMonth >= 42.195],
  ['channel', 'La Manche', '33 km pływania · najwęższe miejsce kanału', (c) => c.swim >= 33],
  ['eiffel', 'Wieża Eiffla', '7300 t łącznie · tyle waży jej żelazna konstrukcja', (c) => c.vol >= 7300],
  ['bell', 'Dzwon Zygmunta', '12 t w jednym treningu · tyle waży dzwon na Wawelu', (c) => c.wVol >= 12],
  ['sparta', 'Termopile', '300 powtórzeń w jednym treningu', (c) => c.wReps >= 300],
  ['bar', 'Setka na drążku', '100 podciągnięć w jednym treningu', (c) => c.wPull >= 100],
  ['scale', 'Równowaga', 'wyciskanie z ciężarem własnego ciała', (c) => c.bw > 0 && c.bench >= c.bw],
  ['pyramid', 'Piramida', '4 serie z rzędu: coraz ciężej, coraz mniej powtórzeń', (c) => c.pyramid],
  ['night', 'Nocna zmiana', 'trening rozpoczęty między 22:00 a 4:00', (c) => c.h >= 22 || c.h < 4],
  ['dawn', 'Świt', 'trening rozpoczęty między 4:00 a 6:00', (c) => c.h >= 4 && c.h < 6],
  ['fullmoon', 'Pełnia', 'trening w dniu pełni Księżyca', (c) => c.fullMoon],
  ['phoenix', 'Feniks', 'powrót po 30 dniach przerwy', (c) => c.gap >= 30],
  ['fire', 'Dzień Strażaka', 'trening 4 maja', (c) => c.md === '05-04'],
  ['plane', 'Święto Lotnictwa', 'trening 28 sierpnia', (c) => c.md === '08-28'],
  ['cake', 'Urodziny', 'trening w dniu urodzin', (c) => c.bday],
  ['newyear', 'Nowy Rok', 'trening 1 stycznia', (c) => c.md === '01-01'],
  ['cat', 'Piątek trzynastego', 'trening w piątek 13. dnia miesiąca', (c) => c.fri13],
];
/// Jedno przejście przez historię: klucz → dzień zdobycia.
function eggScan() {
  const got = new Map(), ws = msLog(), km = new Map();
  const c = { hours: 0, reps: 0, vol: 0, swim: 0, floors: 0 }; let prev = null;
  for (const w of ws) {
    const d = new Date(w.start), iso = isoOf(w.start), mo = iso.slice(0, 7);
    c.min = wDur(w) / 60e3; c.hours += c.min / 60; c.h = d.getHours(); c.md = iso.slice(5); c.fri13 = d.getDay() === 5 && d.getDate() === 13;
    c.days = Math.round((Date.parse(iso) - Date.parse(isoOf(ws[0].start))) / DAY); c.gap = prev ? Math.round((Date.parse(iso) - Date.parse(prev)) / DAY) : 0; prev = iso;
    c.bday = bdayAge(iso) > 0; c.fullMoon = isoOf(fullMoonNear(w.start)) === iso; c.bw = lastKg(iso) || 0;
    c.wVol = wStats(w).vol / 1000; c.vol += c.wVol; km.set(mo, (km.get(mo) || 0) + wRun(w).m / 1000); c.kmMonth = km.get(mo);
    c.wReps = c.wPull = c.bench = 0; c.pyramid = false;
    for (const it of w.items) {
      const type = itemType(it), L = strLift(it.exId), pull = it.exId === 'pull-up' || it.exId === 'chin-up'; let run = 0, last = null;
      for (const x of it.sets) {
        if (type === 'swim' && x.d > 0) c.swim += x.d / 1000;
        if (type === 'floors' && x.r > 0) c.floors += x.r;
        if (type === 'floors' || !working(x, type) || !(x.r > 0)) continue; // piętra to nie powtórzenia
        c.wReps += x.r; if (pull) c.wPull += x.r;
        if (type !== 'wr') continue;
        if (L && L[0] === 'bp') c.bench = Math.max(c.bench, x.w);
        run = last && x.w > last.w && x.r < last.r ? run + 1 : 1; last = x; if (run >= 4) c.pyramid = true;
      }
    }
    c.reps += c.wReps; c.busy = wStats(w).sets >= 5 || wRun(w).m > 0 || w.items.some((it) => ['swim', 'ride', 'floors'].includes(itemType(it))); // nie: pusty trening zostawiony włączony
    for (const [k, , , ok] of EGGS) if (!got.has(k) && ok(c)) got.set(k, w.start);
  }
  return got;
}
/// Zdobyte jako kamienie (r = 6: bez rangi, v = klucz rysunku).
const eggsGot = () => {
  const g = eggScan(), one = (t, v, s, q) => ({ t, k: 'egg', id: `egg|${v}`, g: 'Ukryte', v, s, r: 6, q });
  const out = EGGS.filter((e) => g.has(e[0])).map((e) => one(g.get(e[0]), e[0], e[1], e[2]));
  if (out.length === EGGS.length) out.push(one(Math.max(...g.values()), 'all', 'Wszystkie ukryte', `${EGGS.length} z ${EGGS.length}`)); // nagroda za komplet
  return out;
};
const eggsList = () => msTimed(eggsGot()).sort((a, b) => (b.v === 'all') - (a.v === 'all') || b.t - a.t); // do gabloty: komplet pierwszy, potem najnowsze
