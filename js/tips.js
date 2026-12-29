"use strict";
/* =========================================================
   DICAS E PENDÊNCIAS DO DIÁRIO
   - Pendências: planejados de dias anteriores que não foram confirmados e um
     dia que fechou muito abaixo do piso (faltou registrar algo?).
   - Proteína: quando falta muita, sugere coisas que você já come e que cabem
     nas calorias que sobram (um toque planeja).
   - Dicas: uma biblioteca de dicas que aparecem conforme o dia (ciclo, sono,
     fome, treino, água, comida…) + as dicas que o Claude grava em S.tips
     ({id, date, ate?, title, text, cat, by: "claude"}).
   - Como está hoje: fome e energia de 1 a 5 em S.days[data] (o Claude também grava).
   ========================================================= */
const TIP_CATS = {dieta: [$t("Comida"), "--move", "bowl"], treino: [$t("Treino"), "--musc", "dumbbell"], saude: [$t("Saúde"), "--good", "bolt"],
  ciclo: [$t("Ciclo"), "--per", "drop"], sono: [$t("Sono"), "--sleep", "moon"], agua: [$t("Água"), "--water", "drop"], humor: [$t("Como você está"), "--pink", "note"]};
const TIPS_HIDE_KEY = "meudia:tipsHide";
const minKcal = () => num(S.profile.minKcal) || 0;
function tipsHidden(){ try { return JSON.parse(localStorage.getItem(TIPS_HIDE_KEY)) || {}; } catch { return {}; } }
function hideTip(id, date){
  const h = tipsHidden(), old = addDays(today(), -14);
  for (const k in h) if (h[k] < old) delete h[k];
  h[id + "@" + date] = date;
  try { localStorage.setItem(TIPS_HIDE_KEY, JSON.stringify(h)); } catch {}
}
const dayInfo = d => S.days?.[d] || {};
function setDayInfo(d, patch){
  const x = {...dayInfo(d), ...patch};
  for (const k of Object.keys(x)) if (x[k] == null || x[k] === false || x[k] === "") delete x[k];
  if (Object.keys(x).length) S.days[d] = x; else delete S.days[d];
  save();
}
/** fase do ciclo pra dicas: usa a do app e, enquanto não dá pra prever (menos de 3 ciclos), uma estimativa pelo dia do ciclo */
function cyclePhase(c){
  if (!c || c.day > 60) return null;
  if (c.bleeding) return "menstruação";
  if (c.phase) return c.preMenstrual ? "pré-menstrual" : c.phase;
  return c.day <= 13 ? "folicular" : c.day <= 16 ? "ovulação" : c.day >= 21 ? "pré-menstrual" : "lútea";
}

/* ---------- o que se sabe sobre o dia (pras dicas) ---------- */
function tipCtx(date){
  const t = today(), y = addDays(date, -1), now = new Date(), hour = date === t ? now.getHours() + now.getMinutes() / 60 : 24;
  const all = dayEntries(date), eaten = all.filter(e => !e.planned), plan = date < t ? [] : all.filter(e => e.planned && !e.vague);
  const tot = totals(eaten), withPlan = totals([...eaten, ...plan]), G = goalsFor(date), yG = goalsFor(y).kcal || 2000;
  const yEaten = dayEntries(y).filter(e => !e.planned), yTot = totals(yEaten);
  const cyc = cycleInfo(date), phase = cyclePhase(cyc);
  const h = typeof healthDay === "function" ? healthDay(date) : null, hy = typeof healthDay === "function" ? healthDay(y) : null;
  const nights = [0, 1, 2, 3].map(i => typeof healthDay === "function" ? healthDay(addDays(date, -i))?.sono : null).filter(Boolean);
  const ws = weightsSorted(), lastW = ws.at(-1);
  const avg7 = d => { const l = ws.filter(w => daysBetween(w.date, d) >= 0 && daysBetween(w.date, d) < 7); return l.length ? l.reduce((s, w) => s + w.kg, 0) / l.length : null; };
  const trainStreak = (() => { let n = 0, d = S.train[date] ? date : y; while (S.train[d]){ n++; d = addDays(d, -1); } return n; })();
  const prot7 = (() => { const ds = []; for (let i = 1; i <= 7; i++){ const l = dayEntries(addDays(date, -i)).filter(e => !e.planned); if (l.length) ds.push(totals(l).prot); } return ds.length >= 3 ? ds.reduce((a, b) => a + b, 0) / ds.length : null; })();
  return {date, isToday: date === t, hour, weekday: parseYmd(date).getDay(), eaten, tot, withPlan, G, yG, yEaten, yTot,
    cyc, phase, cycDay: cyc && cyc.day <= 60 ? cyc.day : null,
    fome: dayInfo(date).fome || null, energia: dayInfo(date).energia || null, fomeY: dayInfo(y).fome || null,
    sleep: h?.sono || null, steps: h?.passos ?? null, stepsY: hy?.passos ?? null, nights,
    water: S.water[date] || 0, waterGoal: S.settings.waterGoal || 2000,
    trained: !!S.train[date], trainStreak, workoutToday: workoutsSorted().some(w => w.date === date && wHasData(w)),
    lastW, avgNow: lastW ? avg7(lastW.date) : null, avgWeekAgo: lastW ? avg7(addDays(lastW.date, -7)) : null,
    streak: streaks(loggedDates()).cur, prot7, floor: minKcal()};
}
const lateNight = s => { const [hh, mm] = String(s?.deitou || "").split(":").map(Number); return Number.isFinite(hh) && (hh >= 1 && hh < 12 || (hh === 0 && mm >= 30)); };

/* ---------- biblioteca ----------
   when(ctx) → pontuação (0 = não se aplica); text(ctx) → texto. As 3 de maior pontuação aparecem. */
const TIPS = [
  // ciclo
  {id: "ciclo-fome", cat: "ciclo", when: c => c.phase === "pré-menstrual" || c.phase === "lútea" ? 30 + (c.fome >= 4 || c.fomeY >= 4 ? 45 : 0) : 0,
    title: c => $t`Dia ${c.cycDay} do ciclo: mais fome é esperado`,
    text: c => $t`Na fase lútea (os ~10 dias antes da menstruação) a progesterona sobe, o corpo gasta um pouco mais (~100–300 kcal) e a fome e a vontade de doce aumentam. Não é falta de disciplina. Prefira volume e proteína: legumes, frango, skyr ou cottage, refrigerante zero. Se passar um pouco da meta nesses dias, não faz diferença no mês.`},
  {id: "ciclo-peso", cat: "ciclo", when: c => (c.phase === "pré-menstrual" || (c.phase === "menstruação" && c.cycDay <= 4)) && c.lastW && c.avgNow && c.lastW.kg > c.avgNow + 0.3 ? 60 : 0,
    title: () => $t("A balança subiu? É água"),
    text: c => $t`Pesagem de ${fmt(c.lastW.kg, 2)} kg, acima da sua média de 7 dias (${fmt(c.avgNow, 1)} kg). Nos dias antes e nos primeiros dias da menstruação o corpo segura sódio e água e o peso sobe 0,5–2 kg. Não corte calorias por isso: compare com o mesmo dia do ciclo anterior e olhe a média.`},
  {id: "ciclo-menstruada", cat: "ciclo", when: c => c.phase === "menstruação" && c.cycDay <= 3 ? 55 : 0,
    title: c => $t`Dia ${c.cycDay} da menstruação`,
    text: () => $t("Energia e força podem estar mais baixas hoje. Tudo bem treinar mais leve (mesma carga, menos séries) ou trocar por algo leve. Pra repor ferro: carne vermelha, feijão, grão ou folhas escuras, junto com uma fruta com vitamina C (kiwi, morango, laranja).")},
  {id: "ciclo-folicular", cat: "ciclo", when: c => c.phase === "folicular" && c.cycDay >= 6 ? 25 + (c.trained ? 0 : 10) : 0,
    title: () => $t("Fase folicular: boa fase pra força"),
    text: () => $t("Depois da menstruação o estrogênio sobe e muita gente se sente com mais energia e força. Bom momento pra tentar a carga nova que o app sugere quando você bate o topo da faixa de repetições.")},
  {id: "ciclo-longo", cat: "ciclo", when: c => c.cyc && !c.cyc.bleeding && c.cyc.day > 35 && c.cyc.day <= 120 ? 35 : 0,
    title: c => $t`Ciclo no dia ${c.cyc.day}`,
    text: () => S.profile.sop ? $t("Na SOP, ciclos de mais de 35 dias são comuns e não são motivo de susto. Vale registrar quando vier e comentar com o médico se acontecer com frequência. Perder 5–10% do peso costuma deixar o ciclo mais regular.") : $t("Um ciclo mais longo de vez em quando é comum: estresse, viagem e comer bem menos podem atrasar. Registre quando vier e, se acontecer com frequência ou houver chance de gravidez, fale com seu médico.")},
  // sono
  {id: "sono-curto", cat: "sono", when: c => c.sleep && c.sleep.total < 360 ? 70 : 0,
    title: c => $t`Dormiu ${fmtSleep(c.sleep.total)}: a fome tende a subir`,
    text: () => $t("Com menos de 6 h de sono, a grelina (fome) sobe e a leptina (saciedade) cai, e a vontade de doce aumenta no dia seguinte. Deixe proteína e lanches prontos e não se cobre demais hoje. No treino, mantenha a carga e corte uma série se sentir cansaço.")},
  {id: "sono-tarde", cat: "sono", when: c => c.nights.length >= 3 && c.nights.filter(lateNight).length >= 3 ? 30 : 0,
    title: c => $t`Indo dormir tarde (${c.nights[0]?.deitou || $t("depois da 1h")})`,
    text: () => $t("Nas últimas noites você deitou depois de 1h. Horário regular de dormir ajuda a fome, o humor e a recuperação do treino. Uma meta fácil: adiantar 15 minutos por semana e deixar o celular longe na última meia hora.")},
  {id: "sono-bom", cat: "sono", when: c => c.sleep && c.sleep.total >= 450 && !c.trained ? 20 : 0,
    title: c => $t`Noite boa: ${fmtSleep(c.sleep.total)}`,
    text: () => $t("Sono em dia ajuda a força e a controlar a fome. Bom dia pra treino pesado.")},
  // fome e energia
  {id: "fome-volume", cat: "humor", when: c => c.fome >= 4 ? 65 : c.fomeY >= 4 && c.isToday && c.hour < 14 ? 30 : 0,
    title: () => $t("Fome alta: volume primeiro"),
    text: c => $t`Comece as refeições pelos legumes (200 g de legumes cozidos ≈ 100 kcal) e pela proteína, e deixe o carboidrato por último. Entre refeições: refrigerante zero, água com gás, chá, ou um iogurte proteico.${c.phase === "pré-menstrual" || c.phase === "lútea" ? $t(" Na sua fase do ciclo isso é esperado.") : ""}`},
  {id: "energia-baixa", cat: "humor", when: c => c.energia && c.energia <= 2 ? 60 : 0,
    title: () => $t("Energia baixa hoje"),
    text: c => $t`Dá pra treinar mais leve: a mesma carga com uma série a menos, ou trocar por uma caminhada. Confira se comeu o suficiente ontem (${fmt(c.yTot.kcal, 0)} kcal) e se dormiu bem. Se a energia ficar baixa por vários dias, vale uma semana em manutenção.`},
  // comida
  {id: "piso", cat: "dieta", when: c => c.isToday && c.hour >= 19 && c.floor && c.eaten.length && c.withPlan.kcal < c.floor - 150 ? 80 : 0,
    title: c => $t`Faltam ${fmt(c.floor - c.withPlan.kcal, 0)} kcal pro seu piso`,
    text: c => $t`Hoje está em ${fmt(c.withPlan.kcal, 0)} kcal (contando o planejado). Comer abaixo de ${fmt(c.floor, 0)} kcal deixa a fome maior amanhã e atrapalha o músculo. Um shake proteico ou um jantar com arroz e proteína resolve.`},
  {id: "ontem-acima", cat: "dieta", when: c => c.isToday && c.hour < 16 && c.yEaten.length && c.yTot.kcal > c.yG + 250 ? 50 : 0,
    title: c => $t`Ontem passou ${fmt(c.yTot.kcal - c.yG, 0)} kcal`,
    text: c => $t`Isso dá no máximo ~${fmt((c.yTot.kcal - c.yG) / KCAL_PER_KG * 1000, 0)} g de gordura. Não compense com jejum: volte pro normal hoje, com proteína alta. A balança pode subir 1–2 dias por causa do sal e do carboidrato.`},
  {id: "fibra", cat: "dieta", when: c => c.isToday && c.hour >= 17 && c.eaten.length >= 3 && c.tot.fibra < Math.min(15, (c.G.fibra || 25) * .6) ? 35 : 0,
    title: c => $t`Fibra: ${fmt(c.tot.fibra, 0)} de ${fmt(c.G.fibra || 25, 0)} g`,
    text: () => $t("Fibra ajuda a glicose e a saciedade. Fáceis de encaixar: legumes no jantar, frutas vermelhas, kiwi, aveia, leguminosas.")},
  {id: "acucar", cat: "dieta", when: c => c.tot.acuc > (c.G.acuc || 90) ? 40 : 0,
    title: c => $t`Açúcares acima do limite (${fmt(c.tot.acuc, 0)} g)`,
    text: () => $t("O doce pesa menos na glicose se vier junto ou logo depois de uma refeição com proteína e fibra, em vez de sozinho. Fruta com iogurte proteico é uma boa troca.")},
  {id: "sal", cat: "dieta", when: c => c.tot.sal > (c.G.sal || 6) * 1.2 ? 40 : 0,
    title: c => $t`Sal alto hoje (${fmt(c.tot.sal, 1)} g)`,
    text: () => $t("Espere a balança subir um pouco amanhã: é água, não gordura. Beber bastante água ajuda a eliminar.")},
  {id: "pre-treino", cat: "treino", when: c => c.isToday && !c.trained && c.hour >= 14 && c.hour < 19 && activeRoutine() ? 30 : 0,
    title: () => $t("Pré-treino leve"),
    text: () => $t("Uma fruta com um pouco de mel, ou 15–20 g de whey, 1–2 h antes. Refeição grande ou gordurosa antes do treino costuma pesar. Deixe a refeição maior pra depois.")},
  {id: "sexta-pizza", cat: "dieta", when: c => c.isToday && c.weekday === 5 && c.hour < 18 && S.profile.pizza ? 25 : 0,
    title: () => $t("Sexta: planeje a pizza antes"),
    text: () => $t("Se vai ter pizza, planeje no app agora (Planejar no jantar). Aí você vê quanto sobra e monta o resto do dia mais leve e com proteína, sem culpa.")},
  {id: "jantar", cat: "dieta", when: c => c.isToday && c.hour >= 21.5 && c.eaten.length && !c.eaten.some(e => (e.meal ?? 4) === 3) ? 30 : 0,
    title: () => $t("Ainda sem jantar"),
    text: () => $t("Se já jantou, registre pra o dia ficar completo. Se não vai jantar, tudo bem: marque o dia como completo lá embaixo.")},
  {id: "prot-semana", cat: "dieta", when: c => c.prot7 != null && c.prot7 < (c.G.prot || 0) * 0.8 ? 30 : 0,
    title: c => $t`Proteína média: ${fmt(c.prot7, 0)} g/dia`,
    text: c => $t`A meta é ${fmt(c.G.prot, 0)} g. O jeito mais fácil: 30–40 g em cada refeição (ovos, iogurte ou whey de manhã; carne, frango, peixe ou leguminosas no almoço e no jantar). Proteína alta ajuda a manter e a ganhar músculo.`},
  // água
  {id: "agua", cat: "agua", when: c => c.isToday && c.hour >= 15 && c.water < c.waterGoal / 2 ? 35 : 0,
    title: c => $t`Água: ${fmt(c.water / 1000, 1)} de ${fmt(c.waterGoal / 1000, 1)} L`,
    text: () => $t("Uma garrafa de 750 ml agora e outra até o jantar já resolvem. Sede às vezes parece fome.")},
  // passos e treino
  {id: "passos-baixos", cat: "saude", when: c => c.stepsY != null && c.stepsY < 4000 && c.isToday && c.hour < 18 ? 30 : 0,
    title: c => $t`Ontem: ${fmtSteps(c.stepsY)} passos`,
    text: () => $t("Uma caminhada de 15 min depois do almoço ou do jantar soma ~1.500 passos e ajuda a glicose. Passos são a maior alavanca de gasto fora do treino.")},
  {id: "passos-bons", cat: "saude", when: c => c.stepsY != null && c.stepsY >= 10000 ? 25 : 0,
    title: c => $t`Ontem: ${fmtSteps(c.stepsY)} passos!`,
    text: () => $t("Ótimo dia de movimento. Não precisa comer a mais por isso: os passos já aparecem no seu gasto real.")},
  {id: "descanso", cat: "treino", when: c => c.trainStreak >= 5 ? 45 : 0,
    title: c => $t`${c.trainStreak} dias seguidos treinando`,
    text: () => $t("Comendo menos, a recuperação é menor. Um dia de descanso, ou um movimento leve, ajuda a força a continuar subindo. Sinais pra descansar: carga caindo, dor nas articulações, sono ruim.")},
  {id: "media-peso", cat: "saude", when: c => c.avgNow && c.avgWeekAgo ? 12 : 0,
    title: c => $t`Média de 7 dias: ${fmt(c.avgNow, 1)} kg`,
    text: c => { const d = c.avgNow - c.avgWeekAgo, pc = -d / c.avgWeekAgo * 100; if (Math.abs(d) < .05) return $t("Ficou igual em 7 dias. Olhe a média, não a pesagem do dia: ela já desconta a água."); return $t`${d <= 0 ? $t("Caiu") : $t("Subiu")} ${fmt(Math.abs(d), 1)} kg em 7 dias${d < 0 ? $t` (${fmt(pc, 1)}% do peso)` : ""}. ${pc > 1.1 ? $t("Está acima de 1% por semana: não precisa apertar, e se a fome estiver alta pode comer um pouco mais.") : $t("Olhe a média, não a pesagem do dia: ela já desconta a água.")}`; }},
  {id: "peso-sem-jejum", cat: "saude", when: c => c.lastW && c.lastW.date === c.date && c.lastW.jejum === false ? 40 : 0,
    title: () => $t("Pesagem de hoje sem jejum"),
    text: () => $t("Comida, bebida e água no corpo somam 0,5–1 kg. Ela fica marcada e pesa menos na média de 7 dias.")},
  {id: "sequencia", cat: "saude", when: c => { const m = MILESTONES.find(x => x > c.streak); return m && m - c.streak <= 2 ? 22 : 0; },
    title: c => $t`${c.streak} dias seguidos registrando`,
    text: c => { const m = MILESTONES.find(x => x > c.streak); return $t`Faltam ${m - c.streak} pra ${m} dias. Registrar tudo, até os dias fora do plano, é o que deixa o gasto real e as metas certos.`; }},
];
/** dicas do dia: as do Claude primeiro, depois as da biblioteca que se aplicam (máx. 3 no total) */
function dayTips(date){
  const hid = tipsHidden(), ctx = tipCtx(date);
  const mine = Object.values(S.tips || {}).filter(t => t.date <= date && (t.ate || t.date) >= date && !hid[t.id + "@" + date])
    .map(t => ({id: t.id, cat: TIP_CATS[t.cat] ? t.cat : "saude", title: t.title || "", text: t.text, claude: true, score: 100}));
  const lib = [];
  for (const t of TIPS){
    if (hid[t.id + "@" + date]) continue;
    let sc = 0; try { sc = t.when(ctx); } catch {}
    if (sc > 0) try { lib.push({id: t.id, cat: t.cat, title: t.title(ctx), text: t.text(ctx), score: sc}); } catch {}
  }
  lib.sort((a, b) => b.score - a.score);
  return [...mine, ...lib].slice(0, 3);
}

/* ---------- proteína: sugestões com o que você já come ---------- */
function proteinIdeas(left, kcalLeft){
  const since = addDays(today(), -30), uses = {};
  for (const e of S.entries) if (!e.planned && e.productId && e.date >= since && e.grams){
    const u = uses[e.productId] || (uses[e.productId] = {n: 0, grams: e.grams, at: 0});
    u.n++; if ((e.createdAt || 0) > u.at){ u.at = e.createdAt || 0; u.grams = e.grams; u.cooked = !!e.cooked; }
  }
  const out = [];
  for (const [id, u] of Object.entries(uses)){
    const p = getProduct(id); if (!p?.per100) continue;
    const raw = u.cooked ? u.grams / (productYield(p) || 1) : u.grams, n = scaleNuts(p.per100, raw);
    if (!(n.prot >= 10) || !(n.kcal > 0) || n.prot * 4 / n.kcal < 0.35) continue;
    if (kcalLeft != null && n.kcal > Math.max(120, kcalLeft + 40)) continue;
    out.push({id, p, grams: u.grams, cooked: u.cooked, prot: n.prot, kcal: n.kcal, score: n.prot * 4 / n.kcal + u.n * 0.02});
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

/* ---------- desenho ---------- */
function renderInsights(){
  const el = $("#insights"); if (!el) return;
  const d = curDate, t = today();
  const pend = $("#pending"); pend.innerHTML = "";
  if (d > t || diaryMode === "week"){ el.innerHTML = ""; return; }
  let h = "";
  // pendências (só em Hoje)
  if (d === t){
    const stale = S.entries.filter(e => e.planned && e.date < t && e.date >= addDays(t, -7)).sort((a, b) => b.date.localeCompare(a.date));
    const y = addDays(t, -1), yl = dayEntries(y).filter(e => !e.planned), yk = totals(yl).kcal, floor = minKcal() || 1200;
    const yLow = yl.length && yk < floor - 200 && !dayInfo(y).completo && !tipsHidden()["low@" + y];
    if (stale.length || yLow){
      pend.innerHTML = $t`<div class="card pend"><div class="ch">${icon("cal")} Ficou pendente</div>
        ${yLow ? $t`<div class="prow2"><span><b>Ontem fechou em ${fmt(yk, 0)} kcal</b><small>Faltou registrar alguma coisa? Dias incompletos atrapalham o gasto real.</small></span>
          <div class="pacts"><button class="btn sm sec" data-pd="open" data-day="${y}">Registrar</button><button class="btn sm sec" data-pd="ok" data-day="${y}">Foi isso</button></div></div>` : ""}
        ${stale.slice(0, 6).map(e => $t`<div class="prow2"><span><b>${esc(e.name.split(" · ")[0])}</b><small>planejado ${esc(relDay(e.date))} · ${MEALS[e.meal ?? 4].toLowerCase()}${e.vague ? "" : ` · ${fmt(e.n?.kcal, 0)} kcal`}</small></span>
          <div class="pacts"><button class="btn sm" data-pd="ate" data-eid="${esc(e.id)}">${icon("check")} Comi</button><button class="btn sm sec" data-pd="no" data-eid="${esc(e.id)}">Não comi</button></div></div>`).join("")}
        ${stale.length > 6 ? $t`<div class="note">e mais ${stale.length - 6}…</div>` : ""}</div>`;
    }
  }
  // proteína
  if (d === t){
    const all = dayEntries(t), eaten = all.filter(e => !e.planned), plan = all.filter(e => e.planned && !e.vague);
    const tot = totals([...eaten, ...plan]), G = goalsFor(t), left = (G.prot || 0) - tot.prot, kLeft = (G.kcal || 2000) - tot.kcal;
    const hr = new Date().getHours();
    if (G.prot && eaten.length && left >= 25 && hr >= 12){
      const ideas = proteinIdeas(left, kLeft);
      h += $t`<div class="card protc"><div class="protc-h">${macroTag("prot")}<span><b>Faltam ${fmt(left, 0)} g de proteína</b><small>${plan.length ? $t("já contando o planejado · ") : ""}sobram ${fmt(Math.max(0, kLeft), 0)} kcal</small></span></div>
        ${ideas.length ? `<div class="pideas">${ideas.map(x => `<button data-pd="plan" data-pid="${esc(x.id)}" data-g="${x.grams}" data-cooked="${x.cooked ? 1 : ""}"><b>${esc(x.p.name)}</b><small>${fmt(x.grams, 0)} ${esc(x.p.unit || "g")} · ${fmt(x.kcal, 0)} kcal</small><em>${macroTag("prot")}${fmt(x.prot, 0)} g ${icon("plus")}</em></button>`).join("")}</div>`
          : $t`<div class="note" style="text-align:left">Ideias: leite proteico, whey, frango, atum, ovos, skyr ou cottage.</div>`}</div>`;
    }
  }
  // dicas
  const tips = dayTips(d), di = dayInfo(d);
  const moodTxt = [di.fome ? $t`fome ${di.fome}/5` : "", di.energia ? $t`energia ${di.energia}/5` : ""].filter(Boolean).join(" · ");
  h += $t`<div class="sec-title"><span>Dicas ${d === t ? $t("de hoje") : $t("do dia")}</span><button class="linkish sm" data-pd="mood">${moodTxt ? esc(moodTxt) : $t("como você está?")}</button></div>`;
  h += tips.length ? `<div class="tips hscroll">${tips.map(x => { const [lab, col, ic] = TIP_CATS[x.cat] || TIP_CATS.saude;
      return `<button class="tipc" style="--tc:var(${col})" data-tip="${esc(x.id)}"><small>${icon(ic)}${esc(lab)}${x.claude ? `<span class="tag ai">Claude</span>` : ""}</small><b>${esc(x.title || lab)}</b><span>${esc(x.text)}</span></button>`; }).join("")}</div>`
    : $t`<div class="card tipnone">Nada especial hoje. Conte como está (fome, energia) que as dicas se ajustam.</div>`;
  el.innerHTML = h;
  el._tips = tips;
}
for (const id of ["#pending", "#insights"]) $(id)?.addEventListener("click", e => {
  const b = e.target.closest("[data-pd],[data-tip]"); if (!b) return;
  const el = $("#insights");
  if (b.dataset.tip){ const x = (el._tips || []).find(t => t.id === b.dataset.tip); if (x) tipSheet(x, curDate); return; }
  const a = b.dataset.pd;
  if (a === "ate") return confirmPlanned(b.dataset.eid);
  if (a === "no"){
    const x = S.entries.find(y => y.id === b.dataset.eid); if (!x) return;
    return removeEntries([x.id], $t`Tirado: ${x.name.split(" · ")[0]}`);
  }
  if (a === "open"){ setDate(b.dataset.day); window.scrollTo(0, 0); return; }
  if (a === "ok"){ setDayInfo(b.dataset.day, {completo: true}); renderDiary(); toast($t("Ontem marcado como completo")); return; }
  if (a === "mood") return moodSheet(curDate);
  if (a === "plan"){
    const id = b.dataset.pid, p = getProduct(id); if (!p) return;
    const e = makeEntry(id, p, +b.dataset.g, mealByHour(), today(), {cooked: !!b.dataset.cooked, planned: true});
    addEntries([e], $t`Planejado: ${p.name} · toque em Comi quando comer`);
  }
});
function tipSheet(x, date){
  const [lab, col, ic] = TIP_CATS[x.cat] || TIP_CATS.saude;
  openSheet($t`<div class="tipsheet" style="--tc:var(${col})"><small>${icon(ic)} ${esc(lab)}${x.claude ? $t(" · do Claude") : ""}</small><h2>${esc(x.title || lab)}</h2><p>${esc(x.text)}</p>
    <div class="row"><button class="btn sec" id="tipHide">Esconder hoje</button><button class="btn" data-close>Ok</button></div></div>`);
  $("#tipHide").onclick = () => { hideTip(x.id, date); closeSheet(); renderDiary(); };
}
/** fome e energia de 1 a 5 (o Claude também usa pra ajustar as dicas) */
function moodSheet(date){
  const di = dayInfo(date);
  const scale = (k, labels) => `<div class="mood" data-k="${k}">${[1, 2, 3, 4, 5].map(v => `<button data-v="${v}" class="${di[k] === v ? "on" : ""}" aria-pressed="${di[k] === v}"><b>${v}</b><small>${labels[v - 1]}</small></button>`).join("")}</div>`;
  openSheet($t`<h2>Como você está ${date === today() ? $t("hoje") : relDay(date)}?</h2><div class="sub">As dicas se ajustam.</div>
    <label class="f">Fome</label>${scale("fome", [$t("pouca"), "", $t("normal"), "", $t("muita")])}
    <label class="f">Energia</label>${scale("energia", [$t("baixa"), "", $t("normal"), "", $t("alta")])}
    <label class="f">Nota do dia (opcional)</label><input type="text" id="dayNote" maxlength="200" value="${esc(di.nota || "")}" placeholder="ex.: aniversário, rodízio">
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="moodSave">Salvar</button></div>`);
  const sel = {fome: di.fome || null, energia: di.energia || null};
  $("#sheet").onclick = e => {
    const b = e.target.closest("[data-v]"); if (!b) return;
    const k = b.closest("[data-k]").dataset.k, v = +b.dataset.v;
    sel[k] = sel[k] === v ? null : v;
    b.parentElement.querySelectorAll("button").forEach(x => { const on = +x.dataset.v === sel[k]; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    buzz(6);
  };
  $("#moodSave").onclick = () => { setDayInfo(date, {...sel, nota: $("#dayNote").value.trim()}); closeSheet(); renderDiary(); toast($t("Anotado")); };
}
