// Siłka 2.7.0 — karty jako obrazek do udostępnienia (Greg, ankieta 2026-12-19/20): trening i podsumowanie miesiąca / roku.
// Rysowane na płótnie 1080×1350 (format 4:5 — Wiadomości, Instagram), bez bibliotek. Obraz powstaje od razu w obsłudze
// stuknięcia (toDataURL, bez await), bo iPhone pozwala otworzyć arkusz udostępniania tylko zaraz po dotknięciu.
'use strict';

const SH = { W: 1080, H: 1350, pad: 72, lime: '#B5F23D', gold: '#FFC94A', l1: '#FFFFFF', l2: 'rgba(235,235,245,.62)', l3: 'rgba(235,235,245,.34)', tile: '#1C1C1E' };
const SH_F = '-apple-system, "SF Pro Display", "Helvetica Neue", system-ui, sans-serif';
const SH_R = 'ui-rounded, "SF Pro Rounded", -apple-system, system-ui, sans-serif';

function shCanvas() {
  const c = document.createElement('canvas');
  c.width = SH.W; c.height = SH.H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, SH.H);
  bg.addColorStop(0, '#16171A'); bg.addColorStop(1, '#000');
  g.fillStyle = bg; g.fillRect(0, 0, SH.W, SH.H);
  const glow = g.createRadialGradient(140, 120, 0, 140, 120, 760);
  glow.addColorStop(0, 'rgba(181,242,61,.13)'); glow.addColorStop(1, 'rgba(181,242,61,0)');
  g.fillStyle = glow; g.fillRect(0, 0, SH.W, SH.H);
  return { c, g };
}
function shRR(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// Nagłówek: pierścień Siłki + nazwa, z prawej data / okres
function shHead(g, right) {
  const x = SH.pad + 30, y = SH.pad + 30;
  g.lineCap = 'round'; g.lineWidth = 11;
  g.strokeStyle = 'rgba(181,242,61,.2)'; g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.stroke();
  const rg = g.createLinearGradient(x - 26, y - 26, x + 26, y + 26); rg.addColorStop(0, '#D4FF3B'); rg.addColorStop(1, '#30D158');
  g.strokeStyle = rg; g.beginPath(); g.arc(x, y, 26, -Math.PI / 2, Math.PI * 1.06); g.stroke();
  g.fillStyle = SH.l1; g.font = `700 44px ${SH_F}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText('Siłka', x + 48, y + 2);
  g.fillStyle = SH.l2; g.font = `500 32px ${SH_F}`; g.textAlign = 'right';
  g.fillText(right, SH.W - SH.pad, y + 2);
  g.textAlign = 'left';
  return y + 60;
}
// Tekst przycięty do szerokości (z wielokropkiem)
function shFit(g, t, max) {
  if (g.measureText(t).width <= max) return t;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
// Tytuł w maks. 2 liniach
function shTitle(g, t, y, size = 76) {
  g.fillStyle = SH.l1; g.font = `700 ${size}px ${SH_F}`; g.textBaseline = 'alphabetic';
  const max = SH.W - 2 * SH.pad, words = t.split(' '), lines = [''];
  for (const w of words) { const n = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (g.measureText(n).width <= max || !lines[lines.length - 1]) lines[lines.length - 1] = n; else lines.push(w); }
  const out = lines.slice(0, 2);
  if (lines.length > 2) out[1] = shFit(g, out[1] + ' ' + lines.slice(2).join(' '), max);
  out.forEach((l, i) => g.fillText(shFit(g, l, max), SH.pad, y + size + i * size * 1.12));
  return y + size + (out.length - 1) * size * 1.12;
}
// Kafelki 2×2: [etykieta, wartość, kolor?]
function shTiles(g, y, tiles) {
  const gap = 24, w = (SH.W - 2 * SH.pad - gap) / 2, h = 168;
  tiles.slice(0, 4).forEach(([k, v, col], i) => {
    const x = SH.pad + (i % 2) * (w + gap), yy = y + Math.floor(i / 2) * (h + gap);
    shRR(g, x, yy, w, h, 30); g.fillStyle = SH.tile; g.fill();
    g.fillStyle = SH.l2; g.font = `500 30px ${SH_F}`; g.textBaseline = 'alphabetic'; g.fillText(k, x + 32, yy + 56);
    g.fillStyle = col || SH.l1; g.font = `700 64px ${SH_R}`; g.fillText(shFit(g, v, w - 64), x + 32, yy + 134);
  });
  return y + 2 * h + gap;
}
// Wiersze listy: [nazwa, wartość, złoty?]
function shRows(g, y, head, rows, more) {
  g.fillStyle = SH.l3; g.font = `600 26px ${SH_F}`; g.fillText(head.toUpperCase(), SH.pad, y + 26);
  y += 52;
  const bottom = SH.H - SH.pad - 40;
  for (const [name, val, gold] of rows) {
    if (y + 64 > bottom) break;
    g.font = `600 34px ${SH_R}`; const vw = g.measureText(val).width;
    g.fillStyle = gold ? SH.gold : SH.l1; g.textAlign = 'right'; g.fillText(val, SH.W - SH.pad, y + 40); g.textAlign = 'left';
    g.fillStyle = SH.l1; g.font = `500 34px ${SH_F}`;
    const nx = SH.pad + (gold ? 30 : 0);
    if (gold) { g.fillStyle = SH.gold; g.beginPath(); g.arc(SH.pad + 9, y + 28, 9, 0, Math.PI * 2); g.fill(); g.fillStyle = SH.l1; }
    g.fillText(shFit(g, name, SH.W - 2 * SH.pad - vw - 40 - (nx - SH.pad)), nx, y + 40);
    y += 64;
    g.fillStyle = 'rgba(84,84,88,.35)'; g.fillRect(SH.pad, y - 6, SH.W - 2 * SH.pad, 1.5);
  }
  if (more) { g.fillStyle = SH.l2; g.font = `500 28px ${SH_F}`; g.fillText(more, SH.pad, y + 34); }
}
// Obraz → arkusz udostępniania (albo pobranie na komputerze)
function shSend(c, name) {
  const url = c.toDataURL('image/png'), bin = atob(url.split(',')[1]), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const file = new File([u8], name + '.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file] }).catch((e) => { if (!e || e.name !== 'AbortError') toast('Nie udało się udostępnić'); });
  } else {
    const a = document.createElement('a'); a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
  }
}

// ---------- Karta treningu ----------
function itemBest(it) {
  const e = exById(it.exId), t = itemType(it), ok = it.sets.filter((s) => !s.warm && setValid(s, t));
  if (!ok.length) return null;
  let b = ok[0];
  for (const s of ok) {
    if (t === 'wr' ? (s.w || 0) > (b.w || 0) || ((s.w || 0) === (b.w || 0) && s.r > b.r) : RUNLIKE[t] ? (s.d || 0) > (b.d || 0) : (s.r || s.t || s.d || 0) > (b.r || b.t || b.d || 0)) b = s;
  }
  const txt = t === 'wr' || (t === 'bw' && b.w) ? setLong(b, t) : setShort(b, t);
  return [e.name, ok.length > 1 ? `${ok.length} ${plural(ok.length, 'seria', 'serie', 'serii')} · ${txt}` : txt, false];
}
function workoutCard(w) {
  const { c, g } = shCanvas(), st = wStats(w), prs = (w.prs || []).length, d = wDur(w);
  let y = shHead(g, DF.dayY.format(w.start));
  y = shTitle(g, wTitle(w), y + 40);
  g.fillStyle = SH.l2; g.font = `500 32px ${SH_F}`;
  g.fillText(`${DF.time.format(w.start)}–${DF.time.format(w.end)}`, SH.pad, y + 56);
  y = shTiles(g, y + 96, [
    ['Czas', d ? hm(d) : '—'],
    ['Serie robocze', fmt(st.sets, 0)],
    st.vol ? ['Objętość', `${fmt(st.vol, 0)} kg`] : st.km ? ['Dystans', `${fmt(st.km, 2)} km`] : ['Ćwiczenia', fmt(w.items.length, 0)],
    ['Rekordy', fmt(prs, 0), prs ? SH.gold : null],
  ]);
  const prEx = new Set((w.prs || []).map((p) => p.exId));
  const rows = w.items.map((it) => { const r = itemBest(it); if (r) r[2] = prEx.has(it.exId); return r; }).filter(Boolean);
  const fit = 6, more = rows.length > fit ? `+ ${rows.length - fit} ${plural(rows.length - fit, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}` : '';
  shRows(g, y + 40, 'Ćwiczenia', rows.slice(0, fit), more);
  return c;
}

// ---------- Podsumowanie miesiąca / roku ----------
function periodCard(R) {
  const { c, g } = shCanvas(), ws = inR(R.a, R.cut), st = pStats(R.a, R.cut);
  const prev = R.prevA != null ? pStats(R.prevA, R.prevB) : null;
  let y = shHead(g, R.per === 'year' ? 'Rok' : R.per === 'month' ? 'Miesiąc' : 'Tydzień');
  y = shTitle(g, R.label.charAt(0).toUpperCase() + R.label.slice(1), y + 40, 84);
  if (prev && prev.n) {
    const dn = st.n - prev.n;
    g.fillStyle = SH.l2; g.font = `500 32px ${SH_F}`;
    g.fillText(`${dn > 0 ? '+' : dn < 0 ? '−' : ''}${Math.abs(dn) || 'tyle samo'}${dn ? ` ${plural(Math.abs(dn), 'trening', 'treningi', 'treningów')}` : ''} vs ${R.prevLabel}`, SH.pad, y + 56);
  }
  y = shTiles(g, y + 96, [
    ['Treningi', fmt(st.n, 0)],
    ['Objętość', st.vol >= 1000 ? `${fmt(st.vol / 1000, st.vol < 10000 ? 1 : 0)} t` : `${fmt(st.vol, 0)} kg`],
    st.km >= 1 ? ['Dystans biegu', `${fmt(st.km, 1)} km`] : ['Dni z treningiem', fmt(st.days.size, 0)],
    ['Rekordy', fmt(st.prs, 0), st.prs ? SH.gold : null],
  ]);
  // Najczęstsze ćwiczenia okresu (serie robocze)
  const m = new Map();
  for (const w of ws) for (const it of w.items) { const t = itemType(it), n = it.sets.filter((s) => !s.warm && setValid(s, t)).length; if (n) m.set(it.exId, (m.get(it.exId) || 0) + n); }
  const rows = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => [exById(id).name, `${n} ${plural(n, 'seria', 'serie', 'serii')}`, false]);
  if (rows.length) shRows(g, y + 40, 'Najczęstsze ćwiczenia', rows, '');
  return c;
}

Object.assign(ACTIONS, {
  shareWorkout(d) {
    const w = S.workouts.find((x) => x.id === d.id);
    if (!w) return;
    shSend(workoutCard(w), `silka-trening-${isoOf(w.start)}`);
  },
  sharePeriod() {
    const R = pRange();
    if (!inR(R.a, R.cut).length) { toast('Brak treningów w tym okresie'); return; }
    shSend(periodCard(R), `silka-${R.per}-${isoOf(R.a)}`);
  },
});
