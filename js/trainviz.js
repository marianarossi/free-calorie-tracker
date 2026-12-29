/* =========================================================
   TREINO — visual (resumo do dia em anéis, semana, sugestão do dia,
   histórico em cartões, detalhes do treino feito, arrastar os dias do plano)
   Usa as funções do workout.js (carregado antes).
   ========================================================= */

/** que tipo de treino é, pra cor e ícone */
function wKind(w){
  if (w.quick || w.items.some(it => doneSets(it).length)) return "musc";
  return (w.cardio || []).some(c => c.type === "natacao") ? "swim" : "cardio";
}
const KINDS = {musc: [$t("Musculação"), "dumbbell", "--musc"], swim: [$t("Natação"), "swim", "--swim"], cardio: [$t("Cardio"), "run", "--cardio"]};
const STEP_GOAL = () => +S.settings.stepGoal || 8000;

/** números do treino (o que o relógio mandou e o que o app conta) */
function wStats(w){
  const cs = [...(w.cardio || []), ...(w.watch ? [w.watch] : [])], sum = f => cs.reduce((n, c) => n + (+f(c) || 0), 0);
  // mesmas contas da tela Gasto: relógio quando vale, estimativa no resto
  const st = strengthNet(w), kc = [...(st ? [st] : []), ...(w.cardio || []).filter(c => +c.min > 0 || +c.kcal > 0).map(c => ({kcal: cardioNet(c), est: !(+c.kcal > 0)}))], all = kc.reduce((n, x) => n + x.kcal, 0), est = kc.some(x => x.est);
  const kcal = est ? 0 : all, kcalEst = est ? all : 0, kcalTotal = sum(c => c.kcalTotal);
  const hrc = cs.filter(c => +c.hr > 0 && +c.min > 0), hrMin = hrc.reduce((n, c) => n + +c.min, 0);
  const hr = hrc.length ? Math.round(hrc.reduce((n, c) => n + c.hr * c.min, 0) / hrMin) : null;
  const dist = sum(c => c.dist), distEst = cs.some(c => c.distEst && +c.dist > 0);
  const swim = cs.find(c => c.type === "natacao" && +c.dist > 0);
  let prs = 0;
  for (const it of w.items){ const ws = workSets(it); if (!ws.length || it.t) continue;
    const best = Math.max(...ws.map(s => metric(it, s))), before = bestBefore(it.ex, it.mode, w.id);
    if (before > 0 && best > before + 0.01) prs++; }
  return {kcal, kcalEst, kcalTotal, hr, dist, distEst, swim, sets: wSetCount(w), min: wMinutes(w), prs,
    ex: w.items.filter(it => doneSets(it).length).length, effort: Math.max(0, ...cs.map(c => +c.effort || 0)) || null};
}

/* ---------- anéis do dia (passos, minutos, treinos na semana) ---------- */
function ringsSVG(vals){
  const R = [44, 33, 22], W = 9;
  return `<svg viewBox="0 0 110 110" class="rings" aria-hidden="true">${vals.map((v, i) => { const r = R[i], L = 2 * Math.PI * r, p = Math.min(1, v.p || 0);
    return `<circle cx="55" cy="55" r="${r}" fill="none" stroke="var(${v.c})" stroke-opacity=".22" stroke-width="${W}"/>
      <circle cx="55" cy="55" r="${r}" fill="none" stroke="var(${v.c})" stroke-width="${W}" stroke-linecap="round" stroke-dasharray="${(L * p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 55 55)"${p ? "" : ` stroke-opacity="0"`}/>`; }).join("")}</svg>`;
}
function activityHTML(r, t = today()){ // t = dia escolhido nas bolinhas
  const hd = healthDay(t), mon = weekStart(t), sun = addDays(mon, 6);
  const steps = hd?.passos ?? null;
  const todayW = workoutsSorted().filter(w => w.date === t && wHasData(w));
  const min = todayW.reduce((n, w) => n + wMinutes(w), 0), kcal = todayW.reduce((n, w) => { const s = wStats(w); return n + (s.kcal || s.kcalEst); }, 0);
  const days = Object.keys(S.train).filter(d => d >= mon && d <= sun && d <= today()).length, goalDays = r?.days.length || 5;
  const vals = [{c: "--r1", p: steps != null ? steps / STEP_GOAL() : 0}, {c: "--r2", p: min / 45}, {c: "--r3", p: days / goalDays}];
  return $t`<div class="card actcard">${ringsSVG(vals)}
    <div class="actv">
      <div style="--c:var(--r1)"><span>${icon("foot")} Passos</span><b>${steps != null ? fmtSteps(steps) : "—"}<small>/${fmtSteps(STEP_GOAL())}</small></b></div>
      <div style="--c:var(--r2)"><span>${icon("clock")} ${t === today() ? $t("Treino hoje") : $t("Treino")}</span><b>${min}<small> min</small>${kcal ? `<small> · ${kcal} kcal</small>` : ""}</b></div>
      <div style="--c:var(--r3)"><span>${icon("cal")} Semana</span><b>${days}<small>/${goalDays} dias</small></b></div>
    </div></div>`;
}

/* ---------- a semana (seg–dom): tocar num dia mostra os números dele ---------- */
function weekStripHTML(sel = today()){
  const t = today(), mon = weekStart(sel);
  const cells = Array.from({length: 7}, (_, i) => {
    const d = addDays(mon, i), ws = workoutsSorted().filter(w => w.date === d && wHasData(w)), tr = S.train[d];
    const kinds = ws.map(wKind).sort((a, b) => (b === "musc") - (a === "musc")); // um ícone por treino, musculação primeiro
    if (!kinds.length && tr) kinds.push(tr.type === "musc" ? "musc" : "cardio");
    const k = kinds[0], [, ic, col] = k ? KINDS[k] : [];
    const lab = d === t ? $t("hoje") : fmtDay(d, {weekday: "short"}).slice(0, 3);
    return `<button class="wkd${d === t ? " now" : ""}${d > t ? " fut" : ""}${k ? " on" : ""}${d === sel ? " sel" : ""}" data-t="wday" data-day="${d}" aria-pressed="${d === sel}" aria-label="${esc(fmtDay(d, {weekday: "long", day: "numeric", month: "long"}))}${kinds.length ? `: ${kinds.map(x => KINDS[x][0]).join(", ")}` : ""}"${d > addDays(t, 7) ? " disabled" : ""} style="${col ? `--c:var(${col})` : ""}">
      <small>${esc(lab)}</small><i>${k ? icon(ic) : parseYmd(d).getDate()}</i>${kinds.length > 1 ? `<span class="wkx">${kinds.slice(1, 4).map(x => `<em style="--c:var(${KINDS[x][2]})">${icon(KINDS[x][1])}</em>`).join("")}</span>` : ""}</button>`;
  }).join("");
  return $t`<div class="wknav"><button class="round sm ghost" data-t="wday" data-day="${addDays(sel, -7)}" aria-label="Semana anterior">${icon("left")}</button><div class="wkstrip">${cells}</div><button class="round sm ghost" data-t="wday" data-day="${addDays(sel, 7) > addDays(t, 7) ? addDays(t, 7) : addDays(sel, 7)}" aria-label="Próxima semana"${addDays(mon, 7) > addDays(t, 7) ? " disabled" : ""}>${icon("right")}</button></div>`;
}
/** o que o plano prevê pra um dia à frente: {day} ou {swim: true} (natação/descanso entre uma volta e outra).
    Segue a ordem a partir de hoje, um treino por dia; se hoje ainda não treinou, conta o de hoje primeiro. */
function planAhead(r, d){
  const t = today(), nd = nextDay(r), n = daysBetween(t, d); if (!nd || n < 1) return null;
  const all = workoutsSorted().filter(wHasData), ws = all.filter(w => w.routineId === r.id && r.days.some(x => x.id === w.dayId)), last = ws.at(-1);
  const done = roundDone(r, ws), swam = last && all.some(w => w.date > last.date && wKind(w) === "swim");
  const q = last && !done.size && !swam ? [null] : [];
  q.push(nd, ...r.days.filter(x => x !== nd && !done.has(x.id)));
  const i = n - (S.train[t] ? 1 : 0);
  while (q.length <= i) q.push(null, ...r.days);
  return q[i] ? {day: q[i]} : {swim: true, next: q[i + 1] || r.days[0]};
}
function planDayHTML(r, d){
  const p = planAhead(r, d), when = d === addDays(today(), 1) ? $t("Amanhã") : fmtDay(d, {weekday: "long", day: "numeric", month: "short"}).replace(/^./, c => c.toUpperCase());
  const head = $t`<div class="sec-title"><span>${esc(when)}</span><button class="linkish sm" data-t="wday" data-day="${today()}">voltar pra hoje</button></div>`;
  if (!p) return head + $t`<div class="card nodayw"><span>Sem plano de treino ainda</span></div>`;
  const note = $t`<div class="note" style="text-align:left">Previsão pela ordem do seu plano. Se você fizer outro treino antes, ela se ajeita.</div>`;
  const exList = x => `<div class="pvl">${x.items.map(x => { const i = exInfo(x.ex), l = lastOf(x.ex);
      return `<div><b>${esc(i?.name || x.ex)}</b><span>${x.sets || 3} × ${(x.reps || []).join("–")}${techTxt(x.tech) ? " · " + esc(techTxt(x.tech)) : ""}</span>${l ? $t`<small>última vez: ${esc(l.sets.map(s => setFull(s, l.it)).join(" · "))}</small>` : ""}</div>`; }).join("")}</div>`;
  const nx = p.next;
  if (p.swim) return head + $t`<div class="hero thero"><small>${icon("swim")} previsto</small><b>Natação ou descanso</b><div class="tprev">Entre uma volta e outra do plano. Depois vem: <strong>${esc($name(nx.name))}</strong></div>${exList(nx)}${note}</div>`;
  return head + $t`<div class="hero thero"><small>${icon("dumbbell")} previsto · dia ${r.days.indexOf(p.day) + 1} de ${r.days.length}</small><b>${esc($name(p.day.name))}</b>
    <div class="tmeta">${p.day.items.length} exercícios · ${daySets(p.day)} séries</div>
    ${exList(p.day)}${note}</div>`;
}

/* ---------- progressão de um exercício (só com 3 treinos ou mais: com 2 não dá pra falar em tendência) ---------- */
const PROG_MIN = 3;
let progEx = null;
/** exercícios com treinos suficientes no mesmo jeito de contar o peso, do mais feito pro menos */
function progList(){
  const ids = [...new Set(workoutsSorted().flatMap(w => w.items.filter(it => workSets(it).length).map(it => it.ex)))];
  return ids.map(ex => { const all = exSessions(ex), l = all.at(-1); return {ex, name: exName(l.it), ss: all.filter(s => s.it.mode === l.it.mode)}; })
    .filter(x => x.ss.length >= PROG_MIN).sort((a, b) => b.ss.length - a.ss.length || b.ss.at(-1).w.date.localeCompare(a.ss.at(-1).w.date));
}
function progressHTML(){
  const list = progList(); if (!list.length) return "";
  const cur = list.find(x => x.ex === progEx) || list[0], a = cur.ss[0], z = cur.ss.at(-1), pc = a.m > 0 ? (z.m / a.m - 1) * 100 : 0;
  const rec = [...cur.ss].sort((p, q) => q.m - p.m)[0], few = cur.ss.length < 4; // com 3, a porcentagem engana
  return $t`<div class="sec-title"><span>Progressão</span><button class="linkish sm" data-t="exprog">todos os exercícios</button></div>
    <div class="chips exchips">${list.map(x => `<button class="chip${x === cur ? " on" : ""}" data-t="progex" data-ex="${esc(x.ex)}" aria-pressed="${x === cur}"><span>${esc(x.name)}</span></button>`).join("")}</div>
    <div class="card swimc progc"><div class="swimt"><div><span>primeira vez</span><b>${esc(setTxt(a.best, a.it))}</b></div><div><span>última vez</span><b>${esc(setTxt(z.best, z.it))}</b></div>
      <div><span>${few ? $t("recorde") : $t("mudança")}</span><b>${few ? esc(setTxt(rec.best, rec.it)) : Math.abs(pc) < 2.5 ? $t("estável") : `${pc > 0 ? "+" : "−"}${fmt(Math.abs(pc), 0)}%`}</b></div></div>
      <div class="chart">${lineChart(cur.ss.map(s => ({date: s.w.date, v: s.m})))}</div>
      <div class="note">${$t`Melhor série de cada treino, em ${esc(metricName(z.it))}. Recorde: ${esc(setTxt(rec.best, rec.it))}, ${esc(relDay(rec.w.date))}.`}${cur.ss.length < 5 ? $t(" Com poucos treinos, sobe e desce é normal.") : ""}</div></div>`;
}
/** os treinos do dia escolhido: tocar num cartão abre o treino */
function dayTrainHTML(d){
  const isToday = d === today(), ws = workoutsSorted().filter(w => w.date === d && w.done && wHasData(w)), tr = S.train[d];
  if (isToday && !ws.length) return "";
  const head = $t`<div class="sec-title"><span>${isToday ? $t("Treinos de hoje") : esc(fmtDay(d, {weekday: "long", day: "numeric", month: "short"}).replace(/^./, c => c.toUpperCase()))}</span>${isToday ? "" : $t`<button class="linkish sm" data-t="wday" data-day="${today()}">voltar pra hoje</button>`}</div>`;
  if (ws.length) return head + `<div class="hcards">${ws.map(histCard).join("")}</div>`;
  return head + $t`<div class="card nodayw"><span>${tr ? $t`Marcado como feito: ${esc(TRAIN_TYPES.find(x => x[0] === tr.type)?.[1] || $t("Treino"))}` : $t("Nenhum treino nesse dia")}</span><button class="btn sec" data-t="markday" data-day="${d}">${tr ? $t("Editar") : $t("Marcar treino")}</button></div>`;
}

/* ---------- sugestão do dia ---------- */
/** o que treinar hoje: segue o plano, mas olha a recuperação (músculos de ontem), a sequência de dias,
    o sono, a energia/fome que ela contou e o ciclo */
function suggestToday(r){
  const t = today(), nd = nextDay(r); if (!nd) return null;
  const why = [], last = muscleLast(t), hd = healthDay(t), di = typeof dayInfo === "function" ? dayInfo(t) : {};
  const ws = workoutsSorted().filter(w => w.routineId === r.id && wHasData(w) && r.days.some(d => d.id === w.dayId));
  const done = roundDone(r, ws), left = r.days.filter(d => !done.has(d.id));
  const main = d => { const c = {}; for (const x of d.items){ const m = exInfo(x.ex)?.muscle; if (m) c[m] = (c[m] || 0) + 1; }
    const top = Math.max(0, ...Object.values(c)); return Object.keys(c).filter(m => c[m] >= Math.max(2, top - 1)); };
  const tired = d => main(d).filter(m => last[m] && daysBetween(last[m], t) < 2);
  let streak = 0; for (let d = addDays(t, -1); S.train[d]; d = addDays(d, -1)) streak++;
  let pick = nd, mode = "plan";
  if (S.train[t]) mode = "done";
  else {
    const lastPlan = ws.at(-1), swamSince = lastPlan && workoutsSorted().some(w => w.date > lastPlan.date && wKind(w) === "swim");
    if (streak >= 6) { mode = "rest"; why.push({ic: "moon", t: $t`${streak} dias seguidos de treino: hoje o corpo agradece um descanso ou uma natação leve.`}); }
    else if (lastPlan && done.size === 0 && !swamSince && lastPlan.date < t){ mode = "swim"; why.push({ic: "swim", t: $t("Você fechou a volta do plano: é o seu dia de natação (ou descanso) antes de começar a próxima.")}); }
    if (mode === "plan"){
      const tn = tired(nd);
      if (tn.length){
        const alt = left.find(d => d !== nd && !tired(d).length);
        if (alt){ pick = alt; why.push({ic: "refresh", t: $t`${tn.map(muscleLabel).join(EN ? " and " : " e ")} ainda recuperando (treinou ${relDay(last[tn[0]])}). ${$name(alt.name)} está descansado.`}); }
        else why.push({ic: "clock", t: $t`${tn.map(muscleLabel).join(EN ? " and " : " e ")} treinou ${relDay(last[tn[0]])}: se estiver dolorido, vá mais leve hoje.`});
      } else {
        const ms = main(nd).filter(m => last[m]);
        if (ms.length){ const m = ms.sort((a, b) => last[a].localeCompare(last[b]))[0]; why.push({ic: "check", t: $t`${muscleLabel(m)} descansado: o último foi ${relDay(last[m])}.`}); }
        else why.push({ic: "check", t: $t`É o próximo da ordem do plano (dia ${r.days.indexOf(nd) + 1} de ${r.days.length}).`});
      }
    }
  }
  const sl = hd?.sono?.total;
  if (sl && mode !== "done"){
    if (sl < 360) why.push({ic: "moon", t: $t`Dormiu ${fmtSleep(sl)}: treine, mas pare 2–3 repetições antes da falha e tire 1 série se pesar.`});
    else if (sl >= 450 && mode === "plan") why.push({ic: "moon", t: $t`Dormiu bem (${fmtSleep(sl)}): bom dia pra tentar subir carga.`});
  }
  if (di.energia && di.energia <= 2 && mode !== "done") why.push({ic: "bolt", t: $t("Energia baixa hoje: aquecimento mais longo e foco em manter as cargas, sem buscar recorde.")});
  if (di.fome >= 4 && mode === "plan") why.push({ic: "bowl", t: $t("Fome alta: antes do treino, algo leve (fruta com mel ou um leite proteico) e a refeição grande depois.")});
  const ph = typeof cyclePhase === "function" ? cyclePhase(cycleInfo(t)) : null;
  if (ph === "menstruação" && mode !== "done") why.push({ic: "drop", t: $t("Primeiros dias da menstruação: a força pode oscilar. Manter a carga já é ótimo.")});
  else if (ph === "folicular" && mode === "plan") why.push({ic: "drop", t: $t("Fase folicular: costuma ser a melhor fase pra força. Aproveite pra progredir.")});
  else if (ph === "pré-menstrual" && mode !== "done") why.push({ic: "drop", t: $t("Fase pré-menstrual: cansaço e inchaço são comuns. Se pesar, faça o treino com 1 série a menos.")});
  return {pick, nd, mode, why: why.slice(0, 3)};
}
function suggestHTML(r, sg, doneToday){
  const p = sg.pick, i = r.days.indexOf(p), names = p.items.map(x => exInfo(x.ex)?.name || x.ex);
  const whyH = sg.why.length ? `<ul class="why">${sg.why.map(x => `<li>${icon(x.ic)}<span>${esc(x.t)}</span></li>`).join("")}</ul>` : "";
  const chips = `<div class="dchips">${r.days.map((d, j) => d === p ? "" : `<button data-t="start" data-day="${d.id}"><i>${j + 1}</i>${esc($name(d.name))}</button>`).join("")}</div>`;
  if (sg.mode === "done" || sg.mode === "rest" || sg.mode === "swim"){
    const title = sg.mode === "done" ? $t("Treino de hoje feito") : sg.mode === "swim" ? $t("Dia de natação") : $t("Dia de descanso");
    return $t`<div class="hero thero sug"><small>${icon("spark")} sugestão de hoje</small><b>${title}</b>
      ${sg.mode === "done" && doneToday.length ? $t`<div class="tprev">${esc(doneToday.map(w => $name(w.name)).join(", "))}. Amanhã: ${(p => p?.day ? esc($name(p.day.name)) : $t("natação ou descanso"))(planAhead(r, addDays(today(), 1)))}.</div>` : ""}
      ${whyH}
      ${sg.mode === "done" ? "" : $t`<button class="btn hi full big" data-t="swim">${icon("swim")} Registrar natação</button>`}
      <button class="btn ghostl full" data-t="start" data-day="${sg.nd.id}">${icon("dumbbell")} ${sg.mode === "done" ? $t("Treinar de novo") : $t("Treinar mesmo assim")}: ${esc($name(sg.nd.name))}</button>
      ${chips}</div>`;
  }
  return $t`<div class="hero thero sug">${doneToday.length ? $t`<div class="tdone">${icon("check")} Hoje você já fez ${esc(doneToday.map(w => $name(w.name)).join(", "))}</div>` : ""}
    <small>${icon("spark")} sugestão de hoje · dia ${i + 1} de ${r.days.length}${p !== sg.nd ? $t(" · fora da ordem") : ""}</small><b>${esc($name(p.name))}</b>
    <div class="tprev">${esc(names.slice(0, 4).join(" · "))}${names.length > 4 ? ` <span>+${names.length - 4}</span>` : ""}</div>
    <div class="tmeta">${p.items.length} exercícios · ${daySets(p)} séries</div>
    ${whyH}
    <button class="btn hi full big" data-t="start" data-day="${p.id}">${icon("dumbbell")} Começar</button>
    ${p !== sg.nd ? $t`<button class="btn ghostl full" data-t="start" data-day="${sg.nd.id}">Seguir a ordem: ${esc($name(sg.nd.name))}</button>` : ""}
    <button class="btn ghostl full" data-t="quick" data-day="${p.id}">${icon("check")} Já fiz, só marcar como feito</button>
    ${chips}</div>`;
}

/* ---------- histórico em cartões ---------- */
function histCard(w){
  const k = wKind(w), [lab, ic, col] = KINDS[k], s = wStats(w), c = cycleInfo(w.date);
  let big, sub = [];
  if (k === "swim"){ big = s.swim ? cardioDist(s.swim) : `${s.min} min`; sub = [swimPace(s.swim || {}), s.swim ? `${s.min} min` : ""]; }
  else if (k === "cardio"){ big = `${s.min} min`; sub = [s.dist ? (s.distEst ? "~" : "") + (s.dist >= 1000 ? `${fmt(s.dist / 1000, 2)} km` : `${fmt(s.dist, 0)} m`) : ""]; }
  else { big = s.sets ? $t`${s.sets} séries` : $t("feito"); sub = [s.min ? `${s.min} min` : "", s.prs ? `${s.prs} ${s.prs === 1 ? $t("recorde") : $t("recordes")}` : ""]; }
  const kc = s.kcal || s.kcalEst;
  if (kc) sub.push(`${s.kcal ? "" : "≈"}${kc} kcal`);
  return `<button class="hcard" data-t="open" data-w="${w.id}" style="--c:var(${col})"><i>${icon(ic)}</i>
    <span><small>${esc(k === "musc" ? lab : $name(w.name) !== lab ? lab : "")}</small><b>${esc($name(w.name))}</b><em>${esc(big)}</em><small>${esc(sub.filter(Boolean).join(" · "))}</small></span>
    <span class="hd"><b>${esc(fmtDay(w.date, {weekday: "short"}))}</b><small>${esc(fmtDay(w.date))}</small>${c && c.day <= 60 ? $t`<small class="cy">dia ${c.day}</small>` : ""}</span></button>`;
}
function histVisualHTML(hist, max = 8){
  let h = "", m = "";
  for (const w of hist.slice(0, max)){
    const mm = w.date.slice(0, 7);
    if (mm !== m){ m = mm; h += `<div class="hmonth">${esc(fmtDay(w.date, {month: "long", year: mm.slice(0, 4) === today().slice(0, 4) ? undefined : "numeric"}))}</div>`; }
    h += histCard(w);
  }
  return h;
}

/* ---------- gráfico das últimas 8 semanas ---------- */
function weeksChartHTML(){
  const t = today(), mon = weekStart(t), N = 8;
  const weeks = Array.from({length: N}, (_, i) => { const s = addDays(mon, -7 * (N - 1 - i)), e = addDays(s, 6);
    const ws = workoutsSorted().filter(w => w.date >= s && w.date <= e && wHasData(w)), c = {musc: 0, swim: 0, cardio: 0}, seen = new Set();
    for (const w of ws){ const k = wKind(w), key = w.date + k; if (!seen.has(key)){ seen.add(key); c[k]++; } }
    for (const [d, tr] of Object.entries(S.train)) if (d >= s && d <= e && !ws.some(w => w.date === d)) c[tr.type === "musc" ? "musc" : "cardio"]++;
    return {s, c, n: c.musc + c.swim + c.cardio, min: ws.reduce((n, w) => n + wMinutes(w), 0)}; });
  if (weeks.every(w => !w.n)) return "";
  const hi = Math.max(5, ...weeks.map(w => w.n)), H = 90;
  const bars = weeks.map((w, i) => { let y = H, segs = "";
    for (const k of ["musc", "swim", "cardio"]){ const v = w.c[k]; if (!v) continue; const h = v / hi * H; y -= h;
      segs += `<rect x="${i * 40 + 8}" y="${y.toFixed(1)}" width="24" height="${Math.max(0, h - 2).toFixed(1)}" rx="5" class="sg ${k}"/>`; }
    return segs + `<text x="${i * 40 + 20}" y="${H + 14}" text-anchor="middle"${i === N - 1 ? ` class="now"` : ""}>${esc(fmtDay(w.s, {day: "numeric"}))}</text>${w.n ? `<text x="${i * 40 + 20}" y="${y - 4}" text-anchor="middle" class="v">${w.n}</text>` : ""}`; }).join("");
  const avg = weeks.slice(0, -1).filter(w => w.n).reduce((n, w, _, a) => n + w.n / a.length, 0);
  return $t`<div class="sec-title"><span>Últimas 8 semanas</span><span>${avg ? $t`média ${fmt(avg, 1)} treinos/sem` : ""}</span></div>
    <div class="card wchart chart"><svg viewBox="0 -16 320 ${H + 34}" role="img" aria-label="Treinos por semana">${bars}</svg>
    <div class="wlegend">${["musc", "swim", "cardio"].map(k => `<span class="sg ${k}"><i></i>${KINDS[k][0]}</span>`).join("")}</div></div>`;
}

/* ---------- natação: cartão com gráfico de distância ---------- */
function swimVisualHTML(){
  const sw = workoutsSorted().flatMap(w => (w.cardio || []).filter(c => c.type === "natacao").map(c => ({w, c})));
  if (!sw.length) return "";
  const withD = sw.filter(x => +x.c.dist > 0), r30 = withD.filter(x => x.w.date >= addDays(today(), -29)), m30 = r30.reduce((n, x) => n + +x.c.dist, 0);
  const best = [...withD].sort((a, b) => b.c.dist - a.c.dist)[0];
  const paces = withD.filter(x => +x.c.min > 0).map(x => x.c.min * 60 / x.c.dist * 100), bp = paces.length ? Math.min(...paces) : null;
  return $t`<div class="sec-title"><span>Natação</span><span>${sw.length} ${sw.length === 1 ? $t("vez") : $t("vezes")}</span></div>
    <div class="card swimc">
      <div class="swimt"><div><span>30 dias</span><b>${r30.some(x => x.c.distEst) ? "~" : ""}${fmt(m30, 0)}<small> m</small></b></div>
        <div><span>maior distância</span><b>${best ? `${best.c.distEst ? "~" : ""}${fmt(best.c.dist, 0)}<small> m</small>` : "—"}</b></div>
        <div><span>melhor ritmo</span><b>${bp ? `${Math.floor(bp / 60)}'${pad(Math.round(bp % 60))}"` : "—"}<small>${bp ? " /100 m" : ""}</small></b></div></div>
      ${withD.length >= 2 ? `<div class="chart">${lineChart(withD.map(x => ({date: x.w.date, v: +x.c.dist})))}</div>` : ""}
      <div class="hlist flat">${[...sw].reverse().slice(0, 4).map(({w, c}) => `<button class="hrw" data-t="open" data-w="${w.id}">${icon("swim")}<span><b>${esc(cardioDist(c) || $t("distância não anotada"))}${swimPace(c) ? ` · ${esc(swimPace(c))}` : ""}</b><small>${esc([relDay(w.date), `${c.min} min`, c.hr ? $t`FC ${c.hr}` : "", c.kcal ? `${c.kcal} kcal` : c.kcalEst ? `≈${c.kcalEst} kcal` : ""].filter(Boolean).join(" · "))}</small></span>${icon("right")}</button>`).join("")}</div>
      <div class="note">~ = distância estimada. Anote as piscinas e o tamanho da piscina pra ver o ritmo melhorar.</div></div>`;
}

/* ---------- detalhes de um treino feito (estilo Fitness) ---------- */
function workoutSummaryHTML(w){
  const k = wKind(w), [lab, ic, col] = KINDS[k], s = wStats(w), c = cycleInfo(w.date), hd = healthDay(w.date);
  const di = typeof dayInfo === "function" ? dayInfo(w.date) : {};
  const ats = w.items.flatMap(it => doneSets(it).map(x => +x.at || 0)).filter(Boolean);
  const hhmm = ms => new Date(ms).toLocaleTimeString(EN ? LOCALE : "pt-PT", {hour: "2-digit", minute: "2-digit"});
  const range = ats.length >= 2 ? `${hhmm(Math.min(...ats))}–${hhmm(Math.max(...ats))}` : "";
  const tile = (l, v, u = "", tc = "--ink") => v == null || v === "" || v === 0 ? "" : `<div class="st" style="--tc:var(${tc})"><span>${l}</span><b>${v}<small>${u}</small></b></div>`;
  const pace = s.swim ? swimPace(s.swim).replace(" /100 m", "") : "";
  const tiles = [
    tile($t("Tempo"), s.min || null, " min", "--w-time"),
    s.kcal ? tile($t("Kcal ativas"), s.kcal, "", "--r1") : tile($t("Kcal estimadas"), s.kcalEst ? "≈" + s.kcalEst : null, "", "--r1"),
    tile($t("Kcal totais"), s.kcalTotal || null, "", "--r1"),
    tile($t("FC média"), s.hr, " bpm", "--w-hr"),
    tile($t("Distância"), s.dist ? (s.distEst ? "~" : "") + (k === "swim" || s.dist < 1000 ? fmt(s.dist, 0) : fmt(s.dist / 1000, 2)) : null, k === "swim" || s.dist < 1000 ? " m" : " km", col),
    tile($t("Ritmo"), pace, " /100 m", col),
    tile($t("Séries"), s.sets || null, "", col),
    tile($t("Exercícios"), s.ex || null, "", col),
    tile($t("Recordes"), s.prs || null, "", "--w-time"),
    tile($t("Esforço"), s.effort, "/10", "--fire"),
  ].filter(Boolean).join("");
  let laps = "";
  const sc = s.swim;
  if (sc && +sc.pool > 0 && !sc.openWater){ const n = Math.round(sc.dist / sc.pool);
    if (n > 0 && n <= 160) laps = $t`<div class="laps"><div class="lapsh"><b>${sc.distEst ? "~" : ""}${n} piscinas</b><small>de ${sc.pool} m</small></div><div class="lapg">${Array.from({length: n}, (_, i) => `<i class="${i % 2 ? "b" : ""}"></i>`).join("")}</div></div>`; }
  const ctx = [hd?.passos != null ? $t`${icon("foot")}${fmtSteps(hd.passos)} passos` : "", hd?.sono?.total ? $t`${icon("moon")}dormiu ${fmtSleep(hd.sono.total)}` : "",
    c && c.day <= 60 ? $t`${icon("drop")}dia ${c.day} do ciclo` : "", di.fome ? $t`fome ${di.fome}/5` : "", di.energia ? $t`energia ${di.energia}/5` : ""].filter(Boolean);
  const allSets = w.items.flatMap(workSets), nf = allSets.filter(x => x.fail).length, nd = allSets.reduce((n, x) => n + doneDrops(x).length, 0);
  const mus = [...new Set(w.items.filter(it => workSets(it).length).map(it => it.muscle))].map(muscleLabel);
  return `<div class="card wsum" style="--c:var(${col})">
    <div class="wsumh"><i>${icon(ic)}</i><span><b>${esc(lab)}</b><small>${esc(fmtDay(w.date, {weekday: "long", day: "numeric", month: "long"}))}${range ? ` · ${range}` : ""}</small></span></div>
    ${tiles ? `<div class="stg">${tiles}</div>` : ""}
    ${laps}
    ${mus.length ? `<div class="mchips">${mus.map(m => `<span>${esc(m)}</span>`).join("")}</div>` : ""}
    ${compareHTML(w)}${nf || nd ? `<div class="wctx">${nf ? $t`<span>${nf} de ${allSets.length} séries até a falha</span>` : ""}${nd ? `<span>${nd} ${nd === 1 ? "drop" : "drops"}</span>` : ""}</div>` : ""}
    ${ctx.length ? `<div class="wctx">${ctx.map(x => `<span>${x}</span>`).join("")}</div>` : ""}
  </div>`;
}

/* ---------- arrastar os dias do plano ---------- */
function placeDay(rid, id, to){
  const R = S.routines[rid], k = R?.days.findIndex(d => d.id === id) ?? -1;
  if (k < 0 || to < 0 || to >= R.days.length || to === k) return false;
  const [d] = R.days.splice(k, 1); R.days.splice(to, 0, d); R.updatedAt = Date.now(); save(); return true;
}
(() => {
  const body = $("#trainBody"); if (!body) return;
  let dg = null;
  body.addEventListener("pointerdown", e => {
    const g = e.target.closest("[data-grip]"); if (!g) return;
    const row = g.closest(".pday"), rows = [...row.parentElement.querySelectorAll(".pday[data-day]")];
    e.preventDefault();
    dg = {row, rows, y0: e.clientY, idx: rows.indexOf(row), to: rows.indexOf(row), h: row.offsetHeight, id: g.dataset.grip};
    row.classList.add("dragging"); rows.forEach(r => r !== row && r.classList.add("shift"));
    try { g.setPointerCapture(e.pointerId); } catch {}
    buzz(8);
  });
  body.addEventListener("pointermove", e => {
    if (!dg) return;
    const dy = e.clientY - dg.y0, n = dg.rows.length;
    const lo = -dg.idx * dg.h, hi = (n - 1 - dg.idx) * dg.h, y = Math.max(lo, Math.min(hi, dy));
    dg.row.style.transform = `translateY(${y}px)`;
    const to = Math.max(0, Math.min(n - 1, dg.idx + Math.round(y / dg.h)));
    if (to !== dg.to){ dg.to = to; buzz(5); }
    dg.rows.forEach((r, i) => { if (r === dg.row) return;
      const sh = dg.idx < to && i > dg.idx && i <= to ? -dg.h : dg.idx > to && i < dg.idx && i >= to ? dg.h : 0;
      r.style.transform = sh ? `translateY(${sh}px)` : ""; });
  });
  const end = () => {
    if (!dg) return; const d = dg; dg = null;
    d.rows.forEach(r => { r.style.transform = ""; r.classList.remove("shift", "dragging"); });
    const r = activeRoutine();
    if (r && d.to !== d.idx && placeDay(r.id, d.id, d.to)){ renderTrain(); toast($t("Ordem do plano salva"), {label: $t("Desfazer"), fn: () => { placeDay(r.id, d.id, d.idx); renderTrain(); }}); }
  };
  body.addEventListener("pointerup", end); body.addEventListener("pointercancel", end);
  body.addEventListener("click", e => { if (e.target.closest("[data-grip]")) e.stopPropagation(); }, true);
})();
