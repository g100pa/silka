// Siłka 2.7.0 — Profil jako statystyki (wybór Grega 2026-12-19, makieta „do budowy”, wersja 2 „Karty”):
// okres (Tydzień / Miesiąc / Rok / Wszystko) + lata przyciskami, kamienie milowe do przesuwania, karty statystyk
// Znacznik wgrania: 3.0.0-31 (sprawdza go sw.js).
// z porównaniem do poprzedniego okresu, rok w kratkach, ciekawostki i porównanie lat. Ustawienia pod zębatką.
'use strict';

const PER = [['week', 'Tydzień'], ['month', 'Miesiąc'], ['year', 'Rok'], ['all', 'Wszystko']];
const DAY = 864e5;
const MONTH_L = ['S', 'L', 'M', 'K', 'M', 'C', 'L', 'S', 'W', 'P', 'L', 'G'];
const MONTH_N = new Intl.DateTimeFormat('pl-PL', { month: 'short' });
const pp = () => (ui.pp || (ui.pp = { per: 'year', y: new Date().getFullYear(), off: 0 }));

// ---------- Okres ----------
// a..b = okres; prev = ten sam kawałek poprzedniego okresu (bieżący okres porównuję „do tego samego dnia”);
// sub = podokresy do wykresów (dni / dni / miesiące / lata).
function pRange(p = pp()) {
  const now = Date.now(), d = new Date();
  let a, b, label, prevA = null, prevLabel = '', sub = [];
  if (p.per === 'week') {
    a = weekStart(p.off); b = weekStart(p.off + 1); prevA = weekStart(p.off - 1);
    label = p.off === 0 ? 'Ten tydzień' : p.off === -1 ? 'Poprzedni tydzień' : `${DF.short.format(a)}–${DF.short.format(a + 6 * DAY)}`;
    prevLabel = 'poprz. tydz.';
    sub = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map((l, i) => { const w = new Date(a), at = (k) => new Date(w.getFullYear(), w.getMonth(), w.getDate() + k).getTime(); return { a: at(i), b: at(i + 1), l }; });
  } else if (p.per === 'month') {
    const y = d.getFullYear(), m = d.getMonth() + p.off;
    a = new Date(y, m, 1).getTime(); b = new Date(y, m + 1, 1).getTime(); prevA = new Date(y, m - 1, 1).getTime();
    label = DF.month.format(a); prevLabel = MONTH_N.format(prevA).replace('.', '');
    const n = Math.round((b - a) / DAY);
    for (let i = 0; i < n; i++) sub.push({ a: new Date(y, m, 1 + i).getTime(), b: new Date(y, m, 2 + i).getTime(), l: i % 7 === 0 ? String(i + 1) : '' });
  } else if (p.per === 'year') {
    a = new Date(p.y, 0, 1).getTime(); b = new Date(p.y + 1, 0, 1).getTime(); prevA = new Date(p.y - 1, 0, 1).getTime();
    label = String(p.y); prevLabel = String(p.y - 1);
    sub = MONTH_L.map((l, i) => ({ a: new Date(p.y, i, 1).getTime(), b: new Date(p.y, i + 1, 1).getTime(), l }));
  } else {
    const ys = pYears();
    a = new Date(ys[0], 0, 1).getTime(); b = now + 1;
    label = 'Wszystko';
    sub = ys.map((y) => ({ a: new Date(y, 0, 1).getTime(), b: new Date(y + 1, 0, 1).getTime(), l: String(y).slice(2) }));
  }
  const cut = Math.min(b, now + 1), prevB = prevA != null ? Math.min(prevA + (cut - a), a) : null; // „do tego samego dnia”
  return { a, b, cut, label, prevA, prevB, prevLabel, sub, per: p.per };
}
function pYears() {
  const y1 = new Date().getFullYear(), first = S.workouts.length ? new Date(S.workouts[S.workouts.length - 1].start).getFullYear() : y1;
  const out = [];
  for (let y = Math.min(first, y1); y <= y1; y++) out.push(y);
  return out;
}
const inR = (a, b) => S.workouts.filter((w) => w.start >= a && w.start < b);

// ---------- Liczby okresu ----------
const MACRO = [['Klatka', ['Klatka']], ['Plecy', ['Najszersze', 'Kaptury i środek pleców', 'Dolne plecy']], ['Barki', ['Przód barków', 'Bok i tył barków']],
  ['Ramiona', ['Biceps', 'Triceps', 'Przedramiona']], ['Nogi', ['Pośladki', 'Przód uda', 'Tył uda', 'Łydki', 'Przywodziciele']], ['Brzuch', ['Brzuch']]];
function wDur(w) { const d = (w.end || 0) - w.start; return d > 5 * 60e3 && d < 5 * 3600e3 ? d : 0; }
function wRun(w) { // bieg w treningu: metry i sekundy (bieg, bieżnia, interwały)
  let m = 0, s = 0;
  for (const it of w.items) { if (itemType(it) !== 'run') continue; for (const x of it.sets) if (x.d > 0) { m += x.d; s += x.t > 0 ? x.t : 0; } }
  return { m, s };
}
function pStats(a, b) {
  const ws = inR(a, b), o = { n: ws.length, sets: 0, vol: 0, ms: 0, km: 0, runS: 0, runKm: 0, prs: 0, lastPr: 0, days: new Set() };
  for (const w of ws) {
    const st = wStats(w); o.sets += st.sets; o.vol += st.vol; o.ms += wDur(w);
    const r = wRun(w); o.km += r.m / 1000; if (r.s) { o.runS += r.s; o.runKm += r.m / 1000; }
    const np = (w.prs || []).length; o.prs += np; if (np && w.start > o.lastPr) o.lastPr = w.start;
    o.days.add(isoOf(w.start));
  }
  return o;
}
const METRIC = {
  n: (s) => s.n, vol: (s) => s.vol / 1000, prs: (s) => s.prs, h: (s) => s.ms / 3600e3, km: (s) => s.km,
};
function pSeries(R, k) { return R.sub.map((x) => (x.a > Date.now() ? null : METRIC[k](pStats(x.a, x.b)))); }
function strengthAt(t) { // siła ogólna (suma szac. 1RM trzech bojów) na dzień t
  const { pts } = totalSeries((s) => e1rm(s.w, s.r));
  let v = null;
  for (const p of pts) if (p.t < t) v = p.v; else break;
  return v;
}
function delta(cur, prev, unit = '%') {
  if (prev == null) return '';
  if (unit === 'abs') { const d = cur - prev; return Math.abs(d) < 0.5 ? '' : `<span class="dl ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${fmt(Math.abs(d), 0)}</span>`; }
  if (!prev) return cur ? '<span class="dl up">nowość</span>' : '';
  const p = Math.round(((cur - prev) / prev) * 100);
  if (!p) return '<span class="dl">= </span>';
  return `<span class="dl ${p > 0 ? 'up' : 'dn'}">${p > 0 ? '▲' : '▼'} ${Math.abs(p)}%</span>`;
}

// ---------- Małe wykresy w kartach ----------
const lastBar = (vals) => vals.reduce((a, v, i) => (v != null ? i : a), -1); // bieżący tydzień albo miesiąc
function miniBars(vals, col) {
  const W = 104, H = 44, n = vals.length, mx = Math.max(...vals.map((v) => v || 0), 1e-9), gap = n > 20 ? 1 : 2.5, bw = (W - gap * (n - 1)) / n;
  return `<svg class="pc-ch" viewBox="0 0 ${W} ${H}" aria-hidden="true">${vals.map((v, i) => {
    const h = v == null ? 3 : Math.max(3, (v / mx) * (H - 2));
    return `<rect class="pb" style="--i:${i}" x="${(i * (bw + gap)).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(2, bw / 2).toFixed(1)}" fill="${i === lastBar(vals) ? '#FFFFFF' : col}" opacity="${v == null ? 0.18 : v ? 1 : 0.25}"/>`;
  }).join('')}</svg>`;
}
function miniArea(vals, col, cum = false) {
  let v = vals.filter((x) => x != null);
  if (cum) { let s = 0; v = v.map((x) => (s += x)); }
  if (v.length < 2) return miniBars(vals, col);
  const W = 104, H = 44, lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1, id = 'pa' + uid();
  const xy = v.map((y, i) => [1 + (i / (v.length - 1)) * (W - 4), 3 + (1 - (y - lo) / sp) * (H - 8)]), e = xy[xy.length - 1], line = smoothPath(xy);
  return `<svg class="pc-ch" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs><path class="pfill" d="${line}L${e[0].toFixed(1)},${H}L${xy[0][0].toFixed(1)},${H}Z" fill="url(#${id})"/><path class="ln" pathLength="1" d="${line}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle class="pdot" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2.8" fill="${col}"/></svg>`;
}

// ---------- Kamienie milowe (3.0.0: trzy grupy, jeden wygląd) ----------
// Siła: stałe progi w kg (szac. 1RM), osobne dla kobiet, bez wagi ciała i wieku (Greg, 2026-12-24: mają być osiągalne, nie ze statystyk) + podciągnięcia w serii.
// Porównanie z debiutantami zostaje tylko w karcie siły (strength.js).
// Regularność: treningi, tygodnie z rzędu z celem. Objętość i dystans: tony, najdłuższy jeden bieg, kilometry łącznie. Liczone chronologicznie z całej historii,
// więc zdobyty kamień nie znika.
// [brąz, srebro, złoto, platyna, diament]; martwy ciąg = przysiad + 30 kg (kobiety + 20). Dobrane tak, żeby ten sam kolor był podobnie trudny w każdym boju.
const MS_LIFT = { M: { sq: [80, 120, 150, 175, 200], bp: [60, 80, 100, 120, 140], dl: [110, 150, 180, 205, 230], pull: [5, 10, 15, 20, 25] },
  F: { sq: [45, 65, 80, 95, 110], bp: [25, 35, 42.5, 52.5, 62.5], dl: [65, 85, 100, 115, 130], pull: [3, 5, 8, 10, 12] } };
// Treningi i objętość: najwyższy stopień w ok. 8 lat przy 2 treningach w tygodniu (Greg, 2026-12-23).
const MS_N = [1, 10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800];
const MS_T = [1, 5, 10, 25, 50, 100, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000];
const MS_RUN = [5, 10, 15, 21.0975, 42.195]; // jeden bieg: półmaraton = platyna, maraton = diament (Greg, 2026-12-22)
const MS_FOOD = [7, 30, 90, 180, 365, 730]; // dni z zapisanym jedzeniem, bez wymogu ciągłości (Greg, 2026-12-22)
const MS_FOOD_MIN = 800; // kcal: mniej = dzień zapisany tylko w części, nie liczy się
const MS_KM = [10, 25, 50, 100, 250, 500, 1000, 2000];
const MS_RIDE = [20, 40, 60, 100, 150, 200]; // rower: jedna jazda (3.0.0 BUILD 25, prośba Grega)
const MS_RKM = [50, 100, 250, 500, 1000, 2500, 5000, 10000]; // rower łącznie
const MS_WEEKS = [4, 8, 12, 26, 52, 104];
// Rzadkość = materiał talerza (medal.js). W Sile każdy stopień to osobna ranga, w reszcie: [od którego srebro, złoto, platyna, diament].
const MS_TIER = ['Brąz', 'Srebro', 'Złoto', 'Platyna', 'Diament'];
const MS_CUT = { n: [100, 250, 500, 800], weeks: [12, 26, 52, 104], food: [90, 180, 365, 730], t: [100, 750, 2000, 4000], run: [10, 15, 21, 42], km: [100, 500, 1000, 2000], ride: [60, 100, 150, 200], rkm: [500, 2500, 5000, 10000] };
const msCut = (k) => MS_CUT[k] || MS_LIFT[strSex()][k].slice(1);
const msTier = (k, x) => msCut(k).filter((c) => x >= c).length;
// Opisy rzeczowe, bez porównań do przedmiotów (Greg, 2026-12-20: „profesjonalnie, nie na śmieszno”).
const kgT = (kg) => kg >= 1000 ? `${fmt(kg / 1000, 1)} t` : `${fmt(kg, 0)} kg`;
const MS_DEF = [ // [klucz, grupa, nazwa, stopnie, napis stopnia, ikona]
  ['sq', 'Siła', 'Przysiad', null, (x) => `${fmt(x, 1)} kg`, 'str'], ['bp', 'Siła', 'Wyciskanie', null, (x) => `${fmt(x, 1)} kg`, 'str'], ['dl', 'Siła', 'Martwy ciąg', null, (x) => `${fmt(x, 1)} kg`, 'str'],
  ['pull', 'Siła', 'Podciągnięcia', null, (x) => String(x), 'str'],
  ['n', 'Regularność', 'Treningi', MS_N, (x) => fmt(x, 0), 'n'], ['weeks', 'Regularność', 'Tygodnie z rzędu', MS_WEEKS, (x) => `${x} tyg.`, 'weeks'], ['food', 'Regularność', 'Dieta', MS_FOOD, (x) => `${x} dni`, 'food'],
  ['t', 'Objętość i dystans', 'Objętość', MS_T, (x) => `${fmt(x, 0)} t`, 't'], ['run', 'Objętość i dystans', 'Najdłuższy bieg', MS_RUN, (x) => `${fmt(x, 1)} km`, 'km'],
  ['km', 'Objętość i dystans', 'Biegi łącznie', MS_KM, (x) => `${fmt(x, 0)} km`, 'km'],
  ['ride', 'Objętość i dystans', 'Najdłuższa jazda', MS_RIDE, (x) => `${fmt(x, 0)} km`, 'km'], ['rkm', 'Objętość i dystans', 'Rower łącznie', MS_RKM, (x) => `${fmt(x, 0)} km`, 'km'],
];
const MS_DEFS = Object.fromEntries(['M', 'F'].map((s) => [s, MS_DEF.map((d) => d.map((v, i) => (i === 3 && !v ? MS_LIFT[s][d[0]] : v)))])), msDef = () => MS_DEFS[strSex()]; // stopnie Siły wg płci z Profilu
// Wiarygodność (Greg, 2026-12-22: „żeby nie wystarczyło od tak wpisać wyniku”, ale kto zaczyna od 150 kg, ma dostać swoje):
// 1. trening z niemożliwym wynikiem nie liczy się do osiągnięć (historia i rekordy bez zmian), dopóki się go nie poprawi;
// 2. siła od srebra w górę: potrzebny drugi trening innego dnia z wynikiem ≥ 90% (MS_CONF).
const MS_MAX = { sq: 500, bp: 360, dl: 510 }, MS_CONF = 0.9; // kg: tuż ponad rekordami świata bez sprzętu
function msOk(w) {
  const min = Math.max(0, ((w.end || 0) - w.start) / 60e3); let reps = 0;
  if (!wStats(w).sets) return false;
  for (const it of w.items) {
    const type = itemType(it), L = strLift(it.exId), top = type === 'swim' ? 2.4 : type === 'ride' ? 16 : 7.6; // m/s, tuż ponad rekordami świata
    for (const x of it.sets) {
      if (x.warm) continue;
      if (x.w > (L ? MS_MAX[L[0]] : 700)) return false;
      if (x.r > 0 && type !== 'floors') reps += x.r;
      if (type === 'floors' && x.r / (x.t > 0 ? x.t / 60 : Math.max(1, min)) > 40) return false; // pięter na minutę
      if (RUNLIKE[type] && x.d > 0 && x.d / (x.t > 0 ? x.t : Math.max(1, min * 60)) > top) return false;
    }
  }
  return reps <= 30 + 30 * min; // średnio do 30 powtórzeń na minutę całego treningu
}
const msLog = () => S.workouts.filter(msOk).sort((a, b) => a.start - b.start);
/// Jedno przejście przez historię: stan każdej ścieżki i data każdego stopnia.
function msScan() {
  const ws = msLog(), st = {}, seen = {}, perDay = new Map();
  for (const d of msDef()) st[d[0]] = { cur: 0, got: [] };
  const reach = (k, v, t) => { const s = st[k], L = msDef().find((d) => d[0] === k)[3]; s.cur = Math.max(s.cur, v); while (s.got.length < L.length && v >= L[s.got.length] - 1e-9) s.got.push(t); };
  // v = wynik do stopnia (kg albo powtórzenia), e = wynik do porównania; free = próg srebra, poniżej którego wystarczy raz
  const proof = (k, v, e, iso, t) => {
    const L = seen[k] || (seen[k] = []), free = msCut(k)[0], other = L.filter((q) => q.iso !== iso);
    reach(k, other.some((q) => q.e >= e * MS_CONF - 1e-9) ? v : Math.min(v, free - 1), t);
    for (const q of other) if (e >= q.e * MS_CONF - 1e-9) reach(k, q.v, t); // dzisiejszy wynik potwierdza wcześniejszy, wyższy
    L.push({ iso, v, e });
  };
  let vol = 0, km = 0, rkm = 0, n = 0;
  ws.forEach((w) => {
    const dk = isoOf(w.start), dn = (perDay.get(dk) || 0) + 1; perDay.set(dk, dn);
    if (dn <= 2) reach('n', ++n, w.start); // najwyżej 2 treningi dziennie
    reach('t', vol += wStats(w).vol / 1000, w.start); reach('km', km += wRun(w).m / 1000, w.start);
    const iso = isoOf(w.start);
    for (const it of w.items) {
      if (itemType(it) === 'run') for (const x of it.sets) if (x.d / 1000 > (st.run.top || 0)) { st.run.top = x.d / 1000; reach('run', st.run.top * 1.005, w.start); } // 0,5% zapasu na pomiar GPS
      if (itemType(it) === 'ride') for (const x of it.sets) if (x.d > 0) { // jedna jazda = jedna seria
        reach('rkm', rkm += x.d / 1000, w.start);
        if (x.d / 1000 > (st.ride.top || 0)) { st.ride.top = x.d / 1000; reach('ride', st.ride.top * 1.005, w.start); }
      }
      const L = strLift(it.exId);
      if (L) {
        const s = st[L[0]]; s.kg = it.sets.reduce((a, x) => (working(x, 'wr') ? Math.max(a, e1rm(x.w, x.r) || 0) : a), s.kg || 0);
        const now = it.sets.reduce((a, x) => (working(x, 'wr') ? Math.max(a, e1rm(x.w, x.r) || 0) : a), 0);
        if (now > 0) proof(L[0], now, now, iso, w.start);
      }
      if (it.exId === 'pull-up' || it.exId === 'chin-up') for (const x of it.sets) /* z pasem tak, z asystą (minus) nie */ if (!x.warm && x.r > 0 && !(x.w < 0)) { st.pull.top = Math.max(st.pull.top || 0, x.r); proof('pull', x.r, x.r, iso, w.start); }
    }
  });
  // tydzień zaliczony = dni z treningiem ≥ cel z tamtego tygodnia (S.goalLog); tydzień zmiany celu liczy się po niższym
  const L = S.goalLog || [], wk = new Map(), goalOf = (m) => {
    if (!L.length) return S.weekGoal || 3;
    const a = isoOf(m), b = isoAdd(a, 6), was = L.filter((x) => x.d <= a).pop() || L[0];
    return Math.min(was.n, ...L.filter((x) => x.d > a && x.d <= b).map((x) => x.n));
  };
  for (const w of ws) { const m = mondayOf(w.start); if (!wk.has(m)) wk.set(m, new Set()); wk.get(m).add(isoOf(w.start)); }
  const day0 = todayISO(), fd = new Set(); // tylko zamknięte dni; data stopnia = koniec dnia
  for (const x of [...S.food].sort((a, b) => a.d.localeCompare(b.d))) if (x.d < day0 && x.kcal >= MS_FOOD_MIN && !fd.has(x.d)) { fd.add(x.d); reach('food', fd.size, dayT(isoAdd(x.d, 1)) - 1000); }
  let run = 0, prev = null;
  for (const [m, days] of [...wk.entries()].sort((a, b) => a[0] - b[0])) {
    if (days.size < goalOf(m)) continue;
    run = prev != null && Math.round((m - prev) / (7 * DAY)) === 1 ? run + 1 : 1; prev = m;
    reach('weeks', run, w0(m));
  }
  st.weeks.run = prev != null && Math.round((mondayOf(Date.now()) - prev) / (7 * DAY)) <= 1 ? run : 0; // trwa, dopóki bieżący tydzień się nie skończył
  function w0(m) { return ws.filter((w) => mondayOf(w.start) === m).pop().start; } // dzień treningu, który zaliczył tydzień
  return st;
}
const msTop = (L) => { const by = new Map(); for (const m of msRare(L)) { const q = m.id.split('|')[0]; if (!by.has(q)) by.set(q, m); } return [...by.values()].slice(0, 3); }; // po jednym z rodzaju
const msBest = (L) => { const seen = new Set(); return msRare(L).filter((m) => { const q = m.id.split('|')[0]; return !seen.has(q) && seen.add(q); }); }; // z każdej dziedziny najwyższy stopień
const msRare = (L) => L.filter((m) => m.r < 6).sort((a, b) => b.r - a.r || b.t - a.t); // gablota: najrzadsze pierwsze
/// Ile dni zajęło zdobycie (Greg, 2026-12-23): od pierwszego treningu; dieta — od pierwszego zapisanego dnia, razem z nim.
function msTimed(list) {
  const w = msLog()[0], w0 = w && isoOf(w.start), today = todayISO(), f0 = S.food.filter((x) => x.d < today && x.kcal >= MS_FOOD_MIN).map((x) => x.d).sort()[0];
  const span = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY)), say = (n) => `${fmt(n, 0)} ${plural(n, 'dzień', 'dni', 'dni')}`;
  return list.map((m) => {
    const food = m.k === 'food', from = food ? f0 : w0; if (!from) return m;
    const n = span(from, isoOf(m.t)) + (food ? 1 : 0);
    return { ...m, days: n ? say(n) : 'pierwszy dzień', took: n ? `${say(n)} od pierwszego ${food ? 'zapisu diety' : 'treningu'}` : 'w dniu pierwszego treningu' };
  });
}
function milestones() { // zdobyte, najnowsze pierwsze
  const st = msScan(), out = [];
  for (const [k, g, name, L, lab, ic] of msDef()) st[k].got.forEach((t, i) => { const r = msTier(k, L[i]); out.push({ t, k: ic, id: `${k}|${L[i]}`, g, v: lab(L[i]), s: name, r, q: MS_TIER[r] + (L[i] === 21.0975 ? ' · półmaraton' : L[i] === 42.195 ? ' · maraton' : '') }); });
  out.push(...eggsGot());
  return msTimed(out).sort((a, b) => b.t - a.t);
}
/// Widełki rang jednej dziedziny (BUILD 29): od pierwszego stopnia rangi do progu następnej; r = najwyższa zdobyta. Ukryte nie mają rang.
function msRanks(m) {
  const D = m.r < 5 && msDef().find((d) => d[0] === m.id.split('|')[0]); if (!D) return [];
  const [k, , , L, lab] = D, lo = MS_TIER.map((_, r) => L.find((x) => msTier(k, x) === r));
  return MS_TIER.map((name, r) => ({ r, name, v: r === 4 ? `od ${lab(lo[r])}` : `${lab(lo[r]).match(/^\d[\d\s,]*/)[0].trim()}–${lab(Math.ceil(lo[r + 1]) - 1)}`, on: r <= m.r, now: r === m.r }));
}
const msRankNote = (m) => (m.r < 5 && MS_MAX[m.id.split('|')[0]] ? msNote() : '');
/// Ścieżki do kart: ile stopni zdobytych, następny, postęp do niego i ile brakuje.
function msTracks() {
  const st = msScan(), out = [];
  for (const [k, g, name, L, lab, ic] of msDef()) {
    const s = st[k], have = s.got.length, nx = L[have], x = { k, g, name, ic, have, total: L.length, last: have ? lab(L[have - 1]) : '', lastT: have ? s.got[have - 1] : 0, next: nx == null ? '' : lab(nx), r: msTier(k, nx == null ? L[L.length - 1] : nx), p: 1, miss: '' };
    if (MS_MAX[k]) { // trzy boje
      if (!(s.kg > 0)) continue;
      if (nx != null) { const from = have ? L[have - 1] : 0, left = nx - s.kg; x.p = left > 1e-9 ? (s.kg - from) / (nx - from) : 1; x.miss = left > 1e-9 ? `brakuje ${strUp(left)} kg` : 'potwierdź w kolejnym treningu'; }
    } else {
      const c = k === 'weeks' ? s.run : s.cur;
      if (!(s.cur > 0) && k !== 'n' && k !== 'weeks') continue;
      if (nx != null) { const from = have && k !== 'weeks' && k !== 'pull' && k !== 'run' && k !== 'ride' ? L[have - 1] : 0, left = nx - c; x.p = (c - from) / (nx - from);
        x.miss = k === 't' ? `brakuje ${fmt(Math.ceil(left * 10 - 1e-6) / 10, 1)} t` : k === 'km' || k === 'rkm' ? `brakuje ${fmt(Math.ceil(left * 10 - 1e-6) / 10, 1)} km` : k === 'run' || k === 'ride' ? `${k === 'ride' ? 'najdłuższa' : 'najdłuższy'} ${fmt(s.top || 0, 1)} km` : k === 'food' ? `brakuje ${left} ${plural(left, 'dnia', 'dni', 'dni')}` : k === 'n' ? `brakuje ${left} ${plural(left, 'treningu', 'treningów', 'treningów')}` : k === 'pull' ? (s.top >= nx ? 'potwierdź w kolejnym treningu' : `najwięcej ${s.top || c}`) : c ? `teraz ${c} z ${nx}` : 'seria od nowa'; }
    }
    x.p = Math.max(0, Math.min(1, x.p));
    out.push(x);
  }
  return out;
}
const MS_G = ['Siła', 'Regularność', 'Objętość i dystans'];
const msNear = (tr) => MS_G.map((g) => tr.filter((x) => x.g === g && x.next).sort((a, b) => b.p - a.p)[0]).filter(Boolean); // z każdej grupy ten, do którego najbliżej
const msNote = () => 'Szacowany 1RM';
function msRow(x, all) {
  const seg = all ? `<div class="msr-seg" aria-hidden="true">${Array.from({ length: x.total }, (_, i) => `<i style="--p:${i < x.have ? 1 : i === x.have ? x.p.toFixed(3) : 0}"></i>`).join('')}</div>` : `<div class="msr-seg" aria-hidden="true"><i style="--p:${x.p.toFixed(3)}"></i></div>`;
  return `<div class="msr"><div class="msr-t">${medalHTML(x.r, 30)}<span class="msr-n">${esc(x.name)}</span><b class="num">${esc(x.next || x.last)}</b></div>${seg}<div class="msr-s">${esc(x.next ? x.miss : 'wszystkie zdobyte')}</div></div>`;
}
function msSection(R) {
  const tr = msTracks(), near = msNear(tr).sort((a, b) => b.p - a.p).slice(0, 1); // jeden najbliższy
  if (!near.length) return '';
  const all = milestones(), n = R.per === 'all' ? all.length : all.filter((m) => m.t >= R.a && m.t < R.b).length;
  const top = msTop(all);
  return `<div class="section-h">Kamienie milowe</div><button class="card ms-box" data-a="openMs">${top.length ? `<div class="ms-top">${top.map((m) => `<span>${medalHTML(m.r, 76)}<b class="num">${esc(m.v)}</b><em>${esc(m.s)}</em></span>`).join('')}</div>` : ''}${near.map((x) => msRow(x)).join('')}<div class="ms-foot"><span>Zdobyte${R.per === 'all' ? '' : ` · ${esc(R.label)}`}</span><b class="num">${n}</b>${CHEV}</div></button>`;
}
const msCell = (m, size) => `${m.r === 6 ? eggHTML(m.v, size) : medalHTML(m.r, size)}${m.r === 6 ? '' : `<b class="num">${esc(m.v)}</b>`}<em>${esc(m.s)}</em>`; // liczba pod talerzem: na małym metalu nieczytelna
VIEWS.ms = () => {
  const tr = msTracks(), all = msBest(milestones()); let b = '';
  for (const g of MS_G) {
    const L = tr.filter((x) => x.g === g);
    if (L.length) b += `<div class="section-h">${g}</div><div class="card ms-box">${L.map((x) => msRow(x, true)).join('')}</div>`;
    if (g === 'Siła' && L.some((x) => x.ic === 'str' && x.k !== 'pull')) b += `<p class="section-f">${esc(msNote())}</p>`;
  }
  const btn = (m) => `<button data-a="msShow" data-id="${esc(m.id)}" aria-label="${esc(`${m.s}, ${m.r === 6 ? '' : m.v + ', '}${m.q}, ${m.took}`)}">${msCell(m, 88)}<small class="num">${esc(m.days)}</small></button>`;
  if (all.length) b += `<div class="section-h">Gablota</div><div class="ms-case">${all.map(btn).join('')}</div>`;
  const eg = eggsList();
  b += `<div class="section-h ms-eh"><span>Ukryte</span><span class="num">${eg.filter((m) => m.v !== 'all').length} z ${EGGS.length}</span></div>${eg.length ? `<div class="ms-case">${eg.map(btn).join('')}</div>` : '<div class="card ms-none">Odkryjesz je w trakcie treningów</div>'}`;
  return { title: 'Kamienie milowe', large: true, body: b };
};

// ---------- 2.7.0: kamień milowy po zakończeniu treningu (MEMORY: karta nad podsumowaniem, pierścień Siłki,
// iskry jak przy rekordzie, potem zjeżdża do ikony Profilu; kilka po kolei — stuknięcie = następny; „Ogranicz ruch” = przenikanie) ----------
const msKey = (m) => m.id;
function msSnapshot() { try { return new Set(milestones().map(msKey)); } catch (e) { return null; } }
function msNew(before) { // nowe kamienie w kolejności zdobycia; z kilku tego samego rodzaju (np. 20, 25, 30 podciągnięć) tylko najwyższy
  try {
    // stopnie diety wpadają między treningami: pokazuję je po pierwszym treningu, który się potem skończył
    const by = new Map(), ends = S.workouts.map((w) => w.end || w.start).sort((a, b) => b - a), from = ends[1] || 0;
    for (const m of milestones().filter((x) => !before.has(msKey(x)) || (x.k === 'food' && x.t > from)).sort((x, y) => x.t - y.t)) by.set(m.r === 6 ? m.id : m.id.split('|')[0], m);
    return [...by.values()];
  } catch (e) { return []; }
}
/// Wszystkie nowe talerze na jednym ekranie (premium 3.0.0): najrzadszy duży, reszta w rzędzie — stuknięcie zamienia; view = oglądanie z gabloty.
function showMilestones(list, done, view = false) {
  const w = (m) => (m.r === 6 ? (m.v === 'all' ? 9 : 2.5) : m.r), L = list.map((m, i) => [m, i]).sort((a, b) => w(b[0]) - w(a[0]) || a[1] - b[1]).map((x) => x[0]);
  const rm = reduceMotion(), ov = document.createElement('div'), pic = (m, z, v) => (m.r === 6 ? eggHTML(m.v, z) : medalHTML(m.r, z, v ? m.v : ''));
  const ranks = (m) => { const R = msRanks(m); return R.length ? `<div class="msp-rs">${R.map((x) => `<div class="${x.now ? 'now' : x.on ? '' : 'off'}">${medalHTML(x.r, 30)}<span>${x.name}</span><b class="num">${esc(x.v)}</b></div>`).join('')}${msRankNote(m) ? `<p>${esc(msRankNote(m))}</p>` : ''}</div>` : ''; };
  ov.className = view ? 'msp-ov view' : 'msp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Kamień milowy');
  document.body.appendChild(ov);
  let sel = 0, busy = true;
  const draw = () => {
    const m = L[sel];
    ov.innerHTML = `<div class="msp${ov.classList.contains('on') ? ' in' : ''}"><div class="msp-badge">${pic(m, 220, true)}</div><b class="msp-v">${esc(m.s)}</b><div class="msp-d">${esc(m.q)}${m.date ? ` · ${esc(m.date)}` : ''}</div>${m.took ? `<div class="msp-d">${esc(m.took)}</div>` : ''}${view ? ranks(m) : ''}</div>${L.length > 1 ? `<div class="msp-row">${L.map((x, i) => (i === sel ? '' : `<button data-i="${i}" aria-label="${esc(`${x.s}${x.r === 6 ? '' : ', ' + x.v}`)}">${pic(x, L.length > 5 ? 44 : 56)}${x.r === 6 ? '' : `<b class="num">${esc(x.v)}</b>`}</button>`)).join('')}</div>` : ''}`;
  };
  draw(); void ov.offsetWidth; ov.classList.add('on'); ov.firstElementChild.classList.add('in');
  if (!rm && !view) setTimeout(() => { const b = ov.querySelector('.msp-badge'); if (b) burst(() => { if (!b.isConnected) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, { n: [28, 48, 84, 120, 170, 190, 110][L[0].r], speed: 6 + L[0].r, from: 108, life: 560 + 110 * L[0].r }); }, 560);
  setTimeout(() => { busy = false; }, rm ? 200 : 650);
  ov.addEventListener('click', (ev) => {
    if (busy) return;
    const b = ev.target.closest('button[data-i]');
    if (b) { sel = +b.dataset.i; draw(); return; }
    busy = true; ov.classList.remove('on'); ov.querySelector('.msp').classList.replace('in', 'out');
    setTimeout(() => { ov.remove(); if (done) done(); }, rm ? 0 : 280);
  });
}

// ---------- Rok w kratkach ----------
function heatCard(R) {
  const now = Date.now();
  let a = R.per === 'all' ? now - 364 * DAY : R.a, b = R.per === 'all' ? now : R.cut;
  if (R.per === 'week') return '';
  const start = mondayOf(a), sets = new Map();
  for (const w of inR(start, Math.max(b, R.b))) { const k = isoOf(w.start); sets.set(k, (sets.get(k) || 0) + wStats(w).sets); }
  const vals = [...sets.values()].sort((x, y) => x - y), q = (f) => vals[Math.floor((vals.length - 1) * f)] || 0;
  const lv = (v) => (!v ? 0 : v <= q(0.33) ? 1 : v <= q(0.7) ? 2 : 3);
  const end = R.per === 'all' ? now : R.b, cols = Math.ceil((end - start) / (7 * DAY));
  // Rok: tygodnie w kolumnach, dwa półrocza jedno pod drugim (kratki dwa razy większe); miesiąc: kalendarz — 7 dni w wierszu, tygodnie w dół
  const big = R.per === 'month', cell = big ? 26 : 5.2, gap = big ? 5 : 1.3, top = big ? 14 : 9, half = big ? cols : Math.ceil(cols / 2), rowH = 7 * (cell + gap) + top + 4;
  const W = big ? 7 * (cell + gap) - gap : half * (cell + gap) - gap, H = big ? top + cols * (cell + gap) - gap : 2 * rowH - 4 - gap;
  let h = '', mon = big ? ['P', 'W', 'Ś', 'C', 'P', 'S', 'N'].map((l, i) => `<text x="${(i * (cell + gap) + cell / 2).toFixed(1)}" y="9" text-anchor="middle">${l}</text>`).join('') : '';
  for (let c = 0; c < cols; c++) {
    const low = !big && c >= half, cx = low ? c - half : c, oy = low ? rowH : 0;
    for (let r = 0; r < 7; r++) {
      const t = start + (c * 7 + r) * DAY + 12 * 3600e3;
      if (t < a - 12 * 3600e3 || t >= end) continue;
      const k = isoOf(t), v = sets.get(k) || 0, fut = t > now;
      const x = (big ? r : cx) * (cell + gap), y = oy + top + (big ? c : r) * (cell + gap);
      h += `<rect class="hc l${fut ? 'f' : lv(v)}" style="--i:${big ? c * 7 + r : cx}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="${big ? 6 : 1.4}"/>`;
    }
    const t0 = start + c * 7 * DAY;
    if (!big && new Date(t0 + 6 * DAY).getDate() <= 7 && cx < half - 1) mon += `<text x="${(cx * (cell + gap)).toFixed(1)}" y="${oy + 6}">${MONTH_L[new Date(t0 + 6 * DAY).getMonth()]}</text>`;
  }
  const nd = [...sets.keys()].filter((k) => dayT(k) >= a && dayT(k) < b).length;
  return `<button class="card pcard heat" data-a="openPstat" data-k="days"><div class="pc-h"><span class="pc-t">${STAT_IC.days}Aktywność</span><span class="pc-p">${CHEV}</span></div>
    <div class="pc-v"><b class="num cu">${nd}</b><small> ${plural(nd, 'dzień', 'dni', 'dni')} z treningiem</small></div>
    <svg class="heat-svg${big ? ' big' : ''}" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" aria-hidden="true">${mon}${h}</svg></button>`;
}

// ---------- Karty statystyk ----------
const STAT_IC = {
  n: '<svg viewBox="0 0 20 20"><path d="M2 10h16M5 6.5v7M15 6.5v7M3 8v4M17 8v4"/></svg>',
  vol: '<svg viewBox="0 0 20 20"><path d="M2.5 15.5l4.5-5 3.5 3 6.5-8M12.5 5.5h4.5V10"/></svg>',
  str: '<svg viewBox="0 0 20 20"><path d="M11 2 4.5 11h5L9 18l6.5-9h-5z"/></svg>',
  prs: '<svg viewBox="0 0 20 20"><path d="M6 3h8v4.5a4 4 0 0 1-8 0zM6 4.5H3.5v1a2.5 2.5 0 0 0 2.6 2.5M14 4.5h2.5v1A2.5 2.5 0 0 1 13.9 8M10 11.5V15M7 17h6"/></svg>',
  parts: '<svg viewBox="0 0 20 20"><circle cx="10" cy="3.6" r="1.7"/><path d="M4 7.5h12M10 7.5v4.5M10 12l-3 6M10 12l3 6M6.5 7.5 5 12M13.5 7.5 15 12"/></svg>',
  h: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5"/><path d="M10 5.5V10l3 2"/></svg>',
  km: '<svg viewBox="0 0 20 20"><circle cx="12" cy="3.6" r="1.5"/><path d="M9.5 7.5l-3 2.2 1.6 2.4M9.5 7.5l3 1 1.8 2.7M9.5 7.5l-1 5 3 2.500-1 3.500M8.500 12.500l-3.500 5"/></svg>',
  days: '<svg viewBox="0 0 20 20"><rect x="2.5" y="2.5" width="6" height="6" rx="1.5"/><rect x="11.5" y="2.5" width="6" height="6" rx="1.5"/><rect x="2.5" y="11.5" width="6" height="6" rx="1.5"/><rect x="11.5" y="11.5" width="6" height="6" rx="1.5"/></svg>',
};
const C_CHART = '#C7CCD4'; // 3.0.0: wykresy srebrne, ostatni słupek biały (limonka zostaje dla akcji i postępu)
// 2.7.0: rekordowy okres (tydzień / miesiąc / rok z największą liczbą treningów albo objętością wśród wcześniejszych,
// min. 3 wcześniejsze z danymi) — spokojna złota obwódka karty i krótki dopisek, bez błysków (Greg, przegląd „kiczu”).
const BEST_W = { week: 'tydzień', month: 'miesiąc', year: 'rok' };
function isBest(R, k, cur) {
  if (!BEST_W[R.per] || !(cur > 0)) return false;
  const key = R.per === 'week' ? (t) => mondayOf(t) : R.per === 'month' ? (t) => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); } : (t) => new Date(t).getFullYear();
  const m = new Map();
  for (const w of S.workouts) { if (w.start >= R.a) continue; const q = key(w.start); m.set(q, (m.get(q) || 0) + (k === 'n' ? 1 : wStats(w).vol)); }
  return m.size >= 3 && cur > Math.max(...m.values());
}
function statCard(k, title, R, val, unit, dl, sub, ch, gold, best) {
  // rekordowy okres: złoty napis zamiast nazwy okresu w nagłówku (okres widać w przełączniku) — wiersz pod liczbą bez zmian
  return `<button class="card pcard${gold ? ' gold' : ''}${best ? ' best' : ''}" data-a="openPstat" data-k="${k}"><div class="pc-h"><span class="pc-t">${STAT_IC[k]}${title}</span><span class="pc-p">${best ? `<span class="best-l">Najlepszy ${BEST_W[R.per]}</span>` : ''}${CHEV}</span></div>
    <div class="pc-b"><div class="pc-l"><div class="pc-v"><b class="num cu">${val}</b>${unit ? `<small> ${unit}</small>` : ''}</div><div class="pc-s">${[dl, sub].filter(Boolean).join(' <span class="dot">·</span> ')}</div></div>${ch}</div></button>`;
}
function hm(ms) { const m = Math.round(ms / 60e3); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; }
function statCards(R) {
  const cur = pStats(R.a, R.cut), prev = R.prevA != null ? pStats(R.prevA, R.prevB) : null, vs = prev ? ` vs ${R.prevLabel}` : '';
  let b = '';
  b += statCard('n', 'Treningi', R, fmt(cur.n, 0), '', prev ? delta(cur.n, prev.n) + `<span class="vs">${vs}</span>` : '', cur.n ? `${cur.sets} ${plural(cur.sets, 'seria', 'serie', 'serii')}` : '', miniBars(pSeries(R, 'n'), C_CHART), false, isBest(R, 'n', cur.n));
  b += statCard('vol', 'Objętość', R, fmt(cur.vol / 1000, cur.vol < 10000 ? 1 : 0), 't', prev ? delta(cur.vol, prev.vol) : '', cur.n ? `${fmt(cur.vol / 1000 / cur.n, 1)} t na trening` : '', miniArea(pSeries(R, 'vol'), C_CHART, true), false, isBest(R, 'vol', cur.vol));
  const s1 = strengthAt(R.cut), s0 = R.per === 'all' ? null : strengthAt(R.a);
  if (s1 != null) {
    const pts = R.sub.map((x) => (x.a > Date.now() ? null : strengthAt(Math.min(x.b, R.cut))));
    b += statCard('str', 'Siła ogólna', R, fmt(s1, 0), 'kg', s0 != null ? delta(s1, s0, 'abs') + (Math.abs(s1 - s0) >= 0.5 ? ' kg' : '') : '', 'szac. 1RM · 3 boje', miniArea(pts.map((v) => v ?? null), C_CHART));
  }
  b += statCard('prs', 'Rekordy', R, fmt(cur.prs, 0), '', prev ? delta(cur.prs, prev.prs, 'abs') : '', cur.lastPr ? `ostatni ${DF.short.format(cur.lastPr)}` : '', miniBars(pSeries(R, 'prs'), C_CHART));
  const gv = groupVolume(inR(R.a, R.cut)), rows = MACRO.map(([g, parts]) => ({ g, v: gv.filter((x) => parts.includes(x.g)).reduce((a, x) => a + x.sets, 0) }));
  if (rows.some((r) => r.v)) {
    const mx = Math.max(...rows.map((r) => r.v)); rows.sort((x, y) => y.v - x.v);
    b += `<button class="card pcard parts" data-a="openPstat" data-k="parts"><div class="pc-h"><span class="pc-t">${STAT_IC.parts}Partie</span><span class="pc-p">serie${CHEV}</span></div>${rows.map((r) => `<div class="pt-row"><span>${esc(r.g)}</span><i style="--p:${(r.v / mx).toFixed(3)}"></i><b class="num">${r.v}</b></div>`).join('')}</button>`;
  }
  if (cur.ms) b += statCard('h', 'Czas', R, fmt(cur.ms / 3600e3, cur.ms < 36e6 ? 1 : 0), 'h', prev ? delta(cur.ms, prev.ms) : '', cur.n ? `średnio ${hm(cur.ms / cur.n)}` : '', miniArea(pSeries(R, 'h'), C_CHART, true));
  if (cur.km || (prev && prev.km)) b += statCard('km', 'Kardio', R, fmt(cur.km, cur.km < 100 ? 1 : 0), 'km', prev ? delta(cur.km, prev.km) : '', cur.runKm ? `śr. ${fmtPace(cur.runS / cur.runKm)}` : '', miniArea(pSeries(R, 'km'), C_CHART, true));
  return b;
}

// ---------- Ekran Profilu ----------
function periodBar(R) {
  const p = pp();
  let b = `<div class="seg p-seg" role="tablist">${PER.map(([k, t]) => `<button class="${k === p.per ? 'on' : ''}" role="tab" aria-selected="${k === p.per}" data-a="pPer" data-k="${k}">${t}</button>`).join('')}</div>`;
  if (p.per === 'year') {
    const ys = pYears();
    if (ys.length > 1) b += `<div class="p-years">${ys.map((y) => `<button class="chip${y === p.y ? ' on' : ''}" data-a="pYear" data-y="${y}">${y}</button>`).join('')}</div>`;
  } else if (p.per !== 'all') {
    b += `<div class="p-nav"><button class="cal-arrow" data-a="pOff" data-d="-1" aria-label="Wcześniej"><svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8"/></svg></button><span>${esc(R.label)}</span><button class="cal-arrow" data-a="pOff" data-d="1" aria-label="Później"${p.off >= 0 ? ' disabled' : ''}><svg viewBox="0 0 12 20" aria-hidden="true"><path d="M2 2l8 8-8 8"/></svg></button></div>`;
  }
  return b;
}
const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4.9a7.5 7.5 0 0 0-2.6-1.5L14 2.4h-4l-.4 2.5A7.5 7.5 0 0 0 7 6.4l-2.4-.9-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-.9a7.5 7.5 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.4.9 2-3.4z"/></svg>';
VIEWS.me = () => {
  let b = updBanner() + backupBanner();
  const right = `<button class="icon-btn gear-btn${updReady != null ? ' dot' : ''}" data-a="openSettings" aria-label="Ustawienia">${GEAR}</button>`;
  if (!S.workouts.length) {
    b += `<div class="card"><div class="empty-in">${emptyIcon('results', 'sm')}<p class="muted">Statystyki pojawią się po pierwszym treningu</p></div></div>`;
    return { title: S.name || 'Profil', large: true, bare: true, right, body: b };
  }
  const R = pRange();
  b += periodBar(R);
  b += heatCard(R) + statCards(R) + msSection(R); // 3.0.0 (premium): liczby pierwsze, kamienie pod nimi
  b += `<div class="list"><button class="list-row" data-a="openPstat" data-k="prs"><div class="grow">Wszystkie rekordy</div>${CHEV}</button>${pYears().length > 1 ? `<button class="list-row" data-a="openYears"><div class="grow">Porównaj lata</div>${CHEV}</button>` : ''}${R.per !== 'all' && inR(R.a, R.cut).length ? `<button class="list-row" data-a="sharePeriod"><div class="grow">Udostępnij podsumowanie</div><span class="muted">obrazek</span>${CHEV}</button>` : ''}</div>`;
  return { title: S.name || 'Profil', large: true, bare: true, right, body: b };
};
// ---------- Szczegóły karty: duży wykres podokresów + lista ----------
const PSTAT = {
  n: ['Treningi', '', (s) => s.n, 0], vol: ['Objętość', 't', (s) => s.vol / 1000, 1], prs: ['Rekordy', '', (s) => s.prs, 0],
  h: ['Czas', 'h', (s) => s.ms / 3600e3, 1], km: ['Kardio', 'km', (s) => s.km, 1], days: ['Aktywność', 'dni', (s) => s.days.size, 0],
};
function bigBars(R, f, col) {
  const vals = R.sub.map((x) => (x.a > Date.now() ? null : f(pStats(x.a, x.b)))), W = 340, H = 150, T = 18, B = 20, n = vals.length;
  const mx = Math.max(...vals.map((v) => v || 0), 1e-9), gap = n > 20 ? 2 : 6, bw = (W - gap * (n - 1)) / n;
  const bars = vals.map((v, i) => { const h = v ? Math.max(2, (v / mx) * (H - T - B)) : 2; return `<rect class="pb" style="--i:${i}" x="${(i * (bw + gap)).toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${i === lastBar(vals) ? '#FFFFFF' : col}" opacity="${v == null ? 0.15 : v ? 1 : 0.3}"/>`; }).join('');
  const labs = R.sub.map((x, i) => (x.l ? `<text x="${(i * (bw + gap) + bw / 2).toFixed(1)}" y="${H - 5}" text-anchor="middle">${esc(x.l)}</text>` : '')).join('');
  return { svg: `<svg class="chart big-bars" viewBox="0 0 ${W} ${H}" role="img">${bars}${labs}<text x="0" y="11" class="hd">Maks. ${esc(fmt(mx, 1))}</text></svg>`, vals };
}
VIEWS.pstat = (v) => {
  const R = pRange();
  if (v.k === 'str' || v.k === 'prs') return VIEWS.records(); // pełna lista rekordów i siła ogólna
  if (v.k === 'parts') {
    const gv = groupVolume(inR(R.a, R.cut));
    return { title: 'Partie', large: true, body: `<p class="section-f p-lab">${esc(R.label)}</p>${gv.length ? groupVolList(gv.filter((r) => r.g !== 'Kardio' && r.g !== 'Inne')) : emptyState('results', 'Brak treningów')}` };
  }
  const d = PSTAT[v.k] || PSTAT.n, { svg, vals } = bigBars(R, d[2], C_CHART);
  const tot = d[2](pStats(R.a, R.cut));
  let b = `<div class="card"><div class="pc-v"><b class="num cu">${fmt(tot, d[3])}</b>${d[1] ? `<small> ${d[1]}</small>` : ''}<span class="muted small"> · ${esc(R.label)}</span></div>${svg}</div>`;
  const rows = R.sub.map((x, i) => ({ x, v: vals[i] })).filter((r) => r.v).reverse();
  const nm = (x) => (R.per === 'year' ? DF.month.format(x.a) : R.per === 'all' ? String(new Date(x.a).getFullYear()) : DF.day.format(x.a));
  if (rows.length) b += `<div class="list">${rows.map((r) => `<div class="list-row"><div class="grow">${esc(nm(r.x))}</div><div class="v">${esc(fmt(r.v, d[3]))}${d[1] ? ' ' + d[1] : ''}</div></div>`).join('')}</div>`;
  return { title: d[0], large: true, body: b };
};

// ---------- Porównaj lata ----------
VIEWS.years = () => {
  const ys = pYears().slice(-4), cy = new Date().getFullYear();
  const yr = ys.map((y) => { const a = new Date(y, 0, 1).getTime(); return { y, s: pStats(a, new Date(y + 1, 0, 1).getTime()) }; });
  const row = (lab, f, d = 0, unit = '') => `<div class="yr-row"><div class="k">${lab}</div>${yr.map((x) => `<div class="v">${esc(fmt(f(x.s), d))}${unit}</div>`).join('')}</div>`;
  // Miesiąc po miesiącu: bieżący rok vs poprzedni
  const y1 = ys[ys.length - 1], y0 = ys[ys.length - 2];
  const mon = (y) => MONTH_L.map((_, i) => pStats(new Date(y, i, 1).getTime(), new Date(y, i + 1, 1).getTime()).n);
  const a0 = mon(y0), a1 = mon(y1), mx = Math.max(...a0, ...a1, 1), W = 340, H = 140, B = 18, cw = W / 12;
  let g = '';
  for (let i = 0; i < 12; i++) {
    const h0 = (a0[i] / mx) * (H - B - 14), h1 = (a1[i] / mx) * (H - B - 14), x = i * cw + cw * 0.18, bw = cw * 0.3;
    g += `<rect class="pb" style="--i:${i}" x="${x.toFixed(1)}" y="${(H - B - h0).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h0, 1.5).toFixed(1)}" rx="2" fill="#5A5A5E"/>`;
    if (!(y1 === cy && i > new Date().getMonth())) g += `<rect class="pb" style="--i:${i}" x="${(x + bw + 1.5).toFixed(1)}" y="${(H - B - h1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h1, 1.5).toFixed(1)}" rx="2" fill="${C_CHART}"/>`;
    g += `<text x="${(i * cw + cw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle">${MONTH_L[i]}</text>`;
  }
  let b = `<div class="section-h">Treningi w miesiącach</div><div class="card"><svg class="chart big-bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="Treningi w miesiącach: ${y0} i ${y1}">${g}</svg><div class="legend"><span><i style="background:#5A5A5E"></i>${y0}</span><span><i style="background:${C_CHART}"></i>${y1}</span></div></div>`;
  b += `<div class="section-h">Rok do roku</div><div class="card yr-tab" style="--n:${yr.length}"><div class="yr-row hd"><div class="k"></div>${yr.map((x) => `<div class="v">${x.y}</div>`).join('')}</div>`;
  b += row('Treningi', (s) => s.n) + row('Dni', (s) => s.days.size) + row('Serie', (s) => s.sets) + row('Objętość', (s) => s.vol / 1000, 0, ' t') + row('Czas', (s) => s.ms / 3600e3, 0, ' h') + row('Rekordy', (s) => s.prs) + row('Bieg', (s) => s.km, 0, ' km');
  b += '</div>';
  if (y1 === cy) b += `<p class="section-f">${cy}: do dziś</p>`;
  return { title: 'Porównaj lata', large: true, body: b };
};

Object.assign(ACTIONS, {
  pPer(d) { const p = pp(); if (p.per === d.k) return; p.per = d.k; p.off = 0; if (d.k === 'year') p.y = new Date().getFullYear(); render(); },
  pYear(d) { pp().y = Number(d.y); render(); },
  pOff(d) { const p = pp(); p.off = Math.min(0, p.off + Number(d.d)); render(); },
  openPstat(d) { push({ view: 'pstat', k: d.k }); },
  openMs() { push({ view: 'ms' }); }, // 3.0.0
  msShow(d) { const m = milestones().find((x) => x.id === d.id); if (m) showMilestones([{ ...m, date: DF.dayY.format(m.t) }], null, true); },
  openYears() { push({ view: 'years' }); },
  openSettings() { push({ view: 'settings' }); },
});
