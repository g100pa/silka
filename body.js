// Siłka — mapa ciała i szacowanie regeneracji partii mięśni.
// Znacznik wgrania: 3.0.0-41 (sprawdza go sw.js).
// Model (szacunek, nie diagnoza): każda seria robocza daje „obciążenie” partii — więcej, gdy ciężar jest bliżej
// Twojego rekordu (szac. 1RM); ćwiczenia wielostawowe liczą się mocniej niż izolowane; mięśnie pomocnicze dostają
// część obciążenia. Czas regeneracji = czas bazowy partii × mnożnik zależny od obciążenia (z niedoregenerowaniem
// z poprzednich treningów). Kolor: czerwony < 33% czasu regeneracji, pomarańczowy < 100%, zielony = gotowe.
// Progi: obciążenie < 2 (ok. 1–2 serie albo tylko praca pomocnicza) → zielony; czerwony dopiero od 3.
'use strict';

// Czas bazowy w godzinach (wytyczne: dolne partie i duże mięśnie dłużej, małe i górne krócej).
// Kolejność = 15 partii sylwetki 3D (body3d.js). Od v1.3 (wcześniej 8 partii: Plecy 72, Nogi 72, Barki 48).
const RECOVERY_H = {
  Klatka: 60, 'Przód barków': 48, 'Bok i tył barków': 48, Biceps: 42, Triceps: 42, Przedramiona: 36, Brzuch: 36,
  Najszersze: 60, 'Kaptury i środek pleców': 60, 'Dolne plecy': 72, 'Pośladki': 60, 'Przód uda': 72, 'Tył uda': 72,
  'Łydki': 42, Przywodziciele: 60,
};
const ST = {
  red: { label: 'Regeneracja', color: '#FF453A' },
  orange: { label: 'Częściowa regeneracja', color: '#FF9F0A' },
  green: { label: 'Gotowe do treningu', color: '#B8BBBF' }, // v2.0.1 (Greg): gotowe = srebro wszędzie, jak sylwetka; zielony = zrobione
};

function setIntensity(s, e, best) {
  if (e.type !== 'wr') return 0.9;
  const v = e1rm(s.w, s.r);
  const rel = v && best ? v / best : 0.6;
  return rel >= 0.9 ? 1.25 : rel >= 0.8 ? 1.1 : rel >= 0.65 ? 1 : rel >= 0.5 ? 0.7 : 0.45;
}
// Bieg (v1.8, wybór Grega: „lekko”): obciążenie z kilometrów, nie z serii — 4 km ≈ 1 ciężka seria łydek;
// interwały ×1,5 (szybciej = mocniej). Limit 2,9 na trening: sam bieg daje najwyżej pomarańczowy (od ok. 8 km), nie czerwony.
// Sam czas bez dystansu → ok. 6 min/km.
const RUN_SEC = { 'Łydki': 1, 'Przód uda': 0.8, 'Tył uda': 0.6, 'Pośladki': 0.6 };
const RUN_F = { 'run-intervals': 1.5, swim: 4, bike: 0.3 }; // v2.0.18: 1 km pływania ≈ 4 km biegu
// v2.0.19: kardio na czas / dystans (rower, orbitrek, skakanka, wioślarz) — obciążenie z minut, nie z liczby serii:
// ok. 25 min ≈ 1 ciężka seria głównej partii, limit jak przy biegu. Wioślarz: ok. 250 m/min.
const CARDIO_F = { 'jump-rope': 1.5, 'elliptical': 0.8, stairs: 1.3, football: 1.2, volleyball: 0.7 };
// BUILD 40 (Greg: „spalanie kcal na czas treningu, najbardziej restrykcyjnie, uśrednione zaniżaj”). Zawsze same kcal z ruchu,
// bez tych, które spaliłbyś, siedząc. Liczy się: waga z dnia treningu, płeć, wiek, wzrost, rodzaj wysiłku, czas, dystans, tempo,
// piętra, przerwy między seriami i tętno. Gdy jest kilka oszacowań, wygrywa najniższe. Źródła:
// MET: Compendium of Physical Activities 2024 (pacompendium.com); spoczynek: Mifflin–St Jeor 1990; tętno: Keytel 2005.
const KC_CUT = 0.9; // wartości uśrednione z tabel i wzorów: 10% mniej
const KC_SPORT = { football: [7, 9.5], volleyball: [3, 6], basketball: [6, 8] }; // MET: gra towarzyska (bez tętna) i mecz (pułap przy tętnie)
const KC_TIME = { 'stationary-bike': 4, elliptical: 5, 'jump-rope': 8.3 };       // lekko albo umiarkowanie
const step = (T, v) => (T.find((x) => v >= x[0]) || [0, 0])[1];
const KC_RIDE = [[25.7, 10], [22.5, 9], [19.3, 8], [16.1, 6.8], [14, 5.8], [0, 3.5]]; // km/h → MET
const KC_SWIM = [[68, 9.5], [45, 7], [0, 4.8]];                                      // m/min → MET; styl nieznany, więc najlżejszy
function restKcalH(kg, t) { // kcal na godzinę w spoczynku; bez wieku albo wzrostu ostrożny przelicznik z samej wagi
  const cm = +S.height, y = S.birth ? (t - dayT(S.birth)) / (365.25 * 864e5) : 0;
  if (!(cm >= 120 && cm <= 230 && y >= 10 && y < 100)) return kg * (S.sex === 'F' ? 0.85 : 0.9);
  return Math.min(kg, (10 * kg + 6.25 * cm - 5 * y + (S.sex === 'F' ? -161 : 5)) / 24);
}
/// Kcal jednego wpisu kardio: { lo, hi } albo null. `hi` większe od `lo` tylko w grach, gdzie tętno może pokazać, że było mocniej.
function setKcal(s, e, kg, rest) {
  const h = Math.min(s.t > 0 ? s.t : 0, 4 * 3600) / 3600, d = s.d > 0 ? s.d : 0, met = (m, x = h) => Math.max(0, m - 1) * rest * x * KC_CUT, one = (v) => ({ lo: v, hi: v });
  if (KC_SPORT[e.id]) return { lo: met(KC_SPORT[e.id][0]), hi: met(KC_SPORT[e.id][1]) };
  if (e.type === 'run') { // bieg kosztuje ok. 1 kcal na kg i km (ACSM); biorę 0,86 = najniżej z tabeli MET, w tempie marszu 0,5
    if (!d) return one(met(6));
    return one((d / 1000) * kg * (h && d / 1000 / h < 6.5 ? 0.5 : 0.86));
  }
  if (e.type === 'ride') return one(d ? (h ? met(step(KC_RIDE, d / 1000 / h)) : met(4, d / 15000)) : met(4));
  if (e.type === 'swim') return one(met(d && h ? step(KC_SWIM, d / (h * 60)) : 4.8, h || d / 2700));
  if (e.type === 'floors') return one(s.r > 0 ? s.r * kg * 0.025 * KC_CUT : met(4.5)); // 2,7 m w górę na piętro, sprawność mięśni 25%
  if (e.id === 'rowing-erg') return one(d * 0.02);                                       // jak spokojne 3:00 na 500 m
  return e.type === 'time' ? one(met(KC_TIME[e.id] || 3.5)) : one(0);
}
const isCardio = (e) => e.group === 'Kardio' || !!DUO[e.type];
/// Spalone kcal treningu, w dół do pełnych 5; null = nie ma wagi albo z czego liczyć. Trwający trening: tylko odhaczone serie.
function kcalBurn(w) {
  const kg = lastKg(isoOf(w.start)), end = w.end || Date.now();
  if (!(kg >= 30 && kg <= 300)) return null;
  const rest = restKcalH(kg, w.start); let lo = 0, hi = 0, cs = 0, ls = 0, lk = 0, only = true, fix = false, hrs = null;
  for (const it of w.items) {
    const e = exById(it.exId), L = it.sets.filter((s) => (w.end || s.done) && !(s.auto && !s.done) && setValid(s, e.type));
    if (!L.length) continue;
    if (isCardio(e)) {
      for (const s of L) { const k = setKcal(s, e, kg, rest); lo += k.lo; hi += k.hi; cs += Math.min(s.t > 0 ? s.t : 0, 4 * 3600); if (s.hr) hrs = s.hr; }
      if (!KC_SPORT[e.id]) only = false;
      if (e.type === 'floors' || (e.type === 'run' && L.some((s) => s.d > 0))) fix = true; // zmierzona praca jest pewniejsza niż tętno
      continue;
    }
    // siła: seria 40 s (na czas: ile trwała), przerwa z ustawień (najwyżej 3 min), 2 min na zmianę stanowiska, z zapasem na dłuższe przerwy; MET 3,5 z ciężarem, 3 z masą ciała, 2,8 na czas
    only = false; const sec = L.reduce((a, s) => a + (e.type === 'time' ? Math.min(s.t, 600) : 40), 0) + (L.length - 1) * Math.min(180, restSec(it.exId) || 60) + 120;
    ls += sec * 1.75; lk += sec * 1.75 * ((e.type === 'time' ? 2.8 : e.type === 'bw' ? 3 : 3.5) - 1);
  }
  const span = Math.max(0, (end - w.start) / 1000);
  if (ls) { const k = Math.min(1, Math.max(0, span - (cs < span ? cs : 0)) / ls), v = (lk * k / 3600) * rest * KC_CUT; lo += v; hi += v; ls *= k; } // nie dłużej, niż trwał trening
  if (!(hi > 0)) return null;
  let v = lo; const st = w.strava || {}, hr = st.hr || (w.items.length === 1 ? hrs : null), y = S.birth ? (w.start - dayT(S.birth)) / (365.25 * 864e5) : 0, secs = only && cs ? cs : cs + ls;
  if (hr >= 40 && secs && !fix && y >= 10 && y < 100) { // tętno: niższy z dwóch wzorów; w grach podnosi najwyżej do poziomu meczu, gdzie indziej tylko obniża
    const F = S.sex === 'F', top = Math.max(208 - 0.7 * y, Math.min(220, st.hrx || 0)), b = Math.min(hr, top);
    const vo = (F ? 31 : 38) - 0.35 * Math.max(0, y - 30), a = Math.max(0, (b - 70) / (top - 70)) * (vo - 3.5) / 3.5 * kg / 60; // zapas tętna (Swain): spoczynek 70, wydolność przeciętna
    const c = Math.max(0, (F ? -20.4022 + 0.4472 * b - 0.1263 * kg + 0.074 * y : -55.0969 + 0.6309 * b + 0.1988 * kg + 0.2017 * y) / 4.184 - rest / 60);
    v = Math.min(hi, (b >= 90 ? Math.min(a, c) : a) * (secs / 60) * KC_CUT);
  }
  if (st.kcal > 0) v = Math.min(v, Math.max(0, st.kcal - (rest * (st.t > 0 ? st.t : secs)) / 3600)); // zegarek pokazał mniej
  v = Math.floor(v / 5 + 1e-9) * 5;
  return v > 0 ? v : null;
}
const burnText = (w) => { const k = kcalBurn(w); return k ? `${fmt(k, 0)} kcal` : ''; };
/// Kcal przy wpisanym czasie gry (pole obok czasu).
function sportKcal(w, s, e) { const kg = lastKg(isoOf(w.start)); return s.t > 0 && kg ? fmt(Math.floor(setKcal(s, e, kg, restKcalH(kg, w.start)).lo / 5 + 1e-9) * 5, 0) : ''; }
/// Seria obciąża partię, gdy jest robocza i zrobiona: same podpowiedzi w trwającym treningu się nie liczą (jak w wStats).
const setLoads = (s, e) => !s.warm && !(s.auto && !s.done) && setValid(s, e.type);
function cardioLoad(it, e) {
  let min = 0;
  for (const s of it.sets) if (setLoads(s, e)) min += e.type === 'time' ? s.t / 60 : e.type === 'floors' ? (s.t > 0 ? s.t / 60 : s.r / 8) : (s.d || 0) / 250;
  return Math.min(2.9, (min / 25) * (CARDIO_F[e.id] || 1));
}
// v2.0.19: własne ćwiczenia z grupą bez sylwetki — rozkład zastępczy (wcześniej nie liczyły się wcale).
const GROUP_SEC = {
  'Kardio': { 'Przód uda': 0.7, 'Łydki': 0.5, 'Pośladki': 0.3 },
  'Całe ciało': { 'Przód uda': 0.6, 'Pośladki': 0.5, Najszersze: 0.4, Klatka: 0.3, Brzuch: 0.3 },
};
function runLoad(it, e) {
  let km = 0;
  for (const s of it.sets) if (setLoads(s, e)) km += s.d > 0 ? s.d / 1000 : s.t / (e.type === 'swim' ? 1500 : e.type === 'ride' ? 180 : 360); // sam czas: bieg ok. 6 min/km, pływanie ok. 2:30/100 m
  return Math.min(2.9, (km / 4) * (RUN_F[e.id] || 1));
}
// Obciążenie partii w jednym treningu: { Klatka: 6.2, Triceps: 3.1, … } (jednostka ≈ ciężka seria robocza).
// Pracujące mięśnie: ćwiczenie (1 = główna partia, niżej pomocnicze) i trening (obciążenie względem najmocniejszej partii).
function exMuscles(e) {
  const sec = e.sec || (RUNLIKE[e.type] ? RUN_SEC : GROUP_SEC[e.group]) || {}, m = RECOVERY_H[e.group] ? { [e.group]: 1 } : {};
  for (const [g, f] of Object.entries(sec)) if (RECOVERY_H[g] && !m[g]) m[g] = f;
  return Object.entries(m).map(([g, f]) => ({ g, f })).sort((a, b) => b.f - a.f);
}
function workoutMuscles(w) {
  const L = Object.entries(workoutLoads(w, {})).filter((x) => x[1] > 0), mx = Math.max(...L.map((x) => x[1]), 0.001);
  return L.map(([g, v]) => ({ g, f: v / mx })).filter((x) => x.f > 0.12).sort((a, b) => b.f - a.f);
}
// Mięśnie na miniaturze i w podpisie treningu: najpierw partie z tytułu (grupy ćwiczeń), potem najmocniej pracujące; inaczej tytuł mówił „Przód uda”, a obrazek pokazywał plecy.
function shownMuscles(w) {
  const all = workoutMuscles(w), own = [...new Set(w.items.map((it) => exById(it.exId).group))].slice(0, w.plan && w.plan.name ? 2 : 3);
  const first = own.map((g) => all.find((x) => x.g === g && x.f >= 0.4)).filter(Boolean);
  return [...first, ...all.filter((x) => !first.includes(x))];
}
// 2.8.0: karta z sylwetką — limonka = pracujące mięśnie (3.0.0: także przy treningu; czerwień i pomarańcz tylko na karcie Ciało); obraz dokłada musFill() po narysowaniu ekranu.
function musCard(parts, style) {
  if (!parts.length) return '';
  const ex = style === 'ex', lim = ex ? 0.99 : 0.5, main = parts.filter((p) => p.f >= lim), rest = parts.filter((p) => p.f < lim);
  const line = (t, l, c) => (l.length ? `<div class="mus-l" style="--c:${c}"><i></i><span>${t}</span><b style="font-weight:400">${esc(l.map((p) => p.g).join(', '))}</b></div>` : '');
  const pic = typeof Body3D !== 'undefined' && Body3D.ok() ? `<div class="mus-v" aria-hidden="true" data-mus="${esc(JSON.stringify({ ex, parts }))}"></div>` : '';
  return `<div class="section-h">Mięśnie</div><div class="card mus">${pic}${line(ex ? 'Główne' : 'Najmocniej', main, 'var(--accent)')}${line('Pomocnicze', rest, 'rgba(181,242,61,.45)')}</div>`;
}
const musSeen = new Set(); // zapalanie mięśni raz na ekran, nie przy każdym przerysowaniu
function musFill() {
  for (const el of document.querySelectorAll('.mus-v[data-mus]')) {
    const key = el.dataset.mus, d = JSON.parse(key);
    el.removeAttribute('data-mus');
    const put = () => { if (!el.isConnected) return; const r = Body3D.still(d.parts, d.ex, el.clientWidth, el.clientHeight); if (!r) return;
      if (musSeen.has(key)) el.classList.add('still'); musSeen.add(key); el.classList.toggle('cut', r.cut);
      for (const s of r.shots) { const b = document.createElement('div'); s.on.className = 'on'; b.append(s.base, s.on); el.appendChild(b); } };
    setTimeout(() => Body3D.ready().then((ok) => { if (ok) put(); else el.remove(); }), musSeen.has(key) ? 0 : 60);
  }
}
// 3.0.0: miniatury sylwetki. Rysują się dopiero przy wejściu na ekran, po jednej na klatkę; te same mięśnie = ten sam obrazek z pamięci.
const btSeen = new Map(), btQueue = [];
let btEye = null, btBusy = false;
const btHtml = (cls, d) => (typeof Body3D !== 'undefined' && Body3D.ok() ? `<span class="bt ${cls}" aria-hidden="true" ${d}></span>` : '');
function btParts(el) {
  if (el.dataset.g) return [{ g: el.dataset.g, f: 1 }];
  const w = S.workouts.find((x) => x.id === el.dataset.w), all = w ? shownMuscles(w) : [], main = all.filter((x) => x.f >= 0.4);
  return (main.length ? main : all).slice(0, 4).map((x) => ({ g: x.g, f: Math.round(x.f * 4) / 4 }));
}
function btPump() {
  const el = btQueue.shift();
  if (!el) { btBusy = false; return; }
  if (el.isConnected && !el.firstChild) {
    const p = btParts(el), close = !!el.dataset.g, key = JSON.stringify([p, close, S.sex]);
    let src = btSeen.get(key), old = src != null;
    if (!old) { src = p.length ? Body3D.thumb(p, el.clientWidth, el.clientHeight, close) : ''; if (src || !p.length) btSeen.set(key, src); }
    if (src) { const i = new Image(); i.alt = ''; i.src = src; if (old) i.className = 'old'; el.appendChild(i); }
    if (old) { btPump(); return; }
  }
  requestAnimationFrame(btPump);
}
function btFill() {
  const L = document.querySelectorAll('.bt:empty');
  if (!L.length) return;
  if (!btEye) btEye = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { btEye.unobserve(e.target); btQueue.push(e.target); }
    if (btQueue.length && !btBusy) { btBusy = true; Body3D.ready().then((ok) => { if (ok) btPump(); else { btQueue.length = 0; btBusy = false; } }); }
  }, { rootMargin: '240px' });
  L.forEach((el) => btEye.observe(el));
}
function workoutLoads(w, cache) {
  const L = {};
  for (const it of w.items) {
    const e = exById(it.exId), joint = e.sec ? 1 : 0.8;
    if (RUNLIKE[e.type]) {
      const load = runLoad(it, e);
      if (load) for (const [g, f] of Object.entries(e.sec || RUN_SEC)) if (RECOVERY_H[g]) L[g] = (L[g] || 0) + load * f;
      continue;
    }
    const sec = e.sec || GROUP_SEC[e.group] || {};
    if (e.group === 'Kardio' && (e.type === 'time' || e.type === 'dist' || e.type === 'floors')) {
      const load = cardioLoad(it, e);
      if (load) for (const [g, f] of Object.entries(sec)) if (RECOVERY_H[g]) L[g] = (L[g] || 0) + load * f;
      continue;
    }
    let best = null;
    if (e.type === 'wr') {
      if (!(e.id in cache)) cache[e.id] = bestE1rm(e.id);
      best = cache[e.id];
    }
    let sum = 0;
    for (const s of it.sets) if (setLoads(s, e)) sum += setIntensity(s, e, best) * joint;
    if (!sum) continue;
    if (RECOVERY_H[e.group]) L[e.group] = (L[e.group] || 0) + sum;
    for (const [g, f] of Object.entries(sec)) if (RECOVERY_H[g]) L[g] = (L[g] || 0) + sum * f;
  }
  return L;
}
function recoveryStatus(now = Date.now()) {
  const cache = {}, track = {}, out = {};
  const ws = S.workouts.filter((w) => (w.end || w.start) >= now - 12 * 864e5).sort((a, b) => a.start - b.start);
  if (S.active) ws.push({ ...S.active, end: now }); // bieżący trening liczy się od razu
  for (const w of ws) {
    const t = w.end || w.start;
    for (const [g, load] of Object.entries(workoutLoads(w, cache))) {
      if (load < 0.3) continue;
      const prev = track[g];
      const residual = prev ? prev.L * Math.max(0, 1 - (t - prev.t) / prev.R) : 0;
      const L = load + residual;
      const R = RECOVERY_H[g] * Math.min(1.6, Math.max(0.45, 0.35 + 0.1 * L)) * 3.6e6;
      track[g] = { t, L, R, load };
    }
  }
  for (const g of Object.keys(RECOVERY_H)) {
    const tr = track[g];
    if (!tr) { out[g] = { st: 'green' }; continue; }
    const p = (now - tr.t) / tr.R;
    let st = p < 0.33 ? 'red' : p < 1 ? 'orange' : 'green';
    const light = st !== 'green' && tr.L < 2; // ok. 1–2 serii albo tylko praca pomocnicza — partia gotowa
    if (light) st = 'green';
    else if (st === 'red' && tr.L < 3) st = 'orange'; // kilka serii to jeszcze nie „przetrenowanie”
    out[g] = { st, p, light, readyAt: tr.t + tr.R, last: tr.t, L: tr.L };
  }
  return out;
}
// v1.16: „Co dziś trenować” — dzień planu dopasowany do regeneracji (nieregularny grafik).
// Gotowość dnia = średnia gotowości głównych partii jego ćwiczeń (waga = liczba serii): zielona 1, inaczej ułamek czasu regeneracji.
function dayReadiness(d, rs) {
  let sum = 0, wsum = 0;
  const tired = [];
  for (const x of d.items) {
    const e = exById(x.exId), r = e && rs[e.group];
    if (!r) continue; // Kardio, Całe ciało, Inne — bez partii na sylwetce
    sum += (r.st === 'green' ? 1 : Math.min(1, Math.max(0, r.p || 0))) * x.n; wsum += x.n;
    if (r.st !== 'green' && !tired.includes(e.group)) tired.push(e.group);
  }
  return { v: wsum ? sum / wsum : 1, tired };
}
// Domyślnie dzień po kolei (planNext); inny tylko, gdy partie dnia po kolei nie są gotowe, a inny dzień jest wyraźnie
// bardziej wypoczęty (o 0,15). Przy remisie wygrywa bliższy w kolejności. `ok` = dzień nadaje się na dziś (gotowość ≥ 0,6).
function planToday(p, rs) {
  const seq = planNext(p), days = p.days.filter((d) => d.items.length);
  if (!seq || !days.length) return { d: null, seq };
  rs = rs || recoveryStatus();
  const k0 = Math.max(0, p.days.indexOf(seq));
  const order = p.days.slice(k0).concat(p.days.slice(0, k0)).filter((d) => d.items.length);
  const sr = seq.items.length ? dayReadiness(seq, rs) : { v: -1, tired: [] };
  let best = seq.items.length ? seq : order[0], br = seq.items.length ? sr : dayReadiness(order[0], rs);
  if (sr.v < 0.95) {
    for (const d of order) {
      const r = dayReadiness(d, rs);
      if (r.v > br.v + (best === seq ? 0.15 : 1e-9)) { best = d; br = r; }
    }
  }
  return { d: best, seq, r: br.v, tired: br.tired, seqTired: best === seq ? [] : sr.tired, ok: br.v >= 0.6 };
}
const tiredLine = (gs) => (gs && gs.length ? `<div class="s warn">Zmęczone: ${esc(gs.join(', ').toLowerCase())}</div>` : '');
// Ekran Ciało: dzień na dziś z każdego planu — Start od razu.
function todayPlanList(rs) {
  const rows = S.plans.map((p) => [p, planToday(p, rs)]).filter(([, t]) => t.d);
  if (!rows.length) return '';
  return `<div class="section-h">Na dziś</div><div class="list">${rows.map(([p, t]) => `<div class="list-row"><div class="grow"><div class="t">${esc(dayName(t.d))}</div><div class="s">${esc(p.name || 'Plan')} · ${esc(dayText(t.d))}</div>${tiredLine(t.tired)}</div><button class="row-btn" data-a="planStart" data-p="${p.id}" data-d="${t.d.id}">Start</button></div>`).join('')}</div>`;
}
function lastTrained(g) {
  for (const w of S.workouts) {
    if (w.items.some((it) => { const e = exById(it.exId); return e.group === g || (e.sec && e.sec[g] >= 0.5); })) return w.start;
  }
  return null;
}
function hoursText(ms) {
  const h = Math.max(1, Math.ceil(ms / 3.6e6));
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d ${h % 24} h`;
}
const DF_DAYTIME = new Intl.DateTimeFormat('pl-PL', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

// ---------- Sylwetka (SVG, własny rysunek) ----------
// Współrzędne lokalne jednej postaci: szerokość 160, środek x = 80.
const BODY_BASE = `
  <ellipse cx="80" cy="24" rx="14" ry="17"/>
  <rect x="73" y="38" width="14" height="13" rx="4"/>
  <path d="M52,52 Q80,46 108,52 L118,60 Q122,64 120,74 L112,118 Q108,150 106,176 L54,176 Q52,150 48,118 L40,74 Q38,64 42,60 Z"/>
  <path d="M54,170 L106,170 L110,197 Q80,207 50,197 Z"/>
  <rect x="30" y="62" width="16" height="62" rx="8"/><rect x="114" y="62" width="16" height="62" rx="8"/>
  <rect x="26" y="122" width="14" height="62" rx="7"/><rect x="120" y="122" width="14" height="62" rx="7"/>
  <ellipse cx="33" cy="192" rx="7" ry="10"/><ellipse cx="127" cy="192" rx="7" ry="10"/>
  <rect x="52" y="192" width="26" height="86" rx="12"/><rect x="82" y="192" width="26" height="86" rx="12"/>
  <rect x="55" y="278" width="20" height="66" rx="9"/><rect x="85" y="278" width="20" height="66" rx="9"/>
  <ellipse cx="65" cy="349" rx="11" ry="5"/><ellipse cx="95" cy="349" rx="11" ry="5"/>`;

const ARMS_LO = '<rect x="26" y="122" width="14" height="62" rx="7"/><rect x="120" y="122" width="14" height="62" rx="7"/>';
const FRONT = {
  'Przód barków': '<ellipse cx="43" cy="68" rx="11" ry="12"/><ellipse cx="117" cy="68" rx="11" ry="12"/>',
  Klatka: '<path d="M79,60 L60,60 Q49,64 51,80 Q55,96 79,96 Z"/><path d="M81,60 L100,60 Q111,64 109,80 Q105,96 81,96 Z"/>',
  Biceps: '<ellipse cx="38" cy="99" rx="7" ry="17"/><ellipse cx="122" cy="99" rx="7" ry="17"/>',
  Przedramiona: ARMS_LO,
  Brzuch: '<rect x="67" y="100" width="26" height="66" rx="8"/><path d="M56,104 L64,102 L64,160 L58,162 Q54,130 56,104 Z"/><path d="M104,104 L96,102 L96,160 L102,162 Q106,130 104,104 Z"/>',
  'Przód uda': '<path d="M54,199 Q52,240 60,270 L70,270 Q72,236 68,199 Z"/><path d="M106,199 Q108,240 100,270 L90,270 Q88,236 92,199 Z"/>',
  Przywodziciele: '<path d="M70,201 L78,201 Q79,226 72,250 Z"/><path d="M90,201 L82,201 Q81,226 88,250 Z"/>',
  'Łydki': '<ellipse cx="65" cy="306" rx="7" ry="24"/><ellipse cx="95" cy="306" rx="7" ry="24"/>',
};
const BACK = {
  'Bok i tył barków': FRONT['Przód barków'],
  'Kaptury i środek pleców': '<path d="M68,46 L92,46 L106,60 L80,96 L54,60 Z"/>',
  Najszersze: '<path d="M54,66 Q48,92 60,130 L76,122 L76,86 Z"/><path d="M106,66 Q112,92 100,130 L84,122 L84,86 Z"/>',
  'Dolne plecy': '<rect x="70" y="128" width="20" height="40" rx="6"/>',
  Triceps: '<ellipse cx="38" cy="97" rx="7" ry="18"/><ellipse cx="122" cy="97" rx="7" ry="18"/>',
  Przedramiona: ARMS_LO,
  'Pośladki': '<ellipse cx="67" cy="190" rx="14" ry="15"/><ellipse cx="93" cy="190" rx="14" ry="15"/>',
  'Tył uda': '<path d="M55,208 Q53,245 61,272 L74,272 Q79,245 77,208 Z"/><path d="M105,208 Q107,245 99,272 L86,272 Q81,245 83,208 Z"/>',
  'Łydki': '<ellipse cx="65" cy="301" rx="9" ry="22"/><ellipse cx="95" cy="301" rx="9" ry="22"/>',
};
const ABS_LINES = '<path d="M80,102 V164 M68,122 H92 M68,144 H92" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.2" pointer-events="none"/>';

function figure(parts, rs, x, label, extra = '') {
  const zones = Object.entries(parts).map(([g, shapes]) => {
    const st = (rs[g] || { st: 'green' }).st;
    return `<g class="mz" data-a="group" data-g="${esc(g)}" role="button" tabindex="0" aria-label="${esc(g)}: ${ST[st].label}" fill="${ST[st].color}">${shapes}</g>`;
  }).join('');
  return `<g transform="translate(${x},6)"><g class="body-base">${BODY_BASE}</g>${zones}${extra}<text x="80" y="374" text-anchor="middle" class="fig-label">${label}</text></g>`;
}
function legend() {
  return `<div class="legend"><span><i style="background:${ST.red.color}"></i>Regeneracja</span><span><i style="background:${ST.orange.color}"></i>Częściowo</span><span><i style="background:linear-gradient(#DCDEE1,#9EA1A6)"></i>Gotowe</span></div>`;
}
// Płaska mapa — zapas, gdy telefon nie obsłuży 3D (WebGL).
function bodyMap(rs) {
  return `<svg class="bodymap" viewBox="0 0 340 384" role="group" aria-label="Mapa partii mięśni — dotknij partii">
    ${figure(FRONT, rs, 5, 'Przód', ABS_LINES)}${figure(BACK, rs, 175, 'Tył')}</svg>${legend()}`;
}
// Sylwetka 3D (body3d.js) + przyciski dla VoiceOver (płótna czytnik ekranu nie widzi).
// v2.2.2 (Greg: „karta Ciało stała, nie przewijalna, dostosowana do ekranu”): sylwetka dostaje całe miejsce, które
// zostaje — ostatni element ekranu kończy się 12 px nad paskiem kart, a strona się nie przewija (klasa `no-scroll`).
// Gdy nawet przy najmniejszej sylwetce się nie mieści (bardzo mały ekran) — zwykłe przewijanie. Wymiary z offsetTop
// (bez przesunięć animacji wejścia) i drugi pomiar po 700 ms (pasek kart na iPhonie dochodzi po chwili). Bez vh.
const BODY_SLOT_BASE = 380, BODY_SLOT_MIN = 230, BODY_SLOT_MAX = 700;
function fitBodySlot(again) {
  const slot = $('#b3-slot'), main = $('#main'), bar = $('#tabbar'), last = main && main.lastElementChild;
  if (!slot || !last || !bar) return;
  const was = slot.offsetHeight;
  slot.style.height = BODY_SLOT_BASE + 'px';
  let top = 0; for (let e = last; e; e = e.offsetParent) top += e.offsetTop;
  // 2.7.0: granicą jest najwyższy pływający pasek — mini-pasek treningu albo pasek przerwy, jeśli widać, inaczej pasek kart
  const tops = [bar, $('#minibar:not(.out)'), $('#rest:not(.hidden)')].filter(Boolean).map((e) => e.offsetParent ? e.offsetParent.getBoundingClientRect().top + e.offsetTop : e.getBoundingClientRect().top); // offsetTop: bez chwilowego przesunięcia z animacji wjazdu
  const bottom = top + last.offsetHeight, limit = Math.min(...tops) + window.scrollY - 12;
  const want = Math.floor(BODY_SLOT_BASE + limit - bottom), fits = want >= BODY_SLOT_MIN;
  const h = Math.max(BODY_SLOT_MIN, Math.min(BODY_SLOT_MAX, want));
  slot.style.height = h + 'px';
  document.documentElement.classList.toggle('no-scroll', fits);
  if (fits) window.scrollTo(0, 0);
  if (!again) setTimeout(() => { if (slot.isConnected) fitBodySlot(true); }, 700);
  else if (h !== was) window.dispatchEvent(new Event('resize'));
}
// 2.7.0 (wybór Grega, makieta „do budowy”): jedna karta — przełącznik ikonkami (puls = Regeneracja, miarka = Miarka),
// sylwetka, pod nią Przód/Bok/Tył i legenda (Miarka: data pomiaru), na dole waga z trendem i jedzenie w kolorach Fitatu.
const B3_IC = {
  pulse: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 10.5h3.6l2-5 3.4 9 2.2-5.5.9 1.5H18"/></svg>',
  tape: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="9" r="6"/><circle cx="8.5" cy="9" r="1.8"/><path d="M8.5 15h9v-3.2M12 15v-1.6M15 15v-1.6"/></svg>',
  plus: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>',
};
function measTags() {
  const out = [];
  const last = (key) => { const a = measSeries(key); return a.length ? fmt(a[a.length - 1].v, 1) : null; };
  for (const [k, label, lr] of MEAS) {
    if (!lr) { const v = last(k); if (v != null) out.push({ key: k, k, label, v }); continue; }
    for (const sd of ['R', 'L']) { const v = last(k + sd); if (v != null) out.push({ key: k + sd, k, s: sd, lr: 1, label, v }); }
  }
  return out;
}
function b3Under(meas) {
  if (meas) {
    const last = S.meas[S.meas.length - 1];
    return `<div class="b3-info b3-when" aria-live="polite"><span class="b3-hint">${last ? `Pomiar · ${esc(DF.dayY.format(dayT(last.d)))}` : 'Brak pomiarów'}</span></div>`;
  }
  return `<div id="b3-info" class="b3-info" aria-live="polite"></div>`; // stuknięta partia pod stopami, na dole sceny
}
function bodyCardTop(meas) {
  return `<div class="b3-top"><div class="b3-mode${meas ? ' r' : ''}" role="tablist" aria-label="Widok sylwetki"><i class="b3-pill" aria-hidden="true"></i>
    <button role="tab" class="${meas ? '' : 'on'}" aria-selected="${!meas}" aria-label="Regeneracja" data-a="bodyMode" data-m="regen">${B3_IC.pulse}</button>
    <button role="tab" class="${meas ? 'on' : ''}" aria-selected="${meas}" aria-label="Miarka" data-a="bodyMode" data-m="meas">${B3_IC.tape}</button></div>
    <button class="b3-add${meas ? ' on' : ''}" data-a="addMeas" aria-label="Dodaj pomiary"${meas ? '' : ' tabindex="-1" aria-hidden="true"'}>${B3_IC.plus}</button></div>`;
}
function body3dCard(rs) {
  const meas = ui.bodyMode === 'meas';
  const sr = Object.keys(RECOVERY_H).map((g) => `<button data-a="group" data-g="${esc(g)}">${esc(g)}: ${ST[rs[g].st].label}</button>`).join('');
  return `<div class="card b3-card${meas ? ' meas' : ''}">${bodyCardTop(meas)}<div class="b3-turn sr-only" role="slider" tabindex="0" aria-label="Obrót sylwetki" aria-valuemin="0" aria-valuemax="100"></div><div id="b3-slot" class="b3-slot" aria-hidden="true"></div>
    <div class="b3-under">${b3Under(meas)}</div>${bodyStats()}<div class="sr-only">${sr}</div></div>`;
}
// Waga: ostatni pomiar, zmiana w ostatnich 30 dniach i mały wykres. Jedzenie: dziś (albo ostatni dzień) z limitami z Fitatu.
function weightTrend() {
  const bw = [...S.body].sort((a, c) => a.d.localeCompare(c.d));
  if (!bw.length) return null;
  const last = bw[bw.length - 1], from = isoAdd(last.d, -30);
  const ref = bw.find((x) => x.d >= from && x.d < last.d) || bw[bw.length - 2] || null;
  const days = ref ? Math.round((dayT(last.d) - dayT(ref.d)) / 864e5) : 0;
  return { bw, last, diff: ref ? last.kg - ref.kg : null, days };
}
function sparkSvg(vals) {
  if (vals.length < 2) return '';
  const W = 64, H = 24, lo = Math.min(...vals), hi = Math.max(...vals), sp = Math.max(hi - lo, 0.6), m = (hi + lo) / 2;
  const xy = vals.map((v, i) => [2 + (i / (vals.length - 1)) * (W - 4), 3 + (1 - ((v - m) / sp + 0.5)) * (H - 6)]);
  const line = smoothPath(xy), id = 'sp' + uid(), e = xy[xy.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C7CCD4" stop-opacity=".32"/><stop offset="1" stop-color="#C7CCD4" stop-opacity="0"/></linearGradient></defs><path d="${line}L${e[0].toFixed(1)},${H}L${xy[0][0].toFixed(1)},${H}Z" fill="url(#${id})"/><path class="ln" pathLength="1" d="${line}" fill="none" stroke="#C7CCD4" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2.4" fill="#C7CCD4"/></svg>`;
}
const FOOD_COL = { kcal: '#E991EC', p: '#6CC2E2', f: '#CDBD78', c: '#AA9BE4' }, OVER_COL = '#F5495D';
// Limity B/T/W: z Fitatu (górna granica zakresu), a bez nich jak w Fitatu z celu kcal — białko 20%, tłuszcze 30%, węglowodany 70%.
function macroLimits(x) {
  const g = x.g || kcalGoal(x.d);
  return { kcal: g || null, p: x.pg || (g ? Math.round(g * 0.2 / 4) : null), f: x.fg || (g ? Math.round(g * 0.3 / 9) : null), c: x.cg || (g ? Math.round(g * 0.7 / 4) : null) };
}
// Ile zostało do celu na dziś (wspólne z GSiłką); null = nie dziś albo bez celu.
function foodLeft(x) {
  const lim = macroLimits(x), rest = (v, L) => (x.d === todayISO() && L && v != null ? L - v : null), k = rest(x.kcal, lim.kcal), p = rest(x.p, lim.p);
  return k == null ? null : { v: fmt(Math.abs(k), 0), over: k < 0, p: p != null && p > 0.5 ? `${fmt(p, 0)} g` : null };
}
function macroBar(v, lim, col) {
  if (!lim || v == null) return '<span class="mb"></span>';
  const f = Math.min(1, v / lim), over = v > lim ? Math.min(1, (v - lim) / lim) : 0;
  return `<span class="mb"><i style="--c:${col};--f:${f.toFixed(3)}"></i>${over ? `<em style="--f:${over.toFixed(3)}"></em>` : ''}</span>`;
}
function bodyStats() {
  const wt = weightTrend();
  const now = wt && weightNow(wt);
  let w = `<button class="b3-stat" data-a="openWeight"><span class="k">Waga${now && now.avg ? ' · śr. 7 dni' : ''}</span>`;
  if (wt) {
    w += `<span class="b3-wrow"><span class="v num">${now.v}<small> kg</small></span>${sparkSvg(wt.bw.slice(-10).map((x) => x.kg))}</span><span class="s">${esc(now.sub)}</span>`;
  } else w += '<span class="v num">—</span><span class="s">Brak pomiaru</span>';
  w += '</button>';
  const today = todayISO(), list = S.food.filter((x) => x.kcal > 0), x = foodDay(today) || list[list.length - 1];
  let f = '<button class="b3-stat food" data-a="openFood">';
  if (x && x.kcal > 0) {
    const lim = macroLimits(x), when = x.d === today ? 'dziś' : x.d === isoAdd(today, -1) ? 'wczoraj' : DF.day.format(dayT(x.d));
    const left = foodLeft(x); // dziś ważniejsze od zjedzonego jest to, co zostało do celu
    f += left ? `<span class="k">${left.over ? 'Ponad cel dziś' : 'Zostało dziś'}</span><span class="v num${left.over ? ' over' : ''}">${left.v}<small> kcal</small></span>`
      : `<span class="k">Jedzenie · ${esc(when)}</span><span class="v num">${fmt(x.kcal, 0)}${lim.kcal ? `<small> / ${fmt(lim.kcal, 0)}</small>` : '<small> kcal</small>'}</span>`;
    f += macroBar(x.kcal, lim.kcal, FOOD_COL.kcal);
    f += `<span class="mrow">${[['p', 'B'], ['f', 'T'], ['c', 'W']].map(([k, l]) => `<span class="mc">${macroBar(x[k], lim[k], FOOD_COL[k])}<span class="ml">${l} <b>${x[k] != null ? fmt(x[k], 0) : '—'}</b></span></span>`).join('')}</span>`;
  } else f += '<span class="k">Jedzenie</span><span class="v num">—</span><span class="s">Wklej z Fitatu</span>';
  f += '</button>';
  return `<div class="b3-stats">${w}<i class="sep" aria-hidden="true"></i>${f}</div>`;
}

// Płeć zmienia model sylwetki; kto nie wypełnił Profilu, dostaje pytanie raz, nad samą sylwetką (jak w GSiłce).
function askFigure() {
  if (S.sex === 'F' || S.name || S.birth || S.active || localStorage.getItem('silka.figure')) return;
  setTimeout(() => { if (sheet || document.querySelector('.overlay') || !document.querySelector('#b3-slot')) return; localStorage.setItem('silka.figure', '1'); openSheet({ type: 'figure' }); }, 900);
}
// ---------- Widoki ----------
VIEWS.body = () => {
  const rs = recoveryStatus();
  let b = '';
  // 2.7.0: trwający trening pokazuje mini-pasek nad paskiem kart (app.js miniBar), nie baner w treści
  b += bodyHead() + installHint() + backupBanner(); // v2.0.14: logo i tydzień na górze
  const use3d = typeof Body3D !== 'undefined' && Body3D.ok();
  // 2.7.0 (Greg): bez „Rozpocznij trening” i „Na dziś” — Ciało to sylwetka, miarka, waga i jedzenie
  b += use3d ? body3dCard(rs) : `<div class="card">${bodyMap(rs)}${bodyStats()}</div>`;
  const meas = ui.bodyMode === 'meas';
  return { title: '', bare: true, body: b, after: use3d ? () => { fitBodySlot(); Body3D.mount($('#b3-slot'), rs, meas ? null : regenFrom(), { mode: ui.bodyMode, tags: measTags() }); askFigure(); } : null };
};
// v2.2.0: przejście kolorów „wczoraj → dziś” raz na uruchomienie aplikacji (nie przy każdym wejściu na Ciało).
function regenFrom() {
  if (sessionStorage.getItem('gg.regen') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return null;
  sessionStorage.setItem('gg.regen', '1');
  return recoveryStatus(Date.now() - 864e5);
};

function bestText(e) {
  const rec = records(e.id, e.type);
  if (e.type === 'wr' && rec.maxw) return `Max ${fmtVal(rec.maxw.v, 'kg')}`;
  if (e.type === 'wr' && rec.maxr) return `Najwięcej ${setLong(rec.maxr.s, 'wr')}`;
  if (e.type === 'bw' && rec.maxr) return `Najwięcej ${fmt(rec.maxr.v, 0)} powt.${rec.maxw ? ` · max +${fmt(rec.maxw.v, 1)} kg` : ''}`;
  if (e.type === 'time' && rec.maxt) return `Najdłużej ${fmtTime(rec.maxt.v)}`;
  if (e.type === 'floors' && rec.fl) return `Najwięcej ${floorsN(rec.fl.v)}`;
  if (e.type === 'dist' && rec.maxd) return `Najdalej ${fmt(rec.maxd.v, 0)} m`;
  if (RUNLIKE[e.type] && rec.maxd) return `Najdalej ${fmtDist(rec.maxd.v)}${rec.pace ? ` · tempo ${fmtPace(rec.pace.v, e.type)}` : rec.spd ? ` · śr. ${fmtVal(rec.spd.v, 'kmh')}` : ''}`;
  return '';
}

// v1.11: wykres partii (prośba Grega) — tygodniowo: serie robocze, objętość (kg × powt.), km; partia = główna partia ćwiczenia
// (jak „Partie w tym tygodniu”). Tygodnie bez treningu = 0, od pierwszego treningu partii, najwyżej rok wstecz.
const GCHART = [['sets', 'Serie', 'reps'], ['vol', 'Objętość', 'kg'], ['km', 'Kilometry', 'dist']];
const mondayOf = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(); };
function groupWeekly(g) {
  const W = {};
  for (const w of S.workouts) {
    for (const it of w.items) {
      const e = exById(it.exId);
      if (e.group !== g) continue;
      const once = noSets(e); let had = false;
      for (const s of it.sets) {
        if (s.warm || !setValid(s, e.type)) continue;
        const x = W[mondayOf(w.start)] || (W[mondayOf(w.start)] = { sets: 0, vol: 0, km: 0 });
        if (!once || !had) x.sets++;
        had = true;
        if (e.type === 'wr') x.vol += (s.w || 0) * s.r;
        if (RUNLIKE[e.type] && s.d > 0) x.km += s.d; // metry
      }
    }
  }
  const keys = Object.keys(W).map(Number);
  if (!keys.length) return [];
  const now = mondayOf(Date.now()), d = new Date(Math.min(...keys)), yearAgo = new Date(now);
  yearAgo.setDate(yearAgo.getDate() - 51 * 7);
  if (d < yearAgo) d.setTime(yearAgo.getTime());
  const out = [];
  for (; d.getTime() <= now; d.setDate(d.getDate() + 7)) out.push({ t: d.getTime(), ...(W[d.getTime()] || { sets: 0, vol: 0, km: 0 }) });
  return out;
}
function groupChartCard(g) {
  const wk = groupWeekly(g);
  if (!wk.length) return '';
  const defs = GCHART.filter(([k]) => k === 'sets' || wk.some((x) => x[k] > 0));
  if (defs.length > 1 && defs[defs.length - 1][0] === 'km' && !defs.some((x) => x[0] === 'vol')) defs.unshift(defs.pop()); // bieg: najpierw km
  const m = defs.find((x) => x[0] === ui.metric['g-' + g]) || defs[0];
  const seg = defs.length > 1 ? `<div class="seg" role="tablist">${defs.map((x) => `<button class="${x === m ? 'on' : ''}" role="tab" aria-selected="${x === m}" data-a="metric" data-id="g-${esc(g)}" data-k="${x[0]}">${g === 'Kardio' && x[0] === 'sets' ? 'Treningi' : x[1]}</button>`).join('')}</div>` : '';
  return `<div class="section-h">Tygodniowo</div><div class="card">${seg}${chart(wk.map((x) => ({ t: x.t, v: x[m[0]] })), m[2], 'Najwięcej', false, null, { week: true, tip: m[0] === 'sets' ? (v) => gSets(g, v) : null })}</div>`;
}

VIEWS.group = (v) => {
  const g = v.g;
  let b = '';
  if (RECOVERY_H[g]) {
    const r = recoveryStatus()[g];
    const last = lastTrained(g);
    const detail = r.st === 'green'
      ? (r.light ? 'Ostatnio lekko obciążone' // 2.2.3: krótkie podpisy bez kropki (jak w całej aplikacji)
        : last ? `Ostatnio trenowane ${daysAgoText(last)}` : 'Brak treningów')
      : `Gotowe za ok. ${hoursText(r.readyAt - Date.now())} (${DF_DAYTIME.format(r.readyAt)})`;
    const wk = groupVolume(weekStats().ws).find((x) => x.g === g);
    const week = wk ? `<div class="small muted">Ten tydzień: ${gSets(g, wk.sets)}${wk.vol ? ` · ${fmt(wk.vol, 0)} kg` : ''}</div>` : '';
    b += `<div class="card status-card"><span class="st-dot" style="background:${ST[r.st].color}"></span><div><b>${ST[r.st].label}</b><div class="small muted">${detail}</div>${week}</div></div>`;
  }
  b += groupChartCard(g);
  if (typeof groupMeasCard === 'function') b += groupMeasCard(g); // v2.0.23 (wybór Grega)
  const counts = usageCounts();
  const all = [...exMap().values()].filter((e) => e.group === g);
  const used = all.filter((e) => counts[e.id]).sort((a, c) => counts[c.id] - counts[a.id]);
  const rest = all.filter((e) => !counts[e.id]).sort((a, c) => a.name.localeCompare(c.name, 'pl'));
  const row = (e) => `<button class="list-row" data-a="openEx" data-id="${e.id}"><div class="grow"><div class="t">${esc(e.name)}</div><div class="s">${esc(bestText(e) || TYPES[e.type].label)}</div></div>${CHEV}</button>`;
  if (used.length) b += `<div class="section-h">Twoje ćwiczenia</div><div class="list">${used.map(row).join('')}</div>`;
  if (rest.length) b += `<div class="section-h">${used.length ? 'Pozostałe ćwiczenia' : 'Ćwiczenia'}</div><div class="list">${rest.map(row).join('')}</div>`;
  return { title: g, large: true, body: b };
};

Object.assign(ACTIONS, {
  group(d) { push({ view: 'group', g: d.g }); },
  // 2.7.0: Regeneracja ↔ Miarka — bez przebudowy ekranu: kapsuła jedzie, wiersz pod sylwetką się wymienia, sylwetka zostaje
  bodyMode(d) {
    const m = d.m === 'meas' ? 'meas' : 'regen';
    if ((ui.bodyMode || 'regen') === m) return;
    ui.bodyMode = m;
    const card = $('.b3-card');
    if (!card || typeof Body3D === 'undefined') { render(); return; }
    const meas = m === 'meas';
    card.classList.toggle('meas', meas);
    card.querySelector('.b3-mode').classList.toggle('r', meas);
    card.querySelectorAll('.b3-mode button').forEach((b) => { const on = b.dataset.m === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    const add = card.querySelector('.b3-add');
    add.classList.toggle('on', meas);
    if (meas) { add.removeAttribute('tabindex'); add.removeAttribute('aria-hidden'); } else { add.setAttribute('tabindex', '-1'); add.setAttribute('aria-hidden', 'true'); }
    card.querySelector('.b3-under').innerHTML = b3Under(meas);
    Body3D.mode(m, measTags());
  },
  goWorkout(d, el) { leaveEdit(nav.stacks.workout, () => growFrom(el, () => { nav.tab = 'workout'; nav.stacks.workout = []; render(true); })); }, // mini-pasek otwiera się w trening
  startFromBody(d, el) { nav.tab = 'workout'; nav.stacks.workout = []; ACTIONS.start({}, el); },
});
