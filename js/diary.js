"use strict";
/* =========================================================
   DIÁRIO
   ========================================================= */
let curDate = today(), showAllNuts = false, nagDismissed = false, diaryMode = "day";
const WEEKDAYS = [$t("dom"), $t("seg"), $t("ter"), $t("qua"), $t("qui"), $t("sex"), $t("sáb")];
const gearBtn = () => $t`<button class="round" data-settings aria-label="Ajustes">${icon("sliders")}</button>`;

function dayEntries(date = curDate){ return S.entries.filter(e => e.date === date).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); }
function dateLabel(s){
  const t = today();
  if (s === t) return $t("Hoje"); if (s === addDays(t, -1)) return $t("Ontem"); if (s === addDays(t, 1)) return $t("Amanhã");
  return fmtDay(s, {weekday: "short", day: "numeric", month: "short"});
}
const relDay = s => { const l = dateLabel(s); return [$t("Hoje"), $t("Ontem"), $t("Amanhã")].includes(l) ? l.toLowerCase() : l; };
const weekStart = s => addDays(s, -((parseYmd(s).getDay() + 6) % 7));
function setDate(d){ curDate = d > lastDay() ? lastDay() : d; renderDiary(); }
function setMode(m){ diaryMode = m; window.scrollTo(0, 0); renderDiary(); }

function renderDiary(){
  const byDate = groupByDate(eatenEntries());
  const all = dayEntries(curDate), eaten = all.filter(e => !e.planned), planned = all.filter(e => e.planned);
  const week = diaryMode === "week", fut = curDate > today();
  $("#diaryMode").querySelectorAll("button").forEach(b => { const on = b.dataset.mode === diaryMode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("#dayView").classList.toggle("hidden", week);
  $("#weekPlan").classList.toggle("hidden", !week);
  renderStreak();
  if (week){
    const mon = weekStart(curDate);
    $("#dateLabel").textContent = $t("Semana");
    $("#dateSub").textContent = `${fmtDay(mon)} – ${fmtDay(addDays(mon, 6))}`;
    $("#todayBtn").classList.toggle("hidden", mon === weekStart(today()));
    return renderWeekPlan(mon);
  }
  $("#dateLabel").textContent = dateLabel(curDate);
  const cyc = cycleInfo(curDate);
  $("#dateSub").textContent = (relDay(curDate) === dateLabel(curDate) ? fmtDay(curDate, {weekday: "long"}) : fmtDay(curDate, {weekday: "short", day: "numeric", month: "short"})) + (fut ? $t(" · planejar") : cyc && cyc.day <= 120 ? $t` · dia ${cyc.day} do ciclo` : "");
  $("#todayBtn").classList.toggle("hidden", curDate === today());
  $("#water").classList.toggle("hidden", fut);
  $("#health").classList.toggle("hidden", fut);
  renderWeek(byDate);
  const live = curDate < today() ? [] : planned, withQty = live.filter(e => !e.vague); // plano vencido não conta
  // cada bloco por si: se um falhar, os outros aparecem
  safely("resumo", () => renderHero(totals(eaten), withQty.length ? totals(withQty) : null, live.length - withQty.length));
  safely("refeições", () => renderTimeline(all, byDate));
  safely("água", () => renderWater());
  safely("suplementos", () => renderSupps());
  safely("hábitos", () => renderHabits());
  safely("saúde", () => renderHealth());
  safely("check-in", () => renderCheckin());
  safely("dicas", () => renderInsights());
  safely("atalhos", () => renderShortcuts());
  safely("dia completo", () => renderDayDone(eaten));
  safely("backup", () => renderNag());
}

/* ---------- sequência (fogo) ---------- */
function renderStreak(){
  const logged = loggedDates(), {cur} = streaks(logged), todayOk = logged.has(today());
  const b = $("#streakBtn");
  b.innerHTML = `${icon("flame")}<b>${cur}</b>`;
  b.classList.toggle("cold", !cur);
  b.classList.toggle("pending", !!cur && !todayOk);
  const lbl = cur ? $t`${cur} ${cur === 1 ? $t("dia seguido") : $t("dias seguidos")} registrando${todayOk ? "" : $t(". Registre hoje pra não perder")}` : $t("Comece uma sequência registrando hoje");
  b.setAttribute("aria-label", lbl); b.title = lbl;
}
$("#streakBtn").onclick = () => { setTab("progress"); $("#pcal").scrollIntoView({block: "start"}); };
const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];
/** depois de uma ação: comemora marcos da sequência e o dia com os 3 hábitos */
function habitCheck(date, beforeHabits, beforeStreak){
  if (date !== today()) return;
  const h = habitDay(date), st = streaks(loggedDates()).cur;
  if (beforeStreak != null && st > beforeStreak && MILESTONES.includes(st)){ setTimeout(() => { celebrate(); toast($t`🔥 ${st} dias seguidos registrando!`); }, 700); return; }
  if (beforeHabits && h.train && h.water && h.log && !(beforeHabits.train && beforeHabits.water && beforeHabits.log)){ setTimeout(() => { celebrate(); toast($t("Os 3 hábitos de hoje feitos ✓")); }, 700); }
}

/* ---------- as duas formas do Diário (Ajustes > Aparência) ---------- */
const timelineOn = () => S.settings.diary === "linha";
function renderHabits(){
  $("#habits").innerHTML = curDate > today() ? `<b>${$t("Plano do dia")}</b>` : timelineOn() ? `<b>${curDate === today() ? $t("Seu dia") : $t("O dia")}</b>` : "";
}
function trainSheet(date){
  const cur = S.train[date];
  const set = v => {
    const bh = habitDay(date);
    if (v) S.train[date] = v; else delete S.train[date];
    save(); closeSheet(); renderAll(); buzz();
    if (v) habitCheck(date, bh); else toast($t("Treino desmarcado"));
  };
  actionSheet(date === today() ? $t("Treinou hoje?") : $t`Treino · ${dateLabel(date)}`, [
    ...(date === today() ? [{icon: "dumbbell", label: $t("Registrar as séries"), sub: $t("abre a aba Treino com o treino do dia (marca o hábito sozinho)"), fn: () => { closeSheet(); setTab("train"); }}] : []),
    ...TRAIN_TYPES.map(([k, l, ic]) => ({icon: ic, label: l, sub: cur?.type !== k ? (k === "musc" ? $t("escolha os músculos") : "") : muscleNames(cur).length ? $t("marcado · ") + muscleNames(cur).join(", ").toLowerCase() : $t("marcado"),
      fn: () => k === "musc" ? muscleSheet(date) : set({type: k})})),
    ...(cur ? [{icon: "x", label: $t("Não treinei"), danger: true, fn: () => set(null)}] : []),
  ]);
}

/** musculação: quais músculos (pode marcar vários) */
function muscleSheet(date){
  const cur = S.train[date], sel = new Set(cur?.type === "musc" && Array.isArray(cur.muscles) ? cur.muscles : []), last = muscleLast(date);
  const ago = d => { const n = daysBetween(d, date); return n <= 1 ? $t("ontem") : n < 60 ? $t`há ${n} d` : $t("faz tempo"); };
  openSheet($t`<h2>Musculação · ${esc(dateLabel(date))}</h2><div class="sub">Quais músculos você treinou? Pode marcar mais de um.</div>
    <div class="quick mus" id="musPick">${MUSCLES.map(([k, l]) => `<button data-mu="${k}" class="${sel.has(k) ? "on" : ""}" aria-pressed="${sel.has(k)}">${l}${last[k] ? `<small>${ago(last[k])}</small>` : ""}</button>`).join("")}</div>
    <div class="note">O número mostra quando você treinou esse músculo pela última vez.</div>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="musSave">Salvar</button></div>`);
  $("#musPick").onclick = e => {
    const b = e.target.closest("[data-mu]"); if (!b) return;
    const k = b.dataset.mu; sel.has(k) ? sel.delete(k) : sel.add(k);
    b.classList.toggle("on", sel.has(k)); b.setAttribute("aria-pressed", sel.has(k)); buzz(8);
  };
  $("#musSave").onclick = () => {
    const bh = habitDay(date), muscles = MUSCLES.map(m => m[0]).filter(k => sel.has(k));
    S.train[date] = muscles.length ? {type: "musc", muscles} : {type: "musc"};
    save(); closeSheet(); renderAll(); buzz();
    habitCheck(date, bh);
    toast(muscles.length ? $t`Treino de ${muscleNames(S.train[date]).join(", ").toLowerCase()} ✓` : $t("Musculação marcada ✓"));
  };
}

/* ---------- faixa da semana ---------- */
function renderWeek(byDate){
  const mon = weekStart(curDate), t = today(), end = lastDay();
  let h = $t`<button class="round sm ghost" id="wkPrev" aria-label="Semana anterior">${icon("left")}</button><div class="days">`;
  for (let i = 0; i < 7; i++){
    const s = addDays(mon, i), g = goalsFor(s).kcal || 2000, items = byDate.get(s) || [], k = totals(items).kcal;
    const pk = !items.length && s > t ? totals(S.entries.filter(e => e.date === s && e.planned && !e.vague)).kcal : 0; // futuro: o anel mostra o planejado
    const over = k > g * 1.05, pc = over ? 100 : Math.min(100, Math.round((k || pk) / g * 100));
    const lab = `${fmtDay(s, {weekday: "long", day: "numeric", month: "long"})}: ${k ? $t`${fmt(k, 0)} de ${fmt(g, 0)} kcal` : pk ? $t`${fmt(pk, 0)} kcal planejadas` : $t("sem registro")}${over ? $t(", acima da meta") : ""}`;
    h += `<button class="day${s === curDate ? " on" : ""}${s === t ? " today" : ""}${over ? " over" : ""}${pk ? " plan" : ""}" data-day="${s}" title="${esc(lab)}" aria-label="${esc(lab)}"${s > end ? " disabled" : ""}><span>${s === t ? $t("hoje") : WEEKDAYS[parseYmd(s).getDay()]}</span><b style="--p:${pc}"><em>${parseYmd(s).getDate()}</em></b><i>${items.length ? fmt(k, 0) : ""}</i></button>`;
  }
  h += $t`</div><button class="round sm ghost" id="wkNext" aria-label="Próxima semana"${addDays(mon, 7) > end ? " disabled" : ""}>${icon("right")}</button>`;
  $("#week").innerHTML = h;
}
$("#week").onclick = e => {
  const d = e.target.closest("[data-day]"); if (d && !d.disabled) return setDate(d.dataset.day);
  if (e.target.closest("#wkPrev")) setDate(addDays(curDate, -7));
  if (e.target.closest("#wkNext")) setDate(addDays(curDate, 7));
};

/* ---------- grade da semana: calorias e macros dos 7 dias de uma vez ---------- */
let gridLeft = false; // false = comido, true = o que falta
/** uma barrinha fina: o traço é a meta; passou do traço, passou da meta. Mais fraco = planejado */
const GRID_MAX = 1.25; // altura do quadrado = 125% da meta
function gridCell(k, v, plan, goal){
  const pc = x => clamp(x / (goal * GRID_MAX) * 100, 0, 100).toFixed(1), left = Math.max(0, goal - v - plan);
  return `<span class="wgc" style="--c:var(--${k})"><span>${gridLeft ? `<i style="height:${pc(left)}%"></i>` : `${plan > 0 ? `<i class="pl" style="height:${pc(v + plan)}%"></i>` : ""}<i style="height:${pc(v)}%"></i>`}</span><u></u></span>`;
}
function weekGridHTML(mon){
  const t = today(), end = lastDay(), keys = ["kcal", ...MACROS.map(m => m[0])], none = totals([]);
  const goalOf = (k, d) => goalsFor(d)[k] || NUTS.find(n => n.k === k).goal;
  const days = Array.from({length: 7}, (_, i) => { const d = addDays(mon, i), l = dayEntries(d), eaten = l.filter(e => !e.planned);
    return {d, n: eaten.length, v: totals(eaten), plan: d < t ? none : totals(l.filter(e => e.planned && !e.vague))}; }); // plano vencido não conta
  const sel = days.find(x => x.d === curDate) || days[0];
  const cols = days.map(x => `<button class="wgd${x === sel ? " on" : ""}${x.d === t ? " today" : ""}" data-wgd="${x.d}" aria-pressed="${x === sel}"${x.d > end ? " disabled" : ""} aria-label="${fmtDay(x.d, {weekday: "long", day: "numeric", month: "long"})}: ${x.n ? $t`${fmt(x.v.kcal, 0)} de ${fmt(goalOf("kcal", x.d), 0)} kcal` : x.plan.kcal ? $t`${fmt(x.plan.kcal, 0)} kcal planejadas` : $t("sem registro")}">
    ${keys.map(k => gridCell(k, x.v[k], x.plan[k], goalOf(k, x.d))).join("")}<small>${WEEKDAYS[parseYmd(x.d).getDay()]}</small></button>`).join("");
  const nums = keys.map(k => { const g = goalOf(k, sel.d), left = Math.round(g) - Math.round(sel.v[k]) - Math.round(sel.plan[k]), u = k === "kcal" ? "" : " g";
    return `<span>${k === "kcal" ? icon("flame") : macroTag(k)}<span><b>${fmt(gridLeft ? Math.abs(left) : sel.v[k], 0)}</b><small>${!gridLeft ? $t`de ${fmt(g, 0)}` + u : left < 0 ? $t("passou") : $t("falta")}</small></span></span>`; }).join("");
  const full = days.filter(x => x.n && x.d < t); // hoje ainda está pela metade: fica fora da média
  const avg = full.length ? Object.fromEntries(keys.map(k => [k, full.reduce((s, x) => s + x.v[k], 0) / full.length])) : null;
  return $t`<div class="wgb">${cols}<div class="wgn">${nums}<small>${esc(sel.d === t ? $t("Hoje") : fmtDay(sel.d))}</small></div></div>
    <div class="wgt"><button data-wg="0" class="${gridLeft ? "" : "on"}" aria-pressed="${!gridLeft}">Comido</button><button data-wg="1" class="${gridLeft ? "on" : ""}" aria-pressed="${gridLeft}">Falta</button></div>
    ${avg ? $t`<div class="wga"><span>Média de ${full.length} ${full.length === 1 ? $t("dia") : $t("dias")}</span>${macroChips(avg, {kcal: true})}</div>` : ""}`;
}

/* ---------- visão Semana: o que foi comido e o que está planejado, por horário ---------- */
function renderWeekPlan(mon){
  const t = today(), end = lastDay();
  let h = $t`<div class="wpnav"><button class="round sm ghost" id="wpPrev" aria-label="Semana anterior">${icon("left")}</button><b>${fmtDay(mon)} – ${fmtDay(addDays(mon, 6))}</b><button class="round sm ghost" id="wpNext" aria-label="Próxima semana"${addDays(mon, 7) > end ? " disabled" : ""}>${icon("right")}</button></div>` + `<div class="card wgrid">${weekBudgetHTML(mon)}${weekGridHTML(mon)}${cycleRowHTML(mon)}</div><div class="card wplist">`;
  for (let i = 0; i < 7; i++){
    const d = addDays(mon, i), g = goalsFor(d).kcal || 2000, list = dayEntries(d), past = d < t;
    const eaten = list.filter(e => !e.planned), plan = past ? [] : list.filter(e => e.planned); // plano vencido não conta
    const vague = plan.filter(e => e.vague).length, k = totals(eaten).kcal + totals(plan.filter(e => !e.vague)).kcal;
    const head = eaten.length || plan.length ? `${fmt(k, 0)} <small>/ ${fmt(g, 0)} kcal</small>${vague ? $t`<small> + ${vague} sem quantidade</small>` : ""}` : `<small>${past ? $t("nada registrado") : $t("nada planejado")}</small>`;
    const rows = MEALS.map((m, mi) => {
      const items = list.filter(e => (e.meal ?? 4) === mi); if (!items.length) return "";
      return `<button class="wprow" data-wday="${d}"><span class="wptime">${mealTime(mi)}</span><span class="wpmeal">${m}</span><span class="wpitems">${items.map(e =>
        `<i class="${e.planned ? (past ? "pl stale" : "pl") : ""}">${esc(e.name.split(" · ")[0])}${e.vague ? " <b>?</b>" : ""}</i>`).join(", ")}</span></button>`;
    }).join("");
    h += `<div class="wpday${d === t ? " today" : ""}${past ? " past" : ""}${k > g * 1.05 ? " over" : ""}">
      <button class="wphead" data-wday="${d}"><b>${WEEKDAYS[parseYmd(d).getDay()]} ${parseYmd(d).getDate()}${d === t ? $t(" · hoje") : ""}</b><span>${head}</span></button>
      ${k > 0 ? `<div class="wpm">${macroChips(totals([...eaten, ...plan.filter(e => !e.vague)]))}</div>` : ""}${rows}${!past && d <= end ? $t`<button class="linkish wpadd" data-wplan="${d}">${icon("plus")} planejar</button>` : ""}</div>`;
  }
  h += `</div>` + $t`<div class="note">Planejado não conta nas calorias até você tocar em <b>Comi</b> no dia. <b>?</b> = sem quantidade. Toque num dia pra abrir.</div>`;
  $("#weekPlan").innerHTML = h;
}
$("#weekPlan").onclick = e => {
  if (e.target.closest("#wpPrev")) return setDate(addDays(curDate, -7));
  if (e.target.closest("#wpNext")) return setDate(addDays(curDate, 7));
  if (e.target.closest("[data-cycle]")) return kcalCycleSheet();
  const wg = e.target.closest("[data-wg]"); if (wg){ gridLeft = wg.dataset.wg === "1"; return renderDiary(); }
  const gd = e.target.closest("[data-wgd]"); if (gd) return gd.disabled ? undefined : setDate(gd.dataset.wgd);
  const p = e.target.closest("[data-wplan]");
  if (p){ curDate = p.dataset.wplan; pendingMeal = curDate === today() ? mealByHour() : 1; return searchSheet({plan: true}); }
  const d = e.target.closest("[data-wday]"); if (d){ curDate = d.dataset.wday; setMode("day"); }
};

/* ---------- resumo: calorias e macros em barras ---------- */
/** barra de um nutriente: cheia = comido; tom do meio = planejado; a mesma cor, mais fraca = o que falta; hachurado = o que passou da meta */
function goalBar(v, goal, plan = 0){
  const sum = v + plan, top = Math.max(goal, sum, 1), pc = x => clamp(x / top * 100, 0, 100);
  const seg = (cls, from, to) => to > from ? `<i class="${cls}" style="left:${pc(from)}%;width:${pc(to - from)}%"></i>` : "";
  return `<i style="width:${pc(v)}%"></i>${seg("ex", goal, v)}${seg("pl", v, Math.min(sum, goal))}${plan > 0 ? seg("pl ex", Math.max(v, goal), sum) : ""}`;
}
function renderHero(t, plan, vagueN = 0){
  const G = goalsFor(curDate), g = G.kcal || 2000, over = t.kcal > g, hi = isHighDay(curDate);
  countUp($("#kcalBig"), Math.round(t.kcal));
  $("#kcalLbl").textContent = over ? $t`${fmt(t.kcal - g, 0)} kcal acima da meta` : $t`restam ${fmt(g - t.kcal, 0)} kcal`;
  $("#hGoal").textContent = $t`de ${fmt(g, 0)} kcal` + (hi ? $t(" · dia alto") : "");
  $("#hero").classList.toggle("over", over);
  const ex = exCredit(curDate);
  $("#hEx").classList.toggle("hidden", !ex);
  $("#hEx").innerHTML = ex ? $t`${icon("run")}<span>+${fmt(ex, 0)} kcal do exercício já na meta</span>` : "";
  $("#kbar").innerHTML = goalBar(t.kcal, g, plan?.kcal);
  $("#hPlan").classList.toggle("hidden", !plan && !vagueN);
  const vTxt = vagueN ? $t`${vagueN} sem quantidade` : "";
  if (plan){
    const left = g - t.kcal - plan.kcal;
    $("#hPlan").innerHTML = $t`<i class="plk"></i><span>Com o planejado: <b>${fmt((t.kcal + plan.kcal) / g * 100, 0)}%</b> da meta, ${left >= 0 ? $t`sobram <b>${fmt(left, 0)}</b>` : $t`passam <b>${fmt(-left, 0)}</b>`} kcal${G.prot > t.prot + plan.prot ? $t(", faltam") : $t(", passam")} <b>${fmt(Math.abs(G.prot - t.prot - plan.prot), 0)}</b>&nbsp;g de proteína${vTxt ? ` (+ ${vTxt})` : ""}</span>`;
  } else if (vagueN) $("#hPlan").innerHTML = $t`${icon("cal")}<span>${vagueN === 1 ? $t("1 planejado") : $t`${vagueN} planejados`} sem quantidade: ainda não dá pra somar</span>`;
  $("#macros").innerHTML = MACROS.map(([k, , l]) => {
    const v = t[k], gv = G[k] || NUTS.find(n => n.k === k).goal, d = Math.round(gv) - Math.round(v);
    const withPlan = plan?.[k] > 0 ? $t`${fmt((v + plan[k]) / gv * 100, 0)}% com plano` : "";
    return $t`<button data-nut="${k}" style="--c:var(--${k})" aria-label="${l}: ${fmt(v, 0)} de ${fmt(gv, 0)} g. Ver o que deu esse total${withPlan && ". " + withPlan}"><span>${macroTag(k)}<b>${fmt(v, 0)}</b><small>/${fmt(gv, 0)}g</small></span><div class="gbar">${goalBar(v, gv, plan?.[k])}</div><small class="${d < 0 ? "over" : ""}">${d > 0 ? $t`faltam ${fmt(d, 0)} g` : d < 0 ? `+${fmt(-d, 0)} g` : $t("na meta")}</small>${withPlan && `<small class="wpl">${withPlan}</small>`}</button>`; }).join("");
  $("#bars").innerHTML = NUTS.filter(n => !["kcal", "prot", "carb", "gord"].includes(n.k)).map(n => {
    const gv = G[n.k] || n.goal, v = t[n.k], pc = Math.min(v / gv * 100, 100), bad = n.limit && v > gv;
    return `<button class="bar${bad ? " over" : ""}" data-nut="${n.k}" style="--c:var(${n.c})"><div class="top2"><span>${esc(n.n.replace(/^(d[ao]s quais|of which) /, ""))}${n.limit ? $t` <small>(limite)</small>` : ""}</span><span>${fmt(v, n.dec)} / ${fmt(gv, n.dec)} ${n.u}</span></div><div class="track"><div class="fill" style="width:${pc}%"></div></div></button>`;
  }).join("");
  $("#bars").classList.toggle("hidden", !showAllNuts);
  $("#moreNuts").innerHTML = `${showAllNuts ? $t("Menos detalhes") : $t("Açúcares, saturadas, fibras e sal")} ${icon(showAllNuts ? "up" : "down")}`;
}
$("#moreNuts").onclick = () => { showAllNuts = !showAllNuts; renderDiary(); };
$("#hero").addEventListener("click", e => { const b = e.target.closest("[data-nut]"); if (b) nutSheet(b.dataset.nut, curDate); });

/* ---------- de onde veio cada nutriente (tocar em Proteína, Carbo, Comido…) ---------- */
const NUT_LABEL = {kcal: $t("Calorias"), prot: $t("Proteína"), carb: $t("Carboidratos"), gord: $t("Gordura")};
const nutLabel = n => NUT_LABEL[n.k] || n.n.replace(/^(d[ao]s quais|of which) /, "").replace(/^./, c => c.toUpperCase());
/** mf = refeição escolhida no filtro (null = o dia todo) */
function nutSheet(k, date = curDate, mf = null){
  const n = NUTS.find(x => x.k === k); if (!n) return;
  const gv = goalsFor(date)[k] || n.goal, all = dayEntries(date), u = n.u === "kcal" ? " kcal" : " " + n.u;
  const eaten = all.filter(e => !e.planned), plan = date < today() ? [] : all.filter(e => e.planned && !e.vague);
  const val = e => num(e.n?.[k]), sumOf = l => l.reduce((s, e) => s + (val(e) || 0), 0), tot = sumOf(eaten);
  const mealOf = e => e.meal ?? 4, inMeal = e => mf == null || mealOf(e) === mf;
  const shown = eaten.filter(inMeal), base = sumOf(shown);
  const top = list => list.filter(e => val(e) > 0).sort((a, b) => val(b) - val(a));
  const has = top(shown), noData = shown.filter(e => val(e) == null).length, pl = top(plan.filter(inMeal));
  const diff = gv - tot;
  const status = n.limit ? (diff < 0 ? $t`passou ${fmt(-diff, n.dec)}${u} do limite` : $t`sobram ${fmt(diff, n.dec)}${u} até o limite`)
    : diff <= 0 ? $t("meta batida") : $t`faltam ${fmt(diff, n.dec)}${u}`;
  const row = (e, cls = "") => {
    const v = val(e), share = base > 0 && !e.planned ? v / base * 100 : 0;
    return `<button class="nrow${cls}" data-eid="${e.id}"><span class="nname"><b>${esc(e.name.split(" · ")[0])}</b><small>${mf == null ? MEALS[mealOf(e)] + (e.grams ? " · " : "") : ""}${e.grams ? `${fmt(e.grams, 0)} ${esc(e.unit || "g")}` : ""}${e.est ? $t(" · estimado") : ""}</small></span>
      <span class="nval"><b>${fmt(v, n.dec)}${u}</b><small>${e.planned ? $t("planejado") : fmt(share, 0) + "%"}</small></span>${share ? `<i style="width:${share}%"></i>` : ""}</button>`;
  };
  // filtro por refeição: só as que têm algo no dia (comido, ou planejado que ainda conta)
  const meals = MEALS.map((m, i) => ({i, m, v: sumOf(eaten.filter(e => mealOf(e) === i)), any: [...eaten, ...plan].some(e => mealOf(e) === i)})).filter(x => x.any);
  const chip = (i, label, v) => `<button data-mf="${i ?? ""}" class="${mf === i ? "on" : ""}" aria-pressed="${mf === i}">${esc(label)} <b>${fmt(v, n.dec)}${u}</b></button>`;
  const where = mf == null ? (date === today() ? $t("hoje") : $t("nesse dia")) : mf === 4 ? $t("em Outros") : $t`no ${MEALS[mf].toLowerCase()}`;
  openSheet($t`<div class="nsheet" style="--nc:var(${n.c})"><h2>${esc(nutLabel(n))}</h2>
    <div class="sub">${esc(dateLabel(date))} · <b>${fmt(tot, n.dec)}</b> de ${fmt(gv, n.dec)}${u} · ${status}</div>
    ${meals.length > 1 || mf != null ? $t`<div class="nmeals" role="group" aria-label="Filtrar por refeição">${chip(null, $t("Todas"), tot)}${meals.map(x => chip(x.i, x.m, x.v)).join("")}</div>` : ""}
    ${mf != null && tot > 0 && base > 0 ? $t`<div class="nfoc">${esc(MEALS[mf])} deu <b>${fmt(base, n.dec)}${u}</b>, ${fmt(base / tot * 100, 0)}% do dia</div>` : ""}
    ${has.length ? `<div class="nlist">${has.map(e => row(e)).join("")}</div>`
      : pl.length ? "" : `<div class="empty">${shown.length ? $t`Nada do que você comeu ${where} tem ${esc(nutLabel(n).toLowerCase())}.` : $t`Nada registrado ${where} ainda.`}</div>`}
    ${noData ? $t`<div class="note">${noData === 1 ? $t("1 item não tem") : $t`${noData} itens não têm`} esse dado no rótulo e ${noData === 1 ? $t("fica") : $t("ficam")} fora da conta.</div>` : ""}
    ${pl.length ? $t`<div class="nsec">Planejado · ainda não conta</div><div class="nlist">${pl.map(e => row(e, " pl")).join("")}</div>` : ""}
    <div class="row"><button class="btn sec" data-close>Fechar</button></div></div>`);
  $("#sheet").onclick = e => {
    const c = e.target.closest("[data-mf]"); if (c){ buzz(8); return nutSheet(k, date, c.dataset.mf === "" ? null : +c.dataset.mf); }
    const b = e.target.closest("[data-eid]"); if (b) editEntrySheet(b.dataset.eid);
  };
}
(() => { // deslizar o hero pros lados troca o dia
  const h = $("#hero"); let st = null;
  h.addEventListener("touchstart", e => { st = {x: e.touches[0].clientX, y: e.touches[0].clientY}; }, {passive: true});
  h.addEventListener("touchend", e => {
    if (!st) return; const dx = e.changedTouches[0].clientX - st.x, dy = e.changedTouches[0].clientY - st.y; st = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * .6) return;
    if (dx > 0) setDate(addDays(curDate, -1)); else if (curDate < lastDay()) setDate(addDays(curDate, 1));
    buzz(8);
  });
})();

/* ---------- água ---------- */
const waterBottles = () => { const b = S.settings.waterBottles; return Array.isArray(b) && b.length ? b : [500]; };
function renderWater(){
  const ml = S.water[curDate] || 0, goal = S.settings.waterGoal || 2000, step = S.settings.waterStep || 250;
  const n = clamp(Math.ceil(goal / step), 1, 12), f = ml / step;
  $("#water").classList.toggle("done", ml >= goal);
  $("#water").innerHTML = $t`<div class="wh"><div class="wi">${icon(ml >= goal ? "check" : "drop")}</div><div class="wt"><b>${fmt(ml / 1000, 2)}</b><span>/ ${fmt(goal / 1000, 2)} L</span></div>
      <button class="round sm" id="wMinus" aria-label="Tirar ${step} ml"${ml ? "" : " disabled"}>${icon("minus")}</button><div class="bottles">${waterBottles().map(b => $t`<button data-bottle="${b}" aria-label="Mais ${fmt(b / 1000, 2)} litro de água">+${fmt(b / 1000, 2)} L</button>`).join("")}</div></div>
    <div class="cups">${Array.from({length: n}, (_, i) => `<button class="cup" data-cup="${i}" aria-label="${(i + 1) * step} ml"><i style="width:${clamp(f - i, 0, 1) * 100}%"></i></button>`).join("")}${f > n ? `<span class="cup-more">+${fmt((ml - n * step) / 1000, 2)} L</span>` : ""}</div>`;
}
function setWater(ml){
  const goal = S.settings.waterGoal || 2000, before = S.water[curDate] || 0;
  ml = Math.max(0, Math.round(ml));
  const bh = habitDay(curDate);
  if (ml) S.water[curDate] = ml; else delete S.water[curDate];
  save(); renderWater(); renderHabits(); renderStreak(); buzz(8);
  const h = habitDay(curDate);
  if (h.train && h.log && h.water && !bh.water && curDate === today()) habitCheck(curDate, bh);
  else if (before < goal && ml >= goal){ celebrate(); toast($t("Meta de água batida! 💧")); }
}
$("#water").onclick = e => {
  const step = S.settings.waterStep || 250, ml = S.water[curDate] || 0;
  if (e.target.closest("#wMinus")) return setWater(ml - step);
  const bt = e.target.closest("[data-bottle]"); if (bt){ setWater(ml + +bt.dataset.bottle); return toast($t`+${fmt(+bt.dataset.bottle / 1000, 2)} L de água`, {label: $t("Desfazer"), fn: () => setWater(Math.max(0, (S.water[curDate] || 0) - +bt.dataset.bottle))}); }
  const c = e.target.closest("[data-cup]"); if (!c) return;
  const target = (+c.dataset.cup + 1) * step;
  setWater(ml === target ? target - step : target);
};

/* ---------- atalhos: combos, favoritos, recentes ---------- */
function renderShortcuts(){
  const prods = Object.entries(S.products).map(([id, p]) => ({...p, id}));
  const favs = prods.filter(p => p.fav).sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));
  const rec = prods.filter(p => p.lastUsed && !p.fav).sort((a, b) => b.lastUsed - a.lastUsed).slice(0, 10);
  const html = S.combos.map(c => `<button class="chip combo" data-combo="${esc(c.id)}">${icon("layers")}<span>${esc(c.name)}</span></button>`).join("")
    + favs.map(p => `<button class="chip fav" data-pid="${esc(p.id)}">${icon("star")}<span>${esc(p.name)}</span></button>`).join("")
    + rec.map(p => `<button class="chip" data-pid="${esc(p.id)}"><span>${esc(p.name)}</span></button>`).join("");
  $("#shortcutsWrap").classList.toggle("hidden", !html);
  $("#shortcuts").innerHTML = html;
}
$("#shortcuts").onclick = e => {
  const c = e.target.closest("[data-combo]"); if (c) return comboSheet(c.dataset.combo);
  const id = e.target.closest("[data-pid]")?.dataset.pid; const p = id && getProduct(id); if (p) portionSheet(id, p);
};

/* ---------- linha do tempo: pesagem, treino e refeições em ordem de horário ---------- */
const hhmm = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function tick(on, attrs, label){ return `<button class="tik${on ? " on" : ""}" ${attrs} aria-label="${label}"><i>${on ? icon("check") : ""}</i></button>`; }
function tlRow({done, time, ic, col = "--muted", title, sub = "", val = "", attrs, check, more = "", body = ""}){
  return `<div class="ti${done ? " done" : ""}" style="--mc:var(${col})"><div class="tih"><span class="tit">${time || icon(ic)}</span>
    <button class="tib" ${attrs}><b>${time ? icon(ic) : ""}<span>${title}</span></b>${sub}</button>${val ? `<span class="tiv">${val}</span>` : more || "<span></span>"}${check}</div>${body}</div>`;
}
function weightRow(){
  const w = S.weights.find(x => x.date === curDate);
  return {at: "", html: tlRow({done: !!w, ic: "scale", title: $t("Pesagem"), val: w ? `${fmt(w.kg, 2)} kg` : "", sub: w ? "" : `<small>${curDate === today() ? $t("de manhã, em jejum") : $t("sem peso nesse dia")}</small>`,
    attrs: "data-weigh", check: tick(!!w, "data-weigh", w ? $t("Peso registrado: editar") : $t("Registrar peso"))})};
}
function trainRows(){
  const d = curDate, ws = workoutsSorted().filter(w => w.date === d && wHasData(w)), tr = S.train[d];
  if (ws.length) return ws.map(w => { const at = w.createdAt && ymd(new Date(w.createdAt)) === d ? hhmm(w.createdAt) : "";
    return {at, html: tlRow({done: true, time: at, ic: KINDS[wKind(w)][1], title: esc($name(w.name)), sub: `<small>${esc(workoutBrief(w))}</small>`, attrs: `data-w="${esc(w.id)}"`, check: tick(true, "data-train", $t("Treino feito: opções"))})}; });
  if (tr){ const tt = TRAIN_TYPES.find(t => t[0] === tr.type), mus = muscleNames(tr);
    return [{at: "", html: tlRow({done: true, ic: tt?.[2] || "dumbbell", title: esc(tt?.[1] || $t("Treino")), sub: mus.length ? `<small>${esc(mus.join(", "))}</small>` : "", attrs: "data-train", check: tick(true, "data-train", $t("Treino feito: opções"))})}]; }
  const nd = d === today() ? nextDay(activeRoutine()) : null;
  return [{at: "", html: tlRow({ic: "dumbbell", title: $t("Treino"), sub: `<small>${nd ? $t`próximo do plano: ${esc($name(nd.name))}` : d === today() ? $t("toque pra marcar") : $t("nenhum nesse dia")}</small>`, attrs: "data-train", check: tick(false, "data-train", $t("Marcar treino"))})}];
}
function mealRow(i, items){
  const m = MEALS[i], fut = curDate > today(), eaten = items.filter(e => !e.planned), plan = items.filter(e => e.planned), done = eaten.length && !plan.length;
  const counted = eaten.length ? eaten : plan.filter(e => !e.vague); // só planejado: mostra quanto vai dar
  const note = plan.length ? (eaten.length ? `${plan.length} ${plan.length === 1 ? $t("planejado") : $t("planejados")}` : $t("planejado")) : "";
  const sub = (counted.length ? macroChips(totals(counted), {kcal: true}) : "") + (note || !items.length ? `<small>${note || $t("nada ainda")}</small>` : "");
  const check = !items.length || fut ? $t`<button class="tik plus" data-meal="${i}" aria-label="${fut ? $t("Planejar") : $t("Adicionar")} em ${m}"><i>${icon("plus")}</i></button>`
    : plan.length ? tick(false, `data-eatmeal="${i}"`, $t`Comi o que planejei no ${m}`) : $t`<span class="tik on" role="img" aria-label="Registrado"><i>${icon("check")}</i></span>`;
  return {at: mealTime(i) || "99", html: tlRow({done, time: mealTime(i), ic: MEAL_ICONS[i], col: MEAL_COLORS[i], title: m, sub, attrs: `data-meal="${i}"`, check,
    more: $t`<button class="round sm ghost" data-more="${i}" aria-label="Opções de ${m}">${icon("more")}</button>`,
    body: items.length ? `<div class="entries">${items.map(e => entryRow(e)).join("")}</div><div class="tif"><button data-meal="${i}">${icon("plus")}${fut ? $t("Planejar mais") : $t("Adicionar")}</button></div>` : ""})};
}
function renderTimeline(list, byDate){
  const fut = curDate > today(), el = $("#dayEmpty"), y = addDays(curDate, -1), yl = byDate.get(y) || [];
  el.innerHTML = list.length ? "" : fut ? $t`<div class="card empty-day"><b>Nada planejado pra ${esc(relDay(curDate))}</b><span>Planeje com ou sem quantidade: “arroz e frango” já serve. Só conta nas calorias quando você marcar que comeu.</span></div>`
    : yl.length ? $t`<button class="btn sec full" id="copyDay" style="margin-bottom:8px">${icon("copy")} Repetir ${relDay(y)} (${fmt(totals(yl).kcal, 0)} kcal)</button>` : "";
  if ($("#copyDay")) $("#copyDay").onclick = () => copyEntries(yl, curDate);
  $("#duos").innerHTML = "";
  if (!timelineOn()) return renderSimple(list, fut);
  const rows = fut ? [] : [weightRow(), ...trainRows()];
  MEALS.forEach((_, i) => { const items = list.filter(e => (e.meal ?? 4) === i); if (items.length || i < 4) rows.push(mealRow(i, items)); });
  $("#meals").innerHTML = rows.sort((a, b) => a.at.localeCompare(b.at)).map(r => r.html).join("");
}
/** Diário simples: peso e treino em dois blocos pequenos e as refeições sem horário, com os macros só no total */
function renderSimple(list, fut){
  const w = S.weights.find(x => x.date === curDate), ws = workoutsSorted().filter(x => x.date === curDate && wHasData(x)), tr = S.train[curDate];
  const nd = curDate === today() ? nextDay(activeRoutine()) : null;
  const tile = (done, attrs, ic, label, val) => `<button class="duo${done ? " on" : ""}" ${attrs}><i>${icon(done ? "check" : ic)}</i><span><small>${label}</small><b>${val}</b></span></button>`;
  const tiles = fut ? "" : `<div class="duos">${tile(!!w, "data-weigh", "scale", $t("Peso"), w ? `${fmt(w.kg, 2)} kg` : $t("Registrar"))}${
    ws.length ? ws.map(x => tile(true, `data-w="${esc(x.id)}"`, KINDS[wKind(x)][1], $t("Treino"), esc($name(x.name)))).join("")
    : tile(!!tr, "data-train", "dumbbell", $t("Treino"), tr ? esc(TRAIN_TYPES.find(t => t[0] === tr.type)?.[1] || $t("Feito")) : nd ? esc($name(nd.name)) : $t("Marcar"))}</div>`;
  $("#duos").innerHTML = tiles;
  $("#meals").innerHTML = MEALS.map((m, i) => {
    const items = list.filter(e => (e.meal ?? 4) === i); if (!items.length && i === 4) return "";
    const eaten = items.filter(e => !e.planned), plan = items.filter(e => e.planned), sum = totals(eaten.length ? eaten : plan.filter(e => !e.vague));
    const has = eaten.length || plan.some(e => !e.vague);
    return $t`<div class="ml"><div class="mlh"><button class="mlt" data-more="${i}" aria-label="Opções de ${m}"><b><i style="--c:var(${MEAL_COLORS[i]})">${icon(MEAL_ICONS[i])}</i>${m}</b>${has ? `<span class="mlk">${fmt(sum.kcal, 0)}<small> kcal</small></span>` : ""}</button>
      ${plan.length && !fut ? tick(false, `data-eatmeal="${i}"`, $t`Comi o que planejei no ${m}`) : ""}<button class="tik plus" data-meal="${i}" aria-label="${fut ? $t("Planejar") : $t("Adicionar")} em ${m}"><i>${icon("plus")}</i></button></div>
      ${has ? `<div class="mlm">${macroChips(sum)}${plan.length ? `<small>${eaten.length ? `+ ${plan.length} ${plan.length === 1 ? $t("planejado") : $t("planejados")}` : $t("planejado")}</small>` : ""}</div>` : ""}
      ${items.length ? `<div class="entries">${items.map(e => entryRow(e, true)).join("")}</div>` : ""}</div>`;
  }).join("");
}
const freshIds = new Set(); // entradas que acabaram de chegar pela sincronização (piscam uma vez)
function entryRow(e, lean = false){
  const p = e.productId ? getProduct(e.productId) : null;
  const amount = e.vague ? $t("sem quantidade") : e.quick || e.grams == null ? $t("adição rápida") : `${fmt(e.grams, 0)} ${esc(e.unit || "g")}${e.cooked ? $t(" cozido") : ""}`;
  const stale = e.planned && e.date < today();
  const tags = (stale ? $t`<span class="tag plan">não confirmado</span>` : "");
  const fresh = freshIds.has(e.id); if (fresh) freshIds.delete(e.id);
  return `<div class="entry${e.planned ? " planned" : ""}${stale ? " stale" : ""}${fresh ? " fresh" : ""}${lean ? " lean" : ""}" data-eid="${esc(e.id)}">${lean ? "" : e.vague ? `<div class="thumb">${icon("cal")}</div>` : e.quick ? `<div class="thumb">${icon("bolt")}</div>` : thumb(p)}<div class="nm"><div>${esc(e.name)}</div><div><span>${amount}</span>${e.vague || lean ? "" : macroChips(e.n)}${tags}</div></div>`
    + `<div class="k">${e.vague ? "?" : `${e.est ? $t`<i class="est" title="valor estimado">≈</i>` : ""}${fmt(e.n?.kcal, 0)}`}<small> kcal</small></div>`
    + (e.planned && e.date <= today() ? $t`<button class="tik ate" data-ate="${esc(e.id)}" aria-label="Comi: ${esc(e.name)}"><i></i></button>` : "") + `</div>`;
}
/** check da refeição: confirma de uma vez os planejados com quantidade; os sem quantidade continuam pedindo o valor */
function eatMeal(i){
  const plan = dayEntries().filter(e => e.planned && (e.meal ?? 4) === i), ok = plan.filter(e => !e.vague), rest = plan.length - ok.length;
  if (!ok.length) return plan.length ? eatPlan(plan[0]) : undefined;
  const bh = habitDay(curDate), bs = streaks(loggedDates()).cur, now = Date.now(), ids = ok.map(e => e.id);
  ok.forEach((e, j) => { delete e.planned; e.createdAt = now + j; });
  save(); buzz(); renderAll();
  toast($t`${MEALS[i]} confirmado${rest ? $t`; ${rest} sem quantidade` : ""}`, {label: $t("Desfazer"), fn: () => { for (const x of S.entries) if (ids.includes(x.id)) x.planned = true; save(); renderAll(); }});
  habitCheck(curDate, bh, bs);
}
/** confirma um planejado: produto → abre a porção pra ajustar o peso; rápido → confirma direto */
function confirmPlanned(eid){
  const e = S.entries.find(x => x.id === eid); if (!e) return;
  if (e.vague) return eatPlan(e);
  const p = e.productId ? getProduct(e.productId) : null;
  if (p && e.grams) return editEntrySheet(eid, {confirm: true});
  const bh = habitDay(e.date), bs = streaks(loggedDates()).cur;
  delete e.planned; e.createdAt = Date.now();
  save(); buzz(); renderAll(); toast($t("Confirmado · ") + MEALS[e.meal ?? 4], {label: $t("Desfazer"), fn: () => replan(eid)});
  habitCheck(e.date, bh, bs);
}
/** desfaz um "Comi": busca pelo id (o objeto pode ter sido trocado por uma sincronização) */
function replan(eid){ const x = S.entries.find(y => y.id === eid); if (x){ x.planned = true; save(); renderAll(); } }
/** "Comi" num planejado sem quantidade: lança os alimentos de verdade; o primeiro tira o plano */
function eatPlan(e){
  curDate = e.date; pendingMeal = e.meal ?? 1;
  searchSheet({eat: e});
  pendingPlan = e.id;
}
$("#duos").onclick = $("#meals").onclick = e => {
  if (e.target.closest("[data-weigh]")) return weightSheet(curDate);
  if (e.target.closest("[data-train]")) return trainDaySheet(curDate);
  const wb = e.target.closest("[data-w]"); if (wb) return showWorkout(wb.dataset.w);
  const em = e.target.closest("[data-eatmeal]"); if (em) return eatMeal(+em.dataset.eatmeal);
  const add = e.target.closest("[data-meal]"); if (add){ pendingMeal = +add.dataset.meal; return searchSheet(); }
  const more = e.target.closest("[data-more]"); if (more) return mealMenu(+more.dataset.more);
  const ate = e.target.closest("[data-ate]"); if (ate) return confirmPlanned(ate.dataset.ate);
  const row = e.target.closest("[data-eid]"); if (row) editEntrySheet(row.dataset.eid);
};
function copyEntries(list, date, meal){
  const now = Date.now(), plan = isPlanning(date);
  addEntries(list.map((e, i) => ({...e, id: uid(), createdAt: now + i, date, meal: meal ?? e.meal, ...(plan ? {planned: true} : {})})), `${list.length} ${list.length === 1 ? $t("item") : $t("itens")} ${plan ? $t("planejado") : $t("copiado")}${list.length === 1 ? "" : "s"}`);
}
function mealMenu(i){
  const items = dayEntries().filter(e => e.meal === i), y = addDays(curDate, -1), yItems = dayEntries(y).filter(e => e.meal === i && (!e.planned || y >= today())); // plano vencido não foi comido: não copia
  const fut = curDate > today();
  const acts = [
    {icon: "search", label: fut ? $t("Planejar alimento") : $t("Buscar alimento"), sub: fut ? $t("com ou sem quantidade") : "", fn: () => { pendingMeal = i; searchSheet(); }},
    {icon: "bolt", label: fut ? $t("Planejar só as calorias") : $t("Adição rápida"), sub: $t("só as calorias, sem produto"), fn: () => quickSheet({meal: i})},
  ];
  if (!fut) acts.push({icon: "cal", label: $t("Planejar"), sub: $t("com ou sem quantidade, ainda não comi"), fn: () => { pendingMeal = i; searchSheet({plan: true}); }});
  if (yItems.length) acts.push({icon: "copy", label: `${fut ? $t("Planejar igual a") : $t("Copiar de")} ${relDay(y)}`, sub: `${yItems.length} ${yItems.length === 1 ? $t("item") : $t("itens")} · ${fmt(totals(yItems).kcal, 0)} kcal`, fn: () => copyEntries(yItems, curDate, i)});
  if (items.some(e => !e.vague)) acts.push({icon: "layers", label: $t("Salvar como combo"), sub: $t("pra adicionar tudo com um toque"), fn: () => saveComboSheet(curDate, i)});
  if (items.length) acts.push({icon: "trash", label: $t("Limpar refeição"), danger: true, fn: () => removeEntries(items.map(e => e.id), $t`${MEALS[i]} limpo`)});
  actionSheet(MEALS[i], acts, dateLabel(curDate));
}

/* ---------- dia completo: tudo registrado (o gasto real usa só dias completos ou com calorias normais) ---------- */
function renderDayDone(eaten){
  const el = $("#dayDone"), d = curDate, t = today();
  const show = eaten.length && (d < t || new Date().getHours() >= 19);
  if (!show){ el.innerHTML = ""; return; }
  const on = !!dayInfo(d).completo;
  el.innerHTML = `<button class="daydone${on ? " on" : ""}" id="dayDoneBtn" aria-pressed="${on}">${icon(on ? "check" : "note")}<span><b>${on ? $t("Dia completo") : $t("Registrei tudo deste dia")}</b><small>${on ? $t("tudo registrado · toque pra desfazer") : $t("marca o dia como completo (ajuda o gasto real)")}</small></span></button>`;
}
$("#dayDone").onclick = e => {
  if (!e.target.closest("#dayDoneBtn")) return;
  const on = !dayInfo(curDate).completo;
  setDayInfo(curDate, {completo: on}); buzz(8); renderDiary();
  if (on) toast($t("Dia marcado como completo ✓"));
};

/* ---------- adição rápida (só kcal/macros) ---------- */
function quickSheet({entry, meal, name} = {}){
  const e = entry, planning = !e && isPlanning(curDate);
  let m = e?.meal ?? meal ?? pendingMeal ?? (curDate === today() ? mealByHour() : 1);
  const v = k => e?.n?.[k] != null ? Math.round(e.n[k] * 10) / 10 : "";
  openSheet($t`<h2>${e ? $t("Editar registro") : planning ? $t`Planejar · ${esc(dateLabel(curDate))}` : $t("Adição rápida")}</h2><div class="sub">${e ? $t`Registro sem produto vinculado${e.grams ? ` · ${fmt(e.grams, 0)} ${esc(e.unit || "g")}${e.cooked ? $t(" cozido") : ""}` : ""}${e.est ? $t(" · valores estimados") : ""}${e.by === "claude" ? $t(" · lançado pelo Claude") : ""}.` : planning ? $t("Só as calorias. Não conta até você tocar em Comi no dia.") : $t("Pra quando você só sabe as calorias: restaurante, algo que comeu fora…")}</div>
    <label class="f">O que foi? (opcional)</label><input type="text" id="qName" value="${esc(e?.name || name || "")}" placeholder="ex: Almoço no restaurante">
    <label class="f">Calorias</label><div class="grams"><input type="number" inputmode="decimal" id="qK" value="${v("kcal")}" placeholder="0"><span class="u">kcal</span></div>
    <div class="grid3">${MACROS.map(([k, , l]) => $t`<div><label class="f">${macroTag(k)}${l} (g)</label><input type="number" inputmode="decimal" id="q_${k}" value="${v(k)}" placeholder="opcional"></div>`).join("")}</div>
    <label class="f">Refeição</label>
    <div class="quick" id="mealPick">${MEALS.map((x, i) => `<button data-m="${i}" class="${i === m ? "on" : ""}">${x}</button>`).join("")}</div>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="qSave">${e ? $t("Salvar") : planning ? $t("Planejar") : $t("Adicionar")}</button></div>
    ${e ? $t`<div class="row three"><button class="btn sec" id="dupE">${icon("copy")} Duplicar</button>${e.date !== today() ? $t`<button class="btn sec" id="todayE">${icon("plus")} Pra hoje</button>` : ""}<button class="btn sec warn-t" id="delE">${icon("trash")} Remover</button></div>` : ""}`);
  if (!e) setTimeout(() => $("#qK")?.focus(), 60);
  $("#mealPick").onclick = ev => { const b = ev.target.closest("[data-m]"); if (!b) return; m = +b.dataset.m; $("#mealPick").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#qSave").onclick = () => {
    const kcal = num($("#qK").value); if (!kcal || kcal <= 0) return $("#qK").focus();
    const n = e ? {...e.n} : Object.fromEntries(NUTS.map(x => [x.k, null])); n.kcal = kcal;
    for (const k of ["prot", "carb", "gord"]) n[k] = num($("#q_" + k).value);
    const name = $("#qName").value.trim() || $t("Adição rápida");
    if (e){
      const cur = S.entries.find(x => x.id === e.id); // busca de novo: uma sincronização pode ter trocado o objeto
      if (!cur){ closeSheet(); return toast($t("Esse registro foi apagado em outro aparelho")); }
      const r = x => x == null ? null : Math.round(x * 10) / 10;
      const changed = ["kcal", "prot", "carb", "gord"].some(k => r(n[k]) !== r(cur.n?.[k]));
      Object.assign(cur, {name, meal: m}); // peso, unidade e os outros nutrientes ficam como estavam
      if (changed){ cur.n = n; delete cur.est; }
      save(); closeSheet(); renderAll(); toast($t("Salvo")); return;
    }
    addEntries([{name, grams: null, unit: "", meal: m, n, quick: true, id: uid(), createdAt: Date.now(), date: curDate, ...(planning ? {planned: true} : {})}], `${planning ? $t("Planejado") : $t("Adicionado")} · ${MEALS[m]}`);
  };
  if (e) entryExtras(e);
}

/* ---------- lembrete de backup ---------- */
function renderNag(){
  const last = S.settings.lastExport, days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  const need = !nagDismissed && !(syncReady() && !syncCfg().lastError) && S.entries.length >= 15 && (days == null || days > 30);
  $("#nag").innerHTML = need ? $t`<div class="nag">${icon("download")}<div><b>Hora de um backup</b><span>${days != null ? $t`O último foi há ${days} dias.` : $t("Você ainda não exportou seus dados.")} Eles ficam só neste aparelho.</span></div>
    <button class="btn sm" id="nagExp">Exportar</button><button class="round sm ghost" id="nagX" aria-label="Agora não">${icon("x")}</button></div>` : "";
  if (!need) return;
  $("#nagExp").onclick = exportData;
  $("#nagX").onclick = () => { nagDismissed = true; renderNag(); };
}

/* ---------- topo ---------- */
$("#searchBtn").onclick = () => searchSheet();
$("#quickBtn").onclick = () => quickSheet();
$("#todayBtn").onclick = () => setDate(today());
$("#diaryMode").onclick = e => { const b = e.target.closest("[data-mode]"); if (b && b.dataset.mode !== diaryMode) setMode(b.dataset.mode); };
$("#dateBtn").onclick = () => {
  const i = $("#datePick"); i.max = lastDay(); i.value = curDate;
  try { i.showPicker(); } catch { i.click(); }
};
$("#datePick").onchange = e => { if (e.target.value) setDate(e.target.value); };
