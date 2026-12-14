"use strict";
/* =========================================================
   PASSOS E SONO (iPhone / Apple Watch)
   Um web app não lê o app Saúde. Um Atalho do iPhone manda os dados pro
   repositório de dados e uma automação do GitHub junta tudo em `saude.json`,
   ao lado do data.json. Aqui só LEMOS esse arquivo (com o mesmo token da
   sincronização) e guardamos uma cópia neste aparelho. Ele nunca entra no
   data.json, então não mexe na sincronização dos registros.
   Formato: {dias: {"AAAA-MM-DD": {passos, sono: {total, profundo, rem, essencial, acordado, naCama, deitou, acordou, cochilos}}}, ultimoEnvio: {em}}
   (minutos; o sono conta no dia em que você acorda)
   ========================================================= */
const HEALTH_KEY = "meudia:saude", HEALTH_EVERY = 5 * 60e3;
let healthAt = 0, healthBusy = false;
function healthDoc(){ try { return JSON.parse(localStorage.getItem(HEALTH_KEY)) || null; } catch { return null; } }
const healthDay = d => healthDoc()?.dias?.[d] || null;
const fmtSleep = m => m == null ? "—" : `${Math.floor(m / 60)}h${pad(Math.round(m % 60))}`;
const fmtSteps = n => n == null ? "—" : Math.round(n).toLocaleString("pt-PT");

async function healthFetch(force = false){
  if (!syncReady() || healthBusy || !navigator.onLine) return;
  if (!force && Date.now() - healthAt < HEALTH_EVERY) return;
  healthBusy = true; healthAt = Date.now();
  try {
    const c = syncCfg(), cc = {...c, path: c.path.includes("/") ? c.path.replace(/[^/]*$/, "saude.json") : "saude.json"};
    const r = await ghFetch(cc, contentsURL(cc), {}, "application/vnd.github.raw+json");
    if (r.status === 404){ if (healthDoc()){ localStorage.removeItem(HEALTH_KEY); renderAll(); } return; }
    if (!r.ok) return;
    const text = await r.text(), doc = JSON.parse(text);
    if (!doc || typeof doc.dias !== "object") return;
    if (localStorage.getItem(HEALTH_KEY) !== text){ localStorage.setItem(HEALTH_KEY, text); renderAll(); }
  } catch {} // sem saúde não é erro: o resto do app segue normal
  finally { healthBusy = false; }
}

function healthStale(){
  const em = Date.parse(healthDoc()?.ultimoEnvio?.em || "");
  return em && Date.now() - em > 2 * 864e5 ? Math.floor((Date.now() - em) / 864e5) : 0;
}

/* ---------- cartão do diário ---------- */
function renderHealth(){
  const el = $("#health"); if (!el) return;
  const doc = healthDoc(), h = healthDay(curDate);
  const show = !!doc && Object.keys(doc.dias || {}).length > 0 && curDate <= today();
  el.classList.toggle("hidden", !show);
  if (!show) return;
  const isToday = curDate === today(), sl = h?.sono;
  const stale = healthStale();
  el.innerHTML = `<div class="hgrid">
      <div class="hcell steps"><i>${icon("run")}</i><span><b>${fmtSteps(h?.passos)}</b><small>${h?.passos == null ? "sem passos" : isToday ? "passos até agora" : "passos"}</small></span></div>
      <div class="hcell sleep"><i>${icon("moon")}</i><span><b>${sl ? fmtSleep(sl.total) : "—"}</b><small>${sl ? `${esc(sl.deitou)}–${esc(sl.acordou)}${sl.cochilos ? ` + cochilo ${fmtSleep(sl.cochilos)}` : ""}` : "sem sono"}</small></span></div>
    </div>${stale ? `<div class="hstale">${icon("x")} O iPhone não manda dados há ${stale} dias</div>` : ""}`;
}
$("#health")?.addEventListener("click", () => { setTab("progress"); $("#phealthWrap")?.scrollIntoView({block: "start"}); });

/* ---------- cartão do progresso ---------- */
function healthProgressHTML(range){
  const doc = healthDoc(); if (!doc || !Object.keys(doc.dias || {}).length) return null;
  const t = today(), rows = Array.from({length: range}, (_, i) => { const d = addDays(t, i - range + 1), h = doc.dias[d]; return {d, p: h?.passos ?? null, s: h?.sono?.total ?? null, sono: h?.sono}; });
  const full = rows.filter(r => r.d !== t && r.p != null), nights = rows.filter(r => r.s != null);
  if (!full.length && !nights.length && rows.at(-1).p == null) return `<div class="empty">Nada do iPhone nesse período.</div>`;
  const avg = l => l.reduce((a, b) => a + b, 0) / l.length;
  const pmx = Math.max(1, ...rows.map(r => r.p || 0)), smx = Math.max(480, ...rows.map(r => r.s || 0));
  const bars = (k, mx, tip, cls) => `<div class="wbars hbars ${cls}">${rows.map(r => `<i class="${r[k] == null ? "none" : ""}${r.d === t ? " now" : ""}" style="height:${r[k] == null ? 2 : Math.max(6, r[k] / mx * 100)}%" title="${fmtDay(r.d)}: ${r[k] == null ? "sem dado" : tip(r)}"></i>`).join("")}</div>`;
  const best = full.length ? full.reduce((m, r) => r.p > m.p ? r : m) : null;
  const short = nights.filter(r => r.s < 360).length;
  const deep = nights.filter(r => r.sono.profundo != null);
  return `<div class="hsec"><div class="hlab"><span>${icon("run")} Passos</span><b>${full.length ? fmtSteps(avg(full.map(r => r.p))) : "—"}<small> /dia</small></b></div>
      ${bars("p", pmx, r => fmtSteps(r.p) + " passos", "steps")}
      <div class="note" style="margin:6px 0 0;text-align:left">${full.length ? `Média de ${full.length} ${full.length === 1 ? "dia completo" : "dias completos"} (hoje fica de fora)${best ? ` · melhor dia: ${fmtSteps(best.p)} em ${fmtDay(best.d)}` : ""}` : "Ainda sem um dia completo."}</div></div>
    <div class="hsec"><div class="hlab"><span>${icon("moon")} Sono</span><b>${nights.length ? fmtSleep(avg(nights.map(r => r.s))) : "—"}<small> /noite</small></b></div>
      ${bars("s", smx, r => fmtSleep(r.s) + (r.sono?.deitou ? ` (${r.sono.deitou}–${r.sono.acordou})` : ""), "sleep")}
      <div class="note" style="margin:6px 0 0;text-align:left">${nights.length ? `${nights.length} ${nights.length === 1 ? "noite" : "noites"}${short ? ` · ${short} com menos de 6 h` : " · nenhuma com menos de 6 h"}${deep.length ? ` · profundo ${fmtSleep(avg(deep.map(r => r.sono.profundo)))} e REM ${fmtSleep(avg(deep.map(r => r.sono.rem || 0)))} em média` : ""}` : "Sem noites registradas."}</div></div>
    ${healthStale() ? `<div class="hstale">${icon("x")} O iPhone não manda dados há ${healthStale()} dias. Confira a automação do Atalho.</div>` : ""}`;
}

/* busca ao abrir, ao voltar pro app e a cada 10 min aberto */
document.addEventListener("visibilitychange", () => { if (!document.hidden) healthFetch(); });
window.addEventListener("online", () => healthFetch());
setInterval(() => { if (!document.hidden) healthFetch(); }, 10 * 60e3);
