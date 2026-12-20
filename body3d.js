// Siłka — sylwetka 3D (WebGL, bez bibliotek).
// Model: prawdziwe mięśnie i kości z BodyParts3D (© The Database Center for Life Science, CC BY 4.0),
// przerobione skryptem `tools/convert_bodyparts3d.py` na lekki plik `body.bin` (15 partii + szare tło).
// Palec: obrót tylko w poziomie (od v1.7; pionowy ruch przewija stronę, po przybliżeniu przesuwa sylwetkę) · dwa palce:
// przybliżanie i przesuwanie · dotknięcie: podświetlenie + wiersz pod sylwetką → ćwiczenia i rekordy partii.
// Bez głowy (v1.7, wzór od Grega): wszystko powyżej połowy szyi jest ucinane w shaderze (CUT).
// Brak WebGL albo pliku → płaska mapa (bodyMap w body.js).
'use strict';

const Body3D = (() => {
  // Kolejność = numery partii w body.bin (1..15). 0 = mięsień bez partii i warstwa pod mięśniami, 16 = jasne ścięgno/powięź
  // (od v1.4; wcześniej kość), 17 = skóra (głowa, dłonie, stopy) — w kolorze mięśni, żeby nie wyglądała jak manekin.
  const GROUPS = ['Klatka', 'Przód barków', 'Bok i tył barków', 'Biceps', 'Triceps', 'Przedramiona', 'Brzuch',
    'Najszersze', 'Kaptury i środek pleców', 'Dolne plecy', 'Pośladki', 'Przód uda', 'Tył uda', 'Łydki', 'Przywodziciele'];
  const NG = 18, BONE = 16, SKIN = 17;
  // Szaro-zielony = „gotowe” i mięśnie bez partii (jeden kolor — mięśnie zlewają się jak w atlasie, v1.4).
  // v2.1: motywy kolorów sylwetki (base = mięśnie i skóra, bone = ścięgna, tint = jak mocno kolor regeneracji barwi mięsień,
  // ready = kolor „gotowe” (null = z body.js), rim = poświata na krawędziach, sel = podświetlenie dotkniętej partii).
  const THEMES = {
    classic: { base: [0.55, 0.62, 0.585], bone: [0.66, 0.7, 0.67], tint: { green: 0, orange: 0.55, red: 0.68 }, ready: null, rim: [0, 0, 0], sel: [0.62, 0.8, 1.0] },
    graphite: { base: [0.4, 0.41, 0.43], bone: [0.5, 0.51, 0.52], tint: { green: 0, orange: 0.66, red: 0.78 }, ready: null, rim: [0.3, 0.42, 0.08], sel: [0.83, 1.0, 0.36] },
    titan: { base: [0.72, 0.73, 0.75], bone: [0.82, 0.82, 0.82], tint: { green: 0, orange: 0.62, red: 0.74 }, ready: null, rim: [0.06, 0.06, 0.06], sel: [0.71, 0.95, 0.24] },
    neon: { base: [0.25, 0.27, 0.28], bone: [0.33, 0.35, 0.35], tint: { green: 0.55, orange: 0.78, red: 0.86 }, ready: '#B5F23D', rim: [0.4, 0.55, 0.12], sel: [0.9, 1.0, 0.5] },
  };
  let TH = THEMES.titan; // v2.1: wybór Grega (2026-12-10) — jasne srebro, kolor tylko na zmęczonych mięśniach
  // v2.0.1 (Greg): przybliżenie max 1,75× (było 6×) — od ok. 2× widać poszarpane brzegi kolorów partii (test 1,5–6×).
  const FOV = 22 * Math.PI / 180, ZOOM_MAX = 1.75, TURN = Math.PI / 300;
  let CUT = 1392; // mm (oś z modelu: stopy ok. −78, czubek głowy 1641) — cięcie w połowie szyi
  const URL_BIN = 'body.bin';

  // ---------- Macierze 4×4 (kolumnowo, jak w WebGL) ----------
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  };
  const rotX = (t) => { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const rotY = (t) => { const c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const persp = (fov, asp, n, f) => {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  };

  // ---------- Shadery ----------
  const VS = `attribute vec3 aP; attribute vec3 aN; attribute float aG;
uniform mat4 uMVP; uniform mat3 uNR; uniform vec3 uLo; uniform float uSc;
uniform vec3 uCol[${NG}]; uniform float uSel;
varying vec3 vN; varying vec3 vC; varying float vS; varying float vZ;
void main() {
  vec3 p = uLo + aP * uSc;
  vZ = p.z;
  vC = uCol[int(aG + 0.5)];
  vS = (aG > 0.5 && abs(aG - uSel) < 0.5) ? 1.0 : 0.0;
  vN = uNR * aN;
  gl_Position = uMVP * vec4(p, 1.0);
}`;
  // 2.7.0 (Greg: „sylwetka jak z gry”): światło studyjne — główne z lewej góry, chłodne kontrowe z tyłu, miękkie wypełnienie;
  // połysk Tytan = ostry odblask + odbicie dużego „softboxa” (lustrzany kierunek), obwódka = jasna krawędź sylwetki (Fresnel).
  const FS = `precision highp float;
varying vec3 vN; varying vec3 vC; varying float vS; varying float vZ;
uniform float uPulse; uniform float uCut; uniform vec3 uRim; uniform vec3 uSelC;
void main() {
  if (vZ > uCut) discard; // bez głowy
  float ln = length(vN);
  vec3 n = ln > 1e-4 ? vN / ln : vec3(0.0, 0.0, 1.0);
  if (n.z < 0.0) n = -n; // strona od widza (wnętrze, zawinięty trójkąt) — oświetlona jak przód
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L = normalize(vec3(-0.45, 0.6, 0.66));
  float h = dot(n, L) * 0.5 + 0.5;
  float key = h * h;
  float fill = max(dot(n, normalize(vec3(0.75, 0.05, 0.5))), 0.0) * 0.16;
  float amb = mix(0.24, 0.40, n.y * 0.5 + 0.5); // ciemniej od dołu = głębia
  float fres = 1.0 - max(n.z, 0.0);
  float edge = fres * fres;
  vec3 r = reflect(-V, n);
  float box = smoothstep(0.80, 0.97, dot(r, normalize(vec3(-0.55, 0.7, 0.45)))); // softbox z lewej góry
  float strip = smoothstep(0.86, 0.98, dot(r, normalize(vec3(0.85, 0.25, 0.45)))) * 0.5; // wąski pas z prawej
  float sp = pow(max(dot(n, normalize(L + V)), 0.0), 56.0);
  vec3 c = vC;
  if (vS > 0.5) c = mix(c, uSelC, 0.35 + 0.15 * uPulse);
  vec3 col = c * (amb + 0.68 * key + fill) * (1.0 - 0.22 * edge);
  col += vec3(0.95, 0.97, 1.0) * (0.22 * sp + 0.13 * box + 0.08 * strip);
  float back = max(dot(n, normalize(vec3(0.7, 0.35, -0.6))), 0.0) + 0.35;
  col += vec3(0.62, 0.70, 0.82) * smoothstep(0.45, 0.95, fres) * back * 0.30; // chłodna obwódka od światła z tyłu
  col += uRim * edge;
  gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}`;
  // 2.7.0: miękki cień pod stopami — elipsa na podłodze (obraca się razem z sylwetką, w perspektywie).
  const GVS = `attribute vec2 aQ; uniform mat4 uMVP; uniform vec3 uO; uniform vec2 uR; varying vec2 vQ;
void main() { vQ = aQ; gl_Position = uMVP * vec4(uO + vec3(aQ * uR, 0.0), 1.0); }`;
  const GFS = `precision mediump float; varying vec2 vQ; uniform float uA;
void main() { float d = length(vQ); float a = 1.0 - smoothstep(0.0, 1.0, d); gl_FragColor = vec4(0.0, 0.0, 0.0, uA * a * a); }`;
  // Dotyk: numer partii nie może się „rozmywać” między wierzchołkami (np. ścięgno 16 i mięsień 0 dawały w środku
  // trójkąta 8 = najszersze). v1.7: każdy wierzchołek niesie „głos” na swoją partię (0 = brak), piksel bierze
  // partię najbliższego wierzchołka — bez wartości pośrednich.
  const PVS = `attribute vec3 aP; attribute float aG; uniform mat4 uMVP; uniform vec3 uLo; uniform float uSc;
varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec4 vD; varying float vZ;
void main() {
  float g = (aG > 0.5 && aG < 15.5) ? aG : 0.0;
  vA = vec4(equal(vec4(g), vec4(0.0, 1.0, 2.0, 3.0))); vB = vec4(equal(vec4(g), vec4(4.0, 5.0, 6.0, 7.0)));
  vC = vec4(equal(vec4(g), vec4(8.0, 9.0, 10.0, 11.0))); vD = vec4(equal(vec4(g), vec4(12.0, 13.0, 14.0, 15.0)));
  vec3 p = uLo + aP * uSc; vZ = p.z; gl_Position = uMVP * vec4(p, 1.0);
}`;
  const PFS = `precision mediump float; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec4 vD; varying float vZ; uniform float uCut;
#define T(v, i) if (v > best) { best = v; id = i; }
void main() {
  if (vZ > uCut) discard;
  float best = vA.x, id = 0.0;
  T(vA.y, 1.0) T(vA.z, 2.0) T(vA.w, 3.0) T(vB.x, 4.0) T(vB.y, 5.0) T(vB.z, 6.0) T(vB.w, 7.0)
  T(vC.x, 8.0) T(vC.y, 9.0) T(vC.z, 10.0) T(vC.w, 11.0) T(vD.x, 12.0) T(vD.y, 13.0) T(vD.z, 14.0) T(vD.w, 15.0)
  gl_FragColor = vec4(id / 15.0, 0.0, 0.0, 1.0);
}`;

  // 2.7.0 (Greg: taśmy miarki owinięte wokół ciała w 3D): wstęga z wierzchołków przekroju modelu na wysokości pomiaru.
  // aT = odległość kątowa od przodu ciała (0 przód … 1 tył) — taśma „owija się” od przodu do tyłu (uProg).
  const TVS = `attribute vec3 aP; attribute vec3 aN; attribute float aT;
uniform mat4 uMVP; uniform mat3 uNR; varying vec3 vN; varying float vT;
void main() { vN = uNR * aN; vT = aT; gl_Position = uMVP * vec4(aP, 1.0); }`;
  const TFS = `precision mediump float; varying vec3 vN; varying float vT; uniform float uProg; uniform vec3 uC;
void main() {
  if (vT > uProg) discard;
  float ln = length(vN); vec3 n = ln > 1e-4 ? vN / ln : vec3(0.0, 0.0, 1.0);
  vec3 L = normalize(vec3(-0.45, 0.6, 0.66));
  float d = dot(n, L) * 0.5 + 0.5;
  float s = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 24.0) * 0.3;
  gl_FragColor = vec4(uC * (0.42 + 0.7 * d) + vec3(s), 1.0);
}`;
  // Miejsca pomiarów (mm w modelu): klucz, wysokość, zakres x (strona ciała). x > 0 = lewa strona ciała (prawa na ekranie).
  const TAPES = [
    ['shoulders', 1270, -300, 300, 9], ['chest', 1180, -172, 172, 9], ['waist', 985, -150, 150, 9], ['hips', 815, -170, 170, 9],
    ['armL', 1060, 165, 300, 7], ['armR', 1060, -300, -165, 7], ['foreL', 930, 160, 300, 7], ['foreR', 930, -300, -160, 7],
    ['thighL', 600, 2, 200, 7], ['thighR', 600, -200, -2, 7], ['calfL', 290, 2, 200, 7], ['calfR', 290, -200, -2, 7],
  ];
  const NB = 64;
  function buildTapes(P, lo, sc) {
    const pts = TAPES.map(() => []);
    for (let v = 0; v < P.length; v += 3) {
      const z = lo[2] + P[v + 2] * sc;
      for (let i = 0; i < TAPES.length; i++) {
        const t = TAPES[i];
        if (Math.abs(z - t[1]) >= 6) continue;
        const x = lo[0] + P[v] * sc;
        if (x >= t[2] && x <= t[3]) pts[i].push(x, lo[1] + P[v + 1] * sc);
      }
    }
    const data = [], out = {};
    TAPES.forEach(([k, z, , , h], i) => {
      const q = pts[i];
      if (q.length < 20) return;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let j = 0; j < q.length; j += 2) { x0 = Math.min(x0, q[j]); x1 = Math.max(x1, q[j]); y0 = Math.min(y0, q[j + 1]); y1 = Math.max(y1, q[j + 1]); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = new Float32Array(NB);
      for (let j = 0; j < q.length; j += 2) {
        const dx = q[j] - cx, dy = q[j + 1] - cy, b = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * NB) % NB;
        r[b] = Math.max(r[b], Math.hypot(dx, dy));
      }
      for (let b = 0; b < NB; b++) if (!r[b]) { // puste przedziały: średnia najbliższych pełnych
        let a = 1, c = 1;
        while (!r[(b - a + NB) % NB] && a < NB) a++;
        while (!r[(b + c) % NB] && c < NB) c++;
        r[b] = (r[(b - a + NB) % NB] * c + r[(b + c) % NB] * a) / (a + c);
      }
      const sm = r.map((v, b) => (r[(b + NB - 1) % NB] + 2 * v + r[(b + 1) % NB]) / 4);
      const start = data.length / 7;
      let fx = 0, fy = 0, fd = -2, lx = 0, ly = 0;
      for (let b = 0; b <= NB; b++) {
        const bb = b % NB, a = ((bb + 0.5) / NB) * 2 * Math.PI - Math.PI, rr = Math.max(r[bb] + 2, sm[bb] + 4);
        const ux = Math.cos(a), uy = Math.sin(a), x = cx + ux * rr, y = cy + uy * rr;
        const t = Math.abs(Math.atan2(x - cx, -(y - cy))) / Math.PI;
        data.push(x, y, z + h, ux, uy, 0, t, x, y, z - h, ux, uy, 0, t);
        if (-uy > fd) { fd = -uy; fx = x; fy = y; } // przód ciała = y ujemne
        if (k.endsWith('L') ? x > lx || !lx : x < lx || !lx) { lx = x; ly = y; }
      }
      out[k] = { start, n: (NB + 1) * 2, front: [fx, fy, z], side: [lx, ly, z] };
    });
    return { data: new Float32Array(data), list: out };
  }

  // ---------- Stan ----------
  let canvas = null, gl = null, prog = null, pprog = null, tprog = null, gprog = null, gbuf = null, U = {}, PU = {}, TU = {}, GU = {}, state = null;
  let regenRs = {}, mode = 'regen', tapeProg = 1, tapeT = 0, tagsEl = null, tagList = [], lastMvp = null, infoDef = '';
  let model = null, loading = null, failed = false, slotEl = null, infoEl = null, tipEl = null, msgEl = null, lastRs = {};
  let yaw = 0, pitch = 0, zoom = 1, panX = 0, panY = 0, sel = -1, pulse = 0, introDone = false;
  const cols = new Float32Array(NG * 3);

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
  function init() {
    if (state !== null) return state;
    state = false;
    try {
      canvas = document.createElement('canvas');
      canvas.className = 'b3-canvas';
      const opt = { antialias: true, alpha: true };
      gl = canvas.getContext('webgl2', opt) || canvas.getContext('webgl', opt);
      if (!gl) return false;
      const gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
      if (!gl2 && !gl.getExtension('OES_element_index_uint')) return false;
      prog = program(VS, FS, ['uMVP', 'uNR', 'uLo', 'uSc', 'uCol', 'uSel', 'uPulse', 'uCut', 'uRim', 'uSelC'], U);
      pprog = program(PVS, PFS, ['uMVP', 'uLo', 'uSc', 'uCut'], PU);
      tprog = program(TVS, TFS, ['uMVP', 'uNR', 'uProg', 'uC'], TU);
      gprog = program(GVS, GFS, ['uMVP', 'uO', 'uR', 'uA'], GU);
      gbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enable(gl.DEPTH_TEST);
      bindEvents();
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); state = false; });
      state = true;
    } catch (err) {
      console.warn('Siłka 3D:', err);
      state = false;
    }
    return state;
  }

  // ---------- Model z pliku body.bin ----------
  // Układ GGB2: 'GGB2', nV, nT, liczba siatek (uint32), lo[3], skala (float32); tabela siatek (początek, wierzchołki,
  // trójkąty — uint32 ×3); pozycje uint16×3; partie uint8; (wyrównanie do 2); indeksy uint16 liczone od początku siatki.
  function parse(buf) {
    const dv = new DataView(buf);
    if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'GGB2') throw new Error('zły plik');
    const nV = dv.getUint32(4, true), nT = dv.getUint32(8, true), nM = dv.getUint32(12, true);
    const lo = [dv.getFloat32(16, true), dv.getFloat32(20, true), dv.getFloat32(24, true)], sc = dv.getFloat32(28, true);
    let off = 32;
    const meshes = [];
    for (let i = 0; i < nM; i++, off += 12) meshes.push([dv.getUint32(off, true), dv.getUint32(off + 8, true)]);
    const P = new Uint16Array(buf.slice(off, off + nV * 6)); off += nV * 6;
    const G = new Uint8Array(buf, off, nV); off += nV; off += off & 1;
    const L = new Uint16Array(buf.slice(off, off + nT * 6));
    const I = new Uint32Array(nT * 3);
    let k = 0;
    for (const [base, tris] of meshes) for (let e = k + tris * 3; k < e; k++) I[k] = L[k] + base;
    // Normalne z trójkątów (gładkie w obrębie każdego mięśnia/kości — w pliku wierzchołki się nie współdzielą).
    const acc = new Float32Array(nV * 3);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      acc[a] += nx; acc[a + 1] += ny; acc[a + 2] += nz;
      acc[b] += nx; acc[b + 1] += ny; acc[b + 2] += nz;
      acc[c] += nx; acc[c + 1] += ny; acc[c + 2] += nz;
    }
    const N = new Int8Array(nV * 4);
    for (let v = 0; v < nV; v++) {
      const x = acc[v * 3], y = acc[v * 3 + 1], z = acc[v * 3 + 2], l = Math.hypot(x, y, z) || 1;
      N[v * 4] = Math.round(x / l * 127); N[v * 4 + 1] = Math.round(y / l * 127); N[v * 4 + 2] = Math.round(z / l * 127);
    }
    // Środek ciała i wysokość — do kadrowania (bez głowy: góra = cięcie CUT).
    let zMin = 65535, zMax = 0;
    for (let v = 2; v < P.length; v += 3) { if (P[v] < zMin) zMin = P[v]; if (P[v] > zMax) zMax = P[v]; }
    const z0 = lo[2] + zMin * sc, z1 = Math.min(lo[2] + zMax * sc, CUT);
    return { nT, P, G, N, I, lo, sc, center: [0, -105, (z0 + z1) / 2], height: z1 - z0, tapes: buildTapes(P, lo, sc) };
  }
  function upload(m) {
    const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
    m.bP = buf(m.P); m.bN = buf(m.N); m.bG = buf(m.G); m.bI = buf(m.I, gl.ELEMENT_ARRAY_BUFFER);
    m.bT = buf(m.tapes.data); m.tapes.data = null;
    m.P = m.N = m.G = m.I = null; // dane siedzą już w karcie graficznej
  }
  function attrib(p, name, b, size, type, norm, stride) {
    const l = gl.getAttribLocation(p, name);
    if (l < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, size, type, norm, stride, 0);
  }
  // 2.7.0 (6e, szybszy start): model liczy osobny wątek z tym samym kodem parse/buildTapes (ok. 0,2 s na Macu, więcej
  // na iPhonie) — ekran i animacje nie przycinają. Bez wątku (albo przy jego błędzie): liczenie tutaj, po klatce.
  function parseOff(buf) {
    const here = (res, rej) => setTimeout(() => { try { res(parse(buf)); } catch (x) { rej(x); } }, 0);
    return new Promise((res, rej) => {
      let w = null, url = '';
      try {
        const src = `'use strict';const TAPES=${JSON.stringify(TAPES)},NB=${NB},CUT=${CUT};${buildTapes};${parse};` +
          'onmessage=(e)=>{try{const m=parse(e.data);postMessage(m,[m.P.buffer,m.G.buffer,m.N.buffer,m.I.buffer,m.tapes.data.buffer]);}' +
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
    loading = fetch(URL_BIN)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(parseOff)
      .then((m) => {
        clearTimeout(slow); model = m; upload(model); showMsg('');
        if (!reduceMotion()) canvas.classList.add('b3-in'); // sylwetka łagodnie się pojawia (z obrotem na start)
        draw();
      })
      .catch((err) => {
        clearTimeout(slow);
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
  // Model (mm; x = prawo-lewo, y = tył(+)/przód(−), z = góra) → widok: obrót, kadr, przybliżenie, przesunięcie.
  function matrices() {
    const m = model, half = m.height / 2 * 1.1, dist = half / Math.tan(FOV / 2);
    const c = m.center;
    const toWorld = new Float32Array([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, -c[0], -(c[2] - 25), c[1], 1]); // 2.7.0: kadr 1,1 i −25 mm = miejsce na cień pod stopami // x→X, z→Y, −y→Z
    const R = mul(rotX(pitch), rotY(yaw));
    const view = mul(R, toWorld);
    view[14] -= dist;
    const asp = canvas.width / canvas.height;
    const P = persp(FOV, asp, Math.max(50, dist - 1100), dist + 1100);
    const Z = new Float32Array([zoom, 0, 0, 0, 0, zoom, 0, 0, 0, 0, 1, 0, panX, panY, 0, 1]);
    // Z działa na współrzędnych po rzutowaniu: x' = zoom·x + pan·w
    const ZP = mul(Z, P);
    const rw = mul(R, toWorld);
    const NR = new Float32Array([rw[0], rw[1], rw[2], rw[4], rw[5], rw[6], rw[8], rw[9], rw[10]]);
    return { mvp: mul(ZP, view), NR };
  }
  function draw() {
    if (!state || !model || !canvas.isConnected) return;
    // Bez przybliżenia pionowy ruch palca przewija stronę; po przybliżeniu cały dotyk należy do sylwetki.
    const ta = zoom > 1.01 ? 'none' : 'pan-y';
    if (canvas.style.touchAction !== ta) canvas.style.touchAction = ta;
    resize();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { mvp, NR } = matrices();
    drawShadow(mvp);
    gl.useProgram(prog);
    attrib(prog, 'aP', model.bP, 3, gl.UNSIGNED_SHORT, false, 6);
    attrib(prog, 'aN', model.bN, 3, gl.BYTE, true, 4);
    attrib(prog, 'aG', model.bG, 1, gl.UNSIGNED_BYTE, false, 1);
    gl.uniformMatrix4fv(U.uMVP, false, mvp);
    gl.uniformMatrix3fv(U.uNR, false, NR);
    gl.uniform3fv(U.uLo, model.lo);
    gl.uniform1f(U.uSc, model.sc);
    gl.uniform3fv(U.uCol, cols);
    gl.uniform1f(U.uSel, sel);
    gl.uniform1f(U.uPulse, pulse);
    gl.uniform1f(U.uCut, CUT);
    gl.uniform3fv(U.uRim, TH.rim);
    gl.uniform3fv(U.uSelC, TH.sel);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.bI);
    gl.drawElements(gl.TRIANGLES, model.nT * 3, gl.UNSIGNED_INT, 0);
    lastMvp = mvp;
    if (mode === 'meas') { drawTapes(mvp, NR); placeTags(); }
  }
  function drawShadow(mvp) {
    if (!gprog) return;
    gl.useProgram(gprog);
    gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    attrib(gprog, 'aQ', gbuf, 2, gl.FLOAT, false, 0);
    gl.uniformMatrix4fv(GU.uMVP, false, mvp);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    const z = model.center[2] - model.height / 2 - 2, y = model.center[1];
    for (const [rx, ry, a] of [[300, 230, 0.42], [170, 120, 0.5]]) { // szeroki miękki + ciemniejszy rdzeń
      gl.uniform3f(GU.uO, model.center[0], y, z); gl.uniform2f(GU.uR, rx, ry); gl.uniform1f(GU.uA, a);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  // ---------- Miarka (2.7.0): taśmy na ciele + wartości przy nich ----------
  const TAPE_ON = [0.71, 0.95, 0.24], TAPE_OFF = [0.34, 0.35, 0.37];
  function drawTapes(mvp, NR) {
    if (!model.bT || tapeProg <= 0) return;
    gl.useProgram(tprog);
    for (const n of ['aG']) { const l = gl.getAttribLocation(prog, n); if (l >= 0) gl.disableVertexAttribArray(l); }
    const F = 4, st = 7 * F;
    gl.bindBuffer(gl.ARRAY_BUFFER, model.bT);
    const ap = gl.getAttribLocation(tprog, 'aP'), an = gl.getAttribLocation(tprog, 'aN'), at = gl.getAttribLocation(tprog, 'aT');
    gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(an); gl.vertexAttribPointer(an, 3, gl.FLOAT, false, st, 3 * F);
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 1, gl.FLOAT, false, st, 6 * F);
    gl.uniformMatrix4fv(TU.uMVP, false, mvp);
    gl.uniformMatrix3fv(TU.uNR, false, NR);
    gl.uniform1f(TU.uProg, tapeProg);
    const on = new Set(tagList.filter((t) => t.v != null).map((t) => t.key));
    for (const [k, tp] of Object.entries(model.tapes.list)) {
      gl.uniform3fv(TU.uC, on.has(k) ? TAPE_ON : TAPE_OFF);
      gl.drawArrays(gl.TRIANGLE_STRIP, tp.start, tp.n);
    }
    gl.disableVertexAttribArray(at);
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
      cols[side].push({ t, left: Math.max(2, Math.min(W - w - 2, left)), top: y - h / 2, h });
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
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    cols.set(TH.base, 0);
    GROUPS.forEach((g, i) => {
      const st = (lastRs[g] || { st: 'green' }).st;
      const hex = (st === 'green' && TH.ready) || ST[st].color, rgb = [1, 3, 5].map((j) => parseInt(hex.slice(j, j + 2), 16) / 255);
      cols.set(mix(TH.base, rgb, TH.tint[st] || 0), (i + 1) * 3);
    });
    cols.set(TH.bone, BONE * 3);
    cols.set(TH.base, SKIN * 3);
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
    if (GROUPS.every((g, i) => !hot[i] && a.slice((i + 1) * 3, (i + 2) * 3).every((v, k) => Math.abs(v - to[(i + 1) * 3 + k]) < 1e-3))) return;
    const t0 = performance.now() + 350, D = 1200;
    if (colT) cancelAnimationFrame(colT);
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / D)), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      for (let i = 0; i < cols.length; i++) cols[i] = a[i] + (to[i] - a[i]) * e;
      const glow = Math.sin(Math.PI * Math.min(1, Math.max(0, (now - t0 - D * .7) / 700))) * .22; // jedno pulsowanie po przejściu
      if (glow > 0) GROUPS.forEach((g, i) => { if (hot[i]) for (let c = 0; c < 3; c++) { const j = (i + 1) * 3 + c; cols[j] += (1 - cols[j]) * glow; } });
      draw();
      if (now < t0 + D + 700 && canvas.isConnected) colT = requestAnimationFrame(step); else { colT = null; cols.set(to); draw(); }
    };
    colT = requestAnimationFrame(step);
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
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbC); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA4, w, h);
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
    attrib(pprog, 'aP', model.bP, 3, gl.UNSIGNED_SHORT, false, 6);
    attrib(pprog, 'aG', model.bG, 1, gl.UNSIGNED_BYTE, false, 1);
    gl.uniformMatrix4fv(PU.uMVP, false, matrices().mvp);
    gl.uniform3fv(PU.uLo, model.lo);
    gl.uniform1f(PU.uSc, model.sc);
    gl.uniform1f(PU.uCut, CUT);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.bI);
    gl.drawElements(gl.TRIANGLES, model.nT * 3, gl.UNSIGNED_INT, 0);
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
        const v = Math.round(buf[(y * ww + x) * 4] / 17); // numer partii zapisany jako n/15 (działa też przy 4 bitach na kanał)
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
  const HINT = '<span class="b3-hint">Dotknij mięśnia, żeby zobaczyć jego stan</span>';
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
    if (infoEl && tipEl && tipEl.parentNode === infoEl) infoEl.innerHTML = infoDef || HINT;
    if (sel !== -1) { sel = -1; draw(); }
  }
  function select(g, x, y) {
    if (g < 1) { hideTip(); return; }
    sel = g;
    showTip(g);
    const t0 = performance.now();
    const blink = (t) => { const k = (t - t0) / 450; pulse = k < 1 ? Math.sin(k * Math.PI) : 0; draw(); if (k < 1) requestAnimationFrame(blink); };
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
    draw();
    if (more) raf = requestAnimationFrame(step); else lastT = 0;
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
    window.addEventListener('resize', () => { hideTip(); draw(); });
  }

  // 6e: pierwsze wejście na Ciało — kontekst grafiki, shadery i model dopiero po pokazaniu ekranu (wcześniej ok. 0,3–0,6 s
  // pustego ekranu przy starcie). Do tej pory ok() zakłada, że WebGL jest; gdy jednak go nie ma — płaska mapa jak przy błędzie.
  let pend = null;
  const api = {
    ok: () => (state === null ? !!window.WebGLRenderingContext : state),
    el: () => canvas, // v2.3.0: płótno pokazywane pod spodem przy przesuwaniu wstecz
    redraw: draw,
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
    groups: GROUPS,
    // 2.7.0: przełącznik Regeneracja / Miarka bez przebudowy ekranu (kapsuła przesuwa się płynnie)
    mode(m, tags) { if (pend) { pend[3] = Object.assign({}, pend[3], { mode: m, tags }); return; } if (!state || failed) return; infoEl = slotEl && slotEl.parentNode ? slotEl.parentNode.querySelector('#b3-info') : null; infoDef = infoEl ? infoEl.innerHTML : ''; if (!model) { mode = m; tagList = tags || []; return; } hideTip(); setMode(m === 'meas' ? 'meas' : 'regen', tags); },
    _debug: { theme: (k) => { TH = THEMES[k] || TH; setColors(lastRs); draw(); }, pick, select, state: () => ({ yaw, pitch, zoom, panX, panY }), cut: (z) => { CUT = z; draw(); }, view: (v) => { if ('yaw' in v) yaw = v.yaw; if ('pitch' in v) pitch = v.pitch; if ('zoom' in v) zoom = v.zoom; if ('panX' in v) panX = v.panX; if ('panY' in v) panY = v.panY; vel = 0; tween = null; draw(); } },
  };
  return api;
})();
ACTIONS.b3turn = (d) => Body3D.turn(Number(d.y) * Math.PI / 180);
