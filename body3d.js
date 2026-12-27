// Siłka — sylwetka 3D (WebGL 2, bez bibliotek).
// 2.8.0: własna rzeźba (każdy mięsień osobną bryłą) z podstawą BodyParts3D (© The Database Center for Life Science, CC BY 4.0),
// ta sama co w natywnej Siłce: `tools/sculpt_body.swift` → `tools/pack_figure.py` → `figure.bin`. Światło jak w natywnej
// (BodyRenderer.swift): trzy lampy studyjne, prawdziwy cień, satynowy metal, odbicie w podłodze, taśmy miarki z podziałką.
// Palec: obrót tylko w poziomie (pionowy ruch przewija stronę, po przybliżeniu przesuwa sylwetkę) · dwa palce:
// przybliżanie i przesuwanie · dotknięcie: podświetlenie + wiersz pod sylwetką → ćwiczenia i rekordy partii.
// Bez głowy (wzór od Grega). Brak WebGL 2 albo pliku → płaska mapa (bodyMap w body.js).
// Znacznik wgrania: 3.0.0-37 (sprawdza go sw.js).
'use strict';

const Body3D = (() => {
  // Kolejność = numery partii w figure.bin (1..15). 0 = mięsień bez partii, 16 = ścięgno, 17 = skóra.
  const GROUPS = ['Klatka', 'Przód barków', 'Bok i tył barków', 'Biceps', 'Triceps', 'Przedramiona', 'Brzuch',
    'Najszersze', 'Kaptury i środek pleców', 'Dolne plecy', 'Pośladki', 'Przód uda', 'Tył uda', 'Łydki', 'Przywodziciele'];
  const NG = 18, CUT = 1440, FLOOR = -78, BH = CUT - FLOOR; // mm: cięcie szyi, podłoga, wysokość
  // Kolor zmęczonej partii (liniowy) i siła zabarwienia; „gotowe” = czysty Tytan (wybór Grega 2026-12-10).
  const TINT = { red: [0.30, 0.016, 0.014, 0.94], orange: [0.38, 0.092, 0.008, 0.92], green: [0, 0, 0, 0] };
  const FOV = 20 * Math.PI / 180, ZOOM_MAX = 1.75, TURN = Math.PI / 300;
  let plain = false; // kobiecej nie udało się pobrać (brak zasięgu): do następnego otwarcia zostaje męska
  const wanted = () => (S.sex === 'F' && !plain ? 'figure-f.bin' : 'figure.bin'); // BUILD 35: model według płci z Profilu, jak w GSiłce

  // ---------- Macierze 4×4 (kolumnowo, jak w WebGL) ----------
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  };
  const V3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };

  // ---------- Shadery ----------
  const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
  // Pozycja (uint16 → mm) i normalna (ośmiościan, 2 liczby) — wspólne dla ciała i cienia.
  const MESH = `layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in vec4 aG;
uniform vec3 uLo; uniform float uSc;
vec3 pos() { return uLo + aP * uSc; }
vec3 nor() { vec3 m = vec3(aN, 1.0 - abs(aN.x) - abs(aN.y)); if (m.z < 0.0) m.xy = (1.0 - abs(m.yx)) * vec2(m.x >= 0.0 ? 1.0 : -1.0, m.y >= 0.0 ? 1.0 : -1.0); return normalize(m); }
`;
  const LIGHT = `uniform mat4 uView, uLight; uniform vec3 uKey; uniform highp sampler2D uShD; // zwykły odczyt głębi: wbudowane porównanie w Safari na iPhonie dawało błędny cień
// miękki cień jak od dużej lampy: przy przeszkodzie ostry, dalej coraz szerszy (to samo w BodyRenderer.swift)
float shade(vec3 p, float bias) {
  vec4 l = uLight * vec4(p, 1.0); vec3 q = vec3(l.xy * 0.5 + 0.5, l.z - bias);
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, v = 0.0, b = 0.0, n = 0.0;
  for (int k = 0; k < 12; k++) { float r = sqrt((float(k) + 0.5) / 12.0) * 0.030, t = a + float(k) * 2.399963, d = textureLod(uShD, q.xy + r * vec2(cos(t), sin(t)), 0.0).r; if (d < q.z - r * 0.55) { b += q.z - d; n += 1.0; } }
  if (n < 0.5) return 1.0;
  float R = clamp(b / n * 0.42, 0.0060, 0.034);
  for (int k = 0; k < 32; k++) { float r = sqrt((float(k) + 0.5) / 32.0) * R, t = a + float(k) * 2.399963; v += step(q.z - r * 0.55, textureLod(uShD, q.xy + r * vec2(cos(t), sin(t)), 0.0).r); }
  return v / 32.0;
}
vec3 tone(vec3 x) { x *= 0.92; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
`;
  const SVS = HEAD + MESH + `uniform mat4 uLight; void main() { vec4 q = uLight * vec4(pos(), 1.0); gl_Position = vec4(q.xy, q.z * 2.0 - 1.0, 1.0); }`;
  const SFS = HEAD + `void main() {}`;
  const VS = HEAD + MESH + `layout(location=3) in float aD; layout(location=4) in float aCu; layout(location=5) in vec3 aSG; layout(location=6) in vec3 aSD; uniform mat4 uMVP; uniform vec4 uCol[${NG}]; uniform float uSel;
centroid out vec3 vP; centroid out vec3 vN; centroid out float vAO; centroid out vec4 vC; out float vS; out float vD; centroid out float vCu; out float vSo;
void main() {
  vP = pos(); vN = nor(); vD = aD; vAO = aG.y / 255.0; float e = aG.z / 255.0; int k = int(aG.x + 0.5);
  // dwie świecące partie: na granicy po połowie, w środku tylko własny kolor; obok szarej kolor gaśnie na granicy (kolor już pomnożony przez krycie)
  vec4 A = uCol[k], B = uCol[int(aG.w + 0.5)]; float both = min(A.a, B.a) / max(max(A.a, B.a), 0.001);
  vC = vec4(A.rgb * A.a, A.a) * mix(e, 0.5 + 0.5 * e, both) + vec4(B.rgb * B.a, B.a) * (0.5 - 0.5 * e) * both;
  float w = 1.0; for (int j = 0; j < 3; j++) { int q = int(aSG[j] + 0.5); if (q > 17) break; float a = min(A.a, uCol[q].a) / max(max(A.a, uCol[q].a), 0.001); w *= mix(smoothstep(0.0, 0.153, aSD[j]), 1.0, a); } vSo = w; vCu = aCu;
  // ciemniej ku granicy, ale dwie partie tej samej barwy łączą się bez ciemnej linii: liczy się tylko odległość od granicy z inną barwą
  float t = 1.0; bool any = false; vec3 a0 = A.rgb / max(length(A.rgb), 1e-4);
  for (int j = 0; j < 3; j++) { int q = int(aSG[j] + 0.5); if (q > 17) break; any = true; vec4 Q = uCol[q]; float s = min(A.a, Q.a) / max(max(A.a, Q.a), 0.001) * smoothstep(0.985, 0.998, dot(a0, Q.rgb / max(length(Q.rgb), 1e-4))); t = min(t, mix(aSD[j], 1.0, s)); }
  if (any) vD = max(aD, t);
  vS = (k > 0 && k < 16 && abs(aG.x - uSel) < 0.5) ? e : 0.0;
  gl_Position = uMVP * vec4(vP, 1.0);
}`;
  const FS = HEAD + LIGHT + `centroid in vec3 vP; centroid in vec3 vN; centroid in float vAO; centroid in vec4 vC; in float vS; in float vD; centroid in float vCu; in float vSo; out vec4 o; // centroid: bez jasnych kropek na obrysie
uniform float uSelA, uRefl, uFade;
vec3 spec(vec3 n, vec3 v, vec3 l, float r, vec3 f0) { // połysk satynowego metalu (GGX)
  vec3 h = normalize(v + l); float nl = clamp(dot(n, l), 0.0, 1.0), nv = max(dot(n, v), 0.05), nh = clamp(dot(n, h), 0.0, 1.0), vh = clamp(dot(v, h), 0.0, 1.0), a = r * r, a2 = a * a;
  float d = nh * nh * (a2 - 1.0) + 1.0, k = (r + 1.0) * (r + 1.0) / 8.0;
  return (f0 + (1.0 - f0) * pow(1.0 - vh, 5.0)) * (a2 / (3.14159 * d * d)) * nl / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
}
void main() {
  if (vP.z > ${CUT}.0) discard;
  float fade = 1.0;
  if (uRefl > 0.5) { fade = 1.0 - smoothstep(0.0, 150.0, vP.z - (${FLOOR}.0)); if (fade <= 0.001) discard; fade *= fade * 0.20; }
  vec3 n = normalize(vN), nv = normalize((uView * vec4(n, 0.0)).xyz), V = normalize(-(uView * vec4(vP, 1.0)).xyz);
  if (dot(nv, V) < 0.0) nv = normalize(nv - 2.0 * dot(nv, V) * V);
  float NV = clamp(dot(nv, V), 0.0, 1.0), ao = sqrt(0.17 + 0.83 * vAO * vAO); // najgłębsze miejsca miękkie, nie czarne; jak w GSiłce
  vec3 kv = normalize((uView * vec4(uKey, 0.0)).xyz);
  float sd = mix(1.0, shade(vP + n * 5.0, 0.0030), smoothstep(0.0, 0.45, dot(nv, kv))); // tam, gdzie powierzchnia i tak odwraca się od lampy, cień gaśnie: jego brzeg nie tnie pleców twardą linią
  // wariant 4 „cień + rzeźba + kolor” (Greg, 2026-12-25): matowa skóra; kolor ciemnieje ku krawędzi partii, na zagięciach i w bruzdach, a obok szarej partii wsiąka w skórę
  float sel = vS * uSelA; vec4 tn = mix(vC * vSo, vec4(0.207, 0.395, 0.011, 0.94), sel); // stuknięta partia: ta sama limonka i rzeźba co podświetlona
  { float m = max(max(tn.r, max(tn.g, tn.b)), 0.001), og = step(tn.g, tn.r) * smoothstep(0.10, 0.20, tn.g / m); tn.rgb = mix(tn.rgb * mix(vec3(1.0), tn.rgb / m, 0.45 - 0.27 * og) * (0.80 + 0.06 * og), mix(tn.rgb, vec3(m), 0.012) * 1.06, smoothstep(0.0, 0.9, vD)); } // lekki gradient w partii, jak grade() w BodyRenderer.swift
  vec3 base = vec3(0.066, 0.068, 0.073) * (1.0 - tn.a) + tn.rgb * (1.0 - uFade * (1.0 - smoothstep(0.0, 0.8, vD))) * mix(0.38, 1.0, pow(NV, 1.3)) * mix(0.64, 1.0, ao * ao);
  float cu = clamp(vCu, -1.0, 1.0); base *= pow(cu > 0.0 ? 1.0 + 0.80 * cu : 0.42 + 0.58 * exp(1.81 * cu), 1.0 + 1.2 * tn.a); // grzbiety mięśni jaśniejsze, bruzdy ciemniejsze; w kolorze mocniej, bo jasna limonka gubiła rzeźbę
  float cav = ao * ao * ao, kd = pow(clamp((dot(nv, kv) + 0.14) / 1.14, 0.0, 1.0), 1.55) * mix(mix(0.46, 0.56, tn.a), 1.0, sd); // światło zawija się za krawędź
  vec3 fillD = normalize(vec3(0.92, 0.10, 0.38)), topD = normalize(vec3(0.0, 0.95, 0.30));
  vec3 L = vec3(1.0, 0.975, 0.94) * mix(6.4, 2.4, tn.a) * kd * mix(0.34, 1.0, ao * ao);
  float term = smoothstep(0.0, 0.25, kd) * (1.0 - smoothstep(0.25, 0.75, kd)); L += term * tn.a * 0.30 * (tn.rgb / max(max(tn.r, max(tn.g, tn.b)), 0.001)); // na granicy cienia kolor głębszy, jak w żywej tkance
  L += vec3(0.74, 0.80, 0.92) * 0.27 * clamp(dot(nv, fillD) * 0.6 + 0.4, 0.0, 1.0) * mix(0.35, 1.0, cav);   // w głębokim cieniu zostaje trochę światła, więc fałd nie jest czarną plamą
  L += vec3(0.86, 0.90, 1.0) * 0.17 * (nv.y * 0.3 + 0.7) * mix(0.5, 1.0, cav);
  L += vec3(0.86, 0.91, 1.0) * 0.60 * clamp(dot(nv, normalize(vec3(0.55, -0.62, 0.45))), 0.0, 1.0) * mix(0.35, 1.0, ao * ao);   // blenda z dołu po prawej: spód pośladków i pach nie jest czarną plamą
  vec3 c = base * L, f0 = mix(vec3(0.040), base, 0.20);
  c *= mix(vec3(1.0), mix(vec3(0.70, 0.90, 1.25), vec3(1.16, 1.0, 0.80), smoothstep(0.05, 0.75, clamp(kd * sd, 0.0, 1.0))), tn.a * 0.85 * step(tn.r, tn.g)); // limonka: w świetle cieplejsza, w cieniu głębsza
  c += spec(nv, V, kv, 0.40, f0) * vec3(1.0, 0.98, 0.95) * mix(vec3(1.0), tn.rgb / max(max(tn.r, max(tn.g, tn.b)), 0.001) * 0.7 + 0.24, tn.a) * 2.2 * mix(0.06, 1.0, sd) * cav * smoothstep(-0.55, -0.05, cu);
  c += spec(nv, V, topD, 0.66, f0) * vec3(0.92, 0.95, 1.0) * 0.4 * cav;
  c += spec(nv, V, fillD, 0.62, f0) * vec3(0.82, 0.89, 1.0) * mix(0.26, 0.16, tn.a) * cav;
  float rim = pow(1.0 - NV, 3.0), rl = clamp(dot(nv, normalize(vec3(-0.70, 0.25, -0.67))) + 0.35, 0.0, 1.0), rr = clamp(dot(nv, normalize(vec3(0.80, 0.25, -0.55))) + 0.35, 0.0, 1.0);
  vec3 hue = mix(vec3(1.0), tn.rgb / max(max(tn.r, max(tn.g, tn.b)), 0.001), tn.a * 0.86); // na świecącej partii kontra ma jej odcień; biała robiła szare smugi
  c += rim * cav * cav * hue * (vec3(0.90, 0.95, 1.0) * 0.55 * rl + vec3(0.62, 0.80, 1.0) * 1.25 * rr) * mix(1.0, 0.8, tn.a);
  c += vec3(0.20, 0.42, 0.02) * sel * (0.05 + 0.45 * pow(1.0 - NV, 2.0));
  c = tone(c); c = mix(c, c * smoothstep(0.0, 1.0, (${CUT}.0 - vP.z) / 34.0 + 0.10), 0.85); // szyja gaśnie, zamiast kończyć się cięciem
  o = vec4(srgb(c) * fade, fade);
}`;
  // Podłoga: plama światła, na której leży prawdziwy cień sylwetki.
  const GVS = HEAD + `layout(location=0) in vec2 aQ; uniform mat4 uMVP; out vec2 vQ; out vec3 vP;
void main() { vQ = aQ; vP = vec3(aQ * 430.0, ${FLOOR}.0); gl_Position = uMVP * vec4(vP, 1.0); }`;
  const GFS = HEAD + LIGHT + `in vec2 vQ; in vec3 vP; out vec4 o;
void main() { float pool = pow(1.0 - smoothstep(0.0, 1.0, length(vQ)), 1.7), a = 0.45 * pool; vec3 c = vec3(0.52, 0.56, 0.62) * 0.444 * mix(0.18, 1.0, shade(vP, 0.002)); o = vec4(srgb(c) * a, a); }`;
  // Dotyk: numer partii bez rozmycia między wierzchołkami (flat).
  const PVS = HEAD + MESH + `uniform mat4 uMVP; flat out float vG; out float vZ;
void main() { vec3 p = pos(); vZ = p.z; vG = (aG.x > 0.5 && aG.x < 15.5) ? aG.x : 0.0; gl_Position = uMVP * vec4(p, 1.0); }`;
  const PFS = HEAD + `flat in float vG; in float vZ; out vec4 o; void main() { if (vZ > ${CUT}.0) discard; o = vec4(vG / 15.0, 0.0, 0.0, 1.0); }`;
  // Taśma miarki: owija się od przodu do tyłu (uProg), kreska co 1 cm, dłuższa co 5 cm.
  const TVS = HEAD + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; uniform mat4 uMVP; out vec3 vP; out vec3 vN; out float vD; out float vE; out float vF;
void main() { vP = aP.xyz; vD = aP.w; vN = vec3(aN.xy, 0.0); vE = aN.z; vF = aN.w; gl_Position = uMVP * vec4(vP, 1.0); }`;
  const TFS = HEAD + LIGHT + `in vec3 vP; in vec3 vN; in float vD; in float vE; in float vF; out vec4 o; uniform float uProg; uniform vec3 uC;
void main() {
  float w = fwidth(vD) * 0.7;
  if (min(vF, 1.0 - vF) * 2.0 > uProg) discard;
  vec3 nv = normalize((uView * vec4(vN, 0.0)).xyz), V = normalize(-(uView * vec4(vP, 1.0)).xyz), kv = normalize((uView * vec4(uKey, 0.0)).xyz);
  if (dot(nv, V) < 0.0) discard;
  float sd = shade(vP + vN * 4.0, 0.002), m = mod(vD, 10.0), big = mod(vD, 50.0);
  float t = 1.0 - smoothstep(0.7, 0.7 + w, min(m, 10.0 - m)), T = 1.0 - smoothstep(1.0, 1.0 + w, min(big, 50.0 - big));
  float ink = max(t * step(0.25, vE), T * step(-0.35, vE)) * clamp(1.6 - w * 0.55, 0.0, 1.0);
  vec3 b = mix(uC, vec3(0.02, 0.03, 0.01), ink * 0.85);
  vec3 c = b * (0.38 + 1.35 * clamp(dot(nv, kv), 0.0, 1.0) * mix(0.3, 1.0, sd)) + 0.10 * pow(1.0 - clamp(dot(nv, V), 0.0, 1.0), 3.0);
  o = vec4(srgb(tone(c * mix(0.62, 1.0, smoothstep(1.0, 0.8, abs(vE))))), 1.0);
}`;
  // Miejsca pomiarów (mm w modelu): klucz, wysokość, zakres x (strona ciała). x > 0 = lewa strona ciała (prawa na ekranie).
  const TAPES = [
    ['shoulders', 1270, -300, 300, 9], ['chest', 1180, -172, 172, 9], ['waist', 985, -150, 150, 9], ['hips', 815, -170, 170, 9],
    ['armL', 1100, 158, 320, 7], ['armR', 1100, -320, -158, 7], ['foreL', 955, 165, 320, 7], ['foreR', 955, -320, -165, 7],
    ['thighL', 600, 2, 200, 7], ['thighR', 600, -200, -2, 7], ['calfL', 245, 2, 200, 7], ['calfR', 245, -200, -2, 7],
  ];
  // Miarka naciąga się jak prawdziwa: otoczka wypukła przekroju (nie wpada w bruzdy), równe odstępy, lekkie wygładzenie.
  function buildTapes(P, lo, sc, fem) {
    const pts = TAPES.map(() => []), N = 144, data = [], list = {};
    for (let v = 0; v < P.length; v += 4) {
      const z = lo[2] + P[v + 2] * sc;
      for (let i = 0; i < TAPES.length; i++) {
        const t = TAPES[i];
        if (Math.abs(z - t[1]) >= t[4]) continue;
        const x = lo[0] + P[v] * sc, q = fem && t[0].startsWith('arm') ? x + (x < 0 ? -15 : 15) : x; // kobieca ręka jest bliżej tułowia
        if (q >= t[2] && q <= t[3]) pts[i].push([x, lo[1] + P[v + 1] * sc]);
      }
    }
    const half = (q) => {
      const h = [];
      for (const x of q) {
        while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (x[1] - a[1]) - (b[1] - a[1]) * (x[0] - a[0]) > 0) break; h.pop(); }
        h.push(x);
      }
      h.pop(); return h;
    };
    TAPES.forEach(([k, z, , , hh], i) => {
      const q = pts[i].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      if (q.length < 7) return;
      const hull = half(q).concat(half(q.slice().reverse())), n = hull.length, cum = [0];
      for (let j = 0; j < n; j++) { const a = hull[j], b = hull[(j + 1) % n]; cum.push(cum[j] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      let r = [];
      for (let j = 0, e = 0; j < N; j++) {
        const s = cum[n] * j / N; while (cum[e + 1] < s) e++;
        const a = hull[e], b = hull[(e + 1) % n], f = (s - cum[e]) / ((cum[e + 1] - cum[e]) || 1);
        r.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
      for (let g = 0; g < 4; g++) r = r.map((c, j) => { const a = r[(j + N - 1) % N], b = r[(j + 1) % N]; return [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4]; });
      let f0 = 0, sd = r[0];
      r.forEach((c, j) => { if (c[1] < r[f0][1]) f0 = j; if (k.endsWith('L') ? c[0] > sd[0] : c[0] < sd[0]) sd = c; });
      const start = data.length / 8; let d = 0;
      for (let j = 0; j <= N; j++) {
        const m = (f0 + j) % N, a = r[(m + N - 1) % N], b = r[(m + 1) % N], c = r[m], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
        for (const e of [-1, 1]) data.push(c[0] + nx * 1.6, c[1] + ny * 1.6, z + e * hh, d, nx, ny, e, j / N);
        d += Math.hypot(b[0] - c[0], b[1] - c[1]);
      }
      list[k] = { start, n: (N + 1) * 2, front: [r[f0][0], r[f0][1], z], side: [sd[0], sd[1], z] };
    });
    return { data: new Float32Array(data), list };
  }

  // ---------- Stan ----------
  let canvas = null, gl = null, prog = null, pprog = null, tprog = null, gprog = null, sprog = null, gvao = null, shTex = null, shFb = null, U = {}, PU = {}, TU = {}, GU = {}, SU = {}, state = null;
  let regenRs = {}, mode = 'regen', tapeProg = 1, tapeT = 0, tagsEl = null, tagList = [], lastMvp = null, infoDef = '';
  let model = null, loading = null, failed = false, slotEl = null, infoEl = null, tipEl = null, msgEl = null, lastRs = {};
  let yaw = 0, pitch = 0, zoom = 1, panX = 0, panY = 0, sel = -1, pulse = 1, introDone = false;
  const cols = new Float32Array(NG * 4);

  const SHN = 2048;
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(vs, fs, uniforms, store) {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    for (const u of uniforms) store[u] = gl.getUniformLocation(p, u);
    return p;
  }
  // iPhone potrafi zabrać kontekst grafiki (mało pamięci, dłuższy pobyt w tle). Stare płótno jest wtedy do wyrzucenia:
  // zapominam je razem z modelem, a mount() robi nowe — od razu albo po powrocie do aplikacji.
  let wasLost = false;
  function drop() {
    for (const t of [raf, tapeT, colT]) if (t) cancelAnimationFrame(t);
    raf = tapeT = 0; colT = tween = gest = null; vel = 0; ptrs.clear();
    canvas.remove();
    state = null; model = loading = fbo = canvas = null; wasLost = true; sel = -1;
    const again = () => { if (slotEl && slotEl.isConnected) api.mount(slotEl, regenRs, null, { mode, tags: tagList }); };
    if (document.visibilityState === 'hidden') document.addEventListener('visibilitychange', again, { once: true }); else again();
  }
  function init() {
    if (state !== null) return state;
    state = false;
    try {
      canvas = document.createElement('canvas');
      canvas.className = 'b3-canvas';
      const opt = { antialias: true, alpha: true };
      gl = canvas.getContext('webgl2', opt);
      if (!gl || typeof DecompressionStream === 'undefined') return false;
      const SH = ['uView', 'uLight', 'uKey', 'uShD'];
      prog = program(VS, FS, ['uMVP', 'uLo', 'uSc', 'uCol', 'uSel', 'uSelA', 'uRefl', 'uFade', ...SH], U);
      pprog = program(PVS, PFS, ['uMVP', 'uLo', 'uSc'], PU);
      tprog = program(TVS, TFS, ['uMVP', 'uProg', 'uC', ...SH], TU);
      gprog = program(GVS, GFS, ['uMVP', ...SH], GU);
      sprog = program(SVS, SFS, ['uLight', 'uLo', 'uSc'], SU);
      gvao = gl.createVertexArray(); gl.bindVertexArray(gvao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
      shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHN, SHN);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      // ta sama mapa cienia czytana jako zwykła głębia (szukanie przeszkody)
      shFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.enable(gl.DEPTH_TEST);
      bindEvents();
      const own = canvas;
      own.addEventListener('webglcontextlost', () => { if (own === canvas && state) drop(); });
      state = true;
    } catch (err) {
      console.warn('Siłka 3D:', err);
      state = false;
    }
    return state;
  }

  // ---------- Model z pliku figure.bin ----------
  // SLW2 (po rozpakowaniu gzip, zapis: tools/pack_figure.py): 'SLW1', nV, nT (uint32), lo[3], skala (float32); potem różnice
  // w zygzaku, bajty osobno: pozycja x, y, z (16 bitów), normalna (ośmiościan, 2 × 12 bitów), partia, światło (AO),
  // pewność partii, krzywizna, pasy przy granicach (po 8), trójkąty: ile wierzchołków wstecz od najnowszego (0 = nowy, 24 bity).
  function parse(buf, fem) {
    const dv = new DataView(buf), B = new Uint8Array(buf);
    if (String.fromCharCode(B[0], B[1], B[2], B[3]) !== 'SLW2') throw new Error('zły plik');
    const nV = dv.getUint32(4, true), nT = dv.getUint32(8, true), lo = [12, 16, 20].map((o) => dv.getFloat32(o, true)), sc = dv.getFloat32(24, true);
    let off = 28;
    const col = (out, st, at, bits, map) => {
      const m = (1 << bits) - 1, two = bits > 8, hi = off + nV; let p = 0;
      for (let i = 0; i < nV; i++) { const z = two ? B[off + i] | B[hi + i] << 8 : B[off + i]; p = (p + (z & 1 ? m - (z >> 1) : z >> 1)) & m; out[i * st + at] = map ? map(p) : p; }
      off += two ? nV * 2 : nV;
    };
    const P = new Uint16Array(nV * 4), N = new Int16Array(nV * 2), G = new Uint8Array(nV * 4), F = new Uint32Array(nT * 3), C = new Int8Array(nV), n12 = (p) => Math.max(-32767, (p << 4) + 8 - 32768);
    for (let c = 0; c < 3; c++) col(P, 4, c, 16);
    for (let c = 0; c < 2; c++) col(N, 2, c, 12, n12);
    for (let c = 0; c < 3; c++) col(G, 4, c, 8);
    col(C, 1, 0, 8); // krzywizna: −127 bruzda, +127 grzbiet
    // Pasy przy granicach partii, policzone na Macu (tools/figure_bands.swift, ta sama metoda co w GSiłce): partia za najbliższą
    // granicą, odległość od granicy (0 na linii, 255 od 40 mm), trzy najbliższe sąsiednie partie i droga do nich (255 od 40 mm).
    const D = new Uint8Array(nV), SG = new Uint8Array(nV * 4), SD = new Uint8Array(nV * 4);
    col(G, 4, 3, 8); col(D, 1, 0, 8);
    for (let c = 0; c < 3; c++) col(SG, 4, c, 8);
    for (let c = 0; c < 3; c++) col(SD, 4, c, 8);
    const n = nT * 3; let top = 0;
    for (let i = 0; i < n; i++) { const d = B[off + i] | B[off + n + i] << 8 | B[off + 2 * n + i] << 16; F[i] = d ? top - d : top++; }
    // Lżejsza siatka na czas ruchu (jak w GSiłce, tools/bake_body_light.swift): w kostce 2,4 mm zostaje jeden wierzchołek. Pary w jednym miejscu
    // (granice partii) stoją, więc nic się nie rozszczelnia; kierunek powierzchni w kluczu nie pozwala skleić dwóch stron palca.
    const T = 1 << 22, tab = new Int32Array(T).fill(-1), rep = new Int32Array(nV), mix = (a, b, c) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0;
    for (let i = 0; i < nV; i++) {
      const a = P[i * 4], b = P[i * 4 + 1], c = P[i * 4 + 2]; let h = mix(a, b, c); h = (h ^ h >>> 15) & T - 1; let j;
      while ((j = tab[h]) >= 0 && (P[j * 4] !== a || P[j * 4 + 1] !== b || P[j * 4 + 2] !== c)) h = h + 1 & T - 1;
      if (j < 0) tab[h] = i; else rep[i] = rep[j] = -1;
    }
    tab.fill(-1);
    const cell = 2.4 / sc, K = new Int32Array(nV * 2), sum = new Float64Array(nV * 4), best = new Float64Array(nV).fill(Infinity); // K = klucz kostki, sumy leżą pod pierwszym wierzchołkiem kostki
    const box = new Int32Array(nV);
    for (let i = 0; i < nV; i++) if (rep[i] >= 0) {
      const x = P[i * 4], y = P[i * 4 + 1], z = P[i * 4 + 2], e = N[i * 2], f = N[i * 2 + 1];
      const a = K[i * 2] = (x / cell | 0) << 16 | (y / cell | 0), b = K[i * 2 + 1] = (z / cell | 0) << 8 | G[i * 4] << 3 | (e > 0 ? 1 : 0) | (f > 0 ? 2 : 0) | (Math.abs(e) + Math.abs(f) < 32767 ? 4 : 0);
      let h = mix(a, b, 7); h = (h ^ h >>> 15) & T - 1; let j; while ((j = tab[h]) >= 0 && (K[j * 2] !== a || K[j * 2 + 1] !== b)) h = h + 1 & T - 1;
      if (j < 0) j = tab[h] = i; box[i] = j; sum[j * 4] += x; sum[j * 4 + 1] += y; sum[j * 4 + 2] += z; sum[j * 4 + 3]++;
    }
    const pick = new Int32Array(nV);
    for (let i = 0; i < nV; i++) if (rep[i] >= 0) {
      const j = box[i], w = sum[j * 4 + 3], q = (P[i * 4] - sum[j * 4] / w) ** 2 + (P[i * 4 + 1] - sum[j * 4 + 1] / w) ** 2 + (P[i * 4 + 2] - sum[j * 4 + 2] / w) ** 2; if (q < best[j]) { best[j] = q; pick[j] = i; }
    }
    for (let i = 0; i < nV; i++) rep[i] = rep[i] < 0 ? i : pick[box[i]];
    let nL = 0; const L = new Uint32Array(n);
    for (let i = 0; i < n; i += 3) { const a = rep[F[i]], b = rep[F[i + 1]], c = rep[F[i + 2]]; if (a !== b && b !== c && c !== a) { L[nL++] = a; L[nL++] = b; L[nL++] = c; } }
    const I = new Uint32Array(n + nL); I.set(F); I.set(L.subarray(0, nL), n); // jeden bufor: gęsta, za nią lekka
    return { nT, nL, P, G, N, I, D, C, SG, SD, lo, sc, tapes: buildTapes(P, lo, sc, fem) };
  }
  function upload(m) {
    const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); (m.bufs = m.bufs || []).push(b); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); };
    const at = (l, size, type, norm, stride, o = 0) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, norm, stride, o); };
    m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
    buf(m.P); at(0, 3, gl.UNSIGNED_SHORT, false, 8); buf(m.N); at(1, 2, gl.SHORT, true, 4); buf(m.G); at(2, 4, gl.UNSIGNED_BYTE, false, 4); buf(m.D); at(3, 1, gl.UNSIGNED_BYTE, true, 1);
    buf(m.C); at(4, 1, gl.BYTE, true, 1); buf(m.SG); at(5, 3, gl.UNSIGNED_BYTE, false, 4); buf(m.SD); at(6, 3, gl.UNSIGNED_BYTE, true, 4);
    buf(m.I, gl.ELEMENT_ARRAY_BUFFER);
    m.tvao = gl.createVertexArray(); gl.bindVertexArray(m.tvao);
    buf(m.tapes.data); at(0, 4, gl.FLOAT, false, 32); at(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
    m.z = Array.from({ length: NG }, () => [Infinity, -Infinity]); // wysokość partii — do kadru w still()
    for (let i = 0; i < m.G.length; i += 4) { const q = m.z[Math.min(NG - 1, m.G[i])], z = m.lo[2] + m.P[i + 2] * m.sc; if (z < q[0]) q[0] = z; if (z > q[1]) q[1] = z; }
    m.tapes.data = m.P = m.N = m.G = m.D = m.I = m.C = m.SG = m.SD = null; // dane siedzą już w karcie graficznej
  }
  // 2.7.0 (6e, szybszy start): model liczy osobny wątek z tym samym kodem parse/buildTapes (ok. 0,2 s na Macu, więcej
  // na iPhonie) — ekran i animacje nie przycinają. Bez wątku (albo przy jego błędzie): liczenie tutaj, po klatce.
  function parseOff(buf, fem) {
    const here = (res, rej) => setTimeout(() => { try { res(parse(buf, fem)); } catch (x) { rej(x); } }, 0);
    return new Promise((res, rej) => {
      let w = null, url = '';
      try {
        const src = `'use strict';const TAPES=${JSON.stringify(TAPES)};${buildTapes};${parse};` +
          'onmessage=(e)=>{try{const m=parse(e.data.buf,e.data.fem);postMessage(m,[m.P.buffer,m.G.buffer,m.N.buffer,m.D.buffer,m.I.buffer,m.C.buffer,m.SG.buffer,m.SD.buffer,m.tapes.data.buffer]);}' +
          'catch(x){postMessage({err:String(x&&x.message||x)});}};';
        url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        w = new Worker(url);
      } catch (e) { if (url) URL.revokeObjectURL(url); here(res, rej); return; }
      const end = () => { w.terminate(); URL.revokeObjectURL(url); };
      w.onmessage = (e) => { end(); if (e.data && e.data.err) rej(new Error(e.data.err)); else res(e.data); };
      w.onerror = (e) => { e.preventDefault(); end(); here(res, rej); };
      w.postMessage({ buf, fem }); // kopia, nie przekazanie — przy błędzie wątku bufor zostaje do liczenia tutaj
    });
  }
  let worn = ''; // wczytany (albo właśnie wczytywany) plik
  function load() {
    const file = wanted();
    if (loading && worn === file) return loading;
    worn = file;
    const slow = setTimeout(() => { if (!model && !failed) showMsg('Wczytuję sylwetkę…'); }, 700); // napis tylko na wolnym telefonie
    const me = loading = fetch(file)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
      .then((buf) => parseOff(buf, file !== 'figure.bin'))
      .then((m) => {
        clearTimeout(slow);
        if (loading !== me) return; // kontekst przepadł w trakcie — model wczyta się do nowego płótna
        const old = model; model = m; upload(model); showMsg('');
        canvas.classList.remove('b3-in');
        if (old) { old.bufs.forEach((b) => gl.deleteBuffer(b)); gl.deleteVertexArray(old.vao); gl.deleteVertexArray(old.tvao); void canvas.offsetWidth; }
        if (!reduceMotion()) canvas.classList.add('b3-in'); // sylwetka łagodnie się pojawia (z obrotem na start)
        draw();
      })
      .catch((err) => {
        clearTimeout(slow);
        if (loading !== me) return;
        console.warn('Siłka 3D — model:', err);
        if (model) { worn = ''; showMsg(''); return; } // bez zasięgu zostaje poprzednia sylwetka; następne wejście próbuje znowu
        if (!plain && file !== 'figure.bin') { plain = true; loading = null; return load(); }
        failed = true;
        if (slotEl && typeof bodyMap === 'function') slotEl.outerHTML = `<div class="b3-flat">${bodyMap(lastRs)}</div>`;
      });
    return loading;
  }
  function showMsg(t) {
    if (!slotEl) return;
    if (!msgEl) { msgEl = document.createElement('div'); msgEl.className = 'b3-msg'; }
    msgEl.textContent = t;
    if (t) slotEl.appendChild(msgEl); else msgEl.remove();
  }

  // ---------- Rysowanie ----------
  function resize() {
    const dpr = Math.min((window.devicePixelRatio || 1) * 1.5, 3); // pełna rozdzielczość, na rzadszych ekranach z zapasem na gładki obrys
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
  }
  // Model (mm; x = prawo-lewo, y = tył(+)/przód(−), z = góra). Kamera stoi z przodu, lekko z góry; obraca się ciało, światło stoi.
  const rows = (a, b, c, d) => new Float32Array([a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1], a[2], b[2], c[2], d[2], a[3], b[3], c[3], d[3]]);
  function matrices() {
    const asp = canvas.width / canvas.height, dist = Math.max(BH * 1.10 / 2, 350 / asp) / Math.tan(FOV / 2) + 160, C = [0, 0, FLOOR + BH * 0.482];
    const cy = Math.cos(yaw), sy = Math.sin(yaw), rot = rows([cy, -sy, 0, 0], [sy, cy, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]);
    const a = 0.045 + pitch, eye = [0, -dist * Math.cos(a), C[2] + dist * Math.sin(a)], f = V3.norm(V3.sub(C, eye)), r = [1, 0, 0], u = V3.cross(r, f);
    const view = mul(rows([...r, -V3.dot(r, eye)], [...u, -V3.dot(u, eye)], [-f[0], -f[1], -f[2], V3.dot(f, eye)], [0, 0, 0, 1]), rot);
    const t = 1 / Math.tan(FOV / 2) * zoom, n = dist - 900, fr = dist + 1500;
    const P = new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -panX, -panY, (fr + n) / (n - fr), -1, 0, 0, 2 * n * fr / (n - fr), 0]);
    const k0 = V3.norm([-0.70, -0.58, 0.64]), key = [cy * k0[0] + sy * k0[1], -sy * k0[0] + cy * k0[1], k0[2]]; // z lewej, z przodu i z góry
    const lx = V3.norm(V3.cross([0, 0, 1], key)), ly = V3.cross(key, lx), M = [0, 0, 640], rad = 830, dv = (q, d) => q.map((x) => x / d);
    const light = rows([...dv(lx, rad), -V3.dot(lx, M) / rad], [...dv(ly, rad), -V3.dot(ly, M) / rad], [...dv(key, -2 * rad), 0.5 + V3.dot(key, M) / (2 * rad)], [0, 0, 0, 1]);
    return { mvp: mul(P, view), view, key, light };
  }
  const FLIP = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 2 * FLOOR, 1]); // odbicie w podłodze
  function lit(U1, m) { gl.uniformMatrix4fv(U1.uMVP, false, m.mvp); gl.uniformMatrix4fv(U1.uView, false, m.view); gl.uniformMatrix4fv(U1.uLight, false, m.light); gl.uniform3fv(U1.uKey, m.key); gl.uniform1i(U1.uShD, 0); }
  let drawT = 0, restT = 0;
  function draw(off) {
    if (!state || !model || (!canvas.isConnected && off !== 1)) return;
    // Bez przybliżenia pionowy ruch palca przewija stronę; po przybliżeniu cały dotyk należy do sylwetki.
    const ta = zoom > 1.01 ? 'none' : 'pan-y';
    if (canvas.style.touchAction !== ta) canvas.style.touchAction = ta;
    if (off !== 1) resize();
    const m = matrices(), light = () => gl.drawElements(gl.TRIANGLES, model.nL, gl.UNSIGNED_INT, model.nT * 12);
    // W ruchu (klatki jedna za drugą) lżejsza siatka, a gdy sylwetka stanie, jeszcze raz gęsta. Cień i odbicie zawsze z lżejszej.
    const now = performance.now(), fast = off === 1 ? canvas.height < 1000 : now - drawT < 100; clearTimeout(restT); if (off !== 1) { drawT = now; if (fast) restT = setTimeout(() => { drawT = 0; draw(); }, 130); }
    gl.disable(gl.BLEND); gl.depthMask(true);
    // cień
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, shFb); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sprog); gl.uniformMatrix4fv(SU.uLight, false, m.light); gl.uniform3fv(SU.uLo, model.lo); gl.uniform1f(SU.uSc, model.sc);
    gl.bindVertexArray(model.vao); light();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // odbicie → podłoga → ciało
    gl.useProgram(prog); lit(U, m); gl.uniform3fv(U.uLo, model.lo); gl.uniform1f(U.uSc, model.sc); gl.uniform4fv(U.uCol, cols);
    gl.uniform1f(U.uSel, sel); gl.uniform1f(U.uSelA, sel > 0 ? pulse : 0);
    gl.uniform1f(U.uFade, 0.22 + 0.38 * (0.5 + 0.5 * Math.cos(yaw))); // przód 0,6, tył 0,22 (Greg: na plecach mocniejszy robił smugi)
    gl.uniformMatrix4fv(U.uMVP, false, mul(m.mvp, FLIP)); gl.uniform1f(U.uRefl, 1); light();
    gl.useProgram(gprog); lit(GU, m); gl.depthMask(false); gl.bindVertexArray(gvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
    gl.useProgram(prog); gl.uniformMatrix4fv(U.uMVP, false, m.mvp); gl.uniform1f(U.uRefl, 0); gl.bindVertexArray(model.vao); if (fast) light(); else gl.drawElements(gl.TRIANGLES, model.nT * 3, gl.UNSIGNED_INT, 0);
    lastMvp = m.mvp;
    if (mode === 'meas') { drawTapes(m); placeTags(); }
    gl.bindVertexArray(null);
  }
  // ---------- Miarka (2.7.0): taśmy na ciele + wartości przy nich ----------
  const TAPE_ON = [0.42, 0.80, 0.05], TAPE_OFF = [0.13, 0.135, 0.145];
  function drawTapes(m) {
    if (tapeProg <= 0) return;
    gl.useProgram(tprog); lit(TU, m); gl.uniform1f(TU.uProg, tapeProg); gl.bindVertexArray(model.tvao);
    const on = new Set(tagList.filter((t) => t.v != null).map((t) => t.key));
    for (const [k, tp] of Object.entries(model.tapes.list)) { gl.uniform3fv(TU.uC, on.has(k) ? TAPE_ON : TAPE_OFF); gl.drawArrays(gl.TRIANGLE_STRIP, tp.start, tp.n); }
  }
  function project(p) {
    const m = lastMvp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(x / w + 1) / 2 * canvas.clientWidth, (1 - y / w) / 2 * canvas.clientHeight];
  }
  // Tułów: wartość na taśmie (z przodu ciała); ręce i nogi: liczba przy każdej stronie ciała. Etykiety nie zachodzą na siebie.
  function placeTags() {
    if (!tagsEl || !lastMvp || !model) return;
    const W = canvas.clientWidth, H = canvas.clientHeight, cols = { l: [], r: [], c: [] };
    for (const t of tagList) {
      const tp = model.tapes.list[t.key];
      if (!tp || !t.el) continue;
      const side = !t.lr ? 'c' : t.key.endsWith('L') ? 'r' : 'l', [x, y] = project(side === 'c' ? tp.front : tp.side);
      const w = t.el.offsetWidth, h = t.el.offsetHeight;
      const left = side === 'c' ? x - w / 2 : side === 'r' ? x + 8 : x - 8 - w;
      cols[side].push({ t, left: Math.max(2, Math.min(W - w - 2, left)), top: y - h / 2 + (t.key.startsWith('thigh') ? 12 : 0), h }); // udo niżej — palce dłoni są tuż nad taśmą
    }
    for (const c of Object.values(cols)) {
      c.sort((a, b) => a.top - b.top);
      for (let i = 1; i < c.length; i++) c[i].top = Math.max(c[i].top, c[i - 1].top + c[i - 1].h + 4);
      for (let i = c.length - 1; i >= 0; i--) { // dół płótna: przesuń w górę, jeśli trzeba
        const lim = i === c.length - 1 ? H - 2 : c[i + 1].top - 4;
        if (c[i].top + c[i].h > lim) c[i].top = lim - c[i].h;
      }
      for (const o of c) o.t.el.style.transform = `translate(${o.left.toFixed(1)}px, ${Math.max(2, o.top).toFixed(1)}px)`;
    }
  }
  function buildTags() {
    if (!slotEl) return;
    if (!tagsEl) { tagsEl = document.createElement('div'); tagsEl.className = 'b3-tags'; }
    tagsEl.innerHTML = tagList.map((t, i) => `<button class="b3-tag${t.lr ? ' lr' : ''}${t.v == null ? ' none' : ''}" style="--i:${i}" data-a="openMeas" data-k="${t.k}"${t.s ? ` data-s="${t.s}"` : ''} aria-label="${esc(t.label)}${t.lr ? (t.s === 'L' ? ' lewa' : ' prawa') : ''}: ${t.v == null ? 'brak pomiaru' : t.v + ' cm'}"><span>${esc(t.label)}</span><b>${t.v == null ? '—' : esc(t.v)}</b></button>`).join('');
    tagList.forEach((t, i) => { t.el = tagsEl.children[i]; });
    if (tagsEl.parentNode !== slotEl) slotEl.appendChild(tagsEl);
  }
  function setMode(m, tags, from) {
    const changed = m !== mode;
    mode = m;
    tagList = (tags || []).map((t) => ({ ...t }));
    if (m === 'meas') {
      setColors({}); // Miarka: czyste srebro, bez kolorów regeneracji
      buildTags();
      canvas.style.touchAction = 'pan-y';
      if (changed || from) {
        const rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
        tagsEl.classList.remove('show');
        tapeProg = rm ? 1 : 0;
        animate({ yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 }, rm ? 1 : 420);
        const t0 = performance.now() + (rm ? 0 : 260), D = rm ? 1 : 900;
        cancelAnimationFrame(tapeT);
        const run = (now) => {
          const k = Math.min(1, Math.max(0, (now - t0) / D));
          tapeProg = 1 - (1 - k) ** 3;
          draw();
          if (k < 1 && canvas.isConnected) tapeT = requestAnimationFrame(run);
          else if (tagsEl) { tapeProg = 1; draw(); tagsEl.classList.add('show'); }
        };
        tapeT = requestAnimationFrame(run);
      } else { tapeProg = 1; tagsEl.classList.add('show'); draw(); }
    } else {
      cancelAnimationFrame(tapeT);
      if (tagsEl) tagsEl.remove();
      tapeProg = 1;
      setColors(regenRs);
      draw();
    }
  }
  function setColors(rs) {
    lastRs = rs || {};
    cols.fill(0);
    GROUPS.forEach((g, i) => cols.set(TINT[(lastRs[g] || { st: 'green' }).st] || TINT.green, (i + 1) * 4));
  }

  // v2.2.0 (Greg): kolory regeneracji przechodzą płynnie od stanu sprzed doby do dziś (1,2 s);
  // partia, która dziś się zmęczyła (gorszy stan niż wczoraj), raz jaśnieje.
  const RANK = { green: 0, orange: 1, red: 2 };
  let colT = null;
  function fadeFrom(from, rs) {
    const to = Float32Array.from(cols);
    setColors(from);
    const a = Float32Array.from(cols);
    setColors(rs);
    const hot = GROUPS.map((g) => RANK[(rs[g] || { st: 'green' }).st] > RANK[(from[g] || { st: 'green' }).st]);
    if (GROUPS.every((g, i) => !hot[i] && a.slice((i + 1) * 4, (i + 2) * 4).every((v, k) => Math.abs(v - to[(i + 1) * 4 + k]) < 1e-3))) return;
    for (let i = 4; i < cols.length; i += 4) { // do i z „gotowe”: zmienia się tylko siła koloru, bez przejścia przez czerń
      if (!a[i + 3]) a.set(to.subarray(i, i + 3), i); else if (!to[i + 3]) to.set(a.subarray(i, i + 3), i);
    }
    const t0 = performance.now() + 350, D = 1200;
    if (colT) cancelAnimationFrame(colT);
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / D)), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      for (let i = 0; i < cols.length; i++) cols[i] = a[i] + (to[i] - a[i]) * e;
      const glow = Math.sin(Math.PI * Math.min(1, Math.max(0, (now - t0 - D * .7) / 700))) * .22; // jedno pulsowanie po przejściu
      if (glow > 0) GROUPS.forEach((g, i) => { if (hot[i]) for (let c = 0; c < 3; c++) cols[(i + 1) * 4 + c] *= 1 + glow * 4; });
      draw();
      if (now < t0 + D + 700 && canvas.isConnected) colT = requestAnimationFrame(step); else { colT = null; cols.set(to); draw(); }
    };
    colT = requestAnimationFrame(step);
  }

  // ---------- 2.8.0: nieruchomy obrazek pracujących mięśni (ćwiczenie, trening) ----------
  // Rysuje na tym samym płótnie poza ekranem i oddaje kopie: czysta sylwetka + sylwetka z kolorem partii (przenikanie w CSS).
  const BACK = new Set(['Triceps', 'Najszersze', 'Kaptury i środek pleców', 'Dolne plecy', 'Pośladki', 'Tył uda', 'Łydki']);
  // Dwa odcienie jak w legendzie: główne pełna limonka (mocniej pracowała = pełniejsza), pomocnicze ciemna zieleń.
  const MAIN = 0.5, tint = (f, ex) => (f >= (ex ? 0.99 : MAIN) ? [0.24, 0.42, 0.02, ex ? 0.95 : 0.78 + 0.17 * Math.min(1, (f - MAIN) / (1 - MAIN))] : [0.075, 0.135, 0.008, 0.90]);
  // Obrazki rysowane 2× większe i zmniejszane: gładki obrys.
  const SS = 2, half = (src) => { const c = document.createElement('canvas'); c.width = Math.round(src.width / SS); c.height = Math.round(src.height / SS); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c; };
  function still(parts, ex, W, H) {
    if (!state || !model || !W || !H || !canvas) return null;
    const idx = parts.map((p) => [GROUPS.indexOf(p.g) + 1, p.f]).filter((x) => x[0] > 0), strong = idx.filter((x) => x[1] >= 0.25), use = strong.length ? strong : idx;
    if (!idx.length) return null;
    const keep = { yaw, pitch, zoom, panX, panY, mode, sel, cols: Float32Array.from(cols), w: canvas.width, h: canvas.height };
    const zs = use.map((x) => model.z[x[0]]), lo = Math.min(...zs.map((z) => z[0])), hi = Math.max(...zs.map((z) => z[1]));
    const sides = [false, true].filter((b) => idx.some((x) => BACK.has(GROUPS[x[0] - 1]) === b)), one = sides.length === 1;
    const w = one ? W : W / 2, dpr = Math.min(window.devicePixelRatio || 1, 3), bot = FLOOR - 40, top = CUT + 20;
    const span = Math.min(top - bot, Math.max(one ? 760 : 680 * H / w, hi - lo + 170)), mid = Math.min(top - span / 2, Math.max(bot + span / 2, (lo + hi) / 2));
    const col = (f) => tint(f, ex);
    canvas.width = Math.round(w * dpr) * SS; canvas.height = Math.round(H * dpr) * SS; mode = 'regen'; sel = -1; pitch = 0;
    const snap = () => { draw(1); return half(canvas); };
    const at = (z) => { const m = matrices().mvp; return (m[9] * z + m[13]) / (m[11] * z + m[15]); };
    const shots = sides.map((back) => {
      yaw = (back ? Math.PI : 0) + (one ? (back ? -0.38 : 0.38) : (back ? -0.16 : 0.16)); panX = panY = 0; zoom = 1;
      zoom = 2 / (at(mid + span / 2) - at(mid - span / 2)); panY = -at(mid);
      cols.fill(0); const base = snap();
      for (const [g, f] of idx) cols.set(col(f), g * 4);
      return { base, on: snap() };
    });
    ({ yaw, pitch, zoom, panX, panY, mode, sel } = keep); cols.set(keep.cols); canvas.width = keep.w; canvas.height = keep.h;
    if (canvas.isConnected) draw();
    return { shots, cut: mid + span / 2 < CUT - 30 };
  }

  // 3.0.0: miniatura (Historia, pas partii): cała sylwetka albo kadr na partię; obrazek, bo na liście jest ich dużo.
  function thumb(parts, W, H, close) {
    if (!state || !model || !canvas) return '';
    const idx = parts.map((p) => [GROUPS.indexOf(p.g) + 1, p.f]).filter((x) => x[0] > 0);
    if (!idx.length) return '';
    const keep = { yaw, pitch, zoom, panX, panY, mode, sel, cols: Float32Array.from(cols), w: canvas.width, h: canvas.height };
    const work = (b) => idx.reduce((s, x) => s + (BACK.has(GROUPS[x[0] - 1]) === b ? x[1] : 0), 0), back = work(true) > work(false) * 1.4;
    const bot = FLOOR - 30, top = CUT + (close ? 0 : 30), zs = idx.map((x) => model.z[x[0]]), lo = close ? Math.min(...zs.map((z) => z[0])) : bot, hi = close ? Math.max(...zs.map((z) => z[1])) : top;
    const span = close ? Math.min(top - bot, Math.max(560, hi - lo + 120)) : top - bot, mid = Math.min(top - span / 2, Math.max(bot + span / 2, (lo + hi) / 2)), turn = close ? 0.5 : 0.3;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(W * dpr) * SS; canvas.height = Math.round(H * dpr) * SS; mode = 'regen'; sel = -1; pitch = 0;
    const at = (z) => { const m = matrices().mvp; return (m[9] * z + m[13]) / (m[11] * z + m[15]); };
    yaw = back ? Math.PI - turn : turn; panX = panY = 0; zoom = 1; zoom = 2 / (at(mid + span / 2) - at(mid - span / 2)); panY = -at(mid);
    cols.fill(0); for (const [g, f] of idx) cols.set([0.24, 0.42, 0.02, 0.80 + 0.15 * f], g * 4);
    draw(1);
    const c = half(canvas);
    ({ yaw, pitch, zoom, panX, panY, mode, sel } = keep); cols.set(keep.cols); canvas.width = keep.w; canvas.height = keep.h;
    if (canvas.isConnected) draw();
    return c.toDataURL('image/png');
  }

  // ---------- Wybór partii (osobny obraz z numerami partii, odczyt piksela) ----------
  let fbo = null, fboW = 0, fboH = 0, rbC = null, rbD = null;
  function pick(clientX, clientY) {
    if (!model) return -1;
    resize();
    const w = canvas.width, h = canvas.height;
    if (!fbo || fboW !== w || fboH !== h) {
      if (fbo) { gl.deleteFramebuffer(fbo); gl.deleteRenderbuffer(rbC); gl.deleteRenderbuffer(rbD); }
      fbo = gl.createFramebuffer(); rbC = gl.createRenderbuffer(); rbD = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbC); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbD); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rbC);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbD);
      fboW = w; fboH = h;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pprog);
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.uniformMatrix4fv(PU.uMVP, false, matrices().mvp); gl.uniform3fv(PU.uLo, model.lo); gl.uniform1f(PU.uSc, model.sc);
    gl.bindVertexArray(model.vao); gl.drawElements(gl.TRIANGLES, model.nL, gl.UNSIGNED_INT, model.nT * 12); gl.bindVertexArray(null);
    // Okienko wokół palca — trafienie w kość albo szczelinę bierze najbliższą partię (do ok. 14 pt).
    const rect = canvas.getBoundingClientRect(), k = w / rect.width;
    const px = Math.round((clientX - rect.left) * k), py = Math.round(h - (clientY - rect.top) * k);
    const r = Math.round(14 * k), x0 = Math.max(0, px - r), y0 = Math.max(0, py - r);
    const ww = Math.min(w, px + r + 1) - x0, hh = Math.min(h, py + r + 1) - y0;
    let g = -1;
    if (ww > 0 && hh > 0) {
      const buf = new Uint8Array(ww * hh * 4);
      gl.readPixels(x0, y0, ww, hh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let best = Infinity;
      for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) {
        const v = Math.round(buf[(y * ww + x) * 4] / 17); // numer partii zapisany jako n/15 
        if (v < 1 || v > 15) continue;
        const d = (x0 + x - px) ** 2 + (y0 + y - py) ** 2;
        if (d < best) { best = d; g = v; }
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    draw();
    return g;
  }

  // ---------- Partia pod sylwetką (v1.5: stały wiersz zamiast dymku na modelu — nic nie zasłania ciała) ----------
  function showTip(g) {
    if (!infoEl) return;
    if (!tipEl) {
      tipEl = document.createElement('button');
      tipEl.className = 'b3-tip';
      tipEl.addEventListener('click', () => { const name = tipEl.dataset.g; if (typeof setFly === 'function') setFly(tipEl); hideTip(); ACTIONS.group({ g: name }); });
    }
    const name = GROUPS[g - 1], st = (lastRs[name] || { st: 'green' }).st;
    tipEl.dataset.g = name;
    const ms = typeof groupMeasHtml === 'function' ? groupMeasHtml(name) : ''; // v2.0.19: obwód partii
    tipEl.classList.toggle('has-ms', !!ms);
    tipEl.innerHTML = `<span class="b3-dot" style="background:${ST[st].color}"></span><span class="b3-tx"><b>${esc(name)}</b><span>${ST[st].label}</span></span>${ms}${CHEV}`;
    tipEl.setAttribute('aria-label', `${name}: ${ST[st].label}. Pokaż ćwiczenia i rekordy`);
    infoEl.replaceChildren(tipEl);
  }
  function hideTip() {
    if (infoEl && tipEl && tipEl.parentNode === infoEl) infoEl.innerHTML = infoDef;
    if (sel !== -1) { sel = -1; draw(); }
  }
  function select(g, x, y) {
    if (g < 1) { hideTip(); return; }
    sel = g;
    showTip(g);
    const t0 = performance.now();
    pulse = 0;
    const blink = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 260)); pulse = 1 - (1 - k) ** 3; draw(); if (k < 1 && sel === g) requestAnimationFrame(blink); }; // partia łagodnie się zapala
    requestAnimationFrame(blink);
  }

  // ---------- Dotyk: obrót, przybliżanie, przesuwanie ----------
  const ptrs = new Map();
  let gest = null, vel = 0, raf = 0, tween = null, lastT = 0, lastTap = 0;
  function kick() { if (!raf) raf = requestAnimationFrame(step); }
  function step(t) {
    raf = 0;
    const dt = lastT ? Math.min(50, t - lastT) : 16;
    lastT = t;
    let more = false;
    if (tween) {
      const k = Math.min(1, (t - tween.t0) / tween.dur), e = 1 - (1 - k) ** 3;
      for (const key of Object.keys(tween.to)) set(key, tween.from[key] + (tween.to[key] - tween.from[key]) * e);
      if (k < 1) more = true; else tween = null;
    } else if (!ptrs.size && Math.abs(vel) > 0.00004) {
      yaw += vel * dt; vel *= Math.pow(0.93, dt / 16); more = true;
    }
    draw(); facing();
    if (more) raf = requestAnimationFrame(step); else lastT = 0;
  }
  // Dla czytnika ekranu i klawiatury: gdzie stoi sylwetka (0 tył, 25 bok, 50 przód, 75 bok, 100 tył). Na ekranie nic (Greg, 2026-12-27: bez suwaka).
  function facing() {
    const el = document.querySelector('.b3-turn'); if (!el) return;
    const a = yaw - Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI, v = Math.round(50 + a / Math.PI * 50), f = Math.abs(v - 50);
    if (el.getAttribute('aria-valuenow') !== String(v)) { el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', f < 12.5 ? 'Przód' : f > 37.5 ? 'Tył' : 'Bok'); }
  }
  function set(key, v) { if (key === 'yaw') yaw = v; else if (key === 'pitch') pitch = v; else if (key === 'zoom') zoom = v; else if (key === 'panX') panX = v; else panY = v; }
  function animate(to, dur = 550, raw = false) {
    if (to.yaw !== undefined && !raw) {
      let d = (to.yaw - yaw) % (2 * Math.PI);
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      to.yaw = yaw + d;
    }
    vel = 0;
    tween = { from: { yaw, pitch, zoom, panX, panY }, to, t0: performance.now(), dur };
    kick();
  }
  function clampPan() {
    const lim = Math.max(0, zoom - 0.6) + 0.15;
    panX = Math.max(-lim, Math.min(lim, panX));
    panY = Math.max(-lim, Math.min(lim, panY));
  }
  // Przybliżenie wokół punktu ekranu (sx, sy w układzie −1…1): punkt pod palcami zostaje na miejscu.
  function zoomAt(f, sx, sy) {
    const z2 = Math.max(1, Math.min(ZOOM_MAX, zoom * f));
    const qx = (sx - panX) / zoom, qy = (sy - panY) / zoom;
    zoom = z2; panX = sx - z2 * qx; panY = sy - z2 * qy;
    if (zoom === 1) { panX *= 0.5; panY *= 0.5; }
    clampPan();
  }
  function ndc(x, y) {
    const r = canvas.getBoundingClientRect();
    return [(x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2];
  }
  function two() {
    const [a, b] = [...ptrs.values()];
    return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  }
  function bindEvents() {
    canvas.addEventListener('pointerdown', (e) => {
      if (mode === 'meas') return; // Miarka: sylwetka stoi przodem, wartości są przyciskami
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* działa też bez */ }
      vel = 0; tween = null;
      if (ptrs.size === 1) gest = { kind: 'one', x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false, yaw0: yaw, pitch0: pitch, lx: e.clientX, lt: performance.now() };
      else if (ptrs.size === 2) { gest = { kind: 'two', ...two(), moved: true }; hideTip(); }
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId);
      if (!p || !gest) return;
      p.x = e.clientX; p.y = e.clientY;
      if (gest.kind === 'one' && ptrs.size === 1) {
        const dx = e.clientX - gest.x0, dy = e.clientY - gest.y0;
        if (!gest.moved && Math.hypot(dx, dy) > 7) { gest.moved = true; hideTip(); }
        if (!gest.moved) return;
        const now = performance.now(), slow = 1 / Math.sqrt(zoom);
        yaw = gest.yaw0 + dx * TURN * slow; // v1.7: tylko w poziomie
        if (zoom > 1.01) { // po przybliżeniu ruch w pionie przesuwa sylwetkę (np. z klatki na nogi)
          const r = canvas.getBoundingClientRect();
          panY -= (e.clientY - (gest.ly ?? gest.y0)) / r.height * 2;
          clampPan();
        }
        gest.ly = e.clientY;
        vel = (e.clientX - gest.lx) * TURN * slow / Math.max(8, now - gest.lt);
        gest.lx = e.clientX; gest.lt = now;
        kick();
      } else if (gest.kind === 'two' && ptrs.size === 2) {
        const t = two(), r = canvas.getBoundingClientRect();
        panX += (t.cx - gest.cx) / r.width * 2;
        panY -= (t.cy - gest.cy) / r.height * 2;
        const [sx, sy] = ndc(t.cx, t.cy);
        zoomAt(t.d / gest.d, sx, sy);
        Object.assign(gest, t);
        kick();
      }
    });
    const end = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      const g = gest;
      if (ptrs.size === 1) { // z dwóch palców na jeden: zacznij obrót od nowa, bez skoku
        const [q] = [...ptrs.values()];
        gest = { kind: 'one', x0: q.x, y0: q.y, t0: 0, moved: true, yaw0: yaw, pitch0: pitch, lx: q.x, lt: performance.now() };
        vel = 0;
        return;
      }
      if (ptrs.size) return;
      gest = null;
      if (!g || e.type === 'pointercancel') { vel = 0; return; }
      if (g.kind === 'one' && !g.moved && performance.now() - g.t0 < 600) {
        const now = performance.now();
        if (now - lastTap < 320 && zoom > 1.02) { lastTap = 0; hideTip(); animate({ zoom: 1, panX: 0, panY: 0 }, 400); return; }
        lastTap = now;
        select(pick(e.clientX, e.clientY), e.clientX, e.clientY);
      } else if (g.kind === 'one') {
        // 2.7.0: obrót z rozpędem i zatrzaskiem — liczymy, gdzie sylwetka by się zatrzymała, i domykamy do najbliższych 45°
        // (przód, ¾, bok, tył). Ruch zwalnia jak rozpęd: prędkość startowa = prędkość palca.
        const Q = Math.PI / 4, land = yaw + vel * 229, to = Math.round(land / Q) * Q, d = to - yaw;
        const dur = Math.abs(vel) > 0.0002 ? Math.max(260, Math.min(1400, 3 * Math.abs(d) / Math.abs(vel))) : 380;
        if (Math.abs(d) > 0.002) animate({ yaw: to }, dur, true); else vel = 0;
      } else kick();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    // Mac: szczypanie gładzikiem = kółko z ctrlKey.
    canvas.addEventListener('wheel', (e) => {
      if (!e.ctrlKey || mode === 'meas') return;
      e.preventDefault();
      const [sx, sy] = ndc(e.clientX, e.clientY);
      zoomAt(Math.exp(-e.deltaY * 0.01), sx, sy);
      hideTip(); kick();
    }, { passive: false });
  }
  window.addEventListener('resize', () => { hideTip(); draw(); });

  // 6e: pierwsze wejście na Ciało — kontekst grafiki, shadery i model dopiero po pokazaniu ekranu (wcześniej ok. 0,3–0,6 s
  // pustego ekranu przy starcie). Do tej pory ok() zakłada, że WebGL jest; gdy jednak go nie ma — płaska mapa jak przy błędzie.
  let pend = null;
  const api = {
    ok() {
      if (state && gl.isContextLost()) drop();
      if (state === false && wasLost) state = null; // po utracie kontekstu próbuję przy każdym wejściu, a nie raz
      return state === null ? !!window.WebGL2RenderingContext : state;
    },
    sexed() { if (state && worn && worn !== wanted()) load(); }, // zmiana płci: model podmienia się na miejscu
    el: () => canvas, // v2.3.0: płótno pokazywane pod spodem przy przesuwaniu wstecz
    redraw: () => draw(),
    still, thumb, // 2.8.0: obrazek mięśni
    ready: () => (init() ? (model && worn === wanted() ? Promise.resolve(true) : load().then(() => !!model)) : Promise.resolve(false)),
    // Wkłada (zawsze to samo) płótno w miejsce z widoku, wczytuje model przy pierwszym razie i rysuje z kolorami regeneracji.
    mount(slot, rs, from, opt = {}) {
      if (state === null && slot) {
        const first = !pend;
        pend = [slot, rs, from, opt];
        if (first) {
          let go = false; // po klatce (rAF), a gdyby klatki stały (karta w tle) — najpóźniej po 0,3 s
          const run = () => { if (go) return; go = true; setTimeout(() => { const p = pend; pend = null; if (p && p[0].isConnected) { init(); api.mount(...p); } }, 0); };
          requestAnimationFrame(run); setTimeout(run, 300);
        }
        return true;
      }
      if (!slot) return false;
      if (!init()) { if (typeof bodyMap === 'function') slot.outerHTML = `<div class="b3-flat">${bodyMap(rs || {})}</div>`; return false; }
      slotEl = slot; infoEl = slot.parentNode ? slot.parentNode.querySelector('#b3-info') : null;
      infoDef = infoEl ? infoEl.innerHTML : '';
      if (colT && !from) { cancelAnimationFrame(colT); colT = null; }
      setColors(rs); regenRs = rs || {};
      const m = opt.mode === 'meas' ? 'meas' : 'regen';
      if (from && m === 'regen') fadeFrom(from, rs);
      if (failed) { slot.outerHTML = `<div class="b3-flat">${bodyMap(lastRs)}</div>`; return false; }
      slot.appendChild(canvas);
      sel = -1;
      const start = () => {
        const wasMeas = mode === 'meas';
        if (m === 'meas') { setMode('meas', opt.tags, !introDone); introDone = true; return; }
        if (wasMeas) setMode('regen');
        if (!introDone) { introDone = true; yaw = -0.9; animate({ yaw: 0 }, 1100); } // krótki obrót na start = „to jest 3D”
        else draw();
        facing();
      };
      if (model && worn === wanted()) start(); else load().then(() => { if (model) start(); });
      return true;
    },
    // O ćwierć obrotu dalej (klawiatura, VoiceOver).
    turn(k) { const Q = Math.PI / 2; hideTip(); animate({ yaw: (Math.round((tween && tween.to.yaw !== undefined ? tween.to.yaw : yaw) / Q) + k) * Q, pitch: 0 }, 450, true); },
    groups: GROUPS,
    // 2.7.0: przełącznik Regeneracja / Miarka bez przebudowy ekranu (kapsuła przesuwa się płynnie)
    mode(m, tags) { if (pend) { pend[3] = Object.assign({}, pend[3], { mode: m, tags }); return; } if (!state || failed) return; infoEl = slotEl && slotEl.parentNode ? slotEl.parentNode.querySelector('#b3-info') : null; infoDef = infoEl ? infoEl.innerHTML : ''; if (!model) { mode = m; tagList = tags || []; return; } hideTip(); setMode(m === 'meas' ? 'meas' : 'regen', tags); },
    _debug: { pick, select, state: () => ({ yaw, pitch, zoom, panX, panY }), view: (v) => { if ('yaw' in v) yaw = v.yaw; if ('pitch' in v) pitch = v.pitch; if ('zoom' in v) zoom = v.zoom; if ('panX' in v) panX = v.panX; if ('panY' in v) panY = v.panY; vel = 0; tween = null; draw(); } },
  };
  return api;
})();
document.addEventListener('keydown', (e) => {
  if (!e.target.classList || !e.target.classList.contains('b3-turn') || !/^Arrow(Left|Right)$/.test(e.key)) return;
  e.preventDefault(); Body3D.turn(e.key === 'ArrowRight' ? 1 : -1);
});
