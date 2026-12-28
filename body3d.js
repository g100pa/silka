// Siłka — sylwetka 3D (WebGL 2, bez bibliotek).
// 2.8.0: własna rzeźba (każdy mięsień osobną bryłą) z podstawą BodyParts3D (© The Database Center for Life Science, CC BY 4.0),
// ta sama co w natywnej Siłce: `tools/sculpt_body.swift` → `tools/pack_figure.py` → `figure.bin`. Światło jak w natywnej
// (BodyRenderer.swift): trzy lampy studyjne, prawdziwy cień, satynowy metal, odbicie w podłodze, taśmy miarki z podziałką.
// Palec: obrót tylko w poziomie (pionowy ruch przewija stronę, po przybliżeniu przesuwa sylwetkę) · dwa palce:
// przybliżanie i przesuwanie · dotknięcie: podświetlenie + wiersz pod sylwetką → ćwiczenia i rekordy partii.
// Bez głowy (wzór od Grega). Brak WebGL 2 albo pliku → płaska mapa (bodyMap w body.js).
// Znacznik wgrania: 3.0.0-44 (sprawdza go sw.js).
'use strict';

const Body3D = (() => {
  // Kolejność = numery partii w figure.bin (1..15). 0 = mięsień bez partii, 16 = ścięgno, 17 = skóra.
  const GROUPS = ['Klatka', 'Przód barków', 'Bok i tył barków', 'Biceps', 'Triceps', 'Przedramiona', 'Brzuch',
    'Najszersze', 'Kaptury i środek pleców', 'Dolne plecy', 'Pośladki', 'Przód uda', 'Tył uda', 'Łydki', 'Przywodziciele'];
  const NG = 18, CUT = 1440, FLOOR = -78, BH = CUT - FLOOR; // mm: cięcie szyi, podłoga, wysokość
  // Kolor zmęczonej partii (liniowy) i siła zabarwienia; „gotowe” = czysty Tytan (wybór Grega 2026-12-10).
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
  const LIGHT = `uniform mat4 uView, uLight; uniform vec3 uKey; uniform int uShN; /* próbki cienia: 32, w ruchu 14 */ uniform highp sampler2D uShD; // zwykły odczyt głębi: wbudowane porównanie w Safari na iPhonie dawało błędny cień
// miękki cień jak od dużej lampy: przy przeszkodzie ostry, dalej coraz szerszy (to samo w BodyRenderer.swift)
float shade(vec3 p, vec3 n, float bias) {
  vec4 l = uLight * vec4(p, 1.0); vec3 q = vec3(l.xy * 0.5 + 0.5, l.z - bias);
  vec3 t1 = normalize(abs(n.x) < 0.8 ? cross(n, vec3(1, 0, 0)) : cross(n, vec3(0, 1, 0))), t2 = cross(n, t1), a1 = mat3(uLight) * t1, a2 = mat3(uLight) * t2; a1.xy *= 0.5; a2.xy *= 0.5;
  float dt = a1.x * a2.y - a1.y * a2.x; vec2 G = abs(dt) < 1e-12 ? vec2(0.0) : vec2(a1.z * a2.y - a2.z * a1.y, a2.z * a1.x - a1.z * a2.x) / dt; G *= min(1.0, 14.0 / max(length(G), 1e-4)); // nachylenie skóry w głębi lampy
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, v = 0.0, b = 0.0, m = 0.0;
  for (int k = 0; k < 12; k++) { float r = sqrt((float(k) + 0.5) / 12.0) * 0.030, t = a + float(k) * 2.399963, d = 0.0, w = 0.0; vec2 o = r * vec2(cos(t), sin(t)); d = textureLod(uShD, q.xy + o, 0.0).r; w = q.z + dot(G, o); if (d < w - r * 0.16) { b += w - d; m += 1.0; } }
  if (m < 0.5) return 1.0;
  float R = clamp(b / m * 0.62, 0.0095, 0.048);
  for (int k = 0; k < uShN; k++) { float r = sqrt((float(k) + 0.5) / float(uShN)) * R, t = a + float(k) * 2.399963; vec2 o = r * vec2(cos(t), sin(t)); v += clamp((textureLod(uShD, q.xy + o, 0.0).r - q.z - dot(G, o) + r * 0.16) / 0.010 + 1.0, 0.0, 1.0); }
  return mix(1.0, v / float(uShN), smoothstep(0.0, 8.0, m));
}
vec3 tone(vec3 x) { x *= 0.92; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
`;
  const SVS = HEAD + MESH + `uniform mat4 uLight; void main() { vec4 q = uLight * vec4(pos(), 1.0); gl_Position = vec4(q.xy, q.z * 2.0 - 1.0, 1.0); }`;
  const SFS = HEAD + `void main() {}`;
  const SKIN = `// ===== SKÓRA (wzór wspólny dla WebGL i Metala; wszystko w mm modelu) =====
// Trzy warstwy: łagodne nierówności, siatka linii i drobniejsza siatka z porami. Każda oddaje gradient wysokości (nachylenie).
const float SK_SOFT = 6.0;                 // mm: oczko łagodnych nierówności (druga warstwa: połowa)
const float SK_NET = 1.35, SK_FINE = 0.68;   // mm: oczko siatki linii i siatki drobnej (drobna widoczna dopiero przy większym przybliżeniu)
const vec3 SK_LINE = vec3(0.86, 0.86, 1.34); // linie skóry biegną częściej w poprzek ciała niż wzdłuż
const float SK_A0 = 0.0075, SK_A1 = 0.062, SK_A2 = 0.054; // nachylenia warstw przy sile 1
const float SK_P0 = 1.9, SK_P1 = 3.2;      // piksele na oczko: od P0 warstwa zaczyna być widoczna, od P1 pełna
vec3 skHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// szum gradientowy: xyz = gradient, w = wartość
vec4 skNoise(vec3 x) {
  vec3 i = floor(x), f = x - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec3 ga = skHash(i) * 2.0 - 1.0, gb = skHash(i + vec3(1, 0, 0)) * 2.0 - 1.0, gc = skHash(i + vec3(0, 1, 0)) * 2.0 - 1.0, gd = skHash(i + vec3(1, 1, 0)) * 2.0 - 1.0;
  vec3 ge = skHash(i + vec3(0, 0, 1)) * 2.0 - 1.0, gf = skHash(i + vec3(1, 0, 1)) * 2.0 - 1.0, gg = skHash(i + vec3(0, 1, 1)) * 2.0 - 1.0, gh = skHash(i + vec3(1, 1, 1)) * 2.0 - 1.0;
  float a = dot(ga, f), b = dot(gb, f - vec3(1, 0, 0)), c = dot(gc, f - vec3(0, 1, 0)), d = dot(gd, f - vec3(1, 1, 0));
  float e = dot(ge, f - vec3(0, 0, 1)), g = dot(gf, f - vec3(1, 0, 1)), h = dot(gg, f - vec3(0, 1, 1)), k = dot(gh, f - vec3(1, 1, 1));
  vec4 w0 = vec4((1.0 - u.x) * (1.0 - u.y), u.x * (1.0 - u.y), (1.0 - u.x) * u.y, u.x * u.y);
  vec3 G = (ga * w0.x + gb * w0.y + gc * w0.z + gd * w0.w) * (1.0 - u.z) + (ge * w0.x + gf * w0.y + gg * w0.z + gh * w0.w) * u.z;
  vec4 lo = vec4(a, b, c, d), hi = vec4(e, g, h, k), m = mix(lo, hi, u.z);
  G += du * vec3(mix(m.y - m.x, m.w - m.z, u.y), mix(m.z - m.x, m.w - m.y, u.x), dot(hi - lo, w0));
  return vec4(G, dot(m, w0));
}
// siatka wieloboków jak bruzdki skóry: xyz = gradient (0 na poletku, stromo przy linii), w = 0 w linii … 1 na poletku; wd = szerokość linii (część oczka)
vec4 skNet(vec3 x, float wd) {
  vec3 b = floor(x - 0.5), r1 = vec3(9.0), r2 = vec3(9.0); float d1 = 99.0, d2 = 99.0;
  for (int k = 0; k < 8; k++) {
    vec3 c = b + vec3(k & 1, (k >> 1) & 1, k >> 2), r = x - c - 0.5 - (skHash(c) - 0.5) * 0.80; float d = dot(r, r);
    if (d < d1) { d2 = d1; r2 = r1; d1 = d; r1 = r; } else if (d < d2) { d2 = d; r2 = r; }
  }
  d1 = sqrt(d1); d2 = sqrt(d2); float t = clamp((d2 - d1) / wd, 0.0, 1.0);
  return vec4((r2 / d2 - r1 / max(d1, 0.30)) * (1.0 - t) * t * 2.0, t * t * (3.0 - 2.0 * t));
}
// siła reliefu w miejscu ciała: 1 = zwykła skóra; barki, łokcie i dłonie mocniej, plecy, przód uda nad kolanem, brzuch i wnętrze ręki słabiej, palce stóp gładkie
float skAmp(vec3 p, vec3 n) {
  float ax = abs(p.x), out1 = n.x * sign(p.x), arm = smoothstep(150.0, 185.0, ax) * smoothstep(1330.0, 1200.0, p.z);
  float back = smoothstep(-0.1, 0.7, n.y) * smoothstep(820.0, 980.0, p.z) * (1.0 - arm), sho = smoothstep(1150.0, 1260.0, p.z) * smoothstep(110.0, 170.0, ax);
  float knee = smoothstep(190.0, 60.0, abs(p.z - 470.0)) * smoothstep(0.2, 0.8, -n.y), elb = smoothstep(60.0, 20.0, abs(p.z - 1035.0)) * arm * smoothstep(0.1, 0.7, n.y);
  float hand = smoothstep(830.0, 780.0, p.z) * smoothstep(175.0, 205.0, ax), toe = smoothstep(40.0, 10.0, p.z) * smoothstep(-25.0, -65.0, p.y);
  float inner = smoothstep(0.15, 0.75, -out1) * smoothstep(500.0, 580.0, p.z) * smoothstep(840.0, 790.0, p.z) * (1.0 - arm);
  float belly = smoothstep(0.2, 0.7, -n.y) * smoothstep(840.0, 900.0, p.z) * smoothstep(1120.0, 1060.0, p.z) * smoothstep(150.0, 110.0, ax);
  return (0.85 + 0.12 * sho * (1.0 - back) - 0.24 * back + 0.38 * knee + 0.42 * elb + 0.60 * hand - 0.42 * belly - 0.36 * inner - 0.22 * smoothstep(0.1, 0.7, n.y) * smoothstep(840.0, 800.0, p.z) * smoothstep(640.0, 700.0, p.z) * (1.0 - arm) - 0.12 * arm * smoothstep(0.0, 0.8, -out1)) * (1.0 - toe);
}
// WIERZCHOŁEK: łagodne nierówności (xyz = nachylenie, w = siła reliefu w tym miejscu); liczone na punktach siatki, bo oczko 4–9 mm jest kilka razy większe od siatki
vec4 skinSoft(vec3 p, vec3 n, float px) { // px = ile mm ma piksel
  vec4 a = skNoise(p / SK_SOFT), b = skNoise(p / (SK_SOFT * 0.5) + 17.3);
  return vec4((a.xyz + b.xyz * 0.8 * smoothstep(3.0, 6.0, SK_SOFT * 0.5 / px)) * SK_A0, skAmp(p, n) * clamp(1.0 + 1.1 * a.w, 0.6, 1.4)); // miejscami słabiej, miejscami mocniej
}
// PIKSEL: nachylenie skóry; soft = wynik skinSoft, px = ile mm ma piksel na tej powierzchni. cav: 0 w linii … 1 na poletku, var: nachylenie zbyt drobne dla ekranu (idzie w chropowatość)
vec3 skin(vec3 p, vec3 n, vec4 soft, float px, out float cav, out float var) {
  float A = soft.w, f1 = smoothstep(SK_P0, SK_P1, SK_NET / px), f2 = smoothstep(SK_P0, SK_P1, SK_FINE / px);
  vec3 g = soft.xyz, q = p * SK_LINE + soft.xyz * (0.9 / SK_A0); cav = 1.0; // lekko pofalowane linie
  if (f1 > 0.0) { vec4 t = skNet(q / SK_NET, clamp(1.6 * px / SK_NET, 0.62, 0.9)); g += t.xyz * SK_A1 * f1 * A; cav -= (1.0 - t.w) * f1 * A * 0.8; }
  if (f2 > 0.0) { vec4 t = skNet(q / SK_FINE + 41.0, clamp(1.6 * px / SK_FINE, 0.62, 0.9)); g += t.xyz * SK_A2 * f2 * A; cav -= (1.0 - t.w) * f2 * A * 0.5; }
  var = A * A * 0.11 * (SK_A1 * SK_A1 * (1.0 - f1 * f1) + SK_A2 * SK_A2 * (1.0 - f2 * f2));
  return g - n * dot(g, n); // tylko wzdłuż powierzchni
}
// chropowatość połysku powiększona o nachylenia, których ekran nie pokaże
float skRough(float r, float var) { return pow(r * r * r * r + 2.0 * var, 0.25); }
`;
  const VS = HEAD + MESH + SKIN + `uniform float uPx, uSkin; centroid out vec4 vSk; layout(location=4) in float aCu; layout(location=5) in vec4 aSG; layout(location=6) in vec4 aSD; uniform mat4 uMVP; uniform vec4 uCol[${NG}]; uniform float uSel;
centroid out vec3 vP; centroid out vec3 vN; centroid out float vAO; centroid out vec4 vC; out float vS; centroid out float vCu; out float vMo;
void main() {
  vP = pos(); vN = nor(); vSk = skinSoft(vP, vN, uPx * (uMVP * vec4(vP, 1.0)).w); vSk *= uSkin; vMo = (0.034 * skNoise(vP / 27.0 + 5.0).w + 0.024 * skNoise(vP / 10.0 + 9.0).w + 0.026 * skNoise(vP / 4.6 + 3.0).w) * mix(0.35, 1.0, smoothstep(1.1, 0.45, uPx * (uMVP * vec4(vP, 1.0)).w)); /* z daleka prawie jednolita */ vAO = aG.y / 255.0; vCu = aCu;
  // skąd partia bierze kolor: cztery najbliższe partie i ich udziały (tools/body_warmth.swift); uCol = ciepło, limonka 0/1, pełnia limonki, siła
  vC = vec4(0.0); vS = 0.0; for (int j = 0; j < 4; j++) { int q = int(aSG[j] + 0.5); if (q == 0 || q > 17) continue; vec4 u = uCol[q]; float d = aSD[j] * u.a; vC += d * vec4(u.r, u.r * u.r, u.g, u.g * u.b); if (abs(aSG[j] - uSel) < 0.5) vS += aSD[j]; }
  gl_Position = uMVP * vec4(vP, 1.0);
}`;
  const FS = HEAD + LIGHT + SKIN + `centroid in vec4 vSk; centroid in vec3 vP; centroid in vec3 vN; centroid in float vAO; centroid in vec4 vC; in float vS; centroid in float vCu; in float vMo; out vec4 o; // centroid: bez jasnych kropek na obrysie
uniform vec4 uEdge; uniform float uSelA, uRefl, uPx; // uPx: ile mm ma piksel w odległości 1 mm od kamery
const vec3 LIME1 = vec3(0.150, 0.285, 0.010), LIME0 = vec3(0.040, 0.076, 0.008);
vec4 warm(float T, float M, float cu) { // jedna skala ciepła: srebro → bursztyn → pomarańcz → czerwień
T *= mix(0.84, 1.06, smoothstep(-0.55, 0.35, cu)); // ciepło siedzi w brzuścu, bruzdy chłodniejsze
  float core = clamp(T / max(M, 0.01), 0.0, 1.0); // brzeg taki sam na każdym etapie; stygnąc, partia ciemnieje jak metal
  vec3 hot = vec3(0.180, 0.034, 0.008); hot = mix(hot, vec3(0.200, 0.0075, 0.0065), smoothstep(0.52, 0.96, M));
  vec3 c = exp(mix(log(vec3(0.128, 0.130, 0.135)), log(hot), smoothstep(0.10, 0.74, core))); float a = smoothstep(0.03, 0.40, core) * smoothstep(0.0, 0.06, T); return vec4(c * a, a * 0.96); }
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
  // skóra: nm = kierunek bez reliefu, nv = z reliefem (połysk), nd = pół na pół (światło rozchodzi się pod skórą i zmiękcza drobne cienie)
  vec3 nm = nv; float skC = 1.0, skV = 0.0;
  if (uRefl < 0.5) { float zc = -(uView * vec4(vP, 1.0)).z; vec3 g = (uView * vec4(skin(vP, n, vSk, uPx * zc / clamp(dot(nm, V), 0.25, 1.0), skC, skV), 0.0)).xyz; nv = normalize(nm - g * (0.95 + 0.30 * clamp((vC.r + vC.b) * 2.0, 0.0, 1.0)) * mix(1.0, 0.55, exp(-abs(dot(nm, normalize((uView * vec4(uKey, 0.0)).xyz)) - 0.12) / 0.17))); }
  vec3 nd = normalize(mix(nm, nv, 0.75));
  float NV = clamp(dot(nm, V), 0.0, 1.0), ao = sqrt(0.17 + 0.83 * vAO * vAO); // najgłębsze miejsca miękkie, nie czarne; jak w GSiłce
  vec3 kv = normalize((uView * vec4(uKey, 0.0)).xyz);
  float sw = smoothstep(0.0, 0.45, dot(nm, kv)), sd = sw > 0.0 ? mix(1.0, shade(vP + n * 4.0, n, 0.0032), sw) : 1.0; // tam, gdzie powierzchnia i tak odwraca się od lampy, cień gaśnie: jego brzeg nie tnie pleców twardą linią
  // wariant 4 „cień + rzeźba + kolor” (Greg, 2026-12-25): matowa skóra; kolor ciemnieje ku krawędzi partii, na zagięciach i w bruzdach, a obok szarej partii wsiąka w skórę
  float sel = smoothstep(0.10, 0.40, vS) * uSelA, sCu = smoothstep(-0.55, 0.35, clamp(vCu, -1.0, 1.0)); // stuknięta partia: ta sama głębia i miękki brzeg co regeneracja
  vec3 lime = exp(mix(log(vec3(0.128, 0.130, 0.135)), log(vec3(0.105, 0.195, 0.009)), smoothstep(0.10, 0.70, vS * mix(0.86, 1.06, sCu)))); vec4 tn = warm(vC.r, vC.g / max(vC.r, 0.01), clamp(vCu, -1.0, 1.0));
  { float g = vC.b * mix(0.86, 1.06, sCu), a = smoothstep(0.05, 0.42, g); vec3 w = exp(mix(log(vec3(0.128, 0.130, 0.135)), log(mix(LIME0, LIME1, clamp(vC.a / max(vC.b, 0.01), 0.0, 1.0))), smoothstep(0.10, 0.70, g))); tn = mix(tn, vec4(w, 0.96), a); } // obrazki mięśni: pracująca partia limonkowa, pomocnicza ciemna
  tn = mix(tn, vec4(lime, 0.96), sel);
  vec3 base = vec3(0.0672, 0.0680, 0.0704) * (1.0 + vMo) * (1.0 - tn.a) + tn.rgb * mix(0.38, 1.0, pow(NV, 1.3)) * mix(0.64, 1.0, ao * ao);
  float cu = clamp(vCu, -1.0, 1.0); base *= pow(cu > 0.0 ? 1.0 + mix(0.50, 0.80, tn.a) * cu : mix(mix(0.62, 0.50, tn.a), 1.0, exp(1.81 * cu)), 1.0 + 1.2 * tn.a); // szara skóra: bruzdę rysuje kształt i światło, nie ciemna smuga; // grzbiety mięśni jaśniejsze, bruzdy ciemniejsze; w kolorze mocniej, bo jasna limonka gubiła rzeźbę
  base *= mix(1.0, skC, 0.10 + 0.05 * tn.a) * (1.012 + 0.010 * tn.a); // w liniach skóry odrobinę ciemniej
  vec3 kw = vec3(0.236, 0.228, 0.225), kc = pow(clamp((dot(nd, kv) + kw) / (1.0 + kw), 0.0, 1.0), vec3(1.42)) * mix(mix(0.56, 0.58, tn.a), 1.0, sd); // czerwień sięga pod skórą odrobinę dalej w cień niż błękit
  float cav = ao * ao * ao, kd = kc.g; // światło zawija się za krawędź
  vec3 fillD = normalize(vec3(0.92, 0.10, 0.38)), topD = normalize(vec3(0.0, 0.95, 0.30));
  vec3 L = vec3(1.0, 0.975, 0.94) * mix(6.4, 2.4, tn.a) * kc * mix(0.34, 1.0, ao * ao);
  float term = smoothstep(0.0, 0.25, kd) * (1.0 - smoothstep(0.25, 0.75, kd)); L += term * (1.0 - tn.a) * vec3(0.02, 0.004, 0.0); // szara skóra: na granicy cienia odrobina ciepła
  L += term * tn.a * 0.30 * (tn.rgb / max(max(tn.r, max(tn.g, tn.b)), 0.001)); // na granicy cienia kolor głębszy, jak w żywej tkance
  vec3 ns = normalize(mix(nm, nv, 1.35)); float ff = clamp(dot(ns, fillD) * 0.86 + 0.14, 0.0, 1.0); L += vec3(0.91, 0.895, 0.89) * 0.86 * ff * sqrt(ff) * mix(0.35, 1.0, cav);   // w głębokim cieniu zostaje trochę światła, więc fałd nie jest czarną plamą
  L += vec3(0.94, 0.93, 0.94) * 0.24 * (ns.y * 0.35 + 0.65) * mix(0.5, 1.0, cav);
  L += vec3(0.94, 0.94, 0.96) * 0.62 * clamp(dot(ns, normalize(vec3(0.55, -0.55, 0.52))), 0.0, 1.0) * mix(0.35, 1.0, ao * ao);   // blenda z dołu po prawej: spód pośladków i pach nie jest czarną plamą
  vec3 c = base * L, f0 = mix(vec3(0.040), base, 0.20);
  c *= mix(vec3(1.0), mix(vec3(0.70, 0.90, 1.25), vec3(1.16, 1.0, 0.80), smoothstep(0.05, 0.75, clamp(kd * sd, 0.0, 1.0))), tn.a * 0.40 * max(sel, step(0.05, vC.b))); // limonka: w świetle cieplejsza, w cieniu głębsza
  float zone = 0.5 + 0.5 * sin(vP.x * 0.071 + 1.7 * sin(vP.z * 0.043)) * sin(vP.z * 0.057 + 1.3 * sin(vP.y * 0.061 + vP.x * 0.03)), tight = smoothstep(0.02, 0.45, cu); // tight: skóra napięta na kości i brzuścu lśni mocniej
  float sh = mix(0.62, 1.0, skC); // w linii połysk gaśnie
  c += (spec(nv, V, kv, skRough(mix(0.34, 0.29, tight), skV + 0.0012), f0) * mix(0.28, 0.48, max(zone * 0.6, tight)) * sh + spec(nd, V, kv, mix(0.46, 0.40, zone), f0) * 0.74) * // dwa płaty: węższy łamie się na fakturze, szeroki leży gładko na bryle
     vec3(1.0, 0.98, 0.95) * mix(vec3(1.0), tn.rgb / max(max(tn.r, max(tn.g, tn.b)), 0.001) * 0.7 + 0.24, tn.a) * 2.2 * mix(0.06, 1.0, sd) * cav * mix(0.35, 1.0, smoothstep(-0.9, 0.0, cu));
  c += spec(nv, V, topD, 0.66, f0) * vec3(0.92, 0.95, 1.0) * 0.4 * cav;
  c += (spec(nv, V, fillD, 0.42, f0) * 0.34 + spec(nv, V, normalize(vec3(0.62, -0.12, 0.77)), 0.40, f0) * 0.30 * (1.0 - 0.75 * kd * sd)) * vec3(0.97, 0.98, 1.0) * mix(1.0, 0.6, tn.a) * cav;
  float rim = pow(1.0 - clamp(dot(normalize(mix(nm, nv, 0.45)), V), 0.0, 1.0), 4.6), rl = clamp(dot(nm, normalize(vec3(-0.70, 0.25, -0.67))) + 0.35, 0.0, 1.0), rr = clamp(dot(nm, normalize(vec3(0.80, 0.25, -0.55))) + 0.35, 0.0, 1.0);
  vec3 hue = mix(vec3(1.0), tn.rgb / max(max(tn.r, max(tn.g, tn.b)), 0.001), tn.a * 0.86); // na świecącej partii kontra ma jej odcień; biała robiła szare smugi
  c += rim * cav * mix(0.12, 1.0, smoothstep(0.55, 0.96, vAO)) * mix(0.6, 1.0, smoothstep(-0.9, 0.2, cu)) * hue * (vec3(0.95, 0.97, 1.0) * 0.17 * rl + vec3(0.92, 0.95, 1.0) * 0.27 * rr) * mix(1.0, 0.8, tn.a);
  c += vec3(0.060, 0.120, 0.003) * sel * smoothstep(0.5, 1.0, vS) * sCu * pow(NV, 2.2);
  { float g = smoothstep(0.50, 1.0, vC.r) * smoothstep(-0.35, 0.45, cu) * pow(NV, 2.2) * (1.0 - sel); c += g * vec3(0.34, 0.040, 0.004); }
  c = tone(c); { float l = max(max(c.r, max(c.g, c.b)), 1e-4), k = l * mix(0.78, 1.0, smoothstep(0.02, 0.35, l)) * (1.0 + 0.55 * smoothstep(0.28, 0.60, l)); if (k > 0.5) k = 0.5 + 0.47 * (1.0 - exp((0.5 - k) / 0.47)); c *= k / l; } // BUILD 44: mocniejsze światło i głębszy cień jak w GSiłce; najjaśniejsze miejsca zwalniają przed bielą, żeby żyły nie znikały
  c = mix(c, c * smoothstep(0.0, 1.0, (${CUT}.0 - vP.z) / 34.0 + 0.10), 0.85); // szyja gaśnie, zamiast kończyć się cięciem
  vec2 eq = gl_FragCoord.xy / uEdge.z, er = vec2((uEdge.x - gl_FragCoord.x) / uEdge.z, (uEdge.y - gl_FragCoord.y) / uEdge.z - 0.35); // po przybliżeniu ręka i szyja gasną przed brzegiem karty, zamiast kończyć się cięciem
  fade *= 1.0 - uEdge.w * (1.0 - smoothstep(0.0, 1.0, eq.x) * smoothstep(0.0, 1.0, er.x) * smoothstep(0.0, 1.0, eq.y) * smoothstep(0.0, 1.0, er.y));
  o = vec4(srgb(c) * fade, fade);
}`;
  // Podłoga: plama światła, na której leży prawdziwy cień sylwetki.
  const GVS = HEAD + `layout(location=0) in vec2 aQ; uniform mat4 uMVP; out vec2 vQ; out vec3 vP;
void main() { vQ = aQ; vP = vec3(aQ * 430.0, ${FLOOR}.0); gl_Position = uMVP * vec4(vP, 1.0); }`;
  const GFS = HEAD + LIGHT + `uniform vec4 uFoot; in vec2 vQ; in vec3 vP; out vec4 o;
void main() { if (dot(vQ, vQ) > 0.98) discard; float pool = pow(1.0 - smoothstep(0.0, 1.0, length(vQ)), 1.7), a = 0.45 * pool; vec3 c = vec3(0.52, 0.56, 0.62) * 0.444 * mix(0.18, 1.0, shade(vP, vec3(0, 0, 1), 0.002)); vec2 fp = vec2(abs(vP.x), vP.y), ab = uFoot.zw - uFoot.xy; float ft = clamp(dot(fp - uFoot.xy, ab) / dot(ab, ab), 0.0, 1.0), fd = length(fp - uFoot.xy - ab * ft) - mix(24.0, 36.0, ft), touch = 0.82 * exp(-pow(max(fd, 0.0) / 15.0, 1.2)); o = vec4(srgb(c) * a * (1.0 - touch), max(a, 0.75 * touch)); }`;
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
  float sd = shade(vP + vN * 4.0, normalize(vN), 0.002), m = mod(vD, 10.0), big = mod(vD, 50.0);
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
    state = null; model = loading = fbo = canvas = shKey = null; wasLost = true; sel = -1;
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
      const SH = ['uView', 'uLight', 'uKey', 'uShD', 'uShN'];
      prog = program(VS, FS, ['uMVP', 'uLo', 'uSc', 'uCol', 'uSel', 'uSelA', 'uRefl', 'uEdge', 'uPx', 'uSkin', ...SH], U);
      pprog = program(PVS, PFS, ['uMVP', 'uLo', 'uSc'], PU);
      tprog = program(TVS, TFS, ['uMVP', 'uProg', 'uC', ...SH], TU);
      gprog = program(GVS, GFS, ['uMVP', 'uFoot', ...SH], GU);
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
  // SLW3 (po rozpakowaniu gzip, zapis: tools/pack_figure.py): 'SLW3', nV, nT (uint32), lo[3], skala (float32); potem różnice
  // w zygzaku, bajty osobno: pozycja x, y, z (16 bitów), normalna (ośmiościan, 2 × 12 bitów), partia, światło (AO),
  // krzywizna, cztery partie i ich udziały (po 8), trójkąty: ile wierzchołków wstecz od najnowszego (0 = nowy, 24 bity).
  function parse(buf, fem) {
    const dv = new DataView(buf), B = new Uint8Array(buf);
    if (String.fromCharCode(B[0], B[1], B[2], B[3]) !== 'SLW3') throw new Error('zły plik');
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
    for (let c = 0; c < 2; c++) col(G, 4, c, 8);
    col(C, 1, 0, 8); // krzywizna: −127 bruzda, +127 grzbiet
    // Kolor rozlany po powierzchni (tools/body_warmth.swift, to samo w GSiłce): cztery partie, z których punkt bierze kolor, i ich udziały.
    const SG = new Uint8Array(nV * 4), SD = new Uint8Array(nV * 4);
    for (let c = 0; c < 4; c++) col(SG, 4, c, 8);
    for (let c = 0; c < 4; c++) col(SD, 4, c, 8);
    const n = nT * 3; let top = 0;
    for (let i = 0; i < n; i++) { const d = B[off + i] | B[off + n + i] << 8 | B[off + 2 * n + i] << 16; F[i] = d ? top - d : top++; }
    // Dwie lżejsze siatki: na czas ruchu (kostka 3,6 mm) oraz na cień i odbicie (6 mm); w kostce zostaje jeden wierzchołek. Pary w jednym miejscu
    // (granice partii) stoją, więc nic się nie rozszczelnia; kierunek powierzchni w kluczu nie pozwala skleić dwóch stron palca.
    const T = 1 << 22, tab = new Int32Array(T).fill(-1), rep = new Int32Array(nV), mix = (a, b, c) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0;
    for (let i = 0; i < nV; i++) {
      const a = P[i * 4], b = P[i * 4 + 1], c = P[i * 4 + 2]; let h = mix(a, b, c); h = (h ^ h >>> 15) & T - 1; let j;
      while ((j = tab[h]) >= 0 && (P[j * 4] !== a || P[j * 4 + 1] !== b || P[j * 4 + 2] !== c)) h = h + 1 & T - 1;
      if (j < 0) tab[h] = i; else rep[i] = rep[j] = -1;
    }
    const seam = Uint8Array.from(rep, (x) => (x < 0 ? 1 : 0));
    const lod = (mm) => {
    tab.fill(-1); for (let i = 0; i < nV; i++) rep[i] = seam[i] ? -1 : 0;
    const cell = mm / sc, K = new Int32Array(nV * 2), sum = new Float64Array(nV * 4), best = new Float64Array(nV).fill(Infinity); // K = klucz kostki, sumy leżą pod pierwszym wierzchołkiem kostki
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
    return L.slice(0, nL);
    };
    const A = lod(3.6), Z = lod(6), nL = A.length, nS = Z.length;
    const I = new Uint32Array(n + nL + nS); I.set(F); I.set(A, n); I.set(Z, n + nL); // jeden bufor: gęsta, na ruch, na cień
    return { nT, nL, nS, P, G, N, I, C, SG, SD, lo, sc, tapes: buildTapes(P, lo, sc, fem) };
  }
  function upload(m) {
    const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); (m.bufs = m.bufs || []).push(b); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); };
    const at = (l, size, type, norm, stride, o = 0) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, norm, stride, o); };
    m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
    buf(m.P); at(0, 3, gl.UNSIGNED_SHORT, false, 8); buf(m.N); at(1, 2, gl.SHORT, true, 4); buf(m.G); at(2, 4, gl.UNSIGNED_BYTE, false, 4);
    buf(m.C); at(4, 1, gl.BYTE, true, 1); buf(m.SG); at(5, 4, gl.UNSIGNED_BYTE, false, 4); buf(m.SD); at(6, 4, gl.UNSIGNED_BYTE, true, 4);
    buf(m.I, gl.ELEMENT_ARRAY_BUFFER);
    m.tvao = gl.createVertexArray(); gl.bindVertexArray(m.tvao);
    buf(m.tapes.data); at(0, 4, gl.FLOAT, false, 32); at(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
    m.z = Array.from({ length: NG }, () => [Infinity, -Infinity]); // wysokość partii — do kadru w still()
    for (let i = 0; i < m.G.length; i += 4) { const q = m.z[Math.min(NG - 1, m.G[i])], z = m.lo[2] + m.P[i + 2] * m.sc; if (z < q[0]) q[0] = z; if (z > q[1]) q[1] = z; }
    m.tapes.data = m.P = m.N = m.G = m.I = m.C = m.SG = m.SD = null; // dane siedzą już w karcie graficznej
  }
  // 2.7.0 (6e, szybszy start): model liczy osobny wątek z tym samym kodem parse/buildTapes (ok. 0,2 s na Macu, więcej
  // na iPhonie) — ekran i animacje nie przycinają. Bez wątku (albo przy jego błędzie): liczenie tutaj, po klatce.
  function parseOff(buf, fem) {
    const here = (res, rej) => setTimeout(() => { try { res(parse(buf, fem)); } catch (x) { rej(x); } }, 0);
    return new Promise((res, rej) => {
      let w = null, url = '';
      try {
        const src = `'use strict';const TAPES=${JSON.stringify(TAPES)};${buildTapes};${parse};` +
          'onmessage=(e)=>{try{const m=parse(e.data.buf,e.data.fem);postMessage(m,[m.P.buffer,m.G.buffer,m.N.buffer,m.I.buffer,m.C.buffer,m.SG.buffer,m.SD.buffer,m.tapes.data.buffer]);}' +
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
  function lit(U1, m) { gl.uniformMatrix4fv(U1.uMVP, false, m.mvp); gl.uniformMatrix4fv(U1.uView, false, m.view); gl.uniformMatrix4fv(U1.uLight, false, m.light); gl.uniform3fv(U1.uKey, m.key); gl.uniform1i(U1.uShD, 0); gl.uniform1i(U1.uShN, shN); }
  let restT = 0, shKey = null, shN = 32;
  const rest = () => { if (raf || tapeT || colT) restT = setTimeout(rest, 130); else draw(2); }; // ruch jeszcze trwa → czekam
  // off: 1 = obrazek poza ekranem, 2 = postój (gęsta siatka)
  function draw(off) {
    if (!state || !model || (!canvas.isConnected && off !== 1)) return;
    // Bez przybliżenia pionowy ruch palca przewija stronę; po przybliżeniu cały dotyk należy do sylwetki.
    const ta = zoom > 1.01 ? 'none' : 'pan-y';
    if (canvas.style.touchAction !== ta) canvas.style.touchAction = ta;
    if (off !== 1) resize();
    const m = matrices(), part = (n, at) => gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at * 4), low = () => part(model.nS, model.nT * 3 + model.nL);
    // BUILD 42: gęsta siatka tylko raz, gdy sylwetka stoi od 130 ms; w ruchu zawsze lżejsza (dawniej wolna klatka włączała gęstą i było coraz wolniej).
    const fast = off === 1 ? canvas.height < 1000 : off !== 2; if (off !== 1) { clearTimeout(restT); if (fast) restT = setTimeout(rest, 130); }
    shN = off || !fast ? 32 : 14;
    gl.disable(gl.BLEND); gl.depthMask(true);
    // cień: zależy tylko od obrotu, więc bez obrotu zostaje z poprzedniej klatki
    if (!shKey || shKey[0] !== model || shKey[1] !== yaw) { shKey = [model, yaw];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, shFb); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sprog); gl.uniformMatrix4fv(SU.uLight, false, m.light); gl.uniform3fv(SU.uLo, model.lo); gl.uniform1f(SU.uSc, model.sc);
    gl.bindVertexArray(model.vao); low(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // odbicie → podłoga → ciało
    gl.useProgram(prog); lit(U, m); gl.uniform3fv(U.uLo, model.lo); gl.uniform1f(U.uSc, model.sc); gl.uniform4fv(U.uCol, cols);
    gl.uniform1f(U.uSkin, wanted() === 'figure-f.bin' ? 0.95 : 1);
    gl.uniform1f(U.uPx, 2 * Math.tan(FOV / 2) / (zoom * canvas.height)); // skóra: szczegół drobniejszy niż piksel gaśnie
    gl.uniform1f(U.uSel, sel); gl.uniform1f(U.uSelA, sel > 0 ? pulse : 0);
    { const k = Math.min(1, Math.max(0, (zoom - 1) / 0.12)); gl.uniform4f(U.uEdge, canvas.width, canvas.height, canvas.width * 0.035, off === 1 ? 0 : k * k * (3 - 2 * k)); }
    gl.uniformMatrix4fv(U.uMVP, false, mul(m.mvp, FLIP)); gl.uniform1f(U.uRefl, 1); gl.disable(gl.BLEND); gl.bindVertexArray(model.vao); low(); gl.enable(gl.BLEND);
    gl.useProgram(gprog); lit(GU, m); gl.uniform4fv(GU.uFoot, S.sex === 'F' ? [72, 82, 128, -92] : [116, 92, 178, -76]); gl.depthMask(false); gl.bindVertexArray(gvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
    gl.useProgram(prog); gl.uniformMatrix4fv(U.uMVP, false, m.mvp); gl.uniform1f(U.uRefl, 0); gl.disable(gl.BLEND); gl.bindVertexArray(model.vao); if (fast) part(model.nL, model.nT * 3); else part(model.nT * 3, 0);
    gl.enable(gl.BLEND); lastMvp = m.mvp;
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
          if (!raf) draw(); // sylwetka jeszcze się ustawia → tę klatkę rysuje step()
          if (k < 1 && canvas.isConnected) tapeT = requestAnimationFrame(run);
          else tapeT = 0;
          if (!tapeT && tagsEl) { tapeProg = 1; draw(); tagsEl.classList.add('show'); }
        };
        tapeT = requestAnimationFrame(run);
      } else { tapeProg = 1; tagsEl.classList.add('show'); draw(); }
    } else {
      cancelAnimationFrame(tapeT); tapeT = 0;
      if (tagsEl) tagsEl.remove();
      tapeProg = 1;
      setColors(regenRs);
      draw();
    }
  }
  // ciepło partii 0…1: po treningu 1, stygnie płynnie razem z regeneracją, gotowa = 0
  function warm(r) {
    if (!r || !r.st || r.st === 'green') return [0, 0, 0, 0];
    const p = r.p === undefined ? (r.st === 'red' ? 0.12 : 0.6) : Math.min(1, Math.max(0, r.p)), h = 0.30 + 0.70 * (1 - p);
    return [h, 0, 0, 1];
  }
  function setColors(rs) {
    lastRs = rs || {};
    cols.fill(0);
    GROUPS.forEach((g, i) => cols.set(warm(lastRs[g]), (i + 1) * 4));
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
  const MAIN = 0.5, tint = (f, ex) => (f >= (ex ? 0.99 : MAIN) ? [0, 1, ex ? 1 : 0.75 + 0.25 * Math.min(1, (f - MAIN) / (1 - MAIN)), 1] : [0, 1, 0, 1]);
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
    cols.fill(0); for (const [g, f] of idx) cols.set([0, 1, 0.75 + 0.25 * Math.min(1, f), 1], g * 4);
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
    redraw: () => draw(raf || tapeT || colT ? 0 : 2), // stojąca sylwetka od razu gęsta (kopia obrazu, powrót)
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
