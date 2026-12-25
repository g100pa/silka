// Siłka — sylwetka 3D (WebGL 2, bez bibliotek).
// 2.8.0: własna rzeźba (każdy mięsień osobną bryłą) z podstawą BodyParts3D (© The Database Center for Life Science, CC BY 4.0),
// ta sama co w natywnej Siłce: `tools/sculpt_body.swift` → `tools/pack_figure.py` → `figure.bin`. Światło jak w natywnej
// (BodyRenderer.swift): trzy lampy studyjne, prawdziwy cień, satynowy metal, odbicie w podłodze, taśmy miarki z podziałką.
// Palec: obrót tylko w poziomie (pionowy ruch przewija stronę, po przybliżeniu przesuwa sylwetkę) · dwa palce:
// przybliżanie i przesuwanie · dotknięcie: podświetlenie + wiersz pod sylwetką → ćwiczenia i rekordy partii.
// Bez głowy (wzór od Grega). Brak WebGL 2 albo pliku → płaska mapa (bodyMap w body.js).
// Znacznik wgrania: 3.0.0-18 (sprawdza go sw.js).
'use strict';

const Body3D = (() => {
  // Kolejność = numery partii w figure.bin (1..15). 0 = mięsień bez partii, 16 = ścięgno, 17 = skóra.
  const GROUPS = ['Klatka', 'Przód barków', 'Bok i tył barków', 'Biceps', 'Triceps', 'Przedramiona', 'Brzuch',
    'Najszersze', 'Kaptury i środek pleców', 'Dolne plecy', 'Pośladki', 'Przód uda', 'Tył uda', 'Łydki', 'Przywodziciele'];
  const NG = 18, CUT = 1392, FLOOR = -78, BH = CUT - FLOOR; // mm: cięcie w połowie szyi, podłoga, wysokość
  // Kolor zmęczonej partii (liniowy) i siła zabarwienia; „gotowe” = czysty Tytan (wybór Grega 2026-12-10).
  const TINT = { red: [0.30, 0.016, 0.014, 0.94], orange: [0.38, 0.092, 0.008, 0.92], green: [0, 0, 0, 0] };
  const FOV = 20 * Math.PI / 180, ZOOM_MAX = 1.75, TURN = Math.PI / 300;
  const URL_BIN = 'figure.bin';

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
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
  // Pozycja (uint16 → mm) i normalna (ośmiościan, 2 liczby) — wspólne dla ciała i cienia.
  const MESH = `layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; layout(location=2) in vec4 aG;
uniform vec3 uLo; uniform float uSc;
vec3 pos() { return uLo + aP * uSc; }
vec3 nor() { vec3 m = vec3(aN, 1.0 - abs(aN.x) - abs(aN.y)); if (m.z < 0.0) m.xy = (1.0 - abs(m.yx)) * vec2(m.x >= 0.0 ? 1.0 : -1.0, m.y >= 0.0 ? 1.0 : -1.0); return normalize(m); }
`;
  const LIGHT = `uniform mat4 uView, uLight; uniform vec3 uKey; uniform sampler2DShadow uSh;
float shade(vec3 p, float bias) {
  vec4 l = uLight * vec4(p, 1.0); vec3 q = vec3(l.xy * 0.5 + 0.5, l.z - bias);
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, v = 0.0;
  for (int k = 0; k < 12; k++) { float r = sqrt((float(k) + 0.5) / 12.0) * 0.0052, t = a + float(k) * 2.399963; v += texture(uSh, vec3(q.xy + r * vec2(cos(t), sin(t)), q.z)); }
  return v / 12.0;
}
vec3 tone(vec3 x) { x *= 0.92; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
`;
  const SVS = HEAD + MESH + `uniform mat4 uLight; void main() { vec4 q = uLight * vec4(pos(), 1.0); gl_Position = vec4(q.xy, q.z * 2.0 - 1.0, 1.0); }`;
  const SFS = HEAD + `void main() {}`;
  const VS = HEAD + MESH + `layout(location=3) in float aD; uniform mat4 uMVP; uniform vec4 uCol[${NG}]; uniform float uSel;
out vec3 vP; out vec3 vN; out float vAO; out vec4 vC; out float vS; out float vD;
void main() {
  vP = pos(); vN = nor(); vD = aD; vAO = aG.y / 255.0; float e = aG.z / 255.0; int k = int(aG.x + 0.5);
  // dwie świecące partie: na granicy po połowie, w środku tylko własny kolor; obok szarej kolor gaśnie na granicy (kolor już pomnożony przez krycie)
  vec4 A = uCol[k], B = uCol[int(aG.w + 0.5)]; float both = min(A.a, B.a) / max(max(A.a, B.a), 0.001);
  vC = vec4(A.rgb * A.a, A.a) * mix(e, 0.5 + 0.5 * e, both) + vec4(B.rgb * B.a, B.a) * (0.5 - 0.5 * e) * both;
  vS = (k > 0 && k < 16 && abs(aG.x - uSel) < 0.5) ? e : 0.0;
  gl_Position = uMVP * vec4(vP, 1.0);
}`;
  const FS = HEAD + LIGHT + `in vec3 vP; in vec3 vN; in float vAO; in vec4 vC; in float vS; in float vD; out vec4 o;
uniform float uSelA, uRefl, uFade;
vec3 spec(vec3 n, vec3 v, vec3 l, float r, vec3 f0) { // połysk satynowego metalu (GGX)
  vec3 h = normalize(v + l); float nl = clamp(dot(n, l), 0.0, 1.0), nv = max(dot(n, v), 0.05), nh = clamp(dot(n, h), 0.0, 1.0), vh = clamp(dot(v, h), 0.0, 1.0), a = r * r, a2 = a * a;
  float d = nh * nh * (a2 - 1.0) + 1.0, k = (r + 1.0) * (r + 1.0) / 8.0;
  return (f0 + (1.0 - f0) * pow(1.0 - vh, 5.0)) * (a2 / (3.14159 * d * d)) * nl / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
}
void main() {
  if (vP.z > ${CUT}.0) discard;
  float fade = 1.0;
  if (uRefl > 0.5) { fade = 1.0 - smoothstep(0.0, 330.0, vP.z - (${FLOOR}.0)); if (fade <= 0.001) discard; fade *= fade * 0.20; }
  vec3 n = normalize(vN), nv = normalize((uView * vec4(n, 0.0)).xyz), V = normalize(-(uView * vec4(vP, 1.0)).xyz);
  if (dot(nv, V) < 0.0) nv = normalize(nv - 2.0 * dot(nv, V) * V);
  float NV = clamp(dot(nv, V), 0.0, 1.0), ao = vAO, sd = shade(vP + n * 3.0, 0.0015);
  vec3 kv = normalize((uView * vec4(uKey, 0.0)).xyz);
  vec3 base = vec3(0.088, 0.092, 0.101) * (1.0 - vC.a) + vC.rgb * (1.0 - uFade * (1.0 - smoothstep(0.0, 0.8, vD))); // ku krawędzi partii ten sam kolor, tylko ciemniejszy
  float sel = vS * uSelA; base = mix(base, vec3(0.19, 0.33, 0.02), sel * 0.94);
  float cav = mix(ao, ao * ao, 0.6), kd = clamp((dot(nv, kv) + 0.10) / 1.10, 0.0, 1.0) * mix(0.10, 1.0, sd);
  vec3 fillD = normalize(vec3(0.92, 0.10, 0.38)), topD = normalize(vec3(0.0, 0.95, 0.30));
  vec3 L = vec3(1.0, 0.975, 0.94) * 2.5 * kd * mix(0.6, 1.0, ao);
  L += vec3(0.60, 0.72, 0.95) * 0.30 * clamp(dot(nv, fillD) * 0.6 + 0.4, 0.0, 1.0) * cav;
  L += vec3(0.86, 0.90, 1.0) * 0.24 * (nv.y * 0.5 + 0.5) * cav;
  vec3 c = base * L, f0 = mix(vec3(0.06), base, 0.45);
  c += spec(nv, V, kv, 0.44, f0) * vec3(1.0, 0.98, 0.95) * 2.6 * mix(0.06, 1.0, sd) * ao;
  c += spec(nv, V, topD, 0.52, f0) * vec3(0.85, 0.92, 1.0) * 0.9 * cav;
  c += spec(nv, V, fillD, 0.40, f0) * vec3(0.68, 0.82, 1.0) * 1.1 * cav;
  float rim = pow(1.0 - NV, 3.0), rl = clamp(dot(nv, normalize(vec3(-0.70, 0.25, -0.67))) + 0.35, 0.0, 1.0), rr = clamp(dot(nv, normalize(vec3(0.80, 0.25, -0.55))) + 0.35, 0.0, 1.0);
  c += rim * ao * (vec3(0.90, 0.95, 1.0) * 0.42 * rl + vec3(0.62, 0.80, 1.0) * 0.70 * rr);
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
  function buildTapes(P, lo, sc) {
    const pts = TAPES.map(() => []), N = 144, data = [], list = {};
    for (let v = 0; v < P.length; v += 4) {
      const z = lo[2] + P[v + 2] * sc;
      for (let i = 0; i < TAPES.length; i++) {
        const t = TAPES[i];
        if (Math.abs(z - t[1]) >= t[4]) continue;
        const x = lo[0] + P[v] * sc;
        if (x >= t[2] && x <= t[3]) pts[i].push([x, lo[1] + P[v + 1] * sc]);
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
      const SH = ['uView', 'uLight', 'uKey', 'uSh'];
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
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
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
  // SLW1 (po rozpakowaniu gzip, zapis: tools/pack_figure.py): 'SLW1', nV, nT (uint32), lo[3], skala (float32); potem różnice
  // w zygzaku, bajty osobno: pozycja x, y, z (16 bitów), normalna (ośmiościan, 2 × 12 bitów), partia, światło (AO),
  // pewność partii (po 8), trójkąty: ile wierzchołków wstecz od najnowszego (0 = nowy, 24 bity).
  function parse(buf) {
    const dv = new DataView(buf), B = new Uint8Array(buf);
    if (String.fromCharCode(B[0], B[1], B[2], B[3]) !== 'SLW1') throw new Error('zły plik');
    const nV = dv.getUint32(4, true), nT = dv.getUint32(8, true), lo = [12, 16, 20].map((o) => dv.getFloat32(o, true)), sc = dv.getFloat32(24, true);
    let off = 28;
    const col = (out, st, at, bits, map) => {
      const m = (1 << bits) - 1, two = bits > 8, hi = off + nV; let p = 0;
      for (let i = 0; i < nV; i++) { const z = two ? B[off + i] | B[hi + i] << 8 : B[off + i]; p = (p + (z & 1 ? m - (z >> 1) : z >> 1)) & m; out[i * st + at] = map ? map(p) : p; }
      off += two ? nV * 2 : nV;
    };
    const P = new Uint16Array(nV * 4), N = new Int16Array(nV * 2), G = new Uint8Array(nV * 4), I = new Uint32Array(nT * 3), n12 = (p) => Math.max(-32767, (p << 4) + 8 - 32768);
    for (let c = 0; c < 3; c++) col(P, 4, c, 16);
    for (let c = 0; c < 2; c++) col(N, 2, c, 12, n12);
    for (let c = 0; c < 3; c++) col(G, 4, c, 8);
    const n = nT * 3; let top = 0;
    for (let i = 0; i < n; i++) { const d = B[off + i] | B[off + n + i] << 8 | B[off + 2 * n + i] << 16; I[i] = d ? top - d : top++; }
    // Sąsiad po drugiej stronie granicy (G[3]): siatka jest cięta wzdłuż linii, więc leżą na niej pary wierzchołków w tym samym
    // miejscu; od nich numer rozchodzi się warstwami po pasie przy granicy. Bez tego między dwiema świecącymi partiami zostaje szara nitka.
    const known = new Uint8Array(nV), pair = new Map();
    for (let i = 0; i < nV; i++) {
      G[i * 4 + 3] = G[i * 4]; if (G[i * 4 + 2]) continue;
      const key = (P[i * 4] * 65536 + P[i * 4 + 1]) * 65536 + P[i * 4 + 2], j = pair.get(key);
      if (j === undefined) pair.set(key, i);
      else if (G[j * 4] !== G[i * 4]) { G[i * 4 + 3] = G[j * 4]; known[i] = 1; if (!known[j]) { G[j * 4 + 3] = G[i * 4]; known[j] = 1; } }
    }
    let band = [];
    for (let t = 0; t < n; t += 3) if (G[I[t] * 4 + 2] < 255 || G[I[t + 1] * 4 + 2] < 255 || G[I[t + 2] * 4 + 2] < 255) band.push(t);
    for (let more = true; more;) {
      more = false; const layer = [];
      band = band.filter((t) => {
        const k = known[I[t]] ? I[t] : known[I[t + 1]] ? I[t + 1] : known[I[t + 2]] ? I[t + 2] : -1; if (k < 0) return true;
        for (let c = 0; c < 3; c++) { const i = I[t + c]; if (!known[i]) layer.push(i, G[k * 4 + 3]); }
        return false;
      });
      for (let q = 0; q < layer.length; q += 2) if (!known[layer[q]]) { G[layer[q] * 4 + 3] = layer[q + 1]; known[layer[q]] = 1; more = true; }
    }
    // Droga po krawędziach siatki od granicy partii w głąb mięśnia (0 na linii, 255 od 40 mm), na koniec lekko wygładzona: od niej
    // kolor ciemnieje ku krawędziom. Ta sama metoda co w GSiłce (BodyMesh.findDepth); pasma bez zmian są pomijane, żeby było szybko.
    const far = 40 / sc, d = new Float32Array(nV), len = new Float32Array(n);
    for (let i = 0; i < nV; i++) d[i] = G[i * 4 + 2] ? far : 0;
    const gap = (a, b) => { const x = P[a * 4] - P[b * 4], y = P[a * 4 + 1] - P[b * 4 + 1], z = P[a * 4 + 2] - P[b * 4 + 2]; return Math.sqrt(x * x + y * y + z * z); };
    for (let t = 0; t < n; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; len[t] = gap(a, b); len[t + 1] = gap(b, c); len[t + 2] = gap(c, a); }
    for (let turn = 0, more = true; more && turn < 40; turn++) {
      more = false;
      for (let s = 0; s < n; s += 3) {
        const t = turn % 2 ? n - 3 - s : s, a = I[t], b = I[t + 1], c = I[t + 2], da = d[a], db = d[b], dc = d[c];
        if (da >= far && db >= far && dc >= far) continue;
        const x = Math.min(da, db + len[t], dc + len[t + 2]), y = Math.min(db, x + len[t], dc + len[t + 1]), z = Math.min(dc, y + len[t + 1], x + len[t + 2]);
        if (x < da - 0.01 / sc || y < db - 0.01 / sc || z < dc - 0.01 / sc) { d[a] = x; d[b] = y; d[c] = z; more = true; }
      }
    }
    const sum = new Float32Array(nV), cnt = new Float32Array(nV);
    for (let q = 0; q < 6; q++) {
      sum.set(d); cnt.fill(1);
      for (let t = 0; t < n; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; sum[a] += d[b] + d[c]; sum[b] += d[a] + d[c]; sum[c] += d[a] + d[b]; cnt[a] += 2; cnt[b] += 2; cnt[c] += 2; }
      for (let i = 0; i < nV; i++) if (G[i * 4 + 2]) d[i] = sum[i] / cnt[i];
    }
    const D = new Uint8Array(nV);
    for (let i = 0; i < nV; i++) D[i] = Math.min(255, d[i] / far * 255);
    return { nT, P, G, N, I, D, lo, sc, tapes: buildTapes(P, lo, sc) };
  }
  function upload(m) {
    const buf = (data, target = gl.ARRAY_BUFFER) => { gl.bindBuffer(target, gl.createBuffer()); gl.bufferData(target, data, gl.STATIC_DRAW); };
    const at = (l, size, type, norm, stride, o = 0) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, norm, stride, o); };
    m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
    buf(m.P); at(0, 3, gl.UNSIGNED_SHORT, false, 8); buf(m.N); at(1, 2, gl.SHORT, true, 4); buf(m.G); at(2, 4, gl.UNSIGNED_BYTE, false, 4); buf(m.D); at(3, 1, gl.UNSIGNED_BYTE, true, 1);
    buf(m.I, gl.ELEMENT_ARRAY_BUFFER);
    m.tvao = gl.createVertexArray(); gl.bindVertexArray(m.tvao);
    buf(m.tapes.data); at(0, 4, gl.FLOAT, false, 32); at(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
    m.z = Array.from({ length: NG }, () => [Infinity, -Infinity]); // wysokość partii — do kadru w still()
    for (let i = 0; i < m.G.length; i += 4) { const q = m.z[Math.min(NG - 1, m.G[i])], z = m.lo[2] + m.P[i + 2] * m.sc; if (z < q[0]) q[0] = z; if (z > q[1]) q[1] = z; }
    m.tapes.data = m.P = m.N = m.G = m.D = m.I = null; // dane siedzą już w karcie graficznej
  }
  // 2.7.0 (6e, szybszy start): model liczy osobny wątek z tym samym kodem parse/buildTapes (ok. 0,2 s na Macu, więcej
  // na iPhonie) — ekran i animacje nie przycinają. Bez wątku (albo przy jego błędzie): liczenie tutaj, po klatce.
  function parseOff(buf) {
    const here = (res, rej) => setTimeout(() => { try { res(parse(buf)); } catch (x) { rej(x); } }, 0);
    return new Promise((res, rej) => {
      let w = null, url = '';
      try {
        const src = `'use strict';const TAPES=${JSON.stringify(TAPES)};${buildTapes};${parse};` +
          'onmessage=(e)=>{try{const m=parse(e.data);postMessage(m,[m.P.buffer,m.G.buffer,m.N.buffer,m.D.buffer,m.I.buffer,m.tapes.data.buffer]);}' +
          'catch(x){postMessage({err:String(x&&x.message||x)});}};';
        url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        w = new Worker(url);
      } catch (e) { if (url) URL.revokeObjectURL(url); here(res, rej); return; }
      const end = () => { w.terminate(); URL.revokeObjectURL(url); };
      w.onmessage = (e) => { end(); if (e.data && e.data.err) rej(new Error(e.data.err)); else res(e.data); };
      w.onerror = (e) => { e.preventDefault(); end(); here(res, rej); };
      w.postMessage(buf); // kopia, nie przekazanie — przy błędzie wątku bufor zostaje do liczenia tutaj
    });
  }
  function load() {
    if (loading) return loading;
    const slow = setTimeout(() => { if (!model && !failed) showMsg('Wczytuję sylwetkę…'); }, 700); // napis tylko na wolnym telefonie
    const me = loading = fetch(URL_BIN)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
      .then(parseOff)
      .then((m) => {
        clearTimeout(slow);
        if (loading !== me) return; // kontekst przepadł w trakcie — model wczyta się do nowego płótna
        model = m; upload(model); showMsg('');
        if (!reduceMotion()) canvas.classList.add('b3-in'); // sylwetka łagodnie się pojawia (z obrotem na start)
        draw();
      })
      .catch((err) => {
        clearTimeout(slow);
        if (loading !== me) return;
        console.warn('Siłka 3D — model:', err);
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
    const dpr = Math.min(window.devicePixelRatio || 1, 3); // 2.7.0: pełna rozdzielczość (było do 2×)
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
    const k0 = V3.norm([-0.70, -0.56, 0.62]), key = [cy * k0[0] + sy * k0[1], -sy * k0[0] + cy * k0[1], k0[2]]; // z lewej, z przodu i z góry
    const lx = V3.norm(V3.cross([0, 0, 1], key)), ly = V3.cross(key, lx), M = [0, 0, 640], rad = 830, dv = (q, d) => q.map((x) => x / d);
    const light = rows([...dv(lx, rad), -V3.dot(lx, M) / rad], [...dv(ly, rad), -V3.dot(ly, M) / rad], [...dv(key, -2 * rad), 0.5 + V3.dot(key, M) / (2 * rad)], [0, 0, 0, 1]);
    return { mvp: mul(P, view), view, key, light };
  }
  const FLIP = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 2 * FLOOR, 1]); // odbicie w podłodze
  function lit(U1, m) { gl.uniformMatrix4fv(U1.uMVP, false, m.mvp); gl.uniformMatrix4fv(U1.uView, false, m.view); gl.uniformMatrix4fv(U1.uLight, false, m.light); gl.uniform3fv(U1.uKey, m.key); gl.uniform1i(U1.uSh, 0); }
  function draw(off) {
    if (!state || !model || (!canvas.isConnected && off !== 1)) return;
    // Bez przybliżenia pionowy ruch palca przewija stronę; po przybliżeniu cały dotyk należy do sylwetki.
    const ta = zoom > 1.01 ? 'none' : 'pan-y';
    if (canvas.style.touchAction !== ta) canvas.style.touchAction = ta;
    if (off !== 1) resize();
    const m = matrices(), tris = () => gl.drawElements(gl.TRIANGLES, model.nT * 3, gl.UNSIGNED_INT, 0);
    gl.disable(gl.BLEND); gl.depthMask(true);
    // cień
    gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, shFb); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sprog); gl.uniformMatrix4fv(SU.uLight, false, m.light); gl.uniform3fv(SU.uLo, model.lo); gl.uniform1f(SU.uSc, model.sc);
    gl.bindVertexArray(model.vao); tris();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // odbicie → podłoga → ciało
    gl.useProgram(prog); lit(U, m); gl.uniform3fv(U.uLo, model.lo); gl.uniform1f(U.uSc, model.sc); gl.uniform4fv(U.uCol, cols);
    gl.uniform1f(U.uSel, sel); gl.uniform1f(U.uSelA, sel > 0 ? pulse : 0);
    gl.uniform1f(U.uFade, 0.22 + 0.38 * (0.5 + 0.5 * Math.cos(yaw))); // przód 0,6, tył 0,22 (Greg: na plecach mocniejszy robił smugi)
    gl.uniformMatrix4fv(U.uMVP, false, mul(m.mvp, FLIP)); gl.uniform1f(U.uRefl, 1); tris();
    gl.useProgram(gprog); lit(GU, m); gl.depthMask(false); gl.bindVertexArray(gvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
    gl.useProgram(prog); gl.uniformMatrix4fv(U.uMVP, false, m.mvp); gl.uniform1f(U.uRefl, 0); gl.bindVertexArray(model.vao); tris();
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
  function still(parts, ex, W, H) {
    if (!state || !model || !W || !H || !canvas) return null;
    const idx = parts.map((p) => [GROUPS.indexOf(p.g) + 1, p.f]).filter((x) => x[0] > 0), strong = idx.filter((x) => x[1] >= 0.25), use = strong.length ? strong : idx;
    if (!idx.length) return null;
    const keep = { yaw, pitch, zoom, panX, panY, mode, sel, cols: Float32Array.from(cols), w: canvas.width, h: canvas.height };
    const zs = use.map((x) => model.z[x[0]]), lo = Math.min(...zs.map((z) => z[0])), hi = Math.max(...zs.map((z) => z[1]));
    const sides = [false, true].filter((b) => idx.some((x) => BACK.has(GROUPS[x[0] - 1]) === b)), one = sides.length === 1;
    const w = one ? W : W / 2, dpr = Math.min(window.devicePixelRatio || 1, 3), bot = FLOOR - 40, top = CUT + 20;
    const span = Math.min(top - bot, Math.max(one ? 760 : 680 * H / w, hi - lo + 170)), mid = Math.min(top - span / 2, Math.max(bot + span / 2, (lo + hi) / 2));
    const col = (f) => [0.24, 0.42, 0.02, ex ? (f >= 0.99 ? 0.95 : 0.14 + 0.3 * f) : 0.03 + 0.92 * f * f * f]; // limonka: im mocniej pracowała partia, tym pełniejsza
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(H * dpr); mode = 'regen'; sel = -1; pitch = 0;
    const snap = () => { draw(1); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; };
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
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); mode = 'regen'; sel = -1; pitch = 0;
    const at = (z) => { const m = matrices().mvp; return (m[9] * z + m[13]) / (m[11] * z + m[15]); };
    yaw = back ? Math.PI - turn : turn; panX = panY = 0; zoom = 1; zoom = 2 / (at(mid + span / 2) - at(mid - span / 2)); panY = -at(mid);
    cols.fill(0); for (const [g, f] of idx) cols.set([0.24, 0.42, 0.02, 0.3 + 0.65 * f * f], g * 4);
    draw(1);
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0);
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
    gl.bindVertexArray(model.vao); gl.drawElements(gl.TRIANGLES, model.nT * 3, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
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
  let slide = null, gest = null, vel = 0, raf = 0, tween = null, lastT = 0, lastTap = 0;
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
    draw(); knob();
    if (more) raf = requestAnimationFrame(step); else lastT = 0;
  }
  // Suwak obrotu: 0 = przód, 0,5 = bok, 1 = tył; oba profile to środek toru.
  const rem = () => yaw - Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI;
  function knob() {
    const el = document.querySelector('.b3-turn'); if (!el) return;
    const t = Math.min(1, Math.abs(rem()) / Math.PI);
    el.lastElementChild.style.setProperty('--x', `${(t * 120).toFixed(1)}px`);
    const v = Math.round(t * 100); if (el.getAttribute('aria-valuenow') !== String(v)) { el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', t < 0.25 ? 'Przód' : t > 0.75 ? 'Tył' : 'Bok'); }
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
    el: () => canvas, // v2.3.0: płótno pokazywane pod spodem przy przesuwaniu wstecz
    redraw: () => draw(),
    still, thumb, // 2.8.0: obrazek mięśni
    ready: () => (init() ? (model ? Promise.resolve(true) : load().then(() => !!model)) : Promise.resolve(false)),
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
        knob();
      };
      if (model) start(); else load().then(() => { if (model) start(); });
      return true;
    },
    turn(target) {
      // v2.2.2 (Greg): przyciski zawsze obracają ciało w prawo (+90° na krok; v2.1.0–2.2.1 było w lewo):
      // Przód → Bok → Tył → Bok (drugi profil) → Przód. „Bok” bierze profil, do którego dojdzie obrót w prawo.
      const Q = Math.PI / 2, TAU = 2 * Math.PI;
      if (Math.abs(target - Q) < 1e-6) { const c = Math.cos(yaw); target = c > 0.05 ? Q : c < -0.05 ? -Q : Math.sin(yaw) > 0 ? Q : -Q; }
      let d = (target - yaw) % TAU;
      if (d < -1e-6) d += TAU;
      // Greg: z boku na Przód albo Tył — do najbliższego (−90° zamiast +270°); z przodu i z tyłu dalej w prawo.
      if (Math.abs(Math.cos(yaw)) <= 0.05 && Math.abs(Math.sin(target)) < 1e-6 && d > Math.PI + 1e-6) d -= TAU;
      if (Math.abs(d) < 1e-6) d = 0;
      hideTip(); animate({ yaw: yaw + d, pitch: 0 }, 450 + 200 * Math.abs(d) / Q, true);
    },
    // Suwak pod palcem: ciało zostaje po tej stronie, po której było (bez skoku na drugi profil).
    slideStart() { const q = rem(); slide = { base: yaw - q, dir: q < -0.02 ? -1 : 1 }; tween = null; vel = 0; hideTip(); return Math.abs(q) / Math.PI; },
    slideTo(t) { if (!slide) return; yaw = slide.base + slide.dir * Math.min(1, Math.max(0, t)) * Math.PI; tween = null; vel = 0; knob(); kick(); },
    slideEnd() { // blisko przodu, boku albo tyłu (15°) dociąga do równego kąta
      if (!slide) return; slide = null;
      const Q = Math.PI / 2, to = Math.round(yaw / Q) * Q; if (Math.abs(to - yaw) > 0.002 && Math.abs(to - yaw) < 0.262) animate({ yaw: to }, 260, true);
    },
    groups: GROUPS,
    // 2.7.0: przełącznik Regeneracja / Miarka bez przebudowy ekranu (kapsuła przesuwa się płynnie)
    mode(m, tags) { if (pend) { pend[3] = Object.assign({}, pend[3], { mode: m, tags }); return; } if (!state || failed) return; infoEl = slotEl && slotEl.parentNode ? slotEl.parentNode.querySelector('#b3-info') : null; infoDef = infoEl ? infoEl.innerHTML : ''; if (!model) { mode = m; tagList = tags || []; return; } hideTip(); setMode(m === 'meas' ? 'meas' : 'regen', tags); },
    _debug: { pick, select, state: () => ({ yaw, pitch, zoom, panX, panY }), view: (v) => { if ('yaw' in v) yaw = v.yaw; if ('pitch' in v) pitch = v.pitch; if ('zoom' in v) zoom = v.zoom; if ('panX' in v) panX = v.panX; if ('panY' in v) panY = v.panY; vel = 0; tween = null; draw(); } },
  };
  return api;
})();
// Suwak obrotu sylwetki: przeciąganie obraca, stuknięcie w tor ustawia przód, bok albo tył.
document.addEventListener('pointerdown', (e) => {
  const el = e.isPrimary && !e.button && e.target.closest && e.target.closest('.b3-turn');
  if (!el) return;
  const id = e.pointerId, x0 = e.clientX; let from = null;
  try { el.setPointerCapture(id); } catch (x) { /* palec już puszczony */ }
  const move = (v) => {
    if (v.pointerId !== id) return;
    const dx = v.clientX - x0;
    if (from === null) { if (Math.abs(dx) < 4) return; from = Body3D.slideStart(); el.classList.add('on'); }
    Body3D.slideTo(from + dx / 120);
  };
  const end = (v) => {
    if (v.pointerId !== id) return;
    for (const [k, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) el.removeEventListener(k, f);
    el.classList.remove('on');
    if (from !== null) Body3D.slideEnd();
    else if (v.type === 'pointerup') Body3D.turn(Math.min(2, Math.max(0, Math.round((v.clientX - el.getBoundingClientRect().left - 36) / 60))) * Math.PI / 2);
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
});
document.addEventListener('keydown', (e) => {
  if (!e.target.classList || !e.target.classList.contains('b3-turn') || !/^Arrow(Left|Right)$/.test(e.key)) return;
  e.preventDefault(); const now = Math.round((Number(e.target.getAttribute('aria-valuenow')) || 0) / 50);
  Body3D.turn(Math.min(2, Math.max(0, now + (e.key === 'ArrowRight' ? 1 : -1))) * Math.PI / 2);
});
