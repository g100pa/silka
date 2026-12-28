// Siłka — wspólny zapis strony i GSiłki (BUILD 41). Znacznik wgrania: 3.0.0-41
// Obie wersje mają własne dane i wymieniają się plikiem kopii. Łączenie idzie rekord po rekordzie (trening, plan, dzień wagi…):
// wygrywa późniejsza zmiana, usunięcie też jest zmianą. Kiedy co się zmieniło, mówi rejestr `syn`: klucz → { h: odcisk treści, t: czas, x: 1 = usunięte }.
// Rejestr uzupełnia się sam z porównania z poprzednim stanem (synTouch), więc żadna akcja apki nie musi o nim pamiętać.
// Czyste funkcje: dostają dane, oddają dane. Woła je strona (niżej) i GSiłka (Core/SharedSave.swift).
'use strict';
const SYN_LIST = { workouts: 'id', custom: 'id', plans: 'id', routes: 'id', body: 'd', food: 'd', meas: 'd', scaleLog: 'd' };
const SYN_MAP = ['rest', 'setup', 'bars', 'dbn', 'plst', 'stack', 'goals', 'healthSkip'];
const SYN_ONE = ['weekGoal', 'goalLog', 'sex', 'name', 'birth', 'light', 'runPlan'];
const synEmpty = (v) => v == null || v === '' || v === false || (typeof v === 'object' && !Object.keys(v).length);
/// Treść rekordu niezależna od kolejności pól i od tego, czy puste pole jest zapisane. Rekordy (`prs`) liczą się z historii, więc ich nie porównuję.
function synText(v) {
  if (Array.isArray(v)) return `[${v.map((x) => (x == null ? 'null' : synText(x))).join()}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).filter((k) => k !== 'prs' && !synEmpty(v[k])).sort().map((k) => `${JSON.stringify(k)}:${synText(v[k])}`).join()}}`;
  return JSON.stringify(v);
}
function synHash(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const synDay = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/// Dane → klucz: rekord. Minione zaplanowane dni pomijam: znikają same, to nie jest usunięcie.
function synUnits(d, now) {
  const m = new Map();
  for (const [f, id] of Object.entries(SYN_LIST)) for (const x of Array.isArray(d[f]) ? d[f] : []) if (x && x[id]) m.set(`${f}/${x[id]}`, x);
  for (const x of Array.isArray(d.sched) ? d.sched : []) if (x && x.d >= synDay(now)) m.set(`sched/${x.d}|${x.k}|${x.id || ''}`, x);
  for (const f of SYN_MAP) for (const [k, v] of Object.entries(d[f] || {})) if (v != null) m.set(`${f}/${k}`, v); // 0 i „” to też ustawienie
  for (const f of SYN_ONE) if (!synEmpty(d[f])) m.set(`one/${f}`, d[f]);
  return m;
}
/// Rejestr po zmianach od ostatniego razu. Pierwszy raz: wszystko z czasem 0 (nie wiadomo, kiedy powstało), nic nie jest usunięte.
function synTouch(d, now = Date.now()) {
  const old = d.syn || {}, first = !d.syn, u = synUnits(d, now), out = {}, today = synDay(now);
  for (const [k, v] of u) { const h = synHash(synText(v)), o = old[k]; out[k] = o && !o.x && o.h === h ? o : { h, t: first ? 0 : now }; }
  for (const k in old) if (!u.has(k) && !(k.startsWith('sched/') && k.slice(6, 16) < today)) out[k] = old[k].x ? old[k] : { x: 1, t: now };
  return out;
}
/// Po zapisie połączonych danych: odciski z tego, co naprawdę zostało (czyszczenie mogło coś zaokrąglić), czasy bez zmian.
function synSeal(d, now = Date.now()) {
  const out = { ...d.syn };
  for (const [k, v] of synUnits(d, now)) out[k] = { h: synHash(synText(v)), t: out[k] && !out[k].x ? out[k].t : now };
  return out;
}
/// Przywrócenie kopii: z drugą wersją wygrywa tylko to, co przywrócenie u mnie zmieniło albo co było u mnie usunięte. Reszta zostaje z czasem,
/// kiedy naprawdę powstała (`file` = rejestr z pliku), żeby stara kopia nie cofała nowszych zmian z drugiej wersji. Tego, czego w kopii nie ma, nie uznaję za usunięte.
function synRestored(d, was, file, now = Date.now()) {
  const reg = (was && was.syn) || {}, empty = !was || (!['workouts', 'body', 'plans', 'food', 'meas'].some((f) => (was[f] || []).length) && !Object.values(reg).some((o) => o.x)); // nowa ikona: domyślne ustawienia to nie dane
  const old = empty ? {} : synTouch(was, now), out = {}, u = synUnits(d, now), f = file || {};
  for (const o of [f, old]) for (const k in o) if (o[k].x && !u.has(k)) out[k] = o[k];
  for (const [k, v] of u) { const h = synHash(synText(v)), p = old[k], t = f[k] && !f[k].x ? f[k].t : 0; out[k] = { h, t: !p ? t : p.x || p.h !== h ? now : Math.max(p.t, t) }; }
  return out;
}
/// Ten sam trening zapisany w obu wersjach osobno (np. bieg ze Stravy): start do 2 minut od siebie i te same ćwiczenia.
const synSame = (a, b) => a.id !== b.id && Math.abs(a.start - b.start) <= 120e3 && synText((a.items || []).map((i) => i.exId)) === synText((b.items || []).map((i) => i.exId));
/// Połączenie. Wynik nie zależy od tego, która wersja łączy. `add`, `chg`, `del`: treningi, które się u mnie zmieniły; `any`: cokolwiek.
function synMerge(mine, theirs, now = Date.now()) {
  const A = synUnits(mine, now), B = synUnits(theirs, now), sa = synTouch(mine, now), sb = synTouch({ ...theirs, syn: null }, now);
  // cudzy rejestr biorę bez liczenia odcisków od nowa: zapis w drugiej wersji mógł się różnić drobiazgiem i udawałby świeżą zmianę
  for (const [k, o] of Object.entries(theirs.syn || {})) if (o.x ? !B.has(k) : B.has(k)) sb[k] = o;
  const syn = {}, got = new Map(), n = { add: 0, chg: 0, del: 0, any: false };
  for (const k of new Set([...Object.keys(sa), ...Object.keys(sb)])) {
    const a = sa[k], b = sb[k]; let me = !!a;
    if (a && b) {
      if (a.t !== b.t) me = a.t > b.t;
      else if (!a.x !== !b.x) me = !a.x;
      else if (!a.x && a.h !== b.h) { const x = synText(A.get(k)), y = synText(B.get(k)); me = x.length !== y.length ? x.length > y.length : x > y; } // brak czasu: pełniejszy zapis
    }
    syn[k] = me ? a : b; if (!syn[k].x) got.set(k, me ? A.get(k) : B.get(k));
  }
  // dwa zapisy tego samego treningu → zostaje pełniejszy
  const ws = [...got].filter(([k]) => k.startsWith('workouts/')).sort((a, b) => a[1].start - b[1].start);
  for (let i = 1; i < ws.length; i++) {
    const [p, q] = [ws[i - 1], ws[i]]; if (!synSame(p[1], q[1]) || (A.has(p[0]) && A.has(q[0])) || (B.has(p[0]) && B.has(q[0]))) continue; // oba po jednej stronie = dwa treningi
    const x = synText(p[1]), y = synText(q[1]), drop = (x.length !== y.length ? x.length < y.length : p[0] > q[0]) ? p : q;
    got.delete(drop[0]); syn[drop[0]] = { x: 1, t: now }; if (drop === q) ws[i] = p;
  }
  // dni usunięte ręcznie (nie wracają ze Zdrowia): suma obu list bez dni, które mają wpis
  for (const f of ['body', 'food']) {
    const k = `healthSkip/${f}`, l = [...new Set([A.get(k), B.get(k)].flatMap((x) => (Array.isArray(x) ? x : [])))].filter((x) => !got.has(`${f}/${x}`)).sort(), cur = got.get(k) || [];
    if (l.length && synText(l) !== synText([...cur].sort())) { got.set(k, l); syn[k] = { h: synHash(synText(l)), t: now }; }
  }
  for (const [k, v] of got) { const was = A.get(k), same = was !== undefined && synText(was) === synText(v); if (same) continue; n.any = true; if (k.startsWith('workouts/')) n[was === undefined ? 'add' : 'chg']++; }
  for (const k of A.keys()) if (!got.has(k)) { n.any = true; if (k.startsWith('workouts/')) n.del++; }
  const d = { ...mine, syn }, of = (f) => [...got].filter(([k]) => k.startsWith(f + '/')).map(([k, v]) => [k.slice(f.length + 1), v]);
  // kolejność: najpierw moja, potem to, co przyszło; dni i treningi po dacie
  for (const [f, id] of Object.entries(SYN_LIST)) {
    const all = new Map(of(f)), had = (Array.isArray(mine[f]) ? mine[f] : []).map((x) => x && x[id]).filter((x) => all.has(String(x)));
    if (!all.size && !mine[f]) continue;
    d[f] = [...new Set([...had.map(String), ...all.keys()])].map((k) => all.get(k));
    if (f === 'workouts') d[f].sort((a, b) => b.start - a.start); else if (id === 'd') d[f].sort((a, b) => (a.d < b.d ? -1 : 1));
  }
  d.sched = of('sched').map((x) => x[1]).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  for (const f of SYN_MAP) { const l = of(f); if (l.length || mine[f]) d[f] = Object.fromEntries(l); }
  for (const f of SYN_ONE) { const k = `one/${f}`; if (got.has(k)) d[f] = got.get(k); else if (syn[k]) d[f] = f === 'goalLog' ? [] : f === 'name' ? '' : null; }
  return { data: d, ...n };
}
/// „2 nowe treningi, 1 zmieniony” — jedno zdanie po połączeniu.
function synSay(r) {
  const t = [r.add && `${r.add} ${plural(r.add, 'nowy trening', 'nowe treningi', 'nowych treningów')}`, r.chg && `${r.chg} ${plural(r.chg, 'zmieniony', 'zmienione', 'zmienionych')}`, r.del && `${r.del} ${plural(r.del, 'usunięty', 'usunięte', 'usuniętych')}`].filter(Boolean).join(', ');
  return t || (r.any ? 'Połączono' : 'Wszystko już było');
}
