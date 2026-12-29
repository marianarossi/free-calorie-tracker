"use strict";
/* =========================================================
   REVISÃO DE 4 SEMANAS (cartão no Progresso) e
   RESUMO PARA A NUTRICIONISTA (página pra imprimir / salvar em PDF)
   ========================================================= */
const REVIEW_EVERY = 28;
/** datas das revisões: a cada 4 semanas desde a 1ª pesagem (ou settings.planStart) */
function reviewInfo(){
  const ws = weightsSorted(), start = S.settings.planStart || ws[0]?.date; if (!start) return null;
  const t = today(), n = Math.floor(daysBetween(start, t) / REVIEW_EVERY);
  const due = addDays(start, Math.max(1, n) * REVIEW_EVERY), next = n >= 1 ? addDays(start, (n + 1) * REVIEW_EVERY) : due;
  const last = S.settings.lastReview || null;
  const pending = n >= 1 && (!last || last < due);
  return {start, due: pending ? due : next, pending, last, soon: !pending && daysBetween(t, next) <= 3, daysTo: daysBetween(t, pending ? due : next)};
}
const avgKgAt = (ws, d) => { const l = ws.filter(w => daysBetween(w.date, d) >= 0 && daysBetween(w.date, d) < 7 && w.jejum !== false); return l.length ? l.reduce((s, w) => s + w.kg, 0) / l.length : null; };
function periodStats(from, to){
  const byDate = groupByDate(eatenEntries()), days = [];
  for (let d = from; d <= to; d = addDays(d, 1)){ const l = byDate.get(d) || []; if (l.length) days.push({d, l, ...totals(l), est: estShare(l)}); }
  const avg = k => days.length ? days.reduce((s, x) => s + x[k], 0) / days.length : null;
  return {days, avg, n: days.length};
}
function reviewHTML(){
  const r = reviewInfo(); if (!r) return "";
  if (!r.pending && !r.soon) return $t`<button class="card revmini" id="revOpen">${icon("target")}<span><b>Próxima revisão de metas</b><small>${fmtDay(r.due, {day: "numeric", month: "long"})} · em ${r.daysTo} ${r.daysTo === 1 ? $t("dia") : $t("dias")}${r.last ? $t` · última em ${fmtDay(r.last)}` : ""}</small></span>${icon("right")}</button>`;
  return `<div class="card dark-card rev">${reviewBody(r)}</div>`;
}
function reviewBody(r = reviewInfo()){
  const t = today(), from = addDays(t, -REVIEW_EVERY), ws = weightsSorted(), G = S.goals, g = G.kcal || 2000;
  const nowAvg = avgKgAt(ws, ws.at(-1)?.date || t), thenAvg = avgKgAt(ws, from) ?? ws.find(w => w.date >= from)?.kg ?? null;
  const st = periodStats(from, addDays(t, -1));
  const weeks = REVIEW_EVERY / 7, rate = nowAvg && thenAvg ? (nowAvg - thenAvg) / weeks : null, pc = rate != null && thenAvg ? -rate / thenAvg * 100 : null;
  const floor = num(S.profile.minKcal) || 0, inGoal = st.days.filter(x => x.kcal <= (goalsFor(x.d).kcal || 2000) * 1.05).length;
  const c = cycleInfo(), ph = cyclePhase(c);
  let sug;
  const P = S.profile, goal = num(P.goalKg), reached = goalReached(nowAvg), plan = reached ? 0 : num(P.rateKg) ?? (goal && nowAvg ? Math.sign(goal - nowAvg) * .25 : 0), ate = st.avg("kcal");
  const mv = rate == null ? "" : `${rate > 0 ? "+" : ""}${fmt(rate, 2)}`;
  if (pc == null) sug = $t("Ainda faltam pesagens pra comparar as 4 semanas.");
  else if (pc > 1.1) sug = $t`Perda de ${fmt(pc, 1)}% do peso por semana, acima do teto de 1%. Dá pra subir a meta em ~100–150 kcal sem atrapalhar o ritmo.`;
  else if (plan > 0) sug = rate < plan * .5 ? $t`O peso mudou ${mv} kg por semana e o plano é ganhar ${fmt(plan, 2)}. Se continuar assim, +100 kcal.` : rate > plan * 2 + .1 ? $t`O peso subiu ${fmt(rate, 2)} kg por semana, mais rápido que o plano. Dá pra tirar umas 100 kcal.` : $t`Ganho de ${fmt(rate, 2)} kg por semana, dentro do plano. Manter a meta.`;
  else if (!plan) sug = Math.abs(rate) < .2 ? $t("Peso estável nas 4 semanas. Manter a meta.") : $t`O peso mudou ${mv} kg por semana. Se a ideia é manter, vale ${rate < 0 ? $t("subir") : $t("descer")} umas 100 kcal.`;
  else if (pc < 0.25 && cutGuard()) sug = cutGuard();
  else if (pc < 0.25 && ate <= g * 1.05) sug = $t`Peso quase parado comendo perto da meta. Antes de mexer, confira o mesmo ponto do ciclo e se faltou registrar algo. Se seguir parado, −100 kcal${floor ? $t`, sem passar do piso de ${fmt(floor, 0)}` : ""}.`;
  else if (pc < 0.25) sug = $t`Peso quase parado, mas a média comida (${fmt(ate, 0)} kcal) ficou acima da meta. Manter a meta e focar em chegar perto dela.`;
  else sug = $t`Ritmo de ${fmt(pc, 2)}% por semana, dentro do combinado (até 1%). Manter a meta.`;
  if (ph === "pré-menstrual" || ph === "menstruação") sug += $t` Você está na fase ${$t(ph)}: o peso pode estar com 0,5–2 kg de água.`;
  const row = (l, v) => `<div class="revr"><span>${l}</span><b>${v}</b></div>`;
  return $t`<div class="ph">${icon("target")}<div><b>${r.pending ? $t("Hora da revisão de 4 semanas") : $t("Revisão de 4 semanas")}</b><span>${fmtDay(from)} – ${fmtDay(t)}${r.pending ? $t` · marcada pra ${fmtDay(r.due)}` : ""}</span></div></div>
    <div class="revg">
      ${row($t("Média do peso"), nowAvg ? `${fmt(nowAvg, 1)} kg${thenAvg ? ` <small>(${nowAvg - thenAvg > 0 ? "+" : ""}${fmt(nowAvg - thenAvg, 1)})</small>` : ""}` : "—")}
      ${row($t("Ritmo"), rate != null ? $t`${fmt(rate, 2)} kg/sem <small>${fmt(pc, 1)}%</small>` : "—")}
      ${row($t("Calorias (média)"), st.n ? `${fmt(st.avg("kcal"), 0)} <small>/ ${fmt(g, 0)}</small>` : "—")}
      ${row($t("Proteína (média)"), st.n ? `${fmt(st.avg("prot"), 0)} g <small>/ ${fmt(G.prot, 0)}</small>` : "—")}
      ${row($t("Dias registrados"), $t`${st.n}/${REVIEW_EVERY} <small>${inGoal} na meta</small>`)}
      ${!tracksCycle() ? "" : row($t("Ciclo hoje"), c && c.day <= 60 ? $t`dia ${c.day}${ph ? ` <small>${$t(ph)}</small>` : ""}` : "—")}
    </div>
    <div class="revs">${esc(sug)}</div>
    ${syncReady() ? $t`<div class="note" style="text-align:left;margin:6px 0 0;color:var(--muted)">Se você usa o Claude com a sincronização, pode pedir a ele a revisão completa.</div>` : ""}
    ${r.pending ? $t`<button class="btn hi full" id="revDone" style="margin-top:10px">${icon("check")} Revisão feita</button>` : ""}`;
}
function bindReview(){
  if ($("#revDone")) $("#revDone").onclick = () => { S.settings.lastReview = today(); save(); renderProgress(); toast($t("Revisão marcada como feita")); };
  if ($("#revOpen")) $("#revOpen").onclick = () => { openSheet($t`<div class="card dark-card rev">${reviewBody()}</div><div class="row"><button class="btn sec" data-close>Fechar</button></div>`); };
}

/* ---------- resumo para a nutricionista ---------- */
function reportSheet(){
  const last = S.settings.lastReport;
  openSheet($t`<h2>Resumo para a nutricionista</h2><div class="sub">Uma página com médias, peso, ciclo, treinos e o que você comeu. Abre pra imprimir ou salvar em PDF (Compartilhar → Imprimir → Salvar PDF no iPhone).</div>
    <div class="quick" id="repRange">${[[14, $t("14 dias")], [30, $t("30 dias")], [60, $t("60 dias")]].map(([d, l], i) => `<button data-d="${d}" class="${i === 1 ? "on" : ""}">${l}</button>`).join("")}${last ? $t`<button data-since="${last}">desde ${fmtDay(last)}</button>` : ""}</div>
    <label class="ing chk"><input type="checkbox" id="repDays" checked><span>Incluir a tabela dia a dia</span></label>
    <label class="ing chk"><input type="checkbox" id="repFoods"><span>Incluir tudo o que comi, por dia</span></label>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="repGo">${icon("download")} Gerar</button></div>`);
  let from = addDays(today(), -29);
  $("#repRange").onclick = e => { const b = e.target.closest("button"); if (!b) return; from = b.dataset.since || addDays(today(), -(+b.dataset.d - 1)); $("#repRange").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#repGo").onclick = () => { const html = reportHTML(from, today(), $("#repDays").checked, $("#repFoods").checked); S.settings.lastReport = today(); save(); closeSheet(true); showReport(html); }; // closeSheet(true): o relatório fica com a entrada do histórico da folha (o voltar fecha ele)
}
function reportHTML(from, to, withDays, withFoods){
  const G = S.goals, st = periodStats(from, to), ws = weightsSorted().filter(w => w.date >= from && w.date <= to);
  const f0 = (v, d = 0) => v == null ? "—" : fmt(v, d);
  const avgRow = (k, l, u, d = 0) => `<tr><td>${l}</td><td>${f0(st.avg(k), d)} ${u}</td><td>${f0(G[k], d)} ${u}</td></tr>`;
  const per = (tracksCycle() ? S.periods : []).filter(p => periodEnd(p) >= from && p.start <= to);
  const wk = workoutsSorted().filter(w => w.date >= from && w.date <= to && wHasData(w));
  const swimM = wk.reduce((n, w) => n + (w.cardio || []).filter(c => c.type === "natacao").reduce((m, c) => m + (+c.dist || 0), 0), 0);
  const musc = {}; for (const w of wk) for (const it of w.items) musc[it.muscle] = (musc[it.muscle] || 0) + workSets(it).length;
  const foods = new Map();
  for (const x of st.days) for (const e of x.l){ const k = e.productId || "q:" + e.name, o = foods.get(k) || {name: e.name.split(" · ")[0], kcal: 0, prot: 0, n: 0}; o.kcal += num(e.n?.kcal) || 0; o.prot += num(e.n?.prot) || 0; o.n++; foods.set(k, o); }
  const top = [...foods.values()].sort((a, b) => b.kcal - a.kcal).slice(0, 12);
  const hd = d => typeof healthDay === "function" ? healthDay(d) : null;
  const notes = Object.entries(S.days || {}).filter(([d]) => d >= from && d <= to && (S.days[d].nota || S.days[d].fome)).sort();
  const first = ws[0], last = ws.at(-1);
  let h = $t`<div class="rep">
    <h1>Resumo do Meu Dia</h1><div class="rsub">${fmtDay(from, {day: "numeric", month: "long", year: "numeric"})} a ${fmtDay(to, {day: "numeric", month: "long", year: "numeric"})} · gerado em ${fmtDay(today(), {day: "numeric", month: "long"})}</div>
    <h2>Peso</h2>${ws.length ? $t`<p>${fmt(first.kg, 2)} kg (${fmtDay(first.date)}) → ${fmt(last.kg, 2)} kg (${fmtDay(last.date)}): <b>${last.kg - first.kg > 0 ? "+" : ""}${fmt(last.kg - first.kg, 1)} kg</b>. Média dos últimos 7 dias: ${f0(avgKgAt(weightsSorted(), last.date), 1)} kg.</p>
      <div class="rchart">${chartSVGRange(weightsSorted(), from, to)}</div>
      <table><tr><th>Data</th><th>kg</th><th>Obs.</th></tr>${ws.map(w => `<tr><td>${fmtDay(w.date, {weekday: "short", day: "numeric", month: "short"})}</td><td>${fmt(w.kg, 2)}</td><td>${esc([w.jejum === false ? $t("sem jejum") : "", w.nota || "", onPeriod(w.date) ? $t("menstruação") : ""].filter(Boolean).join(" · "))}</td></tr>`).join("")}</table>` : $t`<p>Sem pesagens no período.</p>`}
    <h2>Alimentação</h2><p>${st.n} dias registrados de ${daysBetween(from, to) + 1}. ${st.days.filter(x => x.kcal <= (goalsFor(x.d).kcal || 2000) * 1.05).length} dentro da meta de calorias. ${st.days.filter(x => x.est >= 0.5).length} dias com metade ou mais estimado (refeições fora).</p>
    <table><tr><th>Média por dia</th><th>Comido</th><th>Meta</th></tr>${avgRow("kcal", $t("Calorias"), "kcal")}${avgRow("prot", $t("Proteína"), "g")}${avgRow("carb", $t("Carboidratos"), "g")}${avgRow("acuc", $t("Açúcares"), "g")}${avgRow("gord", $t("Gordura"), "g")}${avgRow("sat", $t("Saturada"), "g")}${avgRow("fibra", $t("Fibra"), "g")}${avgRow("sal", $t("Sal"), "g", 1)}</table>
    <div class="rchart">${kcalBars(Array.from({length: daysBetween(from, to) + 1}, (_, i) => { const d = addDays(from, i), x = st.days.find(y => y.d === d); return {d, n: x ? x.l.length : 0, kcal: x ? x.kcal : 0}; }), G.kcal || 2000)}</div>
    <h3>O que mais pesou nas calorias</h3><table><tr><th>Alimento</th><th>vezes</th><th>kcal no período</th><th>proteína</th></tr>${top.map(x => `<tr><td>${esc(x.name)}</td><td>${x.n}</td><td>${fmt(x.kcal, 0)}</td><td>${fmt(x.prot, 0)} g</td></tr>`).join("")}</table>`;
  if (withDays) h += $t`<h3>Dia a dia</h3><table class="small"><tr><th>Dia</th><th>kcal</th><th>P</th><th>C</th><th>${FAT}</th><th>Fibra</th><th>Treino</th><th>Passos</th><th>Sono</th></tr>${st.days.map(x => { const tr = S.train[x.d], hh = hd(x.d);
      return `<tr><td>${fmtDay(x.d, {weekday: "short", day: "numeric", month: "short"})}${x.est >= 0.5 ? " ≈" : ""}</td><td>${fmt(x.kcal, 0)}</td><td>${fmt(x.prot, 0)}</td><td>${fmt(x.carb, 0)}</td><td>${fmt(x.gord, 0)}</td><td>${fmt(x.fibra, 0)}</td><td>${tr ? esc((TRAIN_TYPES.find(t => t[0] === tr.type)?.[1] || "") + (muscleNames(tr).length ? ": " + muscleNames(tr).join(", ").toLowerCase() : "")) : ""}</td><td>${hh?.passos != null ? fmtSteps(hh.passos) : ""}</td><td>${hh?.sono ? fmtSleep(hh.sono.total) : ""}</td></tr>`; }).join("")}</table><p class="rnote">≈ = metade ou mais das calorias do dia foi estimada.</p>`;
  if (withFoods) h += $t`<h3>Tudo o que foi registrado</h3>${st.days.map(x => `<div class="rday"><b>${fmtDay(x.d, {weekday: "long", day: "numeric", month: "short"})} · ${fmt(x.kcal, 0)} kcal · P ${fmt(x.prot, 0)} g</b>${MEALS.map((m, i) => { const l = x.l.filter(e => (e.meal ?? 4) === i); return l.length ? `<div><i>${m}:</i> ${l.map(e => `${esc(e.name.split(" · ")[0])}${e.grams ? ` ${fmt(e.grams, 0)} ${esc(e.unit || "g")}${e.cooked ? $t(" cozido") : ""}` : ""}${e.est ? " ≈" : ""}`).join(", ")}</div>` : ""; }).join("")}</div>`).join("")}`;
  if (tracksCycle()) h += $t`<h2>Ciclo</h2><p>${S.profile.sop ? $t("Tem SOP.") : ""} ${per.length ? $t`Menstruação: ${per.map(p => `${fmtDay(p.start)}${p.end ? `–${fmtDay(p.end)}` : ""}`).join(", ")}.` : $t("Nenhuma menstruação no período.")} ${(() => { const c = cycleInfo(to); return c ? $t`Em ${fmtDay(to)}: dia ${c.day} do ciclo.` : ""; })()}</p>`;
  h += $t`<h2>Atividade</h2><p>${wk.length} treinos registrados${swimM ? $t` · ${fmt(swimM, 0)} m de natação` : ""}. ${exPct() === 100 ? $t("As calorias do exercício são somadas à meta do dia.") : exPct() ? $t("Metade das calorias do exercício é somada à meta do dia.") : $t("O treino não entra nas calorias.")}</p>
    ${Object.keys(musc).length ? $t`<p>Séries válidas por músculo: ${WMUSCLES.filter(([k]) => musc[k]).map(([k, l]) => `${l} ${musc[k]}`).join(" · ")}.</p>` : ""}
    ${(() => { const hs = []; for (let d = from; d <= to; d = addDays(d, 1)){ const x = hd(d); if (x) hs.push(x); } const p = hs.filter(x => x.passos != null), s = hs.filter(x => x.sono?.total); return p.length || s.length ? `<p>${p.length ? $t`Passos: média de ${fmtSteps(p.reduce((a, x) => a + x.passos, 0) / p.length)} por dia.` : ""} ${s.length ? $t`Sono: média de ${fmtSleep(s.reduce((a, x) => a + x.sono.total, 0) / s.length)} por noite.` : ""}</p>` : ""; })()}
    ${notes.length ? $t`<h2>Anotações</h2><table><tr><th>Dia</th><th>Fome</th><th>Nota</th></tr>${notes.map(([d, x]) => `<tr><td>${fmtDay(d)}</td><td>${x.fome ? x.fome + "/5" : ""}</td><td>${esc(x.nota || "")}</td></tr>`).join("")}</table>` : ""}
    <p class="rnote">Metas atuais: ${fmt(G.kcal, 0)} kcal · proteína ${fmt(G.prot, 0)} g · carboidratos ${fmt(G.carb, 0)} g · gordura ${fmt(G.gord, 0)} g · fibra ${fmt(G.fibra, 0)} g${S.profile.minKcal ? $t` · piso combinado ${fmt(S.profile.minKcal, 0)} kcal` : ""}${kcalCycle(to) ? $t` · ciclo de calorias ligado: uns dias mais altos, outros mais baixos` : ""}.</p></div>`;
  return h;
}
/** gráfico de peso só do período (reaproveita o do app) */
function chartSVGRange(all, from, to){
  const keep = wRange; wRange = daysBetween(from, today()) + 1;
  try { return chartSVG(all.filter(w => w.date <= to)); } finally { wRange = keep; }
}
function showReport(html){
  let el = $("#print"); if (!el){ el = document.createElement("div"); el.id = "print"; document.body.appendChild(el); }
  el.innerHTML = $t`<div class="repbar"><button class="btn sec" id="repClose">${icon("left")} Voltar</button><button class="btn" id="repPrint">${icon("download")} Imprimir / PDF</button></div>${html}`;
  document.body.classList.add("printing"); window.scrollTo(0, 0); navOpen();
  $("#repClose").onclick = closeReport;
  $("#repPrint").onclick = () => window.print();
}
function closeReport(){ document.body.classList.remove("printing"); const el = $("#print"); if (el) el.innerHTML = ""; navClose(); }
window.addEventListener("popstate", () => { if (document.body.classList.contains("printing")){ document.body.classList.remove("printing"); const el = $("#print"); if (el) el.innerHTML = ""; } });
