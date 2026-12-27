// Siłka 3.0.0 — kamień milowy jako talerz z logo; materiał = rzadkość (0 brąz, 1 srebro, 2 złoto, 3 platyna, 4 diament, 5 komplet grupy).
// Obrazy liczy ten sam shader co w natywnej (`tools/export_medals.sh`); wszystkie leżą w jednym `medals.bin`. Liczba jest osobno w HTML.
// Znacznik wgrania: 3.0.0-37 (sprawdza go sw.js).
'use strict';
let medalBlob = null;
/// Zanim plik się wczyta, obraz jest pusty (`data:,m-nazwa`); po wczytaniu medalLoad podmienia puste w otwartym oknie.
const medalImg = (k) => (medalBlob && medalBlob[k]) || `data:,m-${k}`;
async function medalLoad(left = 3) {
  try {
    const r = await fetch('medals.bin'); if (!r.ok) throw new Error(r.status);
    const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), f = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))).f, b = {};
    for (const k of Object.keys(f)) b[k] = URL.createObjectURL(new Blob([new Uint8Array(buf, 4 + n + f[k][0], f[k][1])], { type: 'image/webp' }));
    medalBlob = b;
    for (const e of document.querySelectorAll('img[src^="data:,m-"]')) e.src = medalImg(e.getAttribute('src').slice(8));
  } catch (e) { if (left > 1) setTimeout(() => medalLoad(left - 1), 5000); }
}
if (typeof document !== 'undefined' && typeof fetch === 'function' && typeof Blob === 'function') medalLoad();
/// Talerz z wartością w środku („1500 t” → liczba i pod nią jednostka). Bez wartości = sam materiał, do wierszy.
function medalHTML(tier, size, val = '') {
  const [n, u] = String(val).split(/[\s ](?=\D)/), len = n.length;
  return `<span class="medal md${tier}" style="--z:${size}px"><img src="${medalImg(size > 60 ? `t${tier}${val ? 'x' : ''}` : `s${tier}`)}" alt="" draggable="false">${val ? `<b class="l${Math.min(5, Math.max(2, len))}">${esc(n)}${u ? `<small>${esc(u)}</small>` : ''}</b>` : ''}</span>`;
}
/// Ukryte osiągnięcie: rysunek wyfrezowany w ciemnej stali (źródło: `tools/egg-art.js`).
const eggHTML = (k, size) => `<span class="medal egg" style="--z:${size}px" aria-hidden="true"><img alt="" src="${medalImg(`e-${k}`)}"></span>`;
