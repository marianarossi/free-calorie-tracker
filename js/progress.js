"use strict";
/* =========================================================
   PROGRESSO — médias, sequência, gráficos e gasto real estimado
   ========================================================= */
let pRange = 30;
const TDEE_WINDOW = 28;

/* ---------- calendário de hábitos ---------- */
let calMonth = today().slice(0, 7); // "AAAA-MM"
const HABITS = [["train", $t("Treino"), "--train"], ["water", $t("Água"), "--water"], ["log", $t("Registro"), "--move"]];
function renderCal(){
  const t = today(), [y, m] = calMonth.split("-").map(Number), first = `${calMonth}-01`;
  const days = new Date(y, m, 0).getDate(), lead = (parseYmd(first).getDay() + 6) % 7, logged = loggedDates();
  const title = parseYmd(first).toLocaleDateString(LOCALE, {month: "long", year: "numeric"}).replace(/^./, c => c.toUpperCase());
  let cells = "", full = 0, any = 0;
  for (let i = 0; i < lead; i++) cells += `<span class="cd pad"></span>`;
  for (let d = 1; d <= days; d++){
    const ds = `${calMonth}-${pad(d)}`, fut = ds > t, h = habitDay(ds, logged), n = HABITS.filter(x => h[x[0]]).length;
    if (!fut && n === 3) full++; if (!fut && n) any++;
    const per = onPeriod(ds), pred = predictedPeriod(ds);
    cells += `<button class="cd${n === 3 ? " all" : ""}${ds === t ? " today" : ""}${per ? " per" : ""}${pred ? " per-pred" : ""}" data-cday="${ds}"${fut ? " disabled" : ""} aria-label="${fmtDay(ds, {day: "numeric", month: "long"})}: ${HABITS.filter(x => h[x[0]]).map(x => x[1]).join(", ") || $t("nada")}${per ? $t(", menstruação") : ""}${pred ? $t(", menstruação prevista") : ""}">
      <b>${d}</b><span class="dots">${HABITS.map(([k]) => `<i class="${h[k] ? "on" : ""}" data-h="${k}"></i>`).join("")}</span>${!fut && n === 3 ? icon("spark", "cstar") : ""}</button>`;
  }
  const stat = k => { const s = streaks(habitDates(k)); return s; };
  const wkStart = addDays(t, -((parseYmd(t).getDay() + 6) % 7));
  const trainWeek = Object.keys(S.train).filter(d => d >= wkStart && d <= t).length, trainMonth = Object.keys(S.train).filter(d => d.startsWith(t.slice(0, 7))).length;
  const sLog = stat("log"), sWater = stat("water");
  $("#pcal").innerHTML = $t`<div class="ch calh"><span>Calendário de hábitos</span><div class="calnav"><button class="round sm ghost" id="calPrev" aria-label="Mês anterior">${icon("left")}</button><b>${esc(title)}</b><button class="round sm ghost" id="calNext" aria-label="Próximo mês"${calMonth >= t.slice(0, 7) ? " disabled" : ""}>${icon("right")}</button></div></div>
    <div class="legend3">${HABITS.map(([k, l]) => `<span><i data-h="${k}"></i>${l}</span>`).join("")}<span class="allk">${icon("spark")}os 3</span>${tracksCycle() ? $t`<span class="perk"><i></i>menstruação</span>` : ""}</div>
    <div class="calgrid">${(EN ? [..."MTWTFSS"] : [..."STQQSSD"]).map(w => `<span class="wd">${w}</span>`).join("")}${cells}</div>
    <div class="calsum">${any ? $t`${full} ${full === 1 ? $t("dia") : $t("dias")} com os 3 hábitos neste mês` : $t("Nenhum hábito marcado neste mês ainda")}</div>
    ${cycleHTML()}
    <div class="hstats">
      <div><i data-h="log"></i><b>${sLog.cur}</b><span>${sLog.cur === 1 ? $t("dia") : $t("dias")} seguidos registrando</span><small>recorde ${sLog.best}</small></div>
      <div><i data-h="water"></i><b>${sWater.cur}</b><span>${sWater.cur === 1 ? $t("dia") : $t("dias")} seguidos na meta de água</span><small>recorde ${sWater.best}</small></div>
      <div><i data-h="train"></i><b>${trainWeek}</b><span>${trainWeek === 1 ? $t("treino") : $t("treinos")} nesta semana</span><small>${trainMonth} no mês</small></div>
    </div>${musclesHTML()}`;
}
/** musculação: quantas vezes cada músculo nas últimas 4 semanas e há quanto tempo */
function musclesHTML(){
  const t = today(), from = addDays(t, -27), last = muscleLast(addDays(t, 1)), cnt = {};
  if (!Object.keys(last).length) return "";
  for (const [d, tr] of Object.entries(S.train)) if (d >= from && d <= t && Array.isArray(tr?.muscles)) for (const m of tr.muscles) cnt[m] = (cnt[m] || 0) + 1;
  const ago = d => { const n = daysBetween(d, t); return n === 0 ? $t("hoje") : n === 1 ? $t("ontem") : $t`há ${n} dias`; };
  const list = MUSCLES.filter(([k]) => k !== "corpo" || last[k]).sort((a, b) => (last[b[0]] || "").localeCompare(last[a[0]] || ""));
  return $t`<div class="mus4"><div class="mus4h">Musculação <small>últimas 4 semanas</small></div><div class="mus4g">${list.map(([k, l]) =>
    `<div class="${last[k] ? "" : "never"}"><b>${l}</b><span>${cnt[k] ? `${cnt[k]}×` : "—"}</span><small>${last[k] ? ago(last[k]) : $t("nenhum registro")}</small></div>`).join("")}</div></div>`;
}
function cycleHTML(){
  if (!tracksCycle()) return "";
  const c = cycleInfo(), op = openPeriod();
  let info = "", warn = "";
  if (c){
    info = c.bleeding ? $t`Menstruação · dia ${c.day} do ciclo` : $t`Dia ${c.day} do ciclo${c.phase ? $t` · fase ${$t(c.phase)}` : ""}`;
    if (c.canPredict) info += $t` · próxima prevista ${fmtDay(c.next)} (média ${c.avg} dias)`;
    else info += $t` · previsão depois de 3 ciclos completos (${c.lens.length}/3)`;
    if (!c.bleeding && c.day > 90) warn = $t`Faz ${c.day} dias desde a última menstruação. Vale conversar com seu médico.`;
    else if (!c.bleeding && c.day > 35) warn = $t`Este ciclo já passou de 35 dias (dia ${c.day}).${S.profile.sop ? $t(" É comum na SOP.") : ""} Se acontecer com frequência, comente com seu médico.`;
    else if (c.lastLen > 35) warn = $t`O último ciclo durou ${c.lastLen} dias (mais de 35).${S.profile.sop ? $t(" É comum na SOP.") : ""} Se acontecer com frequência, comente com seu médico.`;
  }
  return `<div class="cycle">
    <div class="cyrow"><i class="perdot"></i><span>${c ? esc(info) : $t("Registre a menstruação pra acompanhar o ciclo junto com o peso.")}</span></div>
    ${warn ? `<div class="cywarn">${esc(warn)}</div>` : ""}
    <div class="row"><button class="btn sec" id="perBtn">${op ? $t("Menstruação acabou") : $t("Menstruação começou")}</button>${S.periods.length ? $t`<button class="btn sec" id="perList">Registros</button>` : ""}</div></div>`;
}
function periodSheet(kind){
  const op = openPeriod();
  openSheet($t`<h2>${kind === "end" ? $t("Menstruação acabou") : $t("Menstruação começou")}</h2>
    <div class="sub">${kind === "end" ? $t`Começou em ${fmtDay(op.start, {day: "numeric", month: "long"})}.` : $t("Ajuda a entender o peso: na fase pré-menstrual o corpo retém água e a balança sobe, sem ser gordura.")}</div>
    <label class="f">Data</label><input type="date" id="perDate" value="${today()}" max="${today()}"${kind === "end" ? ` min="${op.start}"` : ""}>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="perSave">Salvar</button></div>`);
  $("#perSave").onclick = () => {
    const d = $("#perDate").value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > today()) return toast($t("Escolha uma data até hoje"));
    if (kind === "end"){
      if (d < op.start) return toast($t("O fim não pode ser antes do início"));
      const cur = S.periods.find(p => p.start === op.start); // busca de novo: uma sincronização pode ter trocado o objeto
      if (!cur){ closeSheet(); return toast($t("Esse registro foi apagado em outro aparelho")); }
      cur.end = d;
    } else {
      if (S.periods.some(p => p.start <= d && d <= periodEnd(p))) return toast($t("Essa data já está dentro de uma menstruação registrada"));
      const prev = periodsSorted().filter(p => p.start < d).at(-1);
      if (prev && !prev.end) prev.end = addDays(d, -1) < periodEnd(prev) ? addDays(d, -1) : periodEnd(prev);
      S.periods.push({start: d});
    }
    save(); closeSheet(); renderAll(); buzz(); toast(kind === "end" ? $t("Fim registrado") : $t("Início registrado"));
  };
}
function periodListSheet(){
  const ps = periodsSorted().reverse();
  openSheet($t`<h2>Registros do ciclo</h2><div class="sub">${ps.length} ${ps.length === 1 ? $t("registro") : $t("registros")}. Toque no × pra apagar.</div>
    <div class="plist">${ps.map((p, i) => { const nx = ps[i - 1]; return $t`<div class="prow"><div><b>${fmtDay(p.start, {day: "numeric", month: "short", year: "numeric"})}</b><small>${p.end ? $t`${daysBetween(p.start, p.end) + 1} dias de menstruação` : $t("sem fim registrado")}${nx ? $t` · ciclo de ${daysBetween(p.start, nx.start)} dias` : ""}</small></div><button class="round sm ghost" data-pdel="${p.start}" aria-label="Apagar">${icon("x")}</button></div>`; }).join("")}</div>
    <div class="row"><button class="btn sec" data-close>Fechar</button></div>`);
  $("#sheet").onclick = e => {
    const b = e.target.closest("[data-pdel]"); if (!b) return;
    const old = S.periods.find(p => p.start === b.dataset.pdel);
    S.periods = S.periods.filter(p => p !== old); save(); renderAll(); periodListSheet();
    toast($t("Registro apagado"), {label: $t("Desfazer"), fn: () => { S.periods.push(old); save(); renderAll(); if (sheetOpen) periodListSheet(); }});
  };
}
$("#pcal").onclick = e => {
  if (e.target.closest("#perBtn")) return periodSheet(openPeriod() ? "end" : "start");
  if (e.target.closest("#perList")) return periodListSheet();
  if (e.target.closest("#calPrev")){ calMonth = addDays(`${calMonth}-01`, -1).slice(0, 7); return renderCal(); }
  if (e.target.closest("#calNext")){ calMonth = addDays(`${calMonth}-01`, 32).slice(0, 7); return renderCal(); }
  const d = e.target.closest("[data-cday]"); if (!d || d.disabled) return;
  setTab("diary"); setDate(d.dataset.cday);
};

function renderProgress(){
  const adj = adjustMode();
  $("#preview").innerHTML = adj === "semana" ? `<div class="card dark-card rev">${checkinHTML(checkinCalc())}</div>` : adj === "4sem" ? reviewHTML() + (!checkinReady() ? "" : $t`<button class="btn sec full ckalt" data-checkin>${icon("check")} Fazer um check-in</button>`) : "";
  bindReview();
  renderCal();
  const t = today(), G = S.goals, g = kcalCycle() ? weekKcal(weekStart(today())) / 7 : G.kcal || 2000;
  const byDate = groupByDate(eatenEntries());
  const rows = Array.from({length: pRange}, (_, i) => { const d = addDays(t, i - pRange + 1), l = byDate.get(d) || []; return {d, n: l.length, g: goalsFor(d).kcal || 2000, ...totals(l)}; });
  const logged = rows.filter(r => r.n);
  const avg = k => logged.length ? logged.reduce((s, r) => s + r[k], 0) / logged.length : null;
  const inGoal = logged.filter(r => r.kcal <= r.g * 1.05).length;
  const st = streaks(new Set(byDate.keys()));
  $("#pRange").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.r === pRange));

  $("#ptiles").innerHTML = [
    ["chart", $t("Média por dia"), logged.length ? fmt(avg("kcal"), 0) : "—", "kcal", $t`meta ${fmt(g, 0)}`],
    ["target", $t("Dentro da meta"), logged.length ? `${inGoal}<small>/${logged.length}</small>` : "—", $t("dias"), logged.length ? $t`${fmt(inGoal / logged.length * 100, 0)}% dos dias registrados` : $t("sem registros")],
    ["flame", $t("Sequência"), st.cur, st.cur === 1 ? $t("dia") : $t("dias"), $t`recorde: ${st.best} ${st.best === 1 ? $t("dia") : $t("dias")}`],
    ["prot", $t("Proteína média"), logged.length ? fmt(avg("prot"), 0) : "—", $t("g/dia"), $t`meta ${fmt(G.prot, 0)} g`],
  ].map(([ic, l, v, u, s]) => `<div class="tile"><span>${ic === "prot" ? macroTag("prot") : icon(ic)}${l}</span><b>${v}<small> ${u}</small></b><em>${s}</em></div>`).join("");

  $("#pchart").innerHTML = logged.length ? kcalBars(rows, g) : $t`<div class="empty">Sem registros nesse período ainda.</div>`;

  const pk = logged.reduce((s, r) => s + r.prot * 4, 0), ck = logged.reduce((s, r) => s + r.carb * 4, 0), fk = logged.reduce((s, r) => s + r.gord * 9, 0), sum = pk + ck + fk;
  $("#pmacros").innerHTML = sum ? `<div class="pmac">${[["prot", pk, 4], ["carb", ck, 4], ["gord", fk, 9]].map(([k, v, f]) => { const a = v / f / logged.length, gv = G[k] || NUTS.find(n => n.k === k).goal;
      return `<div style="--c:var(--${k})">${macroTag(k)}<span>${MACROS.find(m => m[0] === k)[2]}</span><b>${fmt(a, 0)}<small>/${fmt(gv, 0)}g</small></b><em>${fmt(v / sum * 100, 0)}${$t("% das kcal")}</em><div class="gbar">${goalBar(a, gv)}</div></div>`; }).join("")}</div>`
    : $t`<div class="empty">Sem dados de macros nesse período.</div>`;

  const foods = new Map();
  for (const r of rows) for (const e of byDate.get(r.d) || []){
    const k = e.productId || "q:" + e.name, f = foods.get(k) || {name: e.name.split(" · ")[0], kcal: 0, n: 0};
    f.kcal += num(e.n?.kcal) || 0; f.n++; foods.set(k, f);
  }
  const top = [...foods.values()].sort((a, b) => b.kcal - a.kcal).slice(0, 5), topMax = top[0]?.kcal || 1;
  $("#ptop").innerHTML = top.length ? top.map((f, i) => `<div class="topf"><span class="rk">${i + 1}</span><div class="nm"><div>${esc(f.name)}</div><div class="track"><div class="fill" style="width:${f.kcal / topMax * 100}%"></div></div></div><div class="k">${fmt(f.kcal, 0)}<small> kcal · ${f.n}×</small></div></div>`).join("")
    : $t`<div class="empty">Nada ainda.</div>`;

  const td = tdeeCalc(byDate);
  $("#ptdee").innerHTML = $t`<button class="tdlink" data-gasto>${icon("flame")}<span><b>Gasto real</b><small>${td.ok && td.real ? $t`${fmt(td.tdee, 0)} kcal por dia` : $t("ainda juntando dados")}</small></span>${icon("right")}</button>`;

  const wrows = rows.map(r => ({d: r.d, ml: S.water[r.d] || 0}));
  const wl = wrows.filter(r => r.ml);
  $("#pwaterWrap").classList.toggle("hidden", !wl.length);
  if (wl.length){
    const goal = S.settings.waterGoal || 2000, mx = Math.max(goal, ...wl.map(r => r.ml));
    $("#pwater").innerHTML = $t`<div class="wbars">${wrows.map(r => `<i class="${r.ml >= goal ? "ok" : ""}" style="height:${Math.max(r.ml ? 6 : 2, r.ml / mx * 100)}%" title="${fmtDay(r.d)}: ${fmt(r.ml / 1000, 2)} L"></i>`).join("")}</div>
      <div class="note" style="margin:6px 0 0">Média de <b>${fmt(wl.reduce((s, r) => s + r.ml, 0) / wl.length / 1000, 2)} L</b> nos dias registrados · meta batida em ${wl.filter(r => r.ml >= goal).length} dias</div>`;
  }

  const hh = healthProgressHTML(pRange);
  $("#phealthWrap").classList.toggle("hidden", !hh);
  if (hh) $("#phealth").innerHTML = hh;
}
function kcalBars(rows, g0){
  const W = 340, H = 170, L = 30, R = 6, T = 12, B = 22, n = rows.length;
  const gOf = r => goalsFor(r.d).kcal || g0, gs = rows.map(gOf);
  const top = Math.max(Math.max(...gs) * 1.2, ...rows.map(r => r.kcal)), stepK = top > 3200 ? 1000 : 500, mx = Math.ceil(top / stepK) * stepK;
  const y = v => T + (1 - v / mx) * (H - T - B), bw = (W - L - R) / n, gap = bw * (n <= 7 ? .34 : n <= 31 ? .24 : .12);
  let s = "";
  for (let k = stepK; k <= mx; k += stepK) s += `<line x1="${L}" x2="${W - R}" y1="${y(k)}" y2="${y(k)}" stroke="var(--line)"/><text x="${L - 5}" y="${y(k) + 3}" text-anchor="end">${fmt(k / 1000, 1)}k</text>`;
  rows.forEach((r, i) => {
    const g = gs[i], x = L + i * bw + gap / 2, w = bw - gap, rx = Math.min(5, w / 2);
    if (r.n){ const yy = y(r.kcal); const now = r.d === today() ? " now" : "", yg = y(g); // até a meta numa cor; só o que passou muda
      s += r.kcal > g * 1.05 ? `<rect class="b ok${now}" x="${x}" y="${yg + 1}" width="${w}" height="${H - B - yg - 1}" rx="${Math.min(rx, 2)}"/><rect class="b over${now}" x="${x}" y="${yy}" width="${w}" height="${Math.max(2, yg - yy - 1)}" rx="${Math.min(rx, 2)}"/>`
        : `<rect class="b ok${now}" x="${x}" y="${yy}" width="${w}" height="${Math.max(2, H - B - yy)}" rx="${rx}"/>`; }
    else s += `<rect class="b none" x="${x}" y="${H - B - 3}" width="${w}" height="3" rx="1.5"/>`;
    s += `<rect class="hit" data-day="${r.d}" x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}"><title>${fmtDay(r.d)}: ${r.n ? fmt(r.kcal, 0) + " kcal" : $t("sem registro")}</title></rect>`;
  });
  const gl = gs.map((g, i) => `${i ? "V" : `M${L},`}${y(g)}H${L + (i + 1) * bw}`).join(""); // em degraus quando há ciclo de calorias
  s += $t`<path fill="none" d="${gl}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".55"/><text x="${W - R}" y="${y(gs.at(-1)) - 4}" text-anchor="end" style="fill:var(--ink)">meta</text>`;
  const lab = (i, a = "middle") => `<text x="${L + i * bw + bw / 2}" y="${H - 6}" text-anchor="${a}">${n <= 7 ? WEEKDAYS[parseYmd(rows[i].d).getDay()] : fmtDay(rows[i].d)}</text>`;
  s += n <= 7 ? rows.map((_, i) => lab(i)).join("") : lab(0, "start") + lab(Math.floor(n / 2)) + lab(n - 1, "end");
  return $t`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Calorias por dia">${s}</svg><div class="note" style="margin:4px 0 0">Toque numa barra pra abrir o dia</div>`;
}
/** com mais de 3 dos últimos 7 dias sem comida registrada, o número pode estar velho */
function tdeePaused(byDate, t){
  const miss = Array.from({length: 7}, (_, i) => addDays(t, -i - 1)).filter(d => !(byDate.get(d) || []).length).length;
  return miss > 3 ? $t`<div class="warnbox">${miss} dos últimos 7 dias estão sem registro, então esse número pode estar desatualizado.</div>` : "";
}
/* Gasto real ≈ média ingerida − tendência do peso × 7700 kcal/kg.
   Fica de fora: as primeiras semanas depois da 1ª pesagem (perde-se muita água e glicogênio, o que faria o gasto
   parecer bem maior) e os dias em que boa parte das calorias foi estimada (≈), que não são confiáveis. */
const TDEE_SKIP_START = 14, TDEE_EST_MAX = 0.5, TDEE_LOW = 0.75;
function estShare(list){
  const k = totals(list).kcal; if (!(k > 0)) return 0;
  return list.reduce((s, e) => s + (e.est ? num(e.n?.kcal) || 0 : 0), 0) / k;
}
/** abaixo disto o dia parece incompleto: 75% do dia típico da pessoa (mediana) e nunca menos que metade do repouso.
    Não depende da meta: mudar a meta ou somar exercício não pode mudar o passado. */
function lowLimit(byDate, days){
  const k = days.map(d => totals(byDate.get(d)).kcal).sort((a, b) => a - b), m = k.length ? k[k.length >> 1] : 0;
  return Math.max(m * TDEE_LOW, (bmr(S.profile, lastWeightKg()) || 1200) * .5);
}
/** a conta do gasto real como ela era no dia t (só com o que já existia até ali) */
function tdeeCalc(byDate, t = today()){
  const ws = weightsSorted().filter(w => w.date <= t);
  const skipUntil = ws.length ? addDays(ws[0].date, TDEE_SKIP_START) : null;
  let from = addDays(t, -TDEE_WINDOW); const skipping = skipUntil && skipUntil > from; if (skipping) from = skipUntil;
  const days = []; for (let d = from; d < t; d = addDays(d, 1)) days.push(d); // até ontem
  const withFood = days.filter(d => (byDate.get(d) || []).length);
  const estDays = withFood.filter(d => estShare(byDate.get(d)) >= TDEE_EST_MAX);
  const lowLim = lowLimit(byDate, withFood.filter(d => !estDays.includes(d)));
  // dia muito abaixo do normal e não marcado como completo: provavelmente faltou registrar (contaria como se tivesse comido só aquilo)
  const lowDays = withFood.filter(d => !estDays.includes(d) && !S.days?.[d]?.completo && totals(byDate.get(d)).kcal < lowLim);
  const logged = withFood.filter(d => !estDays.includes(d) && !lowDays.includes(d));
  const inWin = ws.filter(w => w.date >= from && w.date <= t);
  const span = inWin.length ? daysBetween(inWin[0].date, inWin[inWin.length - 1].date) : 0;
  const r = {t, from, skipping, skipUntil, estDays, lowDays, lowLim, logged, inWin, span, ok: false};
  if (logged.length < 10 || inWin.length < 2 || span < 10) return r;
  const kc = logged.map(d => totals(byDate.get(d)).kcal), intake = kc.reduce((a, b) => a + b, 0) / kc.length;
  // reta direto nas pesagens (em jejum, se der): a média móvel começa crua na borda da janela e achataria a mudança do peso
  const fast = inWin.filter(w => w.jejum !== false), use = fast.length > 2 && daysBetween(fast[0].date, fast.at(-1).date) >= 10 ? fast : inWin;
  const p = use.map(w => ({x: daysBetween(from, w.date), y: w.kg})), rg = regress(p);
  const slope = rg ? rg.slope : (inWin[inWin.length - 1].kg - inWin[0].kg) / span;
  const tdee = intake - slope * KCAL_PER_KG;
  // faixa provável: o quanto o peso balança em volta da reta + o quanto a comida varia de um dia pro outro
  const seIn = Math.sqrt(kc.reduce((s, v) => s + (v - intake) ** 2, 0) / (kc.length - 1) / kc.length);
  const mx = p.reduce((s, q) => s + q.x, 0) / p.length, sxx = p.reduce((s, q) => s + (q.x - mx) ** 2, 0);
  const seW = rg && p.length > 2 && sxx ? Math.sqrt(p.reduce((s, q) => s + (q.y - rg.at(q.x)) ** 2, 0) / (p.length - 2) / sxx) : null;
  return {...r, ok: true, intake, slope, tdee, real: tdee >= 1000 && tdee <= 5000, se: seW == null ? null : Math.hypot(seIn, seW * KCAL_PER_KG)};
}
/** o gasto calculado em cada um dos últimos 90 dias */
function tdeeSeries(byDate){
  const t = today(), out = [];
  for (let i = 90; i >= 0; i--){ const r = tdeeCalc(byDate, addDays(t, -i)); if (r.ok && r.real && r.se != null) out.push(r); }
  return out;
}
function tdeeHTML(byDate){
  const t = today(), c = tdeeCalc(byDate, t), {skipping, skipUntil, estDays, lowDays, logged, inWin, span} = c;
  const formula = formulaTDEE();
  const fTxt = formula ? $t`<div class="note" style="text-align:left;margin:8px 0 0">Pela fórmula (Mifflin-St Jeor × atividade): <b>${fmt(formula, 0)} kcal/dia</b>.</div>` : "";
  const out = [];
  if (skipping) out.push($t`as 2 primeiras semanas (até ${fmtDay(addDays(skipUntil, -1))}), quando a perda é muito de água`);
  if (estDays.length) out.push($t`${estDays.length} ${estDays.length === 1 ? $t("dia") : $t("dias")} com metade ou mais das calorias estimadas (≈)`);
  if (lowDays.length) out.push($t`${lowDays.length} ${lowDays.length === 1 ? $t("dia") : $t("dias")} muito abaixo do seu normal sem a marca de “dia completo” (${lowDays.map(d => fmtDay(d)).join(", ")})`);
  const outTxt = out.length ? $t`<div class="note" style="text-align:left;margin:6px 0 0">Ficam de fora da conta: ${out.join(" e ")}.</div>` : "";
  const head = c.ok && c.real ? "" : $t`<div class="ph">${icon("flame")}<div><b>Gasto real estimado</b><span>cruza o que você comeu com a tendência do peso nas últimas 4 semanas</span></div></div>`;
  if (!c.ok){
    const ck = (ok, txt) => `<li class="${ok ? "ok" : ""}">${icon(ok ? "check" : "x")}${txt}</li>`;
    return head + `<ul class="checks">${ck(logged.length >= 10, $t`Dias com comida registrada${estDays.length ? $t(" (sem os estimados)") : ""}: <b>${logged.length}/10</b>`)}${ck(inWin.length >= 2, $t`Pesagens ${skipping ? $t`desde ${fmtDay(skipUntil)}` : $t("nas últimas 4 semanas")}: <b>${inWin.length}/2</b>`)}${ck(span >= 10, $t`Pesagens cobrindo pelo menos 10 dias: <b>${span}/10</b>`)}</ul>` + outTxt + fTxt;
  }
  const {intake, slope, tdee} = c;
  if (!c.real) return head + $t`<div class="warnbox">A conta deu ${fmt(tdee, 0)} kcal/dia, o que não parece real. Provavelmente faltam itens nos dias registrados.</div>` + outTxt + fTxt;
  const rate = num(S.profile.rateKg) || 0, raw = Math.round(idealKcal(tdee, rate, c) / 10) * 10, floor = cycleFloor(), cur = S.goals.kcal || 2000, full = Math.max(raw, floor), guard = full < cur ? cutGuard() : "", step = full < cur - CK_STEP, suggest = guard ? cur : step ? cur - CK_STEP : full;
  return head + $t`<div class="ch">De onde vem esse número</div>${energySumHTML(c)}${tdeePaused(byDate, t)}
    <div class="sub" style="margin:0">Você comeu em média <b>${fmt(intake, 0)} kcal</b> em ${logged.length} dias e o peso ${Math.abs(slope * 7) < 0.05 ? $t("ficou estável") : $t`${slope < 0 ? $t("caiu") : $t("subiu")} <b>${fmt(Math.abs(slope * 7), 2)} kg/sem</b>`}.</div>
    ${outTxt}${fTxt}<div class="note" style="text-align:left;margin:6px 0 0">É uma estimativa: só fica boa se você registra tudo que come.</div>
    ${adjustMode() !== "semana" && Math.abs(suggest - (S.goals.kcal || 0)) >= 50 ? $t`<button class="btn sec full" id="tdeeUse" data-v="${suggest}" style="margin-top:10px">${icon("target")} Ajustar meta pra ${fmt(suggest, 0)} kcal ${step ? $t("(um passo de cada vez)") : suggest > raw ? $t("(seu piso)") : rate ? $t`(${rate > 0 ? "+" : ""}${fmt(rate, 2)} kg/sem)` : $t("(manter)")}</button>` : ""}
    ${adjustMode() !== "semana" && guard ? `<div class="warnbox">${guard}</div>` : ""}${adjustMode() !== "semana" && !guard && full > raw ? $t`<div class="note" style="text-align:left;margin:6px 0 0">Pelo ritmo de ${fmt(rate, 2)} kg/sem daria ${fmt(raw, 0)} kcal, abaixo do seu piso de ${fmt(floor, 0)}. O app não sugere menos que o piso.</div>` : ""}`;
}
$("#ptdee").onclick = e => { if (e.target.closest("[data-gasto]")){ wTab = "gasto"; setTab("weight"); } };
$("#reportBtn").onclick = () => reportSheet();
$("#pRange").onclick = e => { const r = e.target.closest("[data-r]"); if (r){ pRange = +r.dataset.r; renderProgress(); } };
$("#pchart").onclick = e => { const h = e.target.closest("[data-day]"); if (h){ curDate = h.dataset.day; setTab("diary"); } };
