"use strict";
/* =========================================================
   ABAS + INÍCIO
   ========================================================= */
let tab = "diary";
/* desenhar uma aba nunca interrompe quem chamou (salvar, fechar a folha, avisar) */
const drawn = (where, fn) => (...a) => safely(where, () => fn(...a));
renderDiary = drawn("diário", renderDiary); renderTrain = drawn("treino", renderTrain); renderProgress = drawn("progresso", renderProgress); renderWeight = drawn("peso", renderWeight);
const VIEWS = {diary: renderDiary, train: renderTrain, progress: renderProgress, weight: renderWeight};
document.querySelector(".tabs").onclick = e => { const b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); };
document.addEventListener("click", e => { if (e.target.closest("[data-settings]")) settingsSheet(); });
function setTab(t){
  if (t !== tab) window.scrollTo(0, 0);
  if (t === "train" && t !== tab) trainEnter(); // ao entrar na aba, mostra o treino em andamento
  tab = t;
  $$(".tabs [data-tab]").forEach(b => { const on = b.dataset.tab === t; b.classList.toggle("on", on); b.setAttribute("aria-current", on ? "page" : "false"); });
  for (const k in VIEWS) $("#view-" + k).classList.toggle("hidden", k !== t);
  renderAll();
}
function renderAll(){ safely("treinos", () => { joinTwins(); splitCardio(); }); safely("relógio", () => watchImport()); VIEWS[tab](); }

/* no computador: clicar, segurar e arrastar com o mouse as faixas que rolam de lado (cartões, filtros, dias do plano) */
(() => {
  let d = null, moved = false;
  document.addEventListener("mousedown", e => {
    moved = false;
    const el = e.button === 0 && e.target.closest(".hscroll,.chips,.dchips");
    if (el && el.scrollWidth > el.clientWidth) d = {el, x: e.clientX, left: el.scrollLeft};
  });
  document.addEventListener("mousemove", e => {
    if (!d) return;
    if (!(e.buttons & 1)) return end(); // soltou fora da janela
    const dx = e.clientX - d.x;
    if (!moved && Math.abs(dx) < 6) return;
    if (!moved){ moved = true; clearTimeout(d.el._snapT); d.el.classList.add("dragx"); }
    e.preventDefault(); d.el.scrollLeft = d.left - dx;
  });
  function end(){
    if (!d) return; const {el, left} = d; d = null;
    if (!moved) return;
    if (el.classList.contains("hscroll") && el.children.length){ // para no cartão seguinte (pro lado que arrastou), sem pulo
      const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0, box = el.getBoundingClientRect().left, now = el.scrollLeft;
      const pos = [...el.children].map(c => c.getBoundingClientRect().left - box + now - pad);
      const to = now > left ? pos.find(p => p >= now - 40) ?? pos.at(-1) : pos.filter(p => p <= now + 40).at(-1) ?? 0;
      el.scrollTo({left: to, behavior: REDUCED_MOTION.matches ? "auto" : "smooth"});
      el._snapT = setTimeout(() => el.classList.remove("dragx"), 600);
    } else el.classList.remove("dragx");
  }
  document.addEventListener("mouseup", () => { end(); setTimeout(() => { moved = false; }, 0); });
  document.addEventListener("click", e => { if (moved){ moved = false; e.preventDefault(); e.stopPropagation(); } }, true); // arrastar não abre o cartão
  document.addEventListener("dragstart", e => { if (d) e.preventDefault(); });
})();

/* botão voltar: fecha scanner/folha em vez de sair */
window.addEventListener("popstate", () => {
  if (nav.pending){ nav.pending = false; if (nav.repush){ nav.repush = false; history.pushState({ov: 1}, ""); } return; }
  if (scannerOpen) stopScanner(true);
  else if (sheetOpen) closeSheet(true);
});
if (history.state?.ov) history.replaceState(null, "");
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (scannerOpen) stopScanner(); else if (sheetOpen) closeSheet();
});
let wasToday = true; // se estava em "Hoje" e virou o dia com o app em segundo plano, vai pro novo hoje
document.addEventListener("visibilitychange", () => {
  if (document.hidden){ wasToday = curDate === today(); return; }
  refreshFromStorage(); // junta o que outra aba fez enquanto esta estava escondida (sem perder o que está aqui)
  if (scanning || sheetOpen){ syncSoon(200); return; }
  if (wasToday) curDate = today();
  renderAll();
  syncSoon(200);
});
// outra aba gravou: junta na hora, pra esta nunca trabalhar (nem sincronizar) com dados velhos
window.addEventListener("storage", e => { if (e.key === KEY && refreshFromStorage()) renderAll(); });

applyTheme();
setTab(restoreRest() ? "train" : "diary"); // no meio do descanso: volta direto pro treino
syncSoon(0);
healthFetch(true);

if ("serviceWorker" in navigator && location.protocol === "https:"){
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
