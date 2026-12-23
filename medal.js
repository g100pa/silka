// Siłka 3.0.0 — kamień milowy jako talerz z logo; materiał = rzadkość (0 brąz, 1 srebro, 2 złoto, 3 platyna, 4 diament, 5 komplet grupy).
// Rysowany raz na materiał i rozmiar, napis jest osobno w HTML (ostry w każdym rozmiarze).
// Znacznik wgrania: 3.0.0-17 (sprawdza go sw.js).
'use strict';
const MEDAL = [ // c = [cień, metal, światło] tarczy; e = to samo dla obrzeża
  { c: ['#4a2816', '#94603f', '#e2ab84'], e: ['#331a0e', '#a86c47', '#f3c6a4'] },
  { c: ['#4d5157', '#868c94', '#d3d8de'], e: ['#3a3e44', '#a0a6ae', '#f6f8fa'] },
  { c: ['#6a4d17', '#b8923f', '#f1d999'], e: ['#4c360d', '#cba551', '#fff0c4'] },
  { c: ['#2f4378', '#6f8fd0', '#d8c9f7'], e: ['#22315c', '#8fb0ea', '#eef3ff'] }, // niebieski metal — nie do pomylenia ze srebrem (wybór Grega)
  { e: ['#56627a', '#c3ccd8', '#ffffff'], gem: 1 }, // diament: ten sam talerz, wycięty z kamienia
  { c: ['#050506', '#131416', '#3a3d42'], e: ['#050506', '#1a1c1f', '#5a5e64'], lime: 1 },
];
const medalCache = new Map();
function medalURL(tier, px) {
  const key = tier + '/' + px; if (medalCache.has(key)) return medalCache.get(key);
  const M = MEDAL[tier], v = document.createElement('canvas'), T = Math.PI * 2; v.width = v.height = px;
  const c = v.getContext('2d'), k = px / 620; c.translate(px / 2, px / 2); c.scale(k, k);
  let seed = 11 + tier; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const disc = (r) => { c.beginPath(); c.arc(0, 0, r, 0, T); };
  const sheen = ([d, m, h], rot) => { const g = c.createConicGradient(rot, 0, 0); [[0, m], [.07, h], [.16, m], [.3, d], [.42, m], [.55, h], [.64, m], [.8, d], [.92, m], [1, m]].forEach(([p, q]) => g.addColorStop(p, q)); return g; };
  const slots = (w, dy, style) => { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * T / 3; c.save(); c.translate(0, dy); c.beginPath(); c.arc(0, 0, 226, a - .44, a + .44); c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = style; c.stroke(); c.restore(); } };
  if (M.gem) brilliant(c, px > 160);
  else {
  disc(306); c.fillStyle = sheen(M.e, -.6); c.fill();
  disc(289); c.fillStyle = sheen([M.e[2], M.e[1], M.e[0]], 2.4); c.fill();
  disc(281); c.fillStyle = sheen(M.c, -.9); c.fill();
  if (px > 160) { c.save(); disc(281); c.clip(); for (let r = 8; r < 281; r += 2.2) { disc(r); c.strokeStyle = rnd() > .5 ? `rgba(255,255,255,${(rnd() * .08).toFixed(3)})` : `rgba(0,0,0,${(rnd() * .14).toFixed(3)})`; c.lineWidth = 1.2; c.stroke(); } c.restore(); }
  }
  if (M.lime && px <= 160) { disc(296); c.lineWidth = 16; c.strokeStyle = '#B5F23D'; c.stroke(); }
  slots(46, 2.5, M.lime ? '#B5F23D' : M.e[2]); slots(43, -2, M.e[0]);
  c.globalCompositeOperation = 'destination-out'; slots(38, 0, '#000'); c.globalCompositeOperation = 'source-over';
  disc(171); c.lineWidth = 5; c.strokeStyle = M.e[0]; c.stroke(); disc(174.5); c.lineWidth = M.lime ? 4 : 2.5; c.strokeStyle = M.lime ? '#B5F23D' : M.e[2]; c.stroke();
  // blob, nie data: — gablota wstawia ten sam obraz dziesiątki razy; adresów jest najwyżej 12, więc ich nie zwalniam
  const b = atob(v.toDataURL('image/png').split(',')[1]), u = URL.createObjectURL(new Blob([Uint8Array.from(b, (x) => x.charCodeAt(0))], { type: 'image/png' }));
  medalCache.set(key, u); return u;
}
/// Diament: brylant okrągły widziany z góry. Dwie warstwy, jak w prawdziwym kamieniu bez skaz: odbicia spodu (drobne
/// trójkąty i osiem strzał), przejrzyste ścianki korony. Symetria ośmiokrotna.
function brilliant(c, fine) {
  const T = Math.PI * 2, R = 292;
  const P = (r, a) => [Math.cos(a * T / 16 - Math.PI / 2) * r, Math.sin(a * T / 16 - Math.PI / 2) * r]; // a w szesnastych obrotu
  const poly = (p) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); };
  const fill = (p, s) => { poly(p); c.fillStyle = s; c.fill(); };
  const h = (n) => { const v = Math.sin((n + 1) * 91.17) * 43758.5453; return v - Math.floor(v); };
  const disc = (r, s) => { c.beginPath(); c.arc(0, 0, r, 0, T); c.fillStyle = s; c.fill(); };
  const conic = (rot, st) => { const g = c.createConicGradient(rot, 0, 0); st.forEach(([p, q]) => g.addColorStop(p, q)); return g; };
  disc(307, conic(-.6, [[0, '#c3ccd8'], [.1, '#ffffff'], [.28, '#69748a'], [.5, '#eef3fa'], [.72, '#6e7a90'], [.88, '#ffffff'], [1, '#c3ccd8']]));
  disc(R + 4, '#0d1322');
  const base = c.createRadialGradient(-40, -60, 30, 0, 0, R); base.addColorStop(0, '#f4f9ff'); base.addColorStop(.6, '#b7c8e6'); base.addColorStop(1, '#7f93b8'); disc(R, base);
  c.save(); c.beginPath(); c.arc(0, 0, R, 0, T); c.clip();
  // 1. spód: pierścienie drobnych trójkątów, ciemne i jasne na przemian
  const rings = [0, 62, 112, 160, 214, 258, R + 6], INK = ['#0e1730', '#24365c', '#4a6292', '#8ea6cf', '#c9dbf6', '#eaf3ff', '#ffffff'];
  const FIRE = ['#8fe3ff', '#ffb3df', '#ffe08a', '#bba6ff', '#ffc39a']; // rozszczepione światło: tylko na nielicznych ściankach
  let n = 0;
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < 32; i++) {
    const o = j % 2 ? .25 : 0, a = i * .5 + o, key = j * 40 + (i % 4);   // co 4 = powtórka co 45°
    const pick = (v) => INK[Math.min(6, Math.floor(v * 7))];
    const f = j > 2 && h(i * 5 + j * 71) > .86;
    fill([P(rings[j], a), P(rings[j + 1], a - .25), P(rings[j + 1], a + .25)], f ? FIRE[(i + j) % 5] : pick(h(key) * .8 + (i % 2) * .2));
    fill([P(rings[j], a), P(rings[j + 1], a + .25), P(rings[j], a + .5)], pick(1 - h(key + 7) * .75));
  }
  // osiem strzał
  for (let k = 0; k < 8; k++) { const a = k * 2 + 1; fill([P(34, a - 1), P(196, a - .42), P(238, a), P(196, a + .42), P(34, a + 1)], k % 2 ? 'rgba(10,18,40,.5)' : 'rgba(10,18,40,.34)'); }
  disc(30, '#dce9fd');
  // 2. korona: przejrzyste ścianki z własnym światłem
  const facet = (p) => { n++; const a = p[0], b = p[Math.floor(p.length / 2)], g = c.createLinearGradient(a[0], a[1], b[0], b[1]), lit = .5 + .5 * Math.cos(Math.atan2(b[1], b[0]) * 2 + 2.3 + (n % 3));
    g.addColorStop(0, `rgba(255,255,255,${(.08 + .62 * lit).toFixed(2)})`); g.addColorStop(1, `rgba(${lit > .5 ? '214,230,255' : '14,24,52'},${(.1 + .36 * Math.abs(lit - .5)).toFixed(2)})`);
    fill(p, g); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = fine ? 1.3 : 5; c.stroke(); };
  for (let k = 0; k < 8; k++) {
    const i = k * 2, t0 = P(170, i), t1 = P(170, i + 2), s = P(228, i + 1), sp = P(228, i - 1), g0 = P(R, i), m = P(R, i + 1), g1 = P(R, i + 2);
    facet([t0, sp, g0, s]); facet([t0, s, t1]); facet([s, g0, m]); facet([s, m, g1]);
  }
  c.beginPath(); c.arc(0, 0, 171, 0, T); const tg = c.createLinearGradient(-150, -160, 150, 160); tg.addColorStop(0, 'rgba(255,255,255,.55)'); tg.addColorStop(.46, 'rgba(255,255,255,.06)'); tg.addColorStop(.5, 'rgba(255,255,255,.42)'); tg.addColorStop(1, 'rgba(255,255,255,.04)');
  c.fillStyle = tg; c.fill();
  c.restore();
  // spokojne pole pod liczbą
  const calm = c.createRadialGradient(0, 0, 20, 0, 0, 160); calm.addColorStop(0, 'rgba(246,250,255,.96)'); calm.addColorStop(.6, 'rgba(240,247,255,.8)'); calm.addColorStop(1, 'rgba(240,247,255,0)'); disc(160, calm);
  if (fine) for (const [x, y, r] of [[-190, -212, 84], [232, 176, 48], [-96, 262, 26]]) { const gl = c.createRadialGradient(x, y, 0, x, y, r); gl.addColorStop(0, '#fff'); gl.addColorStop(.18, 'rgba(255,255,255,.7)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    fill([[x, y - r], [x + r * .09, y - r * .09], [x + r, y], [x + r * .09, y + r * .09], [x, y + r], [x - r * .09, y + r * .09], [x - r, y], [x - r * .09, y - r * .09]], gl); c.beginPath(); c.arc(x, y, r * .14, 0, T); c.fillStyle = '#fff'; c.fill(); }
}
/// Talerz z wartością w środku („1500 t” → liczba i pod nią jednostka). Bez wartości = sam materiał, do wierszy.
function medalHTML(tier, size, val = '') {
  const [n, u] = String(val).split(/[\s ](?=\D)/), len = n.length;
  return `<span class="medal md${tier}" style="--z:${size}px"><img src="${medalURL(tier, size > 60 ? 480 : 150)}" alt="" draggable="false">${val ? `<b class="l${Math.min(5, Math.max(2, len))}">${esc(n)}${u ? `<small>${esc(u)}</small>` : ''}</b>` : ''}</span>`;
}
