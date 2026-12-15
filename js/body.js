"use strict";
/* =========================================================
   CORPO: desenho próprio (frente e costas) pra mostrar os músculos
   de um exercício ou o volume da semana. Cada figura tem 100 × 210;
   as formas do lado esquerdo são espelhadas pro direito.
   [músculo ou null (parte sem músculo), caminho, espelhar?]
   ========================================================= */
const BODY_PARTS = {
  front: [
    [null, "M41.5 15 C41.5 8 45 4 50 4 C55 4 58.5 8 58.5 15 C58.5 21 55 26 50 26 C45 26 41.5 21 41.5 15 Z", false],
    [null, "M45 24 L55 24 L56 31 L44 31 Z", false],
    ["costas", "M44.5 28.5 C41 30.5 37.5 31.5 34 32.5 L44 33.5 Z", true],
    ["ombro", "M37 32.5 C30 31.5 24.5 35.5 23.8 43 C23.6 47 24.8 50.5 26.8 52.5 C28 46.5 31 42.5 35.5 40.5 Z", true],
    ["peito", "M49.3 34.5 L38.5 33.8 C35.4 35.3 33.8 39.3 34.4 44.3 C35.4 50.3 40.3 54.3 46.3 54.3 C48.3 54.3 49.3 53.3 49.3 51.3 Z", true],
    ["biceps", "M27.3 54 C24.3 57 22.8 63 23.3 68.5 C23.8 72.5 26.3 74.5 28.3 73.5 C30.8 70.5 31.8 63.5 31.3 57.5 C30.8 54.5 29.3 53.2 27.3 54 Z", true],
    [null, "M23.2 76 C20.2 83 18.7 92 19.2 100 L24.2 101 C26.2 93 28.7 84 29.2 77 Z", true],
    [null, "M17.8 102.5 C17.8 100.5 19.3 100 21.6 100.5 C23.8 101 24.8 102.5 24.6 105 C24.4 109 23.2 112 20.8 112 C18.6 112 17.8 108.5 17.8 102.5 Z", true],
    ["abdomen", "M43.3 57 L49.4 57 L49.4 64.5 L43.3 64.5 Q42.6 60.5 43.3 57 Z", true],
    ["abdomen", "M43.1 66.2 L49.4 66.2 L49.4 74 L43.1 74 Z", true],
    ["abdomen", "M43.1 75.7 L49.4 75.7 L49.4 83.5 L43.4 83.5 Z", true],
    ["abdomen", "M43.6 85.2 L49.4 85.2 L49.4 96 C47 95.5 44.8 92 43.6 85.2 Z", true],
    ["abdomen", "M41.6 56.5 C38.3 57.5 36.2 61.5 36.2 67.5 C36.2 75.5 37.4 83.5 41 90 L41.9 89.5 C41 80 41 66 41.6 56.5 Z", true],
    ["quadriceps", "M37.2 97.5 C33.2 105.5 32.2 120.5 33.7 135.5 C34.7 145.5 37.2 151.5 41.2 152.5 C44.2 151.5 46.2 146.5 46.5 138.5 C46.6 132 45.6 124 44.2 117 C43.2 111 42.8 104 42.6 98.6 C40.8 97.3 39 97.1 37.2 97.5 Z", true],
    ["adutor", "M44.2 99.6 C47.2 100.4 49.5 102.6 49.6 106.5 C49.8 114 49.1 123 47.7 133 C47.1 126 46.2 120 45.4 115 C44.7 110 44.3 104.5 44.2 99.6 Z", true],
    [null, "M36.8 156 C36.8 153.8 38.8 152.8 41 152.8 C43.2 152.8 45.2 153.8 45.2 156 C45.2 158.3 43.2 159.3 41 159.3 C38.8 159.3 36.8 158.3 36.8 156 Z", true],
    ["panturrilha", "M37.2 161 C35.2 169 35.7 179 37.7 188 L42.7 188 C44.7 179 45.2 169 44.7 161 C42.2 159.8 39.4 159.8 37.2 161 Z", true],
    [null, "M37.4 190 L43 190 L45.5 195.5 L35.6 195.5 Z", true],
  ],
  back: [
    [null, "M41.5 15 C41.5 8 45 4 50 4 C55 4 58.5 8 58.5 15 C58.5 21 55 26 50 26 C45 26 41.5 21 41.5 15 Z", false],
    [null, "M45 24 L55 24 L56 29 L44 29 Z", false],
    ["costas", "M44 27 L56 27 L65.5 34.5 L57.5 37.5 L50 50.5 L42.5 37.5 L34.5 34.5 Z", false],
    ["ombro", "M35 34.5 C29 33.5 24.5 37.5 24 44 C23.8 47.5 25 50.5 27 52 C28.5 46.5 31 42.5 36 40 Z", true],
    ["costas", "M37.5 41 C34.6 46 34.4 54 36.2 62 C38.2 70 42.2 76 47 80 L49.4 76.5 L49.4 54.5 C46.4 48.5 42.4 43.5 37.5 41 Z", true],
    ["costas", "M44.4 81.5 C46.2 84 48.2 86 49.4 86.4 L49.4 93.5 L43.2 93.5 C42.8 89 43.2 85 44.4 81.5 Z", true],
    ["triceps", "M26.3 53.5 C23.8 57.5 22.8 63.5 23.6 69 C24.6 72.5 27 73.8 29 72.5 C31 68.5 31.6 61.5 30.6 56 C29.6 53.6 27.8 52.8 26.3 53.5 Z", true],
    [null, "M23.2 76 C20.2 83 18.7 92 19.2 100 L24.2 101 C26.2 93 28.7 84 29.2 77 Z", true],
    [null, "M17.8 102.5 C17.8 100.5 19.3 100 21.6 100.5 C23.8 101 24.8 102.5 24.6 105 C24.4 109 23.2 112 20.8 112 C18.6 112 17.8 108.5 17.8 102.5 Z", true],
    ["gluteo", "M49.4 95.5 L49.4 117 C45 120 38.5 119.5 35.3 113.5 C33.3 107.5 34.6 99.5 39 96.5 C42.2 95 46 94.8 49.4 95.5 Z", true],
    ["posterior", "M35.6 119 C34 129 34.6 141 37.2 150.5 C39.2 153.5 43.2 153.5 45.2 150.5 C47.4 141 47.8 129 46.8 120.8 C43 121.8 39 121.3 35.6 119 Z", true],
    ["adutor", "M47.6 119.6 C49.3 121.3 49.8 125.5 49.6 131.5 C48.8 128 48 124 47.6 119.6 Z", true],
    ["panturrilha", "M36.6 158 C34.2 164 34.6 174 37.6 182 C39.1 186 42.1 187 43.6 183 C45.6 175 45.6 165 44.1 158 C41.6 156 38.8 156 36.6 158 Z", true],
    [null, "M38.4 185.5 L43.4 185.5 L43 190 L38.8 190 Z", true],
    [null, "M37.4 190.5 L43 190.5 L45.5 195.5 L35.6 195.5 Z", true],
  ],
};
/** qual lado mostra melhor o músculo */
const BACK_MUSCLES = new Set(["costas", "triceps", "posterior", "gluteo", "panturrilha"]);
const bodyView = m => BACK_MUSCLES.has(m) ? "back" : "front";
/** levels: {músculo: 0..1}; view: front | back | both */
function bodySVG(levels = {}, view = "both", cls = ""){
  const fig = (side, dx) => BODY_PARTS[side].map(([m, d, mir]) => {
    const l = m ? clamp(levels[m] || 0, 0, 1) : 0;
    const fill = !m ? "var(--body-skin)" : l > 0 ? `color-mix(in srgb,var(--body-hot) ${Math.round(28 + 72 * l)}%,var(--body-mus))` : "var(--body-mus)";
    const path = `<path d="${d}" fill="${fill}"/>`;
    return `<g transform="translate(${dx} 0)">${path}${mir ? `<g transform="translate(100 0) scale(-1 1)">${path}</g>` : ""}</g>`;
  }).join("");
  const sides = view === "both" ? ["front", "back"] : [view];
  const lbl = view === "both" ? `<text x="50" y="208" text-anchor="middle">frente</text><text x="150" y="208" text-anchor="middle">costas</text>` : "";
  return `<svg class="body ${cls}" viewBox="0 0 ${sides.length * 100} ${view === "both" ? 212 : 200}" aria-hidden="true">${sides.map((s, i) => fig(s, i * 100)).join("")}${lbl}</svg>`;
}
/** recorte pra miniatura: o tronco, as coxas ou as panturrilhas, do lado que mostra o músculo */
const BODY_CROP = {peito: "14 22 72 72", ombro: "14 22 72 72", biceps: "14 22 72 72", abdomen: "14 34 72 72", costas: "14 22 72 72", triceps: "14 22 72 72",
  quadriceps: "14 90 72 72", adutor: "14 90 72 72", gluteo: "14 86 72 72", posterior: "14 96 72 72", panturrilha: "14 128 72 72"};
function bodyMini(levels, muscle, cls = ""){
  const side = bodyView(muscle), vb = BODY_CROP[muscle] || "0 0 100 200";
  return bodySVG(levels, side, "mini " + cls).replace(/viewBox="[^"]*"/, `viewBox="${vb}"`);
}
/** músculos de um exercício: principal forte, os que ajudam mais claros */
function exLevels(x){
  const o = {}; for (const m of x?.sec || []) o[m] = 0.35; if (x?.muscle) o[x.muscle] = 1; return o;
}
