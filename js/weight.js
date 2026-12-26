"use strict";
/* =========================================================
   PESO
   ========================================================= */
let wRange = 30;
function weightsSorted(){ return [...S.weights].sort((a, b) => a.date.localeCompare(b.date)); }
function weightAt(list, date, maxDays){ // último registro até 'date', no máximo maxDays antes
  let best = null; for (const w of list){ if (w.date <= date) best = w; }
  if (!best) return null;
  return daysBetween(best.date, date) <= maxDays ? best : null;
}
function movingAvg(list){ // média dos últimos 7 dias para cada registro; pesagem fora do jejum só conta se for a única da janela
  return list.map(w => { let win = list.filter(x => { const d = daysBetween(x.date, w.date); return d >= 0 && d < 7; });
    const fast = win.filter(x => x.jejum !== false); if (fast.length) win = fast;
    return {date: w.date, kg: win.reduce((s, x) => s + x.kg, 0) / win.length}; });
}
/** curva suave que passa pelos pontos sem inventar picos (cúbica monótona) */
function smoothPath(p){
  const n = p.length, f = v => v.toFixed(2); if (n < 3) return "M" + p.map(q => q.map(f).join()).join("L");
  const h = [], s = [], m = [];
  for (let i = 0; i < n - 1; i++){ h[i] = p[i + 1][0] - p[i][0]; s[i] = (p[i + 1][1] - p[i][1]) / h[i]; }
  m[0] = s[0]; m[n - 1] = s[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / s[i - 1] + (h[i] + 2 * h[i - 1]) / s[i]);
  let d = `M${f(p[0][0])},${f(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) d += `C${f(p[i][0] + h[i] / 3)},${f(p[i][1] + m[i] * h[i] / 3)} ${f(p[i + 1][0] - h[i] / 3)},${f(p[i + 1][1] - m[i + 1] * h[i] / 3)} ${f(p[i + 1][0])},${f(p[i + 1][1])}`;
  return d;
}
/** tendência (kg/dia) por regressão sobre a média móvel de uma janela que termina no último registro */
function weightTrend(list, days = 28, end){
  const last = end || list[list.length - 1]?.date; if (!last) return null;
  const from = addDays(last, -days);
  const avg = movingAvg(list).filter(a => a.date >= from && a.date <= last);
  if (avg.length < 3 || daysBetween(avg[0].date, avg[avg.length - 1].date) < 7) return null;
  const r = regress(avg.map(a => ({x: daysBetween(from, a.date), y: a.kg}))); if (!r) return null;
  return {slope: r.slope, now: r.at(daysBetween(from, last)), from: avg[0].date, to: avg[avg.length - 1].date, n: avg.length};
}
function forecastHTML(list){
  const goal = S.profile.goalKg; if (!goal || !list.length) return "";
  const tr = weightTrend(list);
  if (!tr) return $t`<div class="fc">${icon("target")}<span>Registre o peso por pelo menos uma semana pra eu prever quando você chega na meta de <b>${fmt(goal, 1)} kg</b>.</span></div>`;
  const diff = goal - tr.now, wk = tr.slope * 7, wkTxt = $t`${wk > 0 ? "+" : ""}${fmt(wk, 2)} kg/sem`;
  if (Math.abs(diff) < 0.3) return $t`<div class="fc ok">${icon("check")}<span>Você está na meta! Tendência de <b>${fmt(tr.now, 1)} kg</b> (${wkTxt}).</span></div>`;
  if (Math.abs(tr.slope) < 0.005 || Math.sign(tr.slope) !== Math.sign(diff))
    return $t`<div class="fc warn">${icon("target")}<span>No ritmo atual (<b>${wkTxt}</b>) o peso ${Math.abs(tr.slope) < 0.005 ? $t("está estável") : $t("está indo pro lado oposto")} da meta de ${fmt(goal, 1)} kg.</span></div>`;
  const days = Math.round(diff / tr.slope);
  if (days > 730) return $t`<div class="fc">${icon("target")}<span>No ritmo atual (<b>${wkTxt}</b>) a meta de ${fmt(goal, 1)} kg fica pra daqui a mais de 2 anos.</span></div>`;
  const when = addDays(today(), days);
  return $t`<div class="fc ok">${icon("target")}<span>No ritmo atual (<b>${wkTxt}</b>) você chega em <b>${fmt(goal, 1)} kg</b> por volta de <b>${fmtDay(when, {day: "numeric", month: "short", year: when.slice(0, 4) !== today().slice(0, 4) ? "numeric" : undefined})}</b> (≈ ${days < 14 ? days + $t(" dias") : Math.round(days / 7) + $t(" semanas")}).</span></div>`;
}
/** peso pelo ciclo: compara com o mesmo dia dos ciclos anteriores (a leitura mais justa com retenção de água) */
function cycleWeightHTML(list){
  const c = cycleInfo(); if (!c || c.day > 60 || !list.length) return "";
  const near = (d, tol = 1) => { let best = null; for (const w of list){ const k = Math.abs(daysBetween(w.date, d)); if (k <= tol && (!best || k < best.k)) best = {...w, k}; } return best; };
  const avgAt = d => { const l = list.filter(w => daysBetween(w.date, d) >= 0 && daysBetween(w.date, d) < 7 && w.jejum !== false); return l.length >= 2 ? l.reduce((s, w) => s + w.kg, 0) / l.length : null; };
  const now = list.at(-1), nowDay = daysBetween(c.start, now.date) + 1;
  const starts = periodsSorted().map(p => p.start).filter(s => s < c.start);
  const rows = starts.reverse().slice(0, 3).map(s => { const d = addDays(s, nowDay - 1), w = near(d), a = avgAt(d); return {s, d, w, a}; }).filter(r => r.w || r.a);
  const startW = near(c.start, 2), avgNow = avgAt(now.date);
  const phase = cyclePhase(c);
  let h = $t`<div class="card cyw"><div class="ch">${icon("drop")} Peso pelo ciclo <small>dia ${nowDay}${phase ? ` · ${$t(phase)}` : ""}</small></div>`;
  if (rows.length) h += rows.map(r => { const dd = now.kg - (r.w?.kg ?? r.a), da = avgNow && r.a ? avgNow - r.a : null;
    return $t`<div class="cywr"><span>Dia ${nowDay} do ciclo de ${fmtDay(r.s)}</span><b>${r.w ? fmt(r.w.kg, 2) + " kg" : "—"}</b><em class="${dd < 0 ? "down" : ""}">${dd > 0 ? "+" : ""}${fmt(dd, 1)} kg${da != null ? $t` · média ${da > 0 ? "+" : ""}${fmt(da, 1)}` : ""}</em></div>`; }).join("");
  else h += $t`<div class="note" style="text-align:left">Quando o próximo ciclo começar, aqui aparece o peso no mesmo dia do ciclo anterior. É a comparação mais justa: tira o efeito da retenção de água.</div>`;
  if (startW && startW.date !== now.date) h += $t`<div class="cywr"><span>Desde o início deste ciclo (${fmtDay(startW.date)})</span><b>${fmt(startW.kg, 2)} kg</b><em class="${now.kg < startW.kg ? "down" : "up"}">${now.kg > startW.kg ? "+" : ""}${fmt(now.kg - startW.kg, 1)} kg</em></div>`;
  if (phase === "pré-menstrual" || phase === "menstruação") h += $t`<div class="note" style="text-align:left;margin-top:6px">Nesta fase o peso costuma subir 0,5–2 kg de água. Não corte calorias por causa disso.</div>`;
  return h + `</div>`;
}
function renderWeight(){
  const list = weightsSorted(), P = S.profile;
  const last = list[list.length - 1], first = list[0];
  const delta = days => { if (!last) return null; const ref = weightAt(list, addDays(last.date, -days), Math.max(3, days / 3)); return ref ? last.kg - ref.kg : null; };
  const d7 = delta(7), d30 = delta(30);
  // verde = na direção da meta; laranja = contra
  const dir = Math.sign(P.goalKg && last ? P.goalKg - last.kg : +P.rateKg || 0);
  const dcls = v => !v || !dir || Math.abs(v) < .05 ? "" : Math.sign(v) === dir ? "good" : "off";
  const dtxt = v => v == null ? "—" : (v > 0 ? "+" : "") + fmt(v, 1);
  let prog = "";
  if (last && P.goalKg && first && Math.abs(first.kg - P.goalKg) > 0.1){
    const pc = clamp((first.kg - last.kg) / (first.kg - P.goalKg), 0, 1), ch = last.kg - first.kg;
    prog = $t`<div class="wprog"><div class="wpath"><div><span>Início</span><b>${fmt(first.kg, 1)}<small> kg</small></b><small>${fmtDay(first.date)}</small></div>${icon("right")}
      <div><span>Mudança</span><b>${ch > 0 ? "+" : ch < 0 ? "−" : ""}${fmt(Math.abs(ch), 1)}<small> kg</small></b><small>${fmt(pc * 100, 0)}% feito</small></div>${icon("right")}
      <div><span>Meta</span><b>${fmt(P.goalKg, 1)}<small> kg</small></b><small>${Math.abs(last.kg - P.goalKg) < .05 ? $t("chegou") : $t`faltam ${fmt(Math.abs(last.kg - P.goalKg), 1)} kg`}</small></div></div>
      <div class="track"><div class="fill" style="width:${pc * 100}%"></div></div></div>`;
  }
  $("#wstats").innerHTML = $t`<div class="wbig"><b>${last ? fmt(last.kg, last.kg * 10 % 1 ? 2 : 1) : "—"}</b><span>kg${last ? `, ${relDay(last.date)}` : ""}</span></div>
    <div class="wdelta"><div><b class="${dcls(d7)}">${dtxt(d7)}</b><span>7 dias</span></div><div><b class="${dcls(d30)}">${dtxt(d30)}</b><span>30 dias</span></div>
    ${last && P.heightCm ? $t`<div><b>${fmt(last.kg / (P.heightCm / 100) ** 2, 1)}</b><span>IMC</span></div>` : ""}</div>`;
  $("#wprog").innerHTML = prog;
  $("#wforecast").innerHTML = forecastHTML(list);
  $("#wcycle").innerHTML = cycleWeightHTML(list);
  $("#wRange").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.r === wRange));
  $("#wchart").innerHTML = chartSVG(list);
  $("#wlist").innerHTML = list.length
    ? [...list].reverse().map((w, i, arr) => { const prev = arr[i + 1]; const dd = prev ? w.kg - prev.kg : null;
        return `<div class="wrow" data-wd="${w.date}"><div><b>${fmt(w.kg, 2)} kg</b> ${dd != null ? `<small class="${dcls(dd)}">${Math.abs(dd) < .05 ? "=" : `${dd > 0 ? "↑" : "↓"} ${fmt(Math.abs(dd), 1)}`}</small>` : ""}${w.jejum === false || w.nota ? `<small class="wnote">${esc([w.jejum === false ? $t("sem jejum") : "", w.nota || ""].filter(Boolean).join(" · "))}</small>` : ""}</div><small>${fmtDay(w.date, {weekday: "short", day: "numeric", month: "short", year: w.date.slice(0, 4) !== today().slice(0, 4) ? "numeric" : undefined})}</small></div>`; }).join("")
    : $t`<div class="empty">Nenhum peso registrado ainda.</div>`;
}
function chartSVG(all){
  const W = 340, H = 190, L = 34, R = 10, T = 12, B = 24;
  let list = all;
  if (wRange) list = all.filter(w => w.date >= addDays(today(), -wRange));
  if (list.length < 2) return `<div class="empty">${all.length < 2 ? $t("Registre pelo menos 2 pesos pra ver o gráfico.") : $t("Poucos registros nesse período.")}</div>`;
  const avg = movingAvg(all).filter(a => list.some(w => w.date === a.date));
  const t0 = +parseYmd(list[0].date), t1 = Math.max(+parseYmd(list[list.length - 1].date), t0 + 864e5);
  const vals = list.map(w => w.kg);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const goal = S.profile.goalKg; if (goal && goal > lo - 3 && goal < hi + 3){ lo = Math.min(lo, goal); hi = Math.max(hi, goal); }
  const padK = Math.max(0.5, (hi - lo) * 0.15); lo -= padK; hi += padK;
  const x = d => L + (parseYmd(d) - t0) / (t1 - t0) * (W - L - R);
  const y = k => T + (hi - k) / (hi - lo) * (H - T - B);
  const step = (hi - lo) > 8 ? 2 : (hi - lo) > 3 ? 1 : 0.5;
  let grid = "";
  for (let k = Math.ceil(lo / step) * step; k <= hi; k += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(k)}" y2="${y(k)}" stroke="var(--line)"/><text x="${L - 5}" y="${y(k) + 3}" text-anchor="end">${fmt(k, step < 1 ? 1 : 0)}</text>`;
  const xl = `<text x="${L}" y="${H - 6}">${fmtDay(list[0].date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${fmtDay(list[list.length - 1].date)}</text>`;
  const gl = goal && goal >= lo && goal <= hi ? $t`<line x1="${L}" x2="${W - R}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--muted)" stroke-dasharray="4 4"/><text x="${W - R}" y="${y(goal) - 4}" text-anchor="end" style="fill:var(--ink)">meta</text>` : "";
  const xd = d => clamp(x(d), L, W - R), lastD = list[list.length - 1].date;
  const bands = S.periods.filter(p => periodEnd(p) >= list[0].date && p.start <= lastD)
    .map(p => { const a = xd(p.start < list[0].date ? list[0].date : p.start), b = xd(addDays(periodEnd(p) > lastD ? lastD : periodEnd(p), 1)); const bw = Math.max(3, b - a); return `<rect x="${a}" y="${T}" width="${bw}" height="${H - T - B}" fill="var(--per)" opacity=".1"/><rect x="${a}" y="${H - B - 3}" width="${bw}" height="3" rx="1.5" fill="var(--per)"/>`; }).join("");
  const pts = list.map(w => `<circle cx="${x(w.date)}" cy="${y(w.kg)}" r="2.8" fill="var(--card)" stroke="${w.jejum === false ? "var(--muted)" : "var(--wline)"}" stroke-width="1.6"${w.jejum === false ? ' stroke-dasharray="2 1.5"' : ""}><title>${fmtDay(w.date)}: ${fmt(w.kg, 2)} kg${w.jejum === false ? $t(" (sem jejum)") : ""}</title></circle>`).join("");
  const lp = smoothPath(avg.map(a => [x(a.date), y(a.kg)]));
  const area = `<defs><linearGradient id="wgrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--wline)" stop-opacity=".28"/><stop offset="1" stop-color="var(--wline)" stop-opacity="0"/></linearGradient></defs><path fill="url(#wgrad)" d="${lp}L${x(avg[avg.length - 1].date)},${H - B}L${x(avg[0].date)},${H - B}Z"/>`;
  const line = `<path fill="none" stroke="var(--wline)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" d="${lp}"/>`;
  return $t`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de peso">${grid}${area}${bands}${gl}${line}${pts}${xl}</svg><div class="note" style="margin:4px 0 0">Pontos = pesagens · linha = média de 7 dias${bands ? $t` · <span class="perleg"></span> menstruação` : ""}</div>`;
}
$("#wRange").onclick = e => { const r = e.target.closest("[data-r]"); if (r){ wRange = +r.dataset.r; renderWeight(); } };
$("#addWeightBtn").onclick = () => weightSheet();
$("#wlist").onclick = e => { const r = e.target.closest("[data-wd]"); if (r) weightSheet(r.dataset.wd); };
/** várias pesadas: a que mais se repete; empate → mediana (a balança muda ~0,3 kg conforme a posição) */
function pickReading(list){
  const c = {}; for (const v of list) c[v] = (c[v] || 0) + 1;
  const top = Math.max(...Object.values(c)), modes = Object.keys(c).filter(k => c[k] === top).map(Number);
  if (modes.length === 1 && top > 1) return modes[0];
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const r2 = v => Math.round(v * 100) / 100;
function weightSheet(date){
  const existing = date ? S.weights.find(w => w.date === date) : null;
  const last = weightsSorted().pop();
  let fasting = existing ? existing.jejum !== false : new Date().getHours() < 12;
  openSheet($t`<h2>${existing ? $t("Editar peso") : $t("Registrar peso")}</h2><div class="sub">De manhã, em jejum, depois do banheiro e antes do banho, sempre no mesmo lugar do chão.</div>
    <div class="grams"><button class="round" id="wM" aria-label="Menos 0,05">${icon("minus")}</button><input type="text" inputmode="decimal" id="wIn" value="${existing ? inVal(existing.kg) : last ? inVal(last.kg) : ""}" placeholder="0,00"><span class="u">kg</span><button class="round" id="wP" aria-label="Mais 0,05">${icon("plus")}</button></div>
    <div class="quick" id="wFast"><button data-f="1" class="${fasting ? "on" : ""}">Em jejum</button><button data-f="0" class="${fasting ? "" : "on"}">Não foi em jejum</button></div>
    <label class="f">Pesou mais de uma vez? (opcional)</label><input type="text" inputmode="decimal" id="wReads" value="${esc((existing?.leituras || []).map(inVal).join("  "))}" placeholder="ex.: 99,5  99,85  99,85">
    <div class="note" style="text-align:left;margin:4px 2px 0" id="wReadsNote">Guarda a que mais se repete (ou a do meio).</div>
    <label class="f">Nota (opcional)</label><input type="text" id="wNote" maxlength="120" value="${esc(existing?.nota || "")}" placeholder="ex.: depois do banho, cabelo molhado">
    <label class="f">Data</label><input type="date" id="wDate" value="${date || today()}" max="${today()}">
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="wSave">Salvar</button></div>
    ${existing ? $t`<div class="row"><button class="btn sec warn-t" id="wDel">${icon("trash")} Apagar registro</button></div>` : ""}`);
  setTimeout(() => { const i = $("#wIn"); i?.focus(); i?.select(); }, 60);
  const nudge = d => { const v = num($("#wIn").value) || 0; $("#wIn").value = inVal(r2(v + d)); };
  $("#wM").onclick = () => nudge(-0.05); $("#wP").onclick = () => nudge(0.05);
  $("#wFast").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; fasting = b.dataset.f === "1"; $("#wFast").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  const reads = () => String($("#wReads").value).trim().split(/\s+|;|\/|\s*,\s+/).map(num).filter(v => v > 20 && v < 400);
  $("#wReads").oninput = () => { const r = reads(); if (r.length > 1){ const k = pickReading(r); $("#wIn").value = inVal(r2(k)); $("#wReadsNote").textContent = $t`${r.length} pesadas → fica ${fmt(k, 2)} kg`; } };
  $("#wSave").onclick = () => {
    const kg = num($("#wIn").value), d = $("#wDate").value || today();
    if (!kg || kg < 20 || kg > 400){ $("#wIn").focus(); return; }
    const w = {date: d, kg: r2(kg)}, r = reads(), note = $("#wNote").value.trim();
    if (!fasting) w.jejum = false;
    if (r.length > 1) w.leituras = r.map(r2);
    if (note) w.nota = note.slice(0, 120);
    S.weights = S.weights.filter(x => x.date !== d && (!existing || x.date !== existing.date));
    S.weights.push(w);
    save(); buzz(); closeSheet(); renderAll(); toast($t("Peso salvo"));
  };
  if (existing) $("#wDel").onclick = () => {
    const old = existing;
    S.weights = S.weights.filter(w => w.date !== date); save(); closeSheet(); renderAll();
    toast($t("Registro apagado"), {label: $t("Desfazer"), fn: () => { S.weights.push(old); save(); renderAll(); }});
  };
}
