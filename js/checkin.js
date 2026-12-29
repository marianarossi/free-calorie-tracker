"use strict";
/* =========================================================
   AJUSTE SEMANAL DAS METAS
   Uma vez por semana compara o gasto real (tdeeCalc) com o objetivo e propõe a meta nova. Nada muda sem a pessoa aceitar.
   settings.adjust: "semana" | "4sem" (revisão de 4 semanas, em report.js) | "off". Sem a chave: "4sem", como sempre foi.
   settings.checkins = [{date, from, to}] (os últimos 12; from = to quando a meta foi mantida).
   Freios: no máximo 150 kcal por vez, nunca abaixo do piso, perda de no máximo 1% do peso por semana, e não desce com
   registro faltando, conta incerta, retenção da menstruação, menos de 18 anos ou peso já baixo pra altura.
   ========================================================= */
const ADJUST = [["semana", $t("Toda semana")], ["4sem", $t("A cada 4 semanas")], ["off", $t("Eu decido")]];
const adjustMode = () => ADJUST.some(a => a[0] === S.settings.adjust) ? S.settings.adjust : "4sem";
/** acompanha menstruação? some só pra quem marcou sexo masculino e nunca registrou uma */
const canCycle = (sex = S.profile.sex) => sex !== "m" || S.periods.length > 0;
const tracksCycle = () => S.profile.cycle !== false && canCycle(); // dá pra desligar no perfil
const CK_STEP = 150, CK_MIN = 50, CK_SE = 350;
const checkins = () => Array.isArray(S.settings.checkins) ? S.settings.checkins : [];

const trendKg = () => movingAvg(weightsSorted()).at(-1)?.kg ?? null;
/** por que o app não deve sugerir comer menos pra esta pessoa ("" = pode) */
function cutGuard(p = S.profile, kg = trendKg()){
  const age = num(p.birthYear) ? new Date().getFullYear() - p.birthYear : null, h = num(p.heightCm);
  if (age != null && age < 18) return $t("Com menos de 18 anos, o app não diminui calorias sozinho. Converse com um médico ou nutricionista.");
  if (h && kg && kg / (h / 100) ** 2 < 20) return $t("Seu peso já está baixo pra sua altura, então o app não diminui mais as calorias. Se ainda quiser perder, converse com um nutricionista.");
  return "";
}
/** já alcançou o peso meta? conta a partir de onde a pessoa começou */
function goalReached(kg = trendKg()){
  const goal = num(S.profile.goalKg), a = weightsSorted()[0]?.kg; if (!goal || !kg || !a) return false;
  return goal < a ? kg <= goal + .05 : goal > a ? kg >= goal - .05 : Math.abs(kg - goal) < .3;
}
/** o ritmo escolhido leva pro lado contrário do peso meta? */
function goalConflict(kg = trendKg()){
  const goal = num(S.profile.goalKg), rate = num(S.profile.rateKg) || 0;
  return !!(goal && rate && kg && !goalReached(kg) && Math.sign(goal - kg) !== Math.sign(rate));
}
const warnConflict = () => goalConflict() && toast($t("Seu peso meta e o seu ritmo vão pra lados opostos"), {label: $t("Mudar o ritmo"), fn: () => settingsSheet("perfil")});

/** due = já faz 7 dias; status: "wait" (faltam dados) | "keep" | "change"; why = explicação */
function checkinCalc(byDate = groupByDate(eatenEntries())){
  const t = today(), P = S.profile, cur = S.goals.kcal || 2000, last = checkins().at(-1)?.date || S.settings.adjustStart || t;
  const next = addDays(last, 7), prev = checkins().at(-1), early = !!prev && next > t && prev.to === cur, base = early ? prev.from : cur; // refazer na mesma semana parte da meta de antes: o limite não acumula
  const out = {due: next <= t, next, cur, base, early, to: cur, status: "wait", why: ""};
  const c = tdeeCalc(byDate, t), miss = Array.from({length: 7}, (_, i) => addDays(t, -i - 1)).filter(d => !(byDate.get(d) || []).length).length;
  if (!c.ok) return {...out, c, why: $t`Ainda estou aprendendo o seu gasto: ${Math.min(c.logged.length, 10)}/10 dias completos de comida e ${Math.min(c.span, 10)}/10 dias entre pesagens.${c.skipping ? $t` As 2 primeiras semanas não contam, porque a perda é muito de água.` : ""}`};
  if (!c.real) return {...out, c, why: $t("A conta do gasto deu um número que não parece real. Provavelmente faltam itens nos dias registrados.")};
  if (miss > 3) return {...out, c, why: $t`${miss} dos últimos 7 dias estão sem registro, então prefiro não mexer na meta esta semana.`};
  const kg = trendKg(), rate0 = num(P.rateKg) || 0, floor = cycleFloor(), arrived = !!rate0 && goalReached(kg);
  if (goalConflict(kg)) return {...out, c, status: "keep", why: $t("Seu peso meta e o seu ritmo vão pra lados opostos. Ajuste um dos dois no seu perfil e o check-in volta a sugerir metas.")};
  const rate = arrived ? 0 : Math.max(rate0, -kg * 0.01); // no máximo 1% do peso por semana
  const ideal = idealKcal(c.tdee, rate, c), to = Math.round(Math.max(floor, clamp(ideal, base - CK_STEP, base + CK_STEP)) / 10) * 10;
  const r = {...out, c, status: "keep", rate, arrived};
  const keep = why => ({...r, why});
  if (early && to === cur) return keep($t("Você já fez o ajuste desta semana. O próximo passo fica pra semana que vem."));
  if (Math.abs(to - cur) < CK_MIN && arrived) return keep($t("Você chegou no peso meta! Suas calorias já estão certas pra manter."));
  if (Math.abs(to - cur) < CK_MIN) return keep(ideal < floor - CK_MIN && cur <= floor + CK_MIN ? $t`Sua meta já está no piso de ${fmt(floor, 0)} kcal. O app não desce mais que isso.` : $t("Sua meta combina com o seu gasto real. Não precisa mudar nada."));
  if (to < cur){
    const ph = tracksCycle() ? cyclePhase(cycleInfo()) : null;
    const guard = cutGuard(P, kg); if (guard) return keep(guard);
    if (ph === "pré-menstrual" || ph === "menstruação") return keep($t("Nesta fase do ciclo a balança sobe por causa de água, o que faz o gasto parecer menor. Melhor esperar antes de descer a meta."));
    if (c.se == null || c.se > CK_SE) return keep($t("O peso balançou bastante e a conta ainda está incerta. Melhor esperar mais uma semana antes de descer a meta."));
  }
  if (arrived) return {...r, to, status: "change", why: $t`Você chegou no peso meta! A partir daqui a ideia é manter: a meta ${to >= cur ? $t("sobe") : $t("desce")} aos poucos até o seu gasto real.`};
  const want = rate ? $t`pra ${rate < 0 ? $t("perder") : $t("ganhar")} ${fmt(Math.abs(rate), 2)} kg por semana` : $t("pra manter o peso");
  return {...r, to, status: "change", why: $t`Seu gasto real está perto de ${fmt(c.tdee, 0)} kcal por dia. ${want.replace(/^./, x => x.toUpperCase())}, a meta ${to > cur ? $t("pode subir") : $t("precisa descer")} um pouco.${Math.abs(ideal - base) > CK_STEP ? $t` O ajuste vai aos poucos, até ${CK_STEP} kcal por semana.` : ""}`};
}
/** metas com as calorias novas: proteína igual, carbo e gordura acompanham */
function goalsAt(kcal){
  const G = S.goals, cf = (G.carb || 0) * 4 + (G.gord || 0) * 9, f = cf ? Math.max(0, 1 + (kcal - (G.kcal || 2000)) / cf) : 1;
  return {...G, kcal, carb: Math.round((G.carb || 0) * f), gord: Math.round((G.gord || 0) * f)};
}
/** cartão do Progresso: quando é o próximo, o histórico e o botão */
const checkinReady = () => S.weights.length > 0 && S.entries.length > 0;
function checkinHTML(r){
  if (!checkinReady()) return $t`<div class="ph">${icon("target")}<div><b>Check-in da semana</b><span>Registre comida e peso por uns dias e o check-in aparece aqui.</span></div></div>`;
  const hist = checkins().filter(c => c.from !== c.to).slice(-4).reverse();
  return $t`<div class="ph">${icon("target")}<div><b>Check-in da semana</b><span>${r.due ? $t("pronto pra fazer: leva um minuto") : $t`próximo em ${fmtDay(r.next, {weekday: "long", day: "numeric", month: "short"})}`}</span></div></div>
    <button class="btn ${r.due ? "" : "sec "}full" data-checkin style="margin-top:12px">${r.due ? $t("Fazer check-in") : $t("Fazer de novo agora")}</button>
    ${hist.length ? $t`<details class="ntd"><summary>Mudanças anteriores</summary>${hist.map(c => `<div class="cyl"><span>${fmtDay(c.date)}</span><b>${fmt(c.from, 0)} → ${fmt(c.to, 0)}</b></div>`).join("")}</details>` : ""}`;
}
/** a semana em colunas: kcal em cima e P, C, G empilhados na altura das calorias de cada um */
function planColsHTML(goals){
  const mon = weekStart(today()), c = kcalCycle(addDays(mon, 6)), base = S.goals; let days;
  try { S.goals = goals; days = Array.from({length: 7}, (_, i) => goalsWith(c, addDays(mon, i))); } finally { S.goals = base; }
  const max = Math.max(...days.map(g => g.kcal)), H = 150;
  return `<div class="pcols">${days.map((g, i) => `<div><em>${fmt(g.kcal, 0)}</em>${[["prot", 4], ["gord", 9], ["carb", 4]].map(([k, f]) => `<i class="${k}" style="height:${Math.max(20, g[k] * f / max * H)}px">${fmt(g[k], 0)}</i>`).join("")}<span>${WEEKDAYS[(i + 1) % 7]}</span></div>`).join("")}</div>
    <div class="pleg">${MACROS.map(([k, , l]) => `<span>${macroTag(k)}${l}</span>`).join("")}</div>`;
}
/* ---------- check-in em 4 passos: registros → peso → gasto → metas ---------- */
let ckStep = 0, ckKgDraft = "";
const CK_TITLES = [$t("Seus registros"), $t("Seu peso"), $t("Seu gasto"), $t("Suas metas")];
function checkinFlow(step = 0){
  ckStep = step;
  const t = today(), byDate = groupByDate(eatenEntries()), r = checkinCalc(byDate), c = r.c, ws = weightsSorted(), avg = movingAvg(ws), z = avg.at(-1);
  let h = "", sub = "";
  if (step === 0){
    const week = Array.from({length: 7}, (_, i) => addDays(t, i - 7)), miss = week.filter(d => !(byDate.get(d) || []).length);
    // dias bem abaixo da meta: a pessoa diz se comeu só aquilo ou se faltou registrar
    const from = c?.from && c.from < week[0] ? c.from : week[0], lim = c?.lowLim ?? 0, low = [...byDate.keys()].filter(d => d >= from && d < t && estShare(byDate.get(d)) < TDEE_EST_MAX && totals(byDate.get(d)).kcal < lim).sort().reverse();
    sub = $t("O ajuste só fica certo se os dias estiverem completos.");
    h = `<div class="ckw">${week.map(d => { const l = byDate.get(d) || [], k = totals(l).kcal, st = !l.length ? "miss" : low.includes(d) && !S.days?.[d]?.completo ? "low" : "ok";
      return `<button class="${st}" data-ckday="${d}" aria-label="${fmtDay(d, {weekday: "long", day: "numeric", month: "long"})}"><small>${WEEKDAYS[parseYmd(d).getDay()]}</small><i>${st === "ok" ? icon("check") : st === "low" ? "?" : "–"}</i><span>${l.length ? fmt(k, 0) : ""}</span></button>`; }).join("")}</div>`
      + (low.length ? $t`<div class="ckq"><b>${low.length === 1 ? $t("Este dia ficou bem baixo") : $t("Estes dias ficaram bem baixos")}</b><small>Marque os que têm tudo registrado. Os outros ficam de fora da conta, sem problema.</small>${low.map(d => { const on = !!S.days?.[d]?.completo; return `<button data-ckok="${d}" class="${on ? "on" : ""}" aria-pressed="${on}"><i>${on ? icon("check") : ""}</i><span>${fmtDay(d, {weekday: "short", day: "numeric", month: "short"})}</span><b>${fmt(totals(byDate.get(d)).kcal, 0)} kcal</b></button>`; }).join("")}</div>` : "")
      + (miss.length ? $t`<div class="note" style="text-align:left">${miss.length} ${miss.length === 1 ? $t("dia") : $t("dias")} sem registro. Toque no dia pra lançar algo, ou siga assim mesmo.</div>` : !low.length ? $t`<div class="ckgood">${icon("check")} Os 7 dias estão registrados.</div>` : "");
  } else if (step === 1){
    const d7 = z && weightAt(avg, addDays(z.date, -7), 2), ph = tracksCycle() ? cyclePhase(cycleInfo()) : null, now = ws.some(w => w.date === t);
    sub = $t("O que vale é a tendência, não a pesagem de um dia só.");
    h = (z ? $t`<div class="ckbig"><b>${fmt(z.kg, 1)}<small> kg</small></b><span>tendência${d7 ? $t` · ${signed(z.kg - d7.kg)} kg em 7 dias` : ""}</span></div>` : "")
      + (now ? $t`<div class="ckgood">${icon("check")} Peso de hoje: ${fmt(ws.at(-1).kg, 2)} kg</div>` : $t`<label class="f">Peso de hoje (opcional)</label><div class="grams"><input type="text" inputmode="decimal" id="ckKg" value="${esc(ckKgDraft)}" placeholder="${z ? fmt(ws.at(-1).kg, 1) : "0,0"}"><span class="u">kg</span></div>`)
      + (ph === "pré-menstrual" || ph === "menstruação" ? $t`<div class="note" style="text-align:left">Nesta fase o peso costuma subir 0,5–2 kg de água. O check-in leva isso em conta.</div>` : "");
  } else if (step === 2){
    const old = c?.ok && c.real ? tdeeCalc(byDate, addDays(t, -7)) : null;
    sub = $t("Quanto você gasta por dia, contando tudo: corpo, rotina e treino.");
    h = c?.ok && c.real ? $t`<div class="ckbig fire"><b>${fmt(c.tdee, 0)}<small> kcal</small></b><span>${old?.ok && old.real ? $t`${signed(c.tdee - old.tdee, 0)} kcal em 7 dias` : $t("primeira estimativa")}${c.se != null ? $t` · faixa de ${fmt(Math.round((c.tdee - c.se) / 10) * 10, 0)} a ${fmt(Math.round((c.tdee + c.se) / 10) * 10, 0)}` : ""}</span></div>` + energySumHTML(c)
      : `<div class="revs">${esc(r.why)}</div>`;
  } else {
    const chg = r.status === "change"; sub = chg ? $t("Confira a sugestão. Você decide.") : $t("Por enquanto, nada muda.");
    h = planColsHTML(chg ? goalsAt(r.to) : S.goals) + (chg ? $t`<div class="ckn"><div><small>agora</small><b>${fmt(r.cur, 0)}</b></div>${icon("right")}<div class="to"><small>nova meta</small><b>${fmt(r.to, 0)}</b></div></div>` : "") + `<div class="revs">${esc(r.why)}</div>`;
  }
  const foot = step < 3 ? `<button class="btn sec" ${step ? "data-ckgo=" + (step - 1) : "data-close"}>${step ? $t("Voltar") : $t("Depois")}</button><button class="btn" data-ckgo="${step + 1}">${$t("Continuar")}</button>`
    : r.status === "change" ? $t`<button class="btn sec" data-ck="keep">Manter ${fmt(r.cur, 0)}</button><button class="btn" data-ck="use">Usar ${fmt(r.to, 0)}</button>` : `<button class="btn sec" data-ckgo="2">${$t("Voltar")}</button><button class="btn" data-ck="keep">${$t("Concluir")}</button>`;
  openSheet(`<div class="ckdots" aria-label="${step + 1}/4">${CK_TITLES.map((_, i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div><h2>${CK_TITLES[step]}</h2><div class="sub">${sub}</div>${h}<div class="row">${foot}</div>`);
  $("#sheet").onclick = e => {
    const ok = e.target.closest("[data-ckok]"), day = e.target.closest("[data-ckday]"), go = e.target.closest("[data-ckgo]"), a = e.target.closest("[data-ck]");
    if (ok){ const d = ok.dataset.ckok; setDayInfo(d, {completo: !dayInfo(d).completo}); buzz(8); return checkinFlow(0); }
    if (day){ closeSheet(); setTab("diary"); diaryMode = "day"; return setDate(day.dataset.ckday); }
    if (a) return checkinAnswer(a.dataset.ck === "use");
    if (!go) return;
    const raw = $("#ckKg")?.value.trim(); if (raw != null) ckKgDraft = raw;
    if (raw && +go.dataset.ckgo > step){
      const kg = num(raw); if (!kg || kg < 20 || kg > 400){ $("#ckKg").focus(); return toast($t("Confira o peso")); }
      S.weights.push({date: t, kg: r2(kg), ...(new Date().getHours() < 12 ? {} : {jejum: false})}); save(); renderAll();
    }
    checkinFlow(+go.dataset.ckgo);
  };
}
function checkinAnswer(use){
  const r = checkinCalc(), old = {goals: {...S.goals}, rate: S.profile.rateKg, list: S.settings.checkins};
  if (r.status === "wait"){ closeSheet(); return renderAll(); } // faltam dados: continua pendente
  const to = use && r.status === "change" ? r.to : r.cur, list = checkins();
  if (to !== r.cur) S.goals = goalsAt(to);
  if (r.arrived && (use || r.status === "keep")) S.profile.rateKg = 0; // chegou: daqui pra frente é manter
  S.settings.checkins = [...(r.early ? list.slice(0, -1) : list), {date: today(), from: r.base, to}].slice(-12);
  save(); closeSheet(); renderAll(); buzz(); if (to !== r.cur) celebrate();
  toast(to !== r.cur ? $t`Meta ajustada pra ${fmt(to, 0)} kcal` : $t`Meta mantida em ${fmt(to, 0)} kcal`, {label: $t("Desfazer"), fn: () => {
    S.goals = old.goals; if (old.rate === undefined) delete S.profile.rateKg; else S.profile.rateKg = old.rate;
    if (old.list) S.settings.checkins = old.list; else delete S.settings.checkins;
    save(); renderAll(); }});
}
function setAdjust(k){
  if (k === "semana" && adjustMode() !== "semana") S.settings.adjustStart = addDays(today(), -7); // quem já tem dados recebe o 1º ajuste logo
  S.settings.adjust = k;
}
/** no Diário: começo pra quem acabou de chegar, ou o aviso de que o ajuste da semana está pronto */
function renderCheckin(){
  const el = $("#checkin"); el.innerHTML = "";
  if (curDate !== today()) return;
  if (!S.profile.sex && !S.weights.length && DEFAULT_GOALS.kcal === S.goals.kcal){
    el.innerHTML = $t`<button class="promo ckcard" data-start>${icon("calc")}<span><b>Comece pela sua meta</b><small>responda altura, peso e objetivo; agora o app usa 2000 kcal, um valor genérico</small></span>${icon("right")}</button>`; return; }
  if (adjustMode() !== "semana") return;
  const r = checkinCalc(); if (!r.due || S.weights.length < 2 || loggedDates().size < 5) return; // cedo demais pra ter o que conferir
  el.innerHTML = $t`<button class="promo ckcard" data-checkin>${icon("target")}<span><b>Check-in da semana</b><small>confira os registros e o peso, e veja se a meta muda</small></span>${icon("right")}</button>`;
}
$("#checkin").onclick = e => { if (e.target.closest("[data-start]")) goalCalcSheet(); };
document.addEventListener("click", e => { if (e.target.closest("[data-checkin]")){ ckKgDraft = ""; checkinFlow(); } });
