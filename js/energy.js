"use strict";
/* =========================================================
   GASTO: calorias do exercício e a tela Peso → Gasto
   settings.exKcal = 0 (padrão: exercício não mexe na meta) | 50 | 100: quanto das calorias do exercício entra na meta do dia.
   Kcal de um cardio: as ativas do relógio; senão as estimadas à mão; senão uma estimativa pelo tipo, tempo e velocidade.
   Tudo líquido (sem o que o corpo gastaria parado). O gasto real já inclui o exercício, por isso idealKcal desconta
   o que a pessoa ganha a mais nos dias de treino.
   ========================================================= */
const EX_PCT = [[0, $t("Não contar")], [50, $t("Metade")], [100, $t("Tudo")]];
const exPct = () => [50, 100].includes(+S.settings.exKcal) ? +S.settings.exKcal : 0;
const NET_MET = {caminhada: 2.5, corrida: 8, bike: 5.5, eliptico: 4, escada: 7, natacao: 4.8}; // MET − 1
function cardioKcalEst(c, kg = lastWeightKg() || 70){
  const min = +c.min || 0, avg = a => { const l = (Array.isArray(a) ? a : a != null ? [a] : []).map(Number).filter(v => v >= 0); return l.length ? l.reduce((x, y) => x + y, 0) / l.length : null; };
  const v = (avg(c.speed) ?? (c.dist && min ? c.dist / 1000 / (min / 60) : null)), run = c.type === "corrida";
  if ((run || c.type === "caminhada") && v > 0 && v < 25){ // fórmula do ACSM: metros por minuto e inclinação
    const m = v * 1000 / 60, g = (avg(c.incline) || 0) / 100;
    return Math.round((run ? .2 * m + .9 * m * g : .1 * m + 1.8 * m * g) * kg / 200 * min);
  }
  return Math.round((NET_MET[c.type] || 3) * kg / 60 * min);
}
function cardioNet(c){
  if (+c.kcal > 0) return +c.kcal;
  if (+c.kcalEst > 0) return +c.kcalEst;
  if (+c.kcalTotal > 0) return Math.max(0, Math.round(c.kcalTotal - (bmr(S.profile, lastWeightKg()) || 1500) / 1440 * c.min));
  return cardioKcalEst(c);
}
/** musculação sem relógio: minutos pelas séries feitas (a hora de cada série ajuda, dentro do razoável) × esforço médio.
    Relógio que gravou só um pedaço do treino (menos da metade) não vale: usa a estimativa. */
const STR_MET = 2.5, STR_QUICK = 45; // MET − 1; treino marcado como feito, sem séries: 45 min
function strengthNet(w){
  const sets = w.items.reduce((n, it) => n + doneSets(it).length, 0), wk = w.watch || {};
  if (!sets && !w.quick) return +wk.kcal > 0 ? {kcal: +wk.kcal, est: false} : null;
  const timed = wMinutes(w) - (w.cardio || []).reduce((n, c) => n + (+c.min || 0), 0);
  const min = !sets ? STR_QUICK : timed > 0 && !(+wk.min === timed) ? clamp(timed, sets * 1.5, sets * 5) : sets * 2.5;
  if (+wk.kcal > 0 && !(+wk.min < min / 2)) return {kcal: +wk.kcal, est: false};
  return {kcal: Math.round(STR_MET * (lastWeightKg() || 70) * min / 60), min: Math.round(min), est: true};
}
/** exercícios de um dia com as kcal, tirados da aba Treino e do relógio: [{name, kcal, est}] */
function dayExercise(d){
  const ws = Object.values(S.workouts).filter(w => w.date === d), out = ws.flatMap(w => {
    const s = strengthNet(w);
    return [...(s ? [{name: $name(w.name) || $t("Musculação"), ...s}] : []),
      ...(w.cardio || []).filter(c => +c.min > 0).map(c => ({name: cardioShort(c), kcal: cardioNet(c), est: !(+c.kcal > 0)}))]; });
  if (!ws.length && S.train[d]?.type === "musc") out.push({name: $t("Musculação"), kcal: Math.round(STR_MET * (lastWeightKg() || 70) * STR_QUICK / 60), est: true}); // só marcado no hábito
  else if (!ws.length && S.train[d]) out.push({name: TRAIN_TYPES.find(x => x[0] === S.train[d].type)?.[1] || $t("Exercício"), kcal: 0, none: true}); // sem duração não dá pra estimar
  return out;
}
/** pra onde vai o gasto: corpo em repouso, exercício e o resto (rotina e digestão) */
function energyPartsHTML(c){
  const rest = bmr(S.profile, lastWeightKg()); if (!rest) return "";
  const n = Math.max(1, daysBetween(c.from, c.t)), ex = Array.from({length: n}, (_, i) => dayExercise(addDays(c.from, i))).flat().reduce((s, x) => s + x.kcal, 0) / n;
  const other = c.tdee - rest - ex, parts = [["rest", $t("Corpo em repouso"), rest], ["ex", $t("Exercício"), ex], ...(other > 0 ? [["oth", $t("Resto do dia"), other]] : [])], sum = parts.reduce((s, p) => s + p[2], 0);
  return $t`<div class="card"><div class="ch">Pra onde vai o seu gasto</div><div class="eparts" aria-hidden="true">${parts.map(([k, , v]) => `<i class="${k}" style="width:${v / sum * 100}%"></i>`).join("")}</div>
    ${parts.map(([k, l, v]) => `<div class="cyl epl"><span><i class="${k}"></i>${l}</span><b>≈${fmt(Math.round(v / 10) * 10, 0)} kcal</b></div>`).join("")}
    <div class="note" style="text-align:left;margin:8px 0 0">${other > 0 ? $t("Médias por dia. O resto do dia é andar, trabalhar e digerir a comida.") : $t("Médias por dia. A soma passa um pouco do gasto real porque cada parte é uma estimativa.")}</div></div>`;
}
const exCredit = d => exPct() ? Math.round(dayExercise(d).reduce((s, x) => s + x.kcal, 0) * exPct() / 100) : 0;
/** meta base pra seguir o ritmo escolhido, já sem o que o exercício e um ciclo que "pode subir" somam por fora */
function idealKcal(tdee, rate, c){
  const ex = exPct() && c?.logged?.length ? c.logged.reduce((s, d) => s + exCredit(d), 0) / c.logged.length : 0;
  const cy = kcalCycle(), k = cy ? cycleKcal(cy) : null, up = k ? (k.hi * cy.days.length + k.lo * (7 - cy.days.length)) / 7 - (S.goals.kcal || 2000) : 0;
  return tdee + rate * KCAL_PER_KG / 7 - ex - up;
}

/* ---------- tela ---------- */
let wTab = "peso", eRange = 30, ePts = [];
const E_RANGES = [[7, $t("1S")], [30, $t("1M")], [90, $t("3M")]];
/** comido + o que saiu (ou menos o que entrou) da reserva do corpo = gasto */
function energySumHTML(c){
  const body = c.tdee - c.intake;
  return $t`<div class="esum"><div><b>${fmt(c.intake, 0)}</b><small>comido</small></div><i>${body >= 0 ? "+" : "−"}</i><div><b>${fmt(Math.abs(body), 0)}</b><small>${body >= 0 ? $t("veio do corpo") : $t("foi pro corpo")}</small></div><i>=</i><div class="tot"><b>${fmt(c.tdee, 0)}</b><small>gasto por dia</small></div></div>`;
}
function expSumHTML(i = null){
  if (!ePts.length) return "";
  const a = ePts[0], z = ePts.at(-1), p = i == null ? null : ePts[i], cell = (l, v) => `<div><span>${l}</span><b>${v}<small> kcal</small></b></div>`;
  if (p) return cell($t("Gasto"), fmt(p.tdee, 0)) + cell($t("Faixa provável"), `${fmt(Math.round((p.tdee - p.se) / 10) * 10, 0)}–${fmt(Math.round((p.tdee + p.se) / 10) * 10, 0)}`) + `<em>${fmtDay(p.t, {weekday: "short", day: "numeric", month: "short"})}</em>`;
  return cell($t("Agora"), fmt(z.tdee, 0)) + (ePts.length > 1 ? cell($t("Diferença"), signed(z.tdee - a.tdee, 0)) : "") + `<em>${fmtDay(a.t)} – ${fmtDay(z.t)}</em>`;
}
function expChart(pts){
  const W = 340, H = 190, L = 4, R = 34, T = 12, B = 24, d0 = pts[0].t, len = Math.max(1, daysBetween(d0, pts.at(-1).t));
  const lo = Math.min(...pts.map(p => p.tdee - p.se)) - 40, hi = Math.max(...pts.map(p => p.tdee + p.se)) + 40, step = [100, 200, 250, 500, 1000].find(s => (hi - lo) / s <= 5) || 1000;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  pts.forEach(p => { p.x = L + daysBetween(d0, p.t) / len * (W - L - R); p.y = y(p.tdee); });
  let grid = ""; for (let k = Math.ceil(lo / step) * step; k <= hi; k += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(k)}" y2="${y(k)}" stroke="var(--line)" stroke-dasharray="1 3"/><text x="${W}" y="${y(k) + 3}" text-anchor="end">${fmt(k, 0)}</text>`;
  const up = smoothPath(pts.map(p => [p.x, y(p.tdee + p.se)])), dn = smoothPath(pts.map(p => [p.x, y(p.tdee - p.se)]).reverse().map(q => [-q[0], q[1]])).replace(/-?[\d.]+,/g, n => -parseFloat(n) + ",");
  return $t`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gasto real ao longo do tempo">${grid}<path d="${up}${dn.replace("M", "L")}Z" fill="var(--fire)" opacity=".22"/><path d="${smoothPath(pts.map(p => [p.x, p.y]))}" fill="none" stroke="var(--fire)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${pts.length > 45 ? "" : pts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="2.6" fill="var(--card)" stroke="var(--fire)" stroke-width="1.6"/>`).join("")}${xTicks(d0, pts.at(-1).t, L, W - R, H - 6)}<g class="wcur"></g></svg>
    <div class="wleg fire"><span><i></i>gasto real</span><span><i class="band"></i>faixa provável</span></div>`;
}
/** até 5 datas embaixo do gráfico */
function xTicks(d0, d1, x0, x1, y){
  const len = Math.max(1, daysBetween(d0, d1)), n = len >= 9 ? 3 : len >= 4 ? 2 : 1;
  return Array.from({length: n + 1}, (_, i) => { const k = Math.round(i * len / n); return `<text x="${x0 + k / len * (x1 - x0)}" y="${y}" text-anchor="${i === 0 ? "start" : i === n ? "end" : "middle"}">${fmtDay(addDays(d0, k))}</text>`; }).join("");
}
function expChangesHTML(all){
  const z = all.at(-1), rows = [3, 7, 14, 30].map(n => {
    const ref = all.filter(p => p.t <= addDays(z.t, -n)).at(-1); if (!ref || daysBetween(ref.t, z.t) > n + 2) return "";
    const pts = all.filter(p => p.t >= ref.t), v = z.tdee - ref.tdee, lo = Math.min(...pts.map(p => p.tdee)), sp = Math.max(Math.max(...pts.map(p => p.tdee)) - lo, 30), len = daysBetween(ref.t, z.t);
    const path = smoothPath(pts.map(p => [2 + daysBetween(ref.t, p.t) / len * 60, 3 + (lo + sp - p.tdee) / sp * 18]));
    return $t`<div class="wch fire"><span>${n} dias</span><svg viewBox="0 0 64 24" aria-hidden="true"><path class="ar" d="${path}L62,24L2,24Z"/><path class="ln" d="${path}"/></svg><b>${signed(v, 0)}<small> kcal</small></b><em>${Math.abs(v) < 20 ? $t("estável") : v < 0 ? $t("↓ caindo") : $t("↑ subindo")}</em></div>`; }).join("");
  return rows ? $t`<div class="card"><div class="ch">Mudança do gasto</div>${rows}</div>` : "";
}
/** o que o número quer dizer pra esta pessoa */
function expReadHTML(c){
  const zero = idealKcal(c.tdee, 0, c), goal = S.goals.kcal || 2000, wk = (goal - zero) * 7 / KCAL_PER_KG, rate = num(S.profile.rateKg) || 0, r10 = v => fmt(Math.round(v / 10) * 10, 0);
  const li = [Math.abs(wk) < .05 ? $t`Comendo perto da sua meta de ${fmt(goal, 0)} kcal, o esperado é o peso ficar estável.`
    : wk < 0 ? $t`Comendo perto da sua meta de ${fmt(goal, 0)} kcal, o esperado é perder uns ${fmt(-wk, 1)} kg por semana.` : $t`Comendo perto da sua meta de ${fmt(goal, 0)} kcal, o esperado é ganhar uns ${fmt(wk, 1)} kg por semana.`,
    $t`Pra manter o peso de hoje, a meta seria perto de ${r10(zero)} kcal${exPct() ? $t` (o exercício entra por fora, nos dias em que você treina)` : ""}.`];
  if (rate && Math.abs(wk - rate) >= .1) li.push($t`O ritmo do seu perfil é ${signed(rate, 2)} kg por semana, então o resultado pode sair um pouco diferente dele.`);
  if (c.se > 200) li.push($t("A faixa ainda está larga. Use o número como uma ideia, e espere mais dias antes de mudar a meta por causa dele."));
  return `<div class="card"><div class="ch">${$t("O que isso quer dizer")}</div><ul class="exread">${li.map(x => `<li>${x}</li>`).join("")}</ul></div>`;
}
function expHelpHTML(){
  const qa = [[$t("O que é o gasto?"), $t("É quanto o seu corpo usa de energia por dia, contando tudo: ficar vivo, a rotina e o treino. Comer menos que isso faz perder peso; comer mais faz ganhar.")],
    [$t("Como o app calcula?"), $t("Ele compara o que você comeu com o que aconteceu com o seu peso. Se você comeu 1800 por dia e perdeu peso, é porque gastou mais que 1800. Cada kg conta como 7700 kcal.")],
    [$t("O que é a faixa provável?"), $t("O gasto de verdade deve estar em algum lugar dentro da área clara. Quanto mais dias de comida e peso registrados, mais estreita ela fica.")],
    [$t("Subiu ou caiu, e agora?"), $t("Mudanças de alguns dias costumam ser água, sal ou um dia sem registro. Vale prestar atenção quando a mudança dura 2 ou 3 semanas. Com a perda de peso, é normal o gasto cair um pouco.")],
    [$t("O número parece errado?"), $t("O motivo mais comum é comida que ficou sem registrar: o app acha que você comeu menos e o gasto aparece menor do que é.")]];
  return `<div class="card exhelp"><div class="ch">${$t("Como ler esta página")}</div>${qa.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>`;
}
function renderExpenditure(){
  const byDate = groupByDate(eatenEntries()), c = tdeeCalc(byDate), all = c.ok && c.real ? tdeeSeries(byDate) : [], t = today();
  ePts = all.filter(p => p.t >= addDays(t, -eRange));
  const young = all.length && all.length < 14 ? $t`<div class="note" style="text-align:left;margin:10px 0 0">Os primeiros dias da conta oscilam bastante. Ela fica firme com umas 4 semanas.</div>` : "";
  const chart = !all.length ? "" : $t`<div class="card"><div class="wtsum" id="esum">${expSumHTML()}</div>${ePts.length > 1 ? `<div class="chart" id="echart">${expChart(ePts)}</div>` : $t`<div class="note">O gráfico começa a aparecer amanhã.</div>`}
    <div class="seg wrange" id="eRange">${E_RANGES.map(([r, l]) => `<button data-r="${r}" class="${r === eRange ? "on" : ""}">${l}</button>`).join("")}</div>${young}</div>`;
  const week = Array.from({length: 7}, (_, i) => addDays(t, -i)).flatMap(d => dayExercise(d).map(x => ({...x, d})));
  const note = {0: $t("O exercício não muda a sua meta. Ele já aparece no gasto real, porque mexe no peso."), 50: $t("Metade das calorias do exercício entra na meta do dia. Relógios costumam exagerar, então é a opção mais segura."), 100: $t("Todas as calorias do exercício entram na meta do dia. Relógios costumam exagerar: se o peso parar, tente a metade.")}[exPct()];
  $("#wexp").innerHTML = $t`<div class="exlead">Quantas calorias você gasta por dia, calculadas com a sua comida e o seu peso.</div>` + chart + (all.length ? expReadHTML(c) + energyPartsHTML(c) + expChangesHTML(all) : "") + `<div class="card">${tdeeHTML(byDate)}</div>`
    + $t`<div class="card"><div class="ch">Seus exercícios <small>últimos 7 dias</small></div>
      ${week.length ? $t`<div class="exsum"><b>${week.some(x => x.est) ? "≈" : ""}${fmt(week.reduce((s, x) => s + x.kcal, 0), 0)}<small> kcal</small></b><span>${week.length} ${week.length === 1 ? $t("exercício") : $t("exercícios")}</span></div>` + week.map(x => `<div class="cyl"><span>${esc(x.name)}<small> · ${esc(relDay(x.d))}</small></span><b>${x.none ? $t("sem duração") : `${x.est ? "≈" : ""}${fmt(x.kcal, 0)} kcal`}</b></div>`).join("") : $t`<div class="cyl"><span>Nenhum exercício nos últimos 7 dias</span></div>`}
      <div class="note" style="text-align:left;margin:8px 0 0">Vem sozinho da aba Treino e do relógio. Com ≈, o app estimou pelas séries, pelo tempo e pelo seu peso.</div></div>
    <div class="card"><div class="ch">Somar o exercício na meta?</div><div class="seg" id="exSeg">${EX_PCT.map(([k, l]) => `<button data-ex="${k}" class="${exPct() === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="note" style="text-align:left;margin:0">${note}${exPct() && S.profile.activity > 0 ? $t(" Pra não contar duas vezes, calcule a meta com a atividade em Sedentário.") : ""}</div></div>` + expHelpHTML();
  if ($("#echart")) scrub($("#echart"), () => ePts, i => { $("#esum").innerHTML = expSumHTML(i); }, "--fire");
  if ($("#tdeeUse")) $("#tdeeUse").onclick = () => {
    const v = +$("#tdeeUse").dataset.v, old = S.goals; S.goals = goalsAt(v); save(); renderAll();
    toast($t`Meta ajustada pra ${fmt(v, 0)} kcal`, {label: $t("Desfazer"), fn: () => { S.goals = old; save(); renderAll(); }});
  };
}
$("#wexp").onclick = e => {
  const r = e.target.closest("#eRange [data-r]"), x = e.target.closest("[data-ex]");
  if (r){ eRange = +r.dataset.r; return renderExpenditure(); }
  if (x){ S.settings.exKcal = +x.dataset.ex; save(); buzz(8); return renderExpenditure(); }
};
$("#wTab").onclick = e => { const b = e.target.closest("[data-wt]"); if (b){ wTab = b.dataset.wt; renderWeight(); } };
/** ler um gráfico com o dedo: show(i) no ponto mais perto, show(null) ao soltar */
function scrub(el, ptsOf, show, col){
  const at = e => {
    const svg = el.querySelector("svg"), pts = ptsOf(); if (!svg || !pts.length) return;
    const b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * 340;
    let i = 0; pts.forEach((p, j) => { if (Math.abs(p.x - px) < Math.abs(pts[i].x - px)) i = j; });
    const p = pts[i];
    svg.querySelector(".wcur").innerHTML = `<line x1="${p.x}" x2="${p.x}" y1="12" y2="166" stroke="var(--ink)" opacity=".5"/>${p.yr != null ? `<circle cx="${p.x}" cy="${p.yr}" r="3.4" fill="var(--wraw)" stroke="var(--card)" stroke-width="1.4"/>` : ""}<circle cx="${p.x}" cy="${p.y}" r="4.2" fill="var(${col})" stroke="var(--card)" stroke-width="1.6"/>`;
    show(i);
  };
  const hide = () => { const g = el.querySelector(".wcur"); if (g) g.innerHTML = ""; show(null); };
  el.onpointerdown = at; el.onpointermove = at; el.onpointerleave = hide; el.onpointercancel = hide;
  el.onpointerup = e => { if (e.pointerType !== "mouse") hide(); };
}
