// Siłka 2.7.0 — Profil jako statystyki (wybór Grega 2026-12-19, makieta „do budowy”, wersja 2 „Karty”):
// okres (Tydzień / Miesiąc / Rok / Wszystko) + lata przyciskami, kamienie milowe do przesuwania, karty statystyk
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
    a = weekStart(p.off); b = a + 7 * DAY + 3600e3; prevA = a - 7 * DAY;
    label = p.off === 0 ? 'Ten tydzień' : p.off === -1 ? 'Poprzedni tydzień' : `${DF.short.format(a)}–${DF.short.format(a + 6 * DAY)}`;
    prevLabel = 'poprz. tydz.';
    sub = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map((l, i) => ({ a: a + i * DAY, b: a + (i + 1) * DAY, l }));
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
  const cut = Math.min(b, now + 1), prevB = prevA != null ? prevA + (cut - a) : null; // „do tego samego dnia”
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
function miniBars(vals, col) {
  const W = 104, H = 44, n = vals.length, mx = Math.max(...vals.map((v) => v || 0), 1e-9), gap = n > 20 ? 1 : 2.5, bw = (W - gap * (n - 1)) / n;
  return `<svg class="pc-ch" viewBox="0 0 ${W} ${H}" aria-hidden="true">${vals.map((v, i) => {
    const h = v == null ? 3 : Math.max(3, (v / mx) * (H - 2));
    return `<rect class="pb" style="--i:${i}" x="${(i * (bw + gap)).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(2, bw / 2).toFixed(1)}" fill="${col}" opacity="${v == null ? 0.18 : v ? 1 : 0.25}"/>`;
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
function radar(rows) { // Partie: sześciokąt — udział serii w okresie
  const W = 120, H = 104, cx = 60, cy = 52, R = 36, mx = Math.max(...rows.map((r) => r.v), 1);
  const pt = (i, k) => { const a = -Math.PI / 2 + (i / rows.length) * 2 * Math.PI; return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k]; };
  const ring = (k) => rows.map((_, i) => pt(i, k).map((v) => v.toFixed(1)).join(',')).join(' ');
  const shape = rows.map((r, i) => pt(i, 0.12 + 0.88 * (r.v / mx)).map((v) => v.toFixed(1)).join(',')).join(' ');
  const labs = rows.map((r, i) => { const [x, y] = pt(i, 1.32); return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="${Math.abs(x - cx) < 4 ? 'middle' : x < cx ? 'end' : 'start'}">${esc(r.g)}</text>`; }).join('');
  return `<svg class="pc-radar" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polygon points="${ring(1)}" class="rg"/><polygon points="${ring(0.55)}" class="rg"/><polygon class="rs" points="${shape}"/>${labs}</svg>`;
}

// ---------- Kamienie milowe ----------
// Liczone od początku z całej historii (chronologicznie): liczba treningów, łączna objętość, ciężary w głównych bojach,
// podciągnięcia w serii, kilometry biegu, tygodnie z rzędu z celem tygodnia.
const MS_LIFT = [['deadlift', 'martwy ciąg', 20, 60], ['sumo-deadlift', 'martwy ciąg sumo', 20, 60], ['squat', 'przysiad', 20, 60], ['bench-press', 'wyciskanie', 10, 40], ['ohp', 'wyciskanie żołnierskie', 10, 30]];
const MS_N = [1, 10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000];
const MS_T = [1, 5, 10, 25, 50, 100, 250, 500, 750, 1000, 1500, 2000, 3000, 5000, 10000];
const MS_KM = [10, 25, 50, 100, 250, 500, 1000, 2000];
const MS_PULL = [5, 10, 15, 20, 25, 30];
const MS_WEEKS = [4, 8, 12, 26, 52, 104];
// Opisy rzeczowe, bez porównań do przedmiotów (Greg, 2026-12-20: „profesjonalnie, nie na śmieszno”).
const kgT = (kg) => kg >= 1000 ? `${fmt(kg / 1000, 1)} t` : `${fmt(kg, 0)} kg`;
const MS_IC = {
  n: '<svg viewBox="0 0 20 20"><path d="M2 10h16M5 6.5v7M15 6.5v7M3 8v4M17 8v4"/></svg>',
  t: '<svg viewBox="0 0 20 20"><path d="M10 2.5l1.6 5.4L17 9.5v1.5l-5.4-.8L10.4 15l2.1 1.5v1h-5v-1l2.1-1.5-1.2-4.8L3 11V9.5l5.4-1.6z"/></svg>',
  lift: '<svg viewBox="0 0 20 20"><path d="M6 3h8v4.5a4 4 0 0 1-8 0zM6 4.5H3.5v1a2.5 2.5 0 0 0 2.6 2.5M14 4.5h2.5v1A2.5 2.5 0 0 1 13.9 8M10 11.5V15M7 17h6"/></svg>',
  km: '<svg viewBox="0 0 20 20"><circle cx="12" cy="3.6" r="1.5"/><path d="M9.5 7.5l-3 2.2 1.6 2.4M9.5 7.5l3 1 1.8 2.7M9.5 7.5l-1 5 3 2.5-1 3.5M8.5 12.5l-3.5 5"/></svg>',
  pull: '<svg viewBox="0 0 20 20"><path d="M2.5 3h15M6 3v3.5a4 4 0 0 0 8 0V3M10 10.5V17M7 17h6"/></svg>',
  weeks: '<svg viewBox="0 0 20 20"><path d="M10 2.5c3 3.5 5 5.8 5 9a5 5 0 0 1-10 0c0-1.8.8-3.3 2-4.6.4 1.7 1.3 2.6 2.4 2.9C9 7.4 9.3 5 10 2.5z"/></svg>',
};
function milestones() {
  const ws = S.workouts.slice().sort((a, b) => a.start - b.start), out = [];
  let n = 0, vol = 0, km = 0, ni = 0, ti = 0, ki = 0, pi = 0;
  const lift = {};
  for (const w of ws) {
    n++; while (ni < MS_N.length && n >= MS_N[ni]) { out.push({ t: w.start, k: 'n', v: `${MS_N[ni]}.`, s: 'trening' }); ni++; }
    vol += wStats(w).vol / 1000;
    while (ti < MS_T.length && vol >= MS_T[ti]) { out.push({ t: w.start, k: 't', v: `${fmt(MS_T[ti], 0)} t`, s: 'objętość łącznie' }); ti++; }
    km += wRun(w).m / 1000;
    while (ki < MS_KM.length && km >= MS_KM[ki]) { out.push({ t: w.start, k: 'km', v: `${fmt(MS_KM[ki], 0)} km`, s: 'biegu łącznie' }); ki++; }
    for (const it of w.items) {
      const L = MS_LIFT.find((x) => x[0] === it.exId);
      for (const s of it.sets) {
        if (s.warm || !(s.r > 0)) continue;
        if (L && s.w > 0) {
          const [id, name, step, min] = L, lv = Math.floor(s.w / step) * step, best = lift[id] || 0;
          if (lv >= min && lv > best) { lift[id] = lv; out.push({ t: w.start, k: 'lift', v: `${fmt(lv, 0)} kg`, s: name, gold: 1 }); }
        }
        if ((it.exId === 'pull-up' || it.exId === 'chin-up') && !(s.w > 0)) {
          while (pi < MS_PULL.length && s.r >= MS_PULL[pi]) { out.push({ t: w.start, k: 'pull', v: String(MS_PULL[pi]), s: 'podciągnięć w serii' }); pi++; }
        }
      }
    }
  }
  // Tygodnie z rzędu z celem tygodnia (dni z treningiem ≥ cel)
  const goal = S.weekGoal || 3, wk = new Map();
  for (const w of ws) { const m = mondayOf(w.start); if (!wk.has(m)) wk.set(m, new Set()); wk.get(m).add(isoOf(w.start)); }
  let run = 0, wi = 0, prev = null;
  for (const [m, days] of [...wk.entries()].sort((a, b) => a[0] - b[0])) {
    const ok = days.size >= goal;
    run = ok ? (prev != null && Math.round((m - prev) / (7 * DAY)) === 1 && run ? run + 1 : 1) : 0;
    prev = ok ? m : null;
    while (ok && wi < MS_WEEKS.length && run >= MS_WEEKS[wi]) { out.push({ t: m + 6 * DAY, k: 'weeks', v: `${MS_WEEKS[wi]} tyg.`, s: 'z rzędu z celem tygodnia' }); wi++; }
  }
  return out.sort((a, b) => b.t - a.t);
}
function msCard(m, i) {
  return `<div class="ms-card${m.gold ? ' gold' : ''}" style="--i:${i}"><span class="ms-ic" aria-hidden="true">${MS_IC[m.k]}</span><b class="num">${esc(m.v)}</b><span>${esc(m.s)} · ${esc(DF.dayY.format(m.t))}</span></div>`;
}
function msSection(R) {
  const all = milestones();
  if (!all.length) return '';
  let list = R.per === 'all' ? all : all.filter((m) => m.t >= R.a && m.t < R.b), head = 'Kamienie milowe';
  if (!list.length) { list = all; head = 'Ostatnie kamienie milowe'; }
  list = list.slice(0, 12);
  return `<div class="section-h">${head}</div><div class="ms-row" aria-label="${head}">${list.map(msCard).join('')}</div>${list.length > 1 ? `<div class="ms-dots" aria-hidden="true">${list.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}`;
}

// ---------- 2.7.0: kamień milowy po zakończeniu treningu (MEMORY: karta nad podsumowaniem, pierścień Siłki,
// iskry jak przy rekordzie, potem zjeżdża do ikony Profilu; kilka po kolei — stuknięcie = następny; „Ogranicz ruch” = przenikanie) ----------
const msKey = (m) => m.k + '|' + m.v + '|' + m.s;
function msSnapshot() { try { return new Set(milestones().map(msKey)); } catch (e) { return null; } }
function msNew(before) { // nowe kamienie w kolejności zdobycia; z kilku tego samego rodzaju (np. 20, 25, 30 podciągnięć) tylko najwyższy
  try {
    const by = new Map();
    for (const m of milestones().filter((x) => !before.has(msKey(x))).sort((x, y) => x.t - y.t)) by.set(m.k + '|' + m.s, m);
    return [...by.values()];
  } catch (e) { return []; }
}
function showMilestones(list, done) {
  const rm = reduceMotion(), ov = document.createElement('div');
  ov.className = 'msp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Kamień milowy');
  document.body.appendChild(ov);
  let i = 0, busy = true;
  const card = (m) => `<div class="msp${m.gold ? ' gold' : ''}"><div class="msp-badge"><svg class="msp-ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="bg" cx="60" cy="60" r="52"/><circle class="fg" cx="60" cy="60" r="52" pathLength="100"/></svg><span class="msp-ic" aria-hidden="true">${MS_IC[m.k]}</span></div>
    <div class="msp-k">Kamień milowy</div><b class="msp-v num">${esc(m.v)}</b><div class="msp-s">${esc(m.s)}</div>${list.length > 1 ? `<div class="msp-n">${i + 1} z ${list.length}</div>` : ''}</div>`;
  const show = () => {
    busy = true;
    ov.innerHTML = card(list[i]);
    const c = ov.firstElementChild;
    void c.offsetWidth; ov.classList.add('on'); c.classList.add('in');
    if (!rm) setTimeout(() => { const b = c.querySelector('.msp-badge'); if (b && b.isConnected) burst(() => { if (!b.isConnected) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, { n: 56, speed: 7, from: 46, life: 620 }); }, 560);
    setTimeout(() => { busy = false; }, rm ? 200 : 650);
  };
  const finish = () => {
    const c = ov.firstElementChild, tab = document.querySelector('.tabbar button[data-tab="me"]');
    ov.classList.remove('on');
    const end = () => { ov.remove(); if (tab && typeof pulse === 'function') pulse(tab, 'bump'); if (done) done(); };
    if (rm || !c || !tab || !c.animate) { c && c.classList.add('out'); setTimeout(end, 260); return; }
    const a = c.getBoundingClientRect(), b = tab.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.08)`, opacity: 0.2 }], { duration: 560, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished.then(end, end);
  };
  ov.addEventListener('click', () => {
    if (busy) return;
    if (++i < list.length) { const c = ov.firstElementChild; c.classList.add('out'); busy = true; setTimeout(show, rm ? 120 : 220); }
    else { busy = true; finish(); }
  });
  show();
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
  // Rok: tygodnie w kolumnach (jak GitHub); miesiąc: kalendarz — 7 dni w wierszu, tygodnie w dół
  const big = R.per === 'month', cell = big ? 26 : 5.2, gap = big ? 5 : 1.3, top = big ? 14 : 10;
  const W = big ? 7 * (cell + gap) - gap : cols * (cell + gap), H = big ? top + cols * (cell + gap) - gap : 7 * (cell + gap) + top;
  let h = '', mon = big ? ['P', 'W', 'Ś', 'C', 'P', 'S', 'N'].map((l, i) => `<text x="${(i * (cell + gap) + cell / 2).toFixed(1)}" y="9" text-anchor="middle">${l}</text>`).join('') : '';
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < 7; r++) {
      const t = start + (c * 7 + r) * DAY + 12 * 3600e3;
      if (t < a - 12 * 3600e3 || t >= end) continue;
      const k = isoOf(t), v = sets.get(k) || 0, fut = t > now;
      const x = (big ? r : c) * (cell + gap), y = top + (big ? c : r) * (cell + gap);
      h += `<rect class="hc l${fut ? 'f' : lv(v)}" style="--i:${big ? c * 7 + r : c}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="${big ? 6 : 1.4}"/>`;
    }
    const t0 = start + c * 7 * DAY;
    if (!big && new Date(t0 + 6 * DAY).getDate() <= 7) mon += `<text x="${(c * (cell + gap)).toFixed(1)}" y="7">${MONTH_L[new Date(t0 + 6 * DAY).getMonth()]}</text>`;
  }
  const nd = [...sets.keys()].filter((k) => dayT(k) >= a && dayT(k) < b).length;
  return `<button class="card pcard heat" data-a="openPstat" data-k="days"><div class="pc-h"><span class="pc-t">${STAT_IC.days}Aktywność</span><span class="pc-p">${esc(R.label)}${CHEV}</span></div>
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
  km: MS_IC.km,
  days: '<svg viewBox="0 0 20 20"><rect x="2.5" y="2.5" width="6" height="6" rx="1.5"/><rect x="11.5" y="2.5" width="6" height="6" rx="1.5"/><rect x="2.5" y="11.5" width="6" height="6" rx="1.5"/><rect x="11.5" y="11.5" width="6" height="6" rx="1.5"/></svg>',
};
const C_LIME = '#B5F23D', C_GOLD = '#FFC94A';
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
  return `<button class="card pcard${gold ? ' gold' : ''}${best ? ' best' : ''}" data-a="openPstat" data-k="${k}"><div class="pc-h"><span class="pc-t">${STAT_IC[k]}${title}</span><span class="pc-p">${best ? `<span class="best-l">Najlepszy ${BEST_W[R.per]}</span>` : esc(R.label)}${CHEV}</span></div>
    <div class="pc-b"><div class="pc-l"><div class="pc-v"><b class="num cu">${val}</b>${unit ? `<small> ${unit}</small>` : ''}</div><div class="pc-s">${[dl, sub].filter(Boolean).join(' <span class="dot">·</span> ')}</div></div>${ch}</div></button>`;
}
function hm(ms) { const m = Math.round(ms / 60e3); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; }
function statCards(R) {
  const cur = pStats(R.a, R.cut), prev = R.prevA != null ? pStats(R.prevA, R.prevB) : null, vs = prev ? ` vs ${R.prevLabel}` : '';
  let b = '';
  b += statCard('n', 'Treningi', R, fmt(cur.n, 0), '', prev ? delta(cur.n, prev.n) + `<span class="vs">${vs}</span>` : '', cur.n ? `${cur.sets} ${plural(cur.sets, 'seria', 'serie', 'serii')}` : '', miniBars(pSeries(R, 'n'), C_LIME), false, isBest(R, 'n', cur.n));
  b += statCard('vol', 'Objętość', R, fmt(cur.vol / 1000, cur.vol < 10000 ? 1 : 0), 't', prev ? delta(cur.vol, prev.vol) : '', cur.n ? `${fmt(cur.vol / 1000 / cur.n, 1)} t na trening` : '', miniArea(pSeries(R, 'vol'), C_LIME, true), false, isBest(R, 'vol', cur.vol));
  const s1 = strengthAt(R.cut), s0 = R.per === 'all' ? null : strengthAt(R.a);
  if (s1 != null) {
    const pts = R.sub.map((x) => (x.a > Date.now() ? null : strengthAt(Math.min(x.b, R.cut))));
    b += statCard('str', 'Siła ogólna', R, fmt(s1, 0), 'kg', s0 != null ? delta(s1, s0, 'abs') + (Math.abs(s1 - s0) >= 0.5 ? ' kg' : '') : '', 'szac. 1RM · 3 boje', miniArea(pts.map((v) => v ?? null), C_LIME));
  }
  b += statCard('prs', 'Rekordy', R, fmt(cur.prs, 0), '', prev ? delta(cur.prs, prev.prs, 'abs') : '', cur.lastPr ? `ostatni ${DF.short.format(cur.lastPr)}` : '', miniBars(pSeries(R, 'prs'), C_GOLD), true);
  const gv = groupVolume(inR(R.a, R.cut)), rows = MACRO.map(([g, parts]) => ({ g, v: gv.filter((x) => parts.includes(x.g)).reduce((a, x) => a + x.sets, 0) }));
  if (rows.some((r) => r.v)) {
    const top = rows.slice().sort((x, y) => y.v - x.v)[0], low = rows.slice().sort((x, y) => x.v - y.v)[0];
    b += `<button class="card pcard parts" data-a="openPstat" data-k="parts"><div class="pc-h"><span class="pc-t">${STAT_IC.parts}Partie</span><span class="pc-p">${esc(R.label)}${CHEV}</span></div>
      <div class="pc-b"><div class="pc-l"><div class="pc-v"><b class="big">${esc(top.g)}</b></div><div class="pc-s">najczęściej <span class="dot">·</span> ${top.v} ${plural(top.v, 'seria', 'serie', 'serii')}</div><div class="pc-s">najrzadziej: ${esc(low.g.toLowerCase())}</div></div>${radar(rows)}</div></button>`;
  }
  if (cur.ms) b += statCard('h', 'Czas', R, fmt(cur.ms / 3600e3, cur.ms < 36e6 ? 1 : 0), 'h', prev ? delta(cur.ms, prev.ms) : '', cur.n ? `średnio ${hm(cur.ms / cur.n)}` : '', miniArea(pSeries(R, 'h'), C_LIME, true));
  if (cur.km || (prev && prev.km)) b += statCard('km', 'Kardio', R, fmt(cur.km, cur.km < 100 ? 1 : 0), 'km', prev ? delta(cur.km, prev.km) : '', cur.runKm ? `śr. ${fmtPace(cur.runS / cur.runKm)}` : '', miniArea(pSeries(R, 'km'), C_LIME, true));
  return b;
}

// ---------- Ekran Profilu ----------
function periodBar(R) {
  const p = pp();
  let b = `<div class="seg p-seg" role="tablist">${PER.map(([k, t]) => `<button class="${k === p.per ? 'on' : ''}" role="tab" aria-selected="${k === p.per}" data-a="pPer" data-k="${k}">${t}</button>`).join('')}</div>`;
  if (p.per === 'year') {
    const ys = pYears();
    b += `<div class="p-years">${ys.map((y) => `<button class="chip${y === p.y ? ' on' : ''}" data-a="pYear" data-y="${y}">${y}</button>`).join('')}</div>`;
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
    return { title: 'Profil', large: true, bare: true, right, body: b };
  }
  const R = pRange();
  b += periodBar(R);
  b += msSection(R);
  b += `<div class="section-h">Statystyki</div>${heatCard(R)}${statCards(R)}`;
  b += `<div class="list"><button class="list-row" data-a="openFacts"><div class="grow"><div class="t">Ciekawostki</div><div class="s">${esc(R.per === 'all' ? 'cała historia' : R.label)}</div></div>${CHEV}</button>${pYears().length > 1 ? `<button class="list-row" data-a="openYears"><div class="grow">Porównaj lata</div>${CHEV}</button>` : ''}${R.per !== 'all' && inR(R.a, R.cut).length ? `<button class="list-row" data-a="sharePeriod"><div class="grow">Udostępnij podsumowanie</div><span class="muted">obrazek</span>${CHEV}</button>` : ''}</div>`;
  return { title: 'Profil', large: true, bare: true, right, body: b, after: msDots };
};
function msDots() {
  const row = $('.ms-row'), dots = $('.ms-dots');
  if (!row || !dots) return;
  row.addEventListener('scroll', () => {
    const cards = row.children, x = row.scrollLeft;
    let k = 0;
    for (let i = 0; i < cards.length; i++) if (cards[i].offsetLeft - row.offsetLeft <= x + 20) k = i;
    if (row.scrollLeft + row.clientWidth >= row.scrollWidth - 4) k = cards.length - 1;
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === k));
  }, { passive: true });
}

// ---------- Szczegóły karty: duży wykres podokresów + lista ----------
const PSTAT = {
  n: ['Treningi', '', (s) => s.n, 0], vol: ['Objętość', 't', (s) => s.vol / 1000, 1], prs: ['Rekordy', '', (s) => s.prs, 0],
  h: ['Czas', 'h', (s) => s.ms / 3600e3, 1], km: ['Kardio', 'km', (s) => s.km, 1], days: ['Aktywność', 'dni', (s) => s.days.size, 0],
};
function bigBars(R, f, col) {
  const vals = R.sub.map((x) => (x.a > Date.now() ? null : f(pStats(x.a, x.b)))), W = 340, H = 150, T = 18, B = 20, n = vals.length;
  const mx = Math.max(...vals.map((v) => v || 0), 1e-9), gap = n > 20 ? 2 : 6, bw = (W - gap * (n - 1)) / n;
  const bars = vals.map((v, i) => { const h = v ? Math.max(2, (v / mx) * (H - T - B)) : 2; return `<rect class="pb" style="--i:${i}" x="${(i * (bw + gap)).toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${col}" opacity="${v == null ? 0.15 : v ? 1 : 0.3}"/>`; }).join('');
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
  const d = PSTAT[v.k] || PSTAT.n, { svg, vals } = bigBars(R, d[2], v.k === 'prs' ? C_GOLD : C_LIME);
  const tot = d[2](pStats(R.a, R.cut));
  let b = `<div class="card"><div class="pc-v"><b class="num cu">${fmt(tot, d[3])}</b>${d[1] ? `<small> ${d[1]}</small>` : ''}<span class="muted small"> · ${esc(R.label)}</span></div>${svg}</div>`;
  const rows = R.sub.map((x, i) => ({ x, v: vals[i] })).filter((r) => r.v).reverse();
  const nm = (x) => (R.per === 'year' ? DF.month.format(x.a) : R.per === 'all' ? String(new Date(x.a).getFullYear()) : DF.day.format(x.a));
  if (rows.length) b += `<div class="list">${rows.map((r) => `<div class="list-row"><div class="grow">${esc(nm(r.x))}</div><div class="v">${esc(fmt(r.v, d[3]))}${d[1] ? ' ' + d[1] : ''}</div></div>`).join('')}</div>`;
  return { title: d[0], large: true, body: b };
};

// ---------- Ciekawostki ----------
const WD = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
function facts(R) {
  const ws = R.per === 'all' ? S.workouts : inR(R.a, R.cut), out = [];
  if (!ws.length) return out;
  const st = pStats(R.per === 'all' ? 0 : R.a, R.per === 'all' ? Date.now() + 1 : R.cut);
  const ex = new Map(), wd = new Array(7).fill(0), hr = [];
  let reps = 0, heavy = null, longest = null;
  for (const w of ws) {
    wd[new Date(w.start).getDay()]++; hr.push(new Date(w.start).getHours() + new Date(w.start).getMinutes() / 60);
    if (wDur(w) && (!longest || wDur(w) > wDur(longest))) longest = w;
    for (const it of w.items) {
      const e = exById(it.exId);
      for (const s of it.sets) {
        if (s.warm || !setValid(s, e.type)) continue;
        ex.set(e.name, (ex.get(e.name) || 0) + 1);
        if (s.r > 0) reps += s.r;
        if (e.type === 'wr' && s.w > 0 && (!heavy || s.w > heavy.w)) heavy = { w: s.w, name: e.name, t: w.start };
      }
    }
  }
  const fav = [...ex.entries()].sort((a, b) => b[1] - a[1])[0];
  if (fav) out.push(['Najczęstsze ćwiczenie', fav[0], `${fav[1]} ${plural(fav[1], 'seria', 'serie', 'serii')}`]);
  if (heavy) out.push(['Największy ciężar', `${fmt(heavy.w, 1)} kg`, `${heavy.name.toLowerCase()} · ${DF.dayY.format(heavy.t)}`]);
  if (st.vol >= 1000) out.push(['Objętość łącznie', `${fmt(st.vol / 1000, 0)} t`, `średnio ${kgT(st.vol / ws.length)} na trening`]);
  if (reps) out.push(['Powtórzenia', fmt(reps, 0), `średnio ${fmt(reps / ws.length, 0)} na trening`]);
  const bd = wd.indexOf(Math.max(...wd));
  out.push(['Najczęstszy dzień', WD[bd], `${wd[bd]} ${plural(wd[bd], 'trening', 'treningi', 'treningów')}`]);
  if (hr.length) { const h = hr.reduce((a, x) => a + x, 0) / hr.length, hh = Math.floor(h), mm = Math.round((h - hh) * 60 / 5) * 5; const am = hr.filter((x) => x < 12).length; out.push(['Średnia godzina startu', `${hh}:${String(mm % 60).padStart(2, '0')}`, `${fmt(am / hr.length * 100, 0)}% treningów przed 12:00`]); }
  if (longest) out.push(['Najdłuższy trening', hm(wDur(longest)), DF.dayY.format(longest.start)]);
  // najdłuższa passa tygodni z treningiem
  const wks = [...new Set(ws.map((w) => mondayOf(w.start)))].sort((a, b) => a - b);
  let best = 0, run = 0;
  wks.forEach((m, i) => { run = i && Math.round((m - wks[i - 1]) / (7 * DAY)) === 1 ? run + 1 : 1; best = Math.max(best, run); });
  if (best > 1) out.push(['Najdłuższa passa', `${best} ${plural(best, 'tydzień', 'tygodnie', 'tygodni')}`, 'z treningiem z rzędu']);
  if (st.km >= 1) { const runs = ws.filter((w) => wRun(w).m > 0).length; out.push(['Dystans biegu', `${fmt(st.km, 1)} km`, runs > 1 ? `${runs} ${plural(runs, 'bieg', 'biegi', 'biegów')} · średnio ${fmt(st.km / runs, 1)} km` : '1 bieg']); }
  if (st.prs) out.push(['Rekordy', fmt(st.prs, 0), st.prs >= ws.length ? `średnio ${fmt(st.prs / ws.length, 1)} na trening` : `średnio co ${fmt(ws.length / st.prs, 1)} treningu`]);
  out.push(['Dni z treningiem', fmt(st.days.size, 0), `${fmt(st.ms / 3600e3, 0)} h treningu łącznie`]);
  return out;
}
VIEWS.facts = () => {
  const R = pRange(), f = facts(R);
  const b = f.length ? `<p class="section-f p-lab">${esc(R.per === 'all' ? 'Cała historia' : R.label)}</p><div class="fact-grid">${f.map(([k, v, s], i) => `<div class="card fact" style="--i:${i}"><div class="k">${esc(k)}</div><div class="v${v.length > 14 ? ' long' : ''}">${esc(v)}</div><div class="s">${esc(s)}</div></div>`).join('')}</div>` : emptyState('results', 'Brak treningów');
  return { title: 'Ciekawostki', large: true, body: b };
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
    if (!(y1 === cy && i > new Date().getMonth())) g += `<rect class="pb" style="--i:${i}" x="${(x + bw + 1.5).toFixed(1)}" y="${(H - B - h1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h1, 1.5).toFixed(1)}" rx="2" fill="${C_LIME}"/>`;
    g += `<text x="${(i * cw + cw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle">${MONTH_L[i]}</text>`;
  }
  let b = `<div class="section-h">Treningi w miesiącach</div><div class="card"><svg class="chart big-bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="Treningi w miesiącach: ${y0} i ${y1}">${g}</svg><div class="legend"><span><i style="background:#5A5A5E"></i>${y0}</span><span><i style="background:${C_LIME}"></i>${y1}</span></div></div>`;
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
  openFacts() { push({ view: 'facts' }); },
  openYears() { push({ view: 'years' }); },
  openSettings() { push({ view: 'settings' }); },
});
