"use strict";
/* =========================================================
   CICLO DE CALORIAS E TOTAL DA SEMANA
   Alguns dias da semana ficam mais altos e os outros descem o mesmo tanto, então o total da semana não muda.
   Nenhum dia fica abaixo do piso. A proteína é igual todo dia; carbo e gordura acompanham as calorias.
   settings.kcalCycle = [{from: "AAAA-MM-DD" (segunda), days: [0–6, 0 = segunda], pct, grow}], em ordem;
   days vazio = todo dia igual a partir dali. grow = os outros dias não descem e o total da semana sobe.
   ========================================================= */
const wdIdx = d => (parseYmd(d).getDay() + 6) % 7;
function kcalCycle(d = today()){
  const l = (Array.isArray(S.settings.kcalCycle) ? S.settings.kcalCycle : []).filter(c => c && c.from <= d && Array.isArray(c.days)), c = l.at(-1);
  return c && c.days.length && c.days.length < 7 && c.pct > 0 ? c : null;
}
const cycleFloor = () => minKcal() || (S.profile.sex === "m" ? 1500 : 1200);
/** calorias de um dia alto e de um dia normal; short = o piso não deixou subir tudo o que foi pedido */
function cycleKcal(c, g = S.goals.kcal || 2000){
  const h = c.days.length, low = 7 - h, want = g * c.pct / 100;
  if (c.grow) return {hi: g + want, lo: g, short: false};
  const drop = Math.min(want * h / low, Math.max(0, g - cycleFloor()));
  return {hi: g + drop * low / h, lo: g - drop, short: drop < want * h / low - 1};
}
function goalsWith(c, d){
  if (!c) return S.goals;
  const G = S.goals, base = G.kcal || 2000, k = cycleKcal(c, base), kcal = c.days.includes(wdIdx(d)) ? k.hi : k.lo;
  const cf = (G.carb || 0) * 4 + (G.gord || 0) * 9, f = cf ? Math.max(0, 1 + (kcal - base) / cf) : 1;
  return {...G, kcal, carb: G.carb * f, gord: G.gord * f};
}
/** metas do dia: ciclo de calorias + exercício (só se a pessoa ligou) */
function goalsFor(d){
  const G = goalsWith(kcalCycle(d), d), ex = exCredit(d); if (!ex) return G;
  const cf = (G.carb || 0) * 4 + (G.gord || 0) * 9, f = cf ? 1 + ex / cf : 1;
  return {...G, kcal: (G.kcal || 2000) + ex, carb: G.carb * f, gord: G.gord * f};
}
const isHighDay = d => !!kcalCycle(d)?.days.includes(wdIdx(d));
const weekKcal = mon => Array.from({length: 7}, (_, i) => goalsFor(addDays(mon, i)).kcal || 2000).reduce((a, b) => a + b, 0);

/** total da semana: quanto já foi, quanto sobra e quanto dá por dia nos dias que faltam */
function weekBudgetHTML(mon){
  const t = today(), ds = Array.from({length: 7}, (_, i) => { const d = addDays(mon, i), l = dayEntries(d).filter(e => !e.planned); return {d, g: goalsFor(d).kcal || 2000, n: l.length, k: totals(l).kcal}; });
  const blank = ds.filter(x => x.d < t && !x.n), use = ds.filter(x => !blank.includes(x)); // dia passado sem registro: ninguém sabe quanto foi, fica fora
  const total = use.reduce((s, x) => s + x.g, 0), ate = use.reduce((s, x) => s + x.k, 0), top = Math.max(total, ate, 1), left = total - ate;
  const rest = ds.filter(x => x.d >= t), closed = use.filter(x => x.d < t).reduce((s, x) => s + x.k, 0), per = rest.length ? (total - closed) / rest.length : 0;
  const goalRest = rest.length ? rest.reduce((s, x) => s + x.g, 0) / rest.length : 0, now = mon === weekStart(t);
  let msg = "";
  if (mon > t) msg = "";
  else if (!now) msg = !use.length ? $t("Nenhum registro nesta semana.") : left >= 0 ? $t`Fechou <b>${fmt(left, 0)} kcal</b> abaixo do total.` : $t`Fechou <b>${fmt(-left, 0)} kcal</b> acima do total.`;
  else if (use.some(x => x.d < t)){
    if (Math.abs(per - goalRest) < 25) msg = $t`No ritmo: siga a meta normal de cada dia.`;
    else if (per > goalRest) msg = $t`Sobrou dos dias anteriores: daria até <b>${fmt(per, 0)} kcal</b> por dia até domingo.`;
    else if (per >= cycleFloor()) msg = $t`Pra fechar no total, seriam <b>${fmt(per, 0)} kcal</b> por dia até domingo. Seguir a meta normal também está bom.`;
    else msg = $t`A semana passou um pouco. Não precisa compensar: siga a meta normal de cada dia.`;
  }
  return $t`<div class="wbud"><div class="wbt"><span><b>${fmt(ate, 0)}</b> de ${fmt(total, 0)} kcal na semana</span><small>${left >= 0 ? $t`restam ${fmt(left, 0)}` : `+${fmt(-left, 0)}`}</small></div>
    <div class="gbar" style="--c:var(--kcal)"><i style="width:${ate / top * 100}%"></i></div>
    ${msg ? `<p>${msg}</p>` : ""}${blank.length && use.length ? $t`<small class="wbx">${blank.length} ${blank.length === 1 ? $t("dia") : $t("dias")} sem registro fora da conta (${blank.map(x => WEEKDAYS[parseYmd(x.d).getDay()]).join(", ")}).</small>` : ""}</div>`;
}
function cycleRowHTML(mon){
  const c = kcalCycle(addDays(mon, 6));
  return $t`<button class="wbc" data-cycle>${icon("cal")}<span>${c ? $t`Ciclo de calorias: ${[...c.days].sort().map(i => WEEKDAYS[(i + 1) % 7]).join(", ")} mais altos` : $t("Ciclo de calorias: todo dia igual")}</span>${icon("right")}</button>`;
}

/** escolher os dias altos e quanto sobem, vendo a semana mudar na hora */
function kcalCycleSheet(){
  const cur = kcalCycle(addDays(weekStart(today()), 6)), g = S.goals.kcal || 2000, room = g - cycleFloor() >= 25;
  const sel = new Set(cur?.days || []); let pct = cur?.pct || 20, grow = cur ? !!cur.grow : !room;
  if (!room) grow = true;
  openSheet($t`<h2>Ciclo de calorias</h2><div class="sub">${room ? $t("Escolha os dias em que você quer comer mais. Os outros descem o mesmo tanto e o total da semana continua igual.") : $t("Escolha os dias em que você quer comer mais.")}</div>
    <div class="cyb" id="cyB"></div>
    <div class="quick" id="cyP"><button data-days="">Todo dia igual</button><button data-days="5,6">Fim de semana</button><button data-days="4,5">Sexta e sábado</button></div>
    <label class="f">Quanto a mais nos dias altos</label><div class="seg" id="cyPct">${[10, 20, 30, 40].map(v => `<button data-p="${v}">+${v}%</button>`).join("")}</div>
    <label class="f">Total da semana</label><div class="seg" id="cyG"><button data-g="0"${room ? "" : " disabled"}>Continua igual</button><button data-g="1">Pode subir</button></div>
    <div id="cyI"></div>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="cySave">Salvar</button></div>`);
  backHead();
  const draft = () => ({days: [...sel].sort(), pct, grow});
  const draw = () => {
    const c = draft(), on = c.days.length > 0, k = on ? cycleKcal(c, g) : {hi: g, lo: g}, mon = weekStart(today()), max = Math.max(k.hi, g) * 1.05;
    $("#cyB").innerHTML = Array.from({length: 7}, (_, i) => { const v = sel.has(i) ? k.hi : k.lo;
      return `<button data-cyd="${i}" class="${sel.has(i) ? "on" : ""}" aria-pressed="${sel.has(i)}"><b>${fmt(v, 0)}</b><i><em style="height:${v / max * 100}%"></em></i><span>${WEEKDAYS[(i + 1) % 7]}</span></button>`; }).join("");
    const key = c.days.join(","); $("#cyP").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.days === key));
    $("#cyPct").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.p === pct));
    $("#cyG").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.g === +grow));
    const sum = k.hi * c.days.length + k.lo * (7 - c.days.length), G = d => goalsWith(on ? c : null, addDays(mon, d)), lowD = [0, 1, 2, 3, 4, 5, 6].find(i => !sel.has(i)) ?? 0;
    const line = (l, x) => `<div class="cyl"><span>${l}</span>${macroChips(x, {kcal: true})}</div>`;
    $("#cyI").innerHTML = `<div class="cyt">${$t`Semana: <b>${fmt(sum, 0)} kcal</b>`}${on && grow ? $t` (${fmt(sum - g * 7, 0)} a mais que hoje)` : ""}</div>${on ? line($t("Dia alto"), G(c.days[0])) + line($t("Outros dias"), G(lowD)) : line($t("Todo dia"), S.goals)}
      ${!room ? $t`<div class="warnbox">Sua meta (${fmt(g, 0)}) já está no piso (${fmt(cycleFloor(), 0)}), então os outros dias não podem descer. Aqui só dá pra subir os dias altos, e o total da semana sobe junto.</div>`
        : on && k.short ? $t`<div class="warnbox">Os outros dias pararam no piso de ${fmt(cycleFloor(), 0)} kcal, então os dias altos sobem só até ${fmt(k.hi, 0)}.</div>` : ""}
      <div class="note" style="text-align:left">${$t("A proteína fica igual todo dia; carbo e gordura acompanham. Vale a partir desta semana.")}</div>`;
  };
  draw();
  $("#sheet").onclick = e => {
    const d = e.target.closest("[data-cyd]"), p = e.target.closest("[data-days]"), q = e.target.closest("[data-p]"), w = e.target.closest("[data-g]");
    if (d){ const i = +d.dataset.cyd; if (sel.has(i)) sel.delete(i); else if (sel.size < 5) sel.add(i); else return toast($t("Deixe pelo menos 2 dias normais")); }
    else if (p){ sel.clear(); if (p.dataset.days) p.dataset.days.split(",").forEach(x => sel.add(+x)); }
    else if (q) pct = +q.dataset.p;
    else if (w && !w.disabled) grow = w.dataset.g === "1";
    else return;
    buzz(8); draw();
  };
  $("#cySave").onclick = () => {
    const from = weekStart(today()), old = S.settings.kcalCycle, prev = (Array.isArray(old) ? old : []).filter(c => c.from < from);
    S.settings.kcalCycle = sel.size || prev.length ? [...prev, {from, ...draft()}] : [];
    save(); closeSheet(); renderAll();
    toast(sel.size ? $t("Ciclo de calorias salvo") : $t("Todo dia com a mesma meta"), {label: $t("Desfazer"), fn: () => { if (old) S.settings.kcalCycle = old; else delete S.settings.kcalCycle; save(); renderAll(); }});
  };
}
