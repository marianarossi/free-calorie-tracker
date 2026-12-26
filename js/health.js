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
const fmtSteps = n => n == null ? "—" : Math.round(n).toLocaleString(EN ? LOCALE : "pt-PT");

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
      <div class="hcell steps"><i>${icon("run")}</i><span><b>${fmtSteps(h?.passos)}</b><small>${h?.passos == null ? $t("sem passos") : isToday ? $t("passos até agora") : $t("passos")}</small></span></div>
      <div class="hcell sleep"><i>${icon("moon")}</i><span><b>${sl ? fmtSleep(sl.total) : "—"}</b><small>${sl ? `${esc(sl.deitou)}–${esc(sl.acordou)}${sl.cochilos ? $t` + cochilo ${fmtSleep(sl.cochilos)}` : ""}` : $t("sem sono")}</small></span></div>
    </div>${stale ? $t`<div class="hstale">${icon("x")} O iPhone não manda dados há ${stale} dias</div>` : ""}`;
}
$("#health")?.addEventListener("click", () => { setTab("progress"); $("#phealthWrap")?.scrollIntoView({block: "start"}); });

/* ---------- cartão do progresso ---------- */
function healthProgressHTML(range){
  const doc = healthDoc(); if (!doc || !Object.keys(doc.dias || {}).length) return null;
  const t = today(), rows = Array.from({length: range}, (_, i) => { const d = addDays(t, i - range + 1), h = doc.dias[d]; return {d, p: h?.passos ?? null, s: h?.sono?.total ?? null, sono: h?.sono}; });
  const full = rows.filter(r => r.d !== t && r.p != null), nights = rows.filter(r => r.s != null);
  if (!full.length && !nights.length && rows.at(-1).p == null) return $t`<div class="empty">Nada do iPhone nesse período.</div>`;
  const avg = l => l.reduce((a, b) => a + b, 0) / l.length;
  const pmx = Math.max(1, ...rows.map(r => r.p || 0)), smx = Math.max(480, ...rows.map(r => r.s || 0));
  const bars = (k, mx, tip, cls) => `<div class="wbars hbars ${cls}">${rows.map(r => `<i class="${r[k] == null ? "none" : ""}${r.d === t ? " now" : ""}" style="height:${r[k] == null ? 2 : Math.max(6, r[k] / mx * 100)}%" title="${fmtDay(r.d)}: ${r[k] == null ? $t("sem dado") : tip(r)}"></i>`).join("")}</div>`;
  const best = full.length ? full.reduce((m, r) => r.p > m.p ? r : m) : null;
  const short = nights.filter(r => r.s < 360).length;
  const deep = nights.filter(r => r.sono.profundo != null);
  return $t`<div class="hsec"><div class="hlab"><span>${icon("run")} Passos</span><b>${full.length ? fmtSteps(avg(full.map(r => r.p))) : "—"}<small> /dia</small></b></div>
      ${bars("p", pmx, r => $t`${fmtSteps(r.p)} passos`, "steps")}
      <div class="note" style="margin:6px 0 0;text-align:left">${full.length ? $t`Média de ${full.length} ${full.length === 1 ? $t("dia completo") : $t("dias completos")} (hoje fica de fora)${best ? $t` · melhor dia: ${fmtSteps(best.p)} em ${fmtDay(best.d)}` : ""}` : $t("Ainda sem um dia completo.")}</div></div>
    <div class="hsec"><div class="hlab"><span>${icon("moon")} Sono</span><b>${nights.length ? fmtSleep(avg(nights.map(r => r.s))) : "—"}<small> /noite</small></b></div>
      ${bars("s", smx, r => fmtSleep(r.s) + (r.sono?.deitou ? ` (${r.sono.deitou}–${r.sono.acordou})` : ""), "sleep")}
      <div class="note" style="margin:6px 0 0;text-align:left">${nights.length ? `${nights.length} ${nights.length === 1 ? $t("noite") : $t("noites")}${short ? $t` · ${short} com menos de 6 h` : $t(" · nenhuma com menos de 6 h")}${deep.length ? $t` · profundo ${fmtSleep(avg(deep.map(r => r.sono.profundo)))} e REM ${fmtSleep(avg(deep.map(r => r.sono.rem || 0)))} em média` : ""}` : $t("Sem noites registradas.")}</div></div>
    ${healthStale() ? $t`<div class="hstale">${icon("x")} O iPhone não manda dados há ${healthStale()} dias. Confira a automação do Atalho.</div>` : ""}`;
}

/* ---------- treinos do relógio → cards ----------
   saude.json traz dias[data].treinos = [{id, tipo, nome, hora, min, kcal?, kcalTotal?, dist?, fc?}].
   Já tem um parecido lançado à mão ou pelo Claude? Os números do relógio valem mais. Senão cria um treino separado.
   hkv = os dados já aplicados: só mexe de novo se o relógio mandar algo diferente (edições no app ficam).
   hk = id do relógio; settings.hkDone = os já tratados (apagou o card? não volta). Ids fixos: dois aparelhos não duplicam. */
const WATCH_DAYS = 14;
function watchFill(c, t){
  // início→fim inclui pausas: só troca os minutos se a duração veio do relógio ou se o card não tinha nada dele
  if (t.min && (t.dur || !(c.kcal || c.kcalTotal || c.hr))) c.min = t.min;
  for (const [k, v] of [["kcal", t.kcal], ["kcalTotal", t.kcalTotal], ["hr", t.fc], ["hrMax", t.fcMax]]) if (v) c[k] = v;
  if (t.dist && !(c.distEst && c.dist)) c.dist = t.dist; // distância estimada = correção dela (relógio no modo errado)
  if (c.kcal) delete c.kcalEst;
  c.hk = t.id; c.hkv = watchSig(t);
}
const watchSig = t => [t.min, t.dur, t.kcal, t.kcalTotal, t.dist, t.fc, t.fcMax].map(v => v || "").join("|");
function watchImport(){
  const doc = healthDoc(); if (!doc) return false;
  const from = addDays(today(), -WATCH_DAYS), done = new Set(S.settings.hkDone || []), before = JSON.stringify([S.workouts, S.settings.hkDone || []]);
  for (const [date, h] of Object.entries(doc.dias || {})) if (date >= from && date <= today()) for (const t of h.treinos || []){
    const autoId = "w-hk" + t.id, auto = S.workouts[autoId], ws = Object.values(S.workouts).filter(w => w.date === date && w.id !== autoId);
    if (t.tipo === "musc"){
      const watch = {hk: t.id, min: t.min, ...(t.kcal ? {kcal: t.kcal} : {}), ...(t.kcalTotal ? {kcalTotal: t.kcalTotal} : {}), ...(t.fc ? {hr: t.fc} : {}), ...(t.fcMax ? {hrMax: t.fcMax} : {})};
      const had = Object.values(S.workouts).find(w => w.date === date && w.watch?.hk === t.id);
      if (had && JSON.stringify(had.watch) !== JSON.stringify(watch)){ had.watch = watch; had.updatedAt = Date.now(); }
      if (ws.some(w => w.watch?.hk === t.id)){ if (auto) delete S.workouts[autoId]; done.add(t.id); continue; }
      const m = ws.filter(w => !w.watch && (w.quick || w.items.some(it => doneSets(it).length))).sort((a, b) => wSetCount(b) - wSetCount(a))[0];
      if (m && (auto || !done.has(t.id))){ m.watch = watch; m.updatedAt = Date.now(); if (auto) delete S.workouts[autoId]; done.add(t.id); }
      else if (!m && !auto && !done.has(t.id) && date < today()){ // hoje ela ainda pode registrar as séries: espera o dia acabar
        const at = watchTime(date, t.hora);
        S.workouts[autoId] = {id: autoId, date, createdAt: at, updatedAt: at, finishedAt: at, name: $t("Musculação"), items: [], cardio: [], done: true, quick: true, watch, by: "relogio"};
        markHabit(S.workouts[autoId]); done.add(t.id);
      }
      continue;
    }
    for (const w of Object.values(S.workouts)) if (w.date === date) for (const c of w.cardio || []) if (c.hk === t.id && c.hkv !== watchSig(t)){ watchFill(c, t); w.updatedAt = Date.now(); }
    if (ws.some(w => (w.cardio || []).some(c => c.hk === t.id))){ if (auto) delete S.workouts[autoId]; done.add(t.id); continue; }
    if (done.has(t.id) && !auto) continue; // apagado de propósito
    const cand = ws.flatMap(w => (w.cardio || []).map(c => ({w, c}))).filter(({c}) => !c.hk && c.type === t.tipo && Math.abs(c.min - t.min) <= Math.max(5, t.min * 0.35))
      .sort((a, b) => Math.abs(a.c.min - t.min) - Math.abs(b.c.min - t.min))[0];
    if (cand){ watchFill(cand.c, t); cand.w.updatedAt = Date.now(); if (auto) delete S.workouts[autoId]; }
    else if (!auto){
      const at = watchTime(date, t.hora), c = {id: "hk" + t.id, type: CARDIO.some(x => x[0] === t.tipo) ? t.tipo : "outro", min: t.min};
      watchFill(c, t);
      S.workouts[autoId] = {id: autoId, date, createdAt: at, updatedAt: at, finishedAt: at, name: c.type === "outro" ? t.nome || $t("Cardio") : cardioName(c), items: [], cardio: [c], done: true, by: "relogio"};
      markHabit(S.workouts[autoId]);
    }
    done.add(t.id);
  }
  const list = [...done].sort().slice(-200);
  if (JSON.stringify([S.workouts, list]) === before) return false;
  S.settings.hkDone = list; save(); return true;
}
const watchTime = (date, hora) => new Date(`${date}T${/^\d\d:\d\d$/.test(hora || "") ? hora : "12:00"}:00`).getTime();

/* busca ao abrir, ao voltar pro app e a cada 10 min aberto */
document.addEventListener("visibilitychange", () => { if (!document.hidden) healthFetch(); });
window.addEventListener("online", () => healthFetch());
setInterval(() => { if (!document.hidden) healthFetch(); }, 10 * 60e3);
