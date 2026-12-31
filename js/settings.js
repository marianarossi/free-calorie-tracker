"use strict";
/* =========================================================
   AJUSTES: metas, calculadora, aparência, backup
   ========================================================= */
const ACTIVITY = [
  [1.2,   $t("Sedentário"),    $t("pouco ou nenhum exercício")],
  [1.375, $t("Leve"),          $t("exercício 1–3× por semana")],
  [1.55,  $t("Moderado"),      $t("exercício 3–5× por semana")],
  [1.725, $t("Intenso"),       $t("exercício 6–7× por semana")],
  [1.9,   $t("Muito intenso"), $t("trabalho físico + treino")],
];
const OBJECTIVES = [[-0.75, $t("Perder 0,75 kg/sem")], [-0.5, $t("Perder 0,5 kg/sem")], [-0.25, $t("Perder 0,25 kg/sem")], [0, $t("Manter o peso")], [0.25, $t("Ganhar 0,25 kg/sem")]];

function lastWeightKg(){ return weightsSorted().pop()?.kg ?? null; }
function bmr(p, kg){
  const age = new Date().getFullYear() - (num(p.birthYear) || 0);
  if (!kg || !num(p.heightCm) || !p.sex || !num(p.birthYear) || age < 14 || age > 100) return null;
  return 10 * kg + 6.25 * num(p.heightCm) - 5 * age + (p.sex === "m" ? 5 : -161);
}
function formulaTDEE(p = S.profile, kg = lastWeightKg()){
  const b = bmr(p, kg); if (!b) return null;
  return b * (ACTIVITY[p.activity ?? 1]?.[0] || 1.375);
}
function calcGoals(p, kg){
  const tdee = formulaTDEE(p, kg); if (!tdee) return null;
  const want = num(p.rateKg) || 0, guard = want < 0 ? cutGuard(p, kg) : "", rate = guard ? 0 : want, floor = Math.max(p.sex === "m" ? 1500 : 1200, num(p.minKcal) || 0);
  let kcal = tdee + rate * KCAL_PER_KG / 7, floored = false;
  if (kcal < floor){ kcal = floor; floored = true; }
  kcal = Math.round(kcal / 10) * 10;
  const prot = Math.round(kg * (rate === 0 ? 1.2 : 1.6));
  const gord = Math.round(kcal * 0.30 / 9);
  const carb = Math.max(0, Math.round((kcal - prot * 4 - gord * 9) / 4));
  return {tdee, bmr: bmr(p, kg), floored, guard, rate, goals: {kcal, prot, carb, gord, fibra: Math.round(kcal / 1000 * 14),
    acuc: Math.round(90 * kcal / 2000), sat: Math.round(20 * kcal / 2000), sal: 6}};
}

/* ---------- tema e cor ---------- */
const PALETTES = [["grafite", $t("Grafite")], ["noite", $t("Azul-noite")], ["floresta", $t("Floresta")], ["ameixa", $t("Ameixa")]];
const DESIGN_KEY = "meudia:design"; // já passou pro design novo neste aparelho?
if (localStorage.getItem(DESIGN_KEY) !== "2"){ // só na primeira vez: abre em grafite escuro
  S.settings.theme = "dark"; S.settings.palette = "grafite";
  try { writeLocal(); localStorage.setItem(DESIGN_KEY, "2"); } catch {}
}
function applyTheme(){
  const {theme, palette} = S.settings, el = document.documentElement;
  el.dataset.theme = theme === "light" || theme === "dark" ? theme : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  el.dataset.palette = PALETTES.some(p => p[0] === palette) ? palette : "grafite";
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(el).getPropertyValue("--bg").trim() || "#232326";
}
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);

/* ---------- folha de ajustes: um menu curto; cada assunto abre a sua página ---------- */
const segHTML = (id, attr, list, on) => `<div class="seg" id="${id}">${list.map(([k, l]) => `<button data-${attr}="${k}" class="${k === on ? "on" : ""}">${l}</button>`).join("")}</div>`;
function segPick(id, attr, fn){
  $("#" + id).onclick = e => {
    const b = e.target.closest(`[data-${attr}]`); if (!b) return;
    $("#" + id).querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); fn(b.dataset[attr]);
  };
}
const setHead = t => `<div class="sethead"><button class="round sm ghost" id="setBack" aria-label="${$t("Voltar")}">${icon("left")}</button><h2>${t}</h2></div>`;
function profileLine(){
  const P = S.profile, sex = P.sex === "f" ? $t("Mulher") : P.sex === "m" ? $t("Homem") : "";
  return [sex, P.heightCm ? `${fmt(P.heightCm, 0)} cm` : "", P.goalKg ? $t`meta ${fmt(P.goalKg, 1)} kg` : ""].filter(Boolean).join(" · ") || $t("altura, objetivo e saúde");
}
function settingsSheet(page){
  sheetBack = null;
  if (SET_PAGES[page]) return SET_PAGES[page]();
  const G = S.goals, st = S.settings, P = S.profile, ini = String(P.name || "").trim().charAt(0).toUpperCase();
  const last = st.lastExport ? Math.floor((Date.now() - st.lastExport) / 864e5) : null;
  const row = (k, ic, t, s) => `<button data-set="${k}">${icon(ic)}<span><b>${t}</b><small>${s}</small></span>${icon("right")}</button>`;
  openSheet(`<h2>${$t("Ajustes")}</h2>
    <button class="promo pfcard" data-set="perfil"><i class="ava">${ini ? esc(ini) : icon("user")}</i><span><b>${P.name ? esc(P.name) : $t("Meu perfil")}</b><small>${esc(profileLine())}</small></span>${icon("right")}</button>
    <div class="setlist">${row("metas", "target", $t("Metas"), `${fmt(G.kcal, 0)} kcal · P ${fmt(G.prot, 0)} · C ${fmt(G.carb, 0)} · G ${fmt(G.gord, 0)}`)}${row("agua", "drop", $t("Água e refeições"), $t`${fmt(st.waterGoal, 0)} ml por dia e horários`)}${row("supl", "pill", $t("Suplementos"), esc(supps().map(s => s.name).join(", ")) || $t("creatina, vitaminas, ômega 3…"))}${row("comida", "box", $t("Meus alimentos"), $t("produtos, receitas e potes"))}</div>
    <div class="setlist">${row("visual", "sun", $t("Aparência e idioma"), `${PALETTES.find(p => p[0] === st.palette)?.[1] || PALETTES[0][1]} · ${({pt: "Português", en: "English", mix: $t("Personalizado")})[LANG_MODE]}`)}${row("sync", "refresh", $t("Sincronização"), syncReady() ? $t("ligada") : $t("desligada"))}${row("backup", "download", "Backup", last == null ? $t("nenhum ainda") : last === 0 ? $t("feito hoje") : $t`há ${last} ${last === 1 ? $t("dia") : $t("dias")}`)}</div>
    <div class="row"><button class="btn sec" data-close>${$t("Fechar")}</button></div>`);
  $("#sheet").onclick = e => { const b = e.target.closest("[data-set]"); if (b) settingsSheet(b.dataset.set); };
}
const formState = () => JSON.stringify([...$("#sheet").querySelectorAll("input, select, #pfSex button")].map(x => x.type === "checkbox" ? x.checked : x.tagName === "BUTTON" ? x.classList.contains("on") : x.value));
let formStart = "", formWarned = false;
/** sai da página; com mudança não salva, avisa no primeiro toque e sai no segundo */
function setLeave(fn){
  if ($("#setSave") && formState() !== formStart && !formWarned){ formWarned = true; return toast($t("Você não salvou. Toque de novo pra sair sem salvar.")); }
  fn();
}
const setOpen = html => { openSheet(html); formStart = formState(); formWarned = false; $("#sheet").oninput = () => { formWarned = false; }; $("#setBack").onclick = () => setLeave(() => settingsSheet()); };
/** valor fora do combinado: mostra o campo e explica, sem salvar nada */
function badField(id, msg){ const el = $(id), d = el.closest("details"); if (d) d.open = true; el.focus(); toast(msg); return true; }
/** grava, sai do formulário e confirma; só depois redesenha o que está atrás */
function setSaved(page, msg, action){
  document.activeElement?.blur?.(); // fecha o teclado do celular, que cobria o aviso
  save(); settingsSheet(page); toast(msg, action); buzz(); renderAll();
}
const setDone = msg => setSaved(undefined, msg || $t("Ajustes salvos"));
const SET_PAGES = {
  sync: () => { sheetBack = ""; syncSheet(); },
  supl: () => suppsPage(),
  /* o que é da pessoa, e não do aplicativo */
  perfil(){
    const P = S.profile; let sex = P.sex;
    const acts = `<option value=""${P.activity == null ? " selected" : ""}>—</option>` + ACTIVITY.map((a, i) => `<option value="${i}"${P.activity != null && i === +P.activity ? " selected" : ""}>${a[1]} — ${a[2]}</option>`).join("");
    const objs = (P.rateKg == null || !OBJECTIVES.some(o => o[0] === +P.rateKg) ? `<option value="" selected>${P.rateKg == null ? "—" : fmt(P.rateKg, 2) + " kg"}</option>` : "") + OBJECTIVES.map(([v, l]) => `<option value="${v}"${P.rateKg != null && v === +P.rateKg ? " selected" : ""}>${l}</option>`).join("");
    setOpen(setHead($t("Meu perfil")) + $t`<label class="f">Nome</label><input type="text" id="pfName" maxlength="40" autocomplete="off" value="${esc(P.name || "")}" placeholder="opcional">
      <label class="f">Sexo</label>${segHTML("pfSex", "s", [["f", $t("Mulher")], ["m", $t("Homem")]], sex)}
      <div class="grid2"><div><label class="f">Ano de nasc.</label><input type="number" inputmode="numeric" id="pfYear" value="${P.birthYear ?? ""}" placeholder="ex: 1994"></div>
      <div><label class="f">Altura (cm)</label><input type="number" inputmode="decimal" id="hCm" value="${P.heightCm ?? ""}" placeholder="opcional"></div></div>
      <div class="sec-title">Objetivo</div>
      <label class="f">Ritmo</label><select id="pfRate">${objs}</select>
      <label class="f">Peso meta (kg)</label><input type="text" inputmode="decimal" id="gKg" value="${P.goalKg ? inVal(P.goalKg) : ""}" placeholder="opcional">
      <label class="f">Atividade</label><select id="pfAct">${acts}</select>
      <div id="pfHealth"><div class="sec-title">Saúde</div>
      <label class="sopck"><input type="checkbox" id="gCyc"${P.cycle !== false ? " checked" : ""}> Acompanhar o ciclo menstrual <small>aparece no calendário, no gráfico do peso e nas dicas</small></label>
      <label class="sopck"><input type="checkbox" id="gSop"${P.sop ? " checked" : ""}> Tenho SOP <small>as dicas e os avisos do ciclo levam isso em conta</small></label></div>
      <div class="row"><button class="btn" id="setSave">Salvar</button></div>`);
    const health = () => $("#pfHealth").classList.toggle("hidden", !canCycle(sex)); health();
    segPick("pfSex", "s", v => { sex = v; health(); });
    $("#setSave").onclick = () => {
      const y = num($("#pfYear").value), h = num($("#hCm").value), g = num($("#gKg").value), rate = $("#pfRate").value, act = $("#pfAct").value;
      if ($("#pfYear").value !== "" && !(y >= 1900 && y <= new Date().getFullYear() - 10)){ $("#pfYear").focus(); return toast($t("Confira o ano")); }
      if ($("#hCm").value !== "" && !(h >= 100 && h <= 250)){ $("#hCm").focus(); return toast($t("Confira a altura")); }
      if ($("#gKg").value.trim() && !(g >= 30 && g <= 300)){ $("#gKg").focus(); return toast($t("Confira o peso")); }
      if (g && h && g !== P.goalKg && g / (h / 100) ** 2 < 18.5){ $("#gKg").focus(); return toast($t("Esse peso fica abaixo do saudável pra sua altura")); }
      const sig = () => JSON.stringify([S.profile.sex, S.profile.birthYear, S.profile.heightCm, S.profile.activity, S.profile.rateKg].map(v => v ?? null)), before = sig(), p = S.profile, name = $("#pfName").value.trim();
      if (name) p.name = name; else delete p.name;
      if (sex) p.sex = sex;
      p.birthYear = y; p.heightCm = h; p.goalKg = g;
      if (rate !== "") p.rateKg = +rate; if (act !== "") p.activity = +act;
      if (canCycle(sex)){
        if ($("#gCyc").checked) delete p.cycle; else p.cycle = false;
        if ($("#gSop").checked) p.sop = true; else delete p.sop;
      }
      const changed = before !== sig(); setDone($t("Perfil salvo"));
      if (changed) toast($t("Perfil salvo. A meta de calorias não mudou."), {label: $t("Recalcular"), fn: () => goalCalcSheet()});
      warnConflict();
    };
  },
  metas(){
    const G = S.goals, P = S.profile, MAIN = ["kcal", "prot", "carb", "gord"];
    const inp = n => `<div><label class="f">${MACROS.some(m => m[0] === n.k) ? macroTag(n.k) : ""}${esc(n.n)} (${n.u})</label><input type="number" inputmode="decimal" id="g_${n.k}" value="${G[n.k]}"></div>`;
    setOpen(setHead($t("Metas")) + $t`<button class="promo" id="calcBtn">${icon("calc")}<span><b>Calcular minhas metas</b><small>idade, altura, atividade e objetivo → calorias e macros sob medida</small></span>${icon("right")}</button>
      <div class="sec-title">Metas diárias</div>
      <div class="grid2">${NUTS.filter(n => MAIN.includes(n.k)).map(inp).join("")}</div>
      <details class="ntd"><summary>Fibras, açúcares, sal e piso de calorias</summary><div class="grid2">${NUTS.filter(n => !MAIN.includes(n.k)).map(inp).join("")}
        <div><label class="f">Piso de calorias (kcal)</label><input type="number" inputmode="numeric" id="g_min" value="${P.minKcal ?? ""}" placeholder="ex.: 1400"></div></div>
        <div class="note" style="text-align:left;margin:6px 2px 0">O piso é o mínimo combinado: o app não sugere metas abaixo dele e avisa quando o dia fica muito abaixo.</div>
        <button class="linkish" id="gReset">Voltar aos valores de referência da UE</button></details>
      <div class="row"><button class="btn" id="setSave">Salvar</button></div>
      <div class="sec-title">Ajuste das metas</div>${segHTML("adjSeg", "adj", ADJUST, adjustMode())}
      <div class="note" style="text-align:left;margin:6px 2px 0">Toda semana: o app compara o que você comeu com o peso e sugere uma meta nova. Você sempre escolhe se aceita.</div>
      <button class="promo alt" id="openCycle">${icon("cal")}<span><b>Ciclo de calorias</b><small>${kcalCycle(addDays(weekStart(today()), 6)) ? $t("ligado: alguns dias mais altos, outros mais baixos") : $t("dias mais altos e mais baixos, com o mesmo total na semana")}</small></span>${icon("right")}</button>`);
    $("#calcBtn").onclick = () => setLeave(goalCalcSheet); $("#openCycle").onclick = () => setLeave(() => { sheetBack = "metas"; kcalCycleSheet(); });
    $("#gReset").onclick = () => { for (const n of NUTS) $("#g_" + n.k).value = DEFAULT_GOALS[n.k]; };
    segPick("adjSeg", "adj", v => { setAdjust(v); save(); renderAll(); });
    $("#setSave").onclick = () => {
      const vals = {}, mk = num($("#g_min").value);
      for (const n of NUTS){ const v = vals[n.k] = num($("#g_" + n.k).value);
        if (n.k === "kcal" ? !(v >= 800 && v <= 8000) : !(v > 0 && v <= 1500)) return badField("#g_" + n.k, n.k === "kcal" ? $t("A energia precisa ficar entre 800 e 8000 kcal") : $t`Confira o valor de ${n.n}`); }
      if ($("#g_min").value !== "" && !(mk >= 800 && mk <= 4000)) return badField("#g_min", $t("O piso precisa ficar entre 800 e 4000 kcal"));
      if (mk > vals.kcal) return badField("#g_min", $t("O piso está acima da meta de energia"));
      Object.assign(S.goals, vals);
      if (mk) S.profile.minKcal = Math.round(mk); else delete S.profile.minKcal;
      setDone();
    };
  },
  agua(){
    const st = S.settings;
    setOpen(setHead($t("Água e refeições")) + $t`<div class="grid2"><div><label class="f">Água por dia (ml)</label><input type="number" inputmode="numeric" id="g_water" value="${st.waterGoal}"></div>
      <div><label class="f">Tamanho do copo (ml)</label><input type="number" inputmode="numeric" id="g_step" value="${st.waterStep}"></div>
      <div><label class="f">Garrafas (ml)</label><input type="text" inputmode="numeric" id="g_bottles" value="${esc(waterBottles().join(", "))}" placeholder="500, 750"></div></div>
      <div class="sec-title">Horários das refeições</div>
      <div class="grid2">${DEFAULT_MEAL_TIMES.map((_, i) => `<div><label class="f">${MEALS[i]}</label><input type="time" id="mt_${i}" value="${mealTime(i)}"></div>`).join("")}</div>
      <div class="note" style="text-align:left;margin:6px 2px 0">Usados pra ordenar a semana planejada. Os mesmos todos os dias.</div>
      <div class="row"><button class="btn" id="setSave">Salvar</button></div>`);
    $("#setSave").onclick = () => {
      const w = num($("#g_water").value), s = num($("#g_step").value);
      const bt = $("#g_bottles").value.trim(), bl = bt ? bt.split(/[^\d]+/).filter(Boolean).map(Number) : [];
      if (!(w >= 250 && w <= 10000)) return badField("#g_water", $t("Escreva a água em ml: 2 litros = 2000"));
      if (!(s >= 50 && s <= 1000)) return badField("#g_step", $t("O copo precisa ficar entre 50 e 1000 ml"));
      if (bt && (!bl.length || bl.some(v => v < 100 || v > 3000))) return badField("#g_bottles", $t("Escreva as garrafas em ml, separadas por vírgula: 500, 750"));
      st.waterGoal = Math.round(w); st.waterStep = Math.round(s); st.waterBottles = bl.slice(0, 3);
      st.mealTimes = mealTimesOf(DEFAULT_MEAL_TIMES.map((_, i) => $("#mt_" + i).value));
      setDone();
    };
  },
  comida(){
    setOpen(setHead($t("Meus alimentos")) + $t`<button class="promo alt" id="openCatalog">${icon("scan")}<span><b>Cadastrar produtos</b><small>escaneie o que você tem em casa pra lançar mais rápido depois</small></span>${icon("right")}</button>
      <div class="row"><button class="btn sec" id="openMine">${icon("box")} Meus produtos</button><button class="btn sec" id="openRecipe">${icon("pot")} Nova receita</button></div>
      <button class="btn sec full" id="openPots" style="margin-top:8px">${icon("scale")} Meus potes (peso da vasilha)</button>
      <div class="note" style="margin-top:16px">Dados de produtos: <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> (ODbL)</div>`);
    $("#openMine").onclick = () => { sheetBack = "comida"; myProductsSheet(); }; $("#openCatalog").onclick = catalogStart;
    $("#openRecipe").onclick = () => { sheetBack = "comida"; newRecipe(); }; $("#openPots").onclick = () => { sheetBack = "comida"; potsSheet(); };
  },
  visual(){
    const st = S.settings;
    setOpen(setHead($t("Aparência e idioma")) + segHTML("themeSeg", "th", [["auto", $t("Automático")], ["light", $t("Claro")], ["dark", $t("Escuro")]], st.theme)
      + `<div class="pals" id="palPick">${PALETTES.map(([k, l]) => `<button data-pal="${k}" class="${st.palette === k ? "on" : ""}" aria-pressed="${st.palette === k}"><i><b></b><b></b><b></b></i>${l}</button>`).join("")}</div>
      <label class="f">${$t("Diário")}</label>` + segHTML("diarySeg", "dv", [["simples", $t("Simples")], ["linha", $t("Linha do tempo")]], st.diary === "linha" ? "linha" : "simples")
      + $t`<div class="sec-title">Idioma</div>` + segHTML("langSeg", "l", [["pt", "Português"], ["en", "English"], ["mix", $t("Personalizado")]], LANG_MODE)
      + $t`<div class="note" style="text-align:left;margin:6px 2px 0">Personalizado: tudo em português, menos os exercícios, que ficam em inglês. O que você escreveu (alimentos, notas) não muda.</div>`);
    segPick("themeSeg", "th", v => { st.theme = v; save(); applyTheme(); });
    segPick("palPick", "pal", v => { st.palette = v; save(); applyTheme(); $("#palPick").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.pal === v)); });
    segPick("diarySeg", "dv", v => { st.diary = v; save(); renderAll(); });
    segPick("langSeg", "l", v => { if (v !== LANG_MODE){ st.lang = v; save(); location.reload(); } }); // os textos são montados ao carregar
  },
  backup(){
    const err = lastError();
    const last = S.settings.lastExport ? Math.floor((Date.now() - S.settings.lastExport) / 864e5) : null;
    setOpen(setHead("Backup") + $t`<div class="sub">${syncReady() ? $t("Uma cópia extra em arquivo, por garantia.") : $t("Os dados ficam só neste aparelho/navegador.")} ${last == null ? $t("Você ainda não exportou nenhum backup.") : $t`Último backup há ${last} ${last === 1 ? $t("dia") : $t("dias")}.`}</div>
      <div class="row"><button class="btn sec" id="exp">${icon("download")} Exportar</button><button class="btn sec" id="imp">${icon("upload")} Importar</button></div>
      <div class="note" style="margin-top:16px">${S.entries.length} registros de comida · ${Object.keys(S.products).length} produtos salvos · ${S.weights.length} pesagens · ${S.combos.length} combos · ${Object.keys(S.workouts).length} treinos</div>${err?.at ? $t`<div class="note">Último erro neste aparelho: ${fmtDay(ymd(new Date(err.at)))} · ${esc(err.where)} · ${esc(err.msg)}</div>` : ""}`);
    $("#exp").onclick = exportData;
    $("#imp").onclick = () => { $("#importInput").value = ""; $("#importInput").click(); };
  },
};

/* ---------- calculadora de metas ---------- */
function goalCalcSheet(){
  const inside = sheetOpen; // veio dos ajustes? senão, "Voltar" só fecha
  const P = {...S.profile}; P.activity ??= 1; P.rateKg ??= -0.5;
  let kg = lastWeightKg(), adj = S.settings.adjust || (S.weights.length > 7 ? adjustMode() : "semana"); // quem está começando: toda semana
  openSheet($t`<h2>Calcular metas</h2><div class="sub">Estimativa pela fórmula de Mifflin-St Jeor. É um ponto de partida: depois de umas semanas, a aba Progresso mostra o seu gasto real.</div>
    <label class="f">Sexo (pra fórmula)</label>
    <div class="seg" id="cSex"><button data-s="f" class="${P.sex === "f" ? "on" : ""}">Feminino</button><button data-s="m" class="${P.sex === "m" ? "on" : ""}">Masculino</button></div>
    <div class="grid3">
      <div><label class="f">Ano de nasc.</label><input type="number" inputmode="numeric" id="cYear" value="${P.birthYear ?? ""}" placeholder="ex: 1994"></div>
      <div><label class="f">Altura (cm)</label><input type="number" inputmode="decimal" id="cH" value="${P.heightCm ?? ""}"></div>
      <div><label class="f">Peso (kg)</label><input type="number" inputmode="decimal" id="cKg" value="${kg ?? ""}"></div>
    </div>
    <label class="f">Atividade</label>
    <select id="cAct">${ACTIVITY.map((a, i) => `<option value="${i}"${i === +P.activity ? " selected" : ""}>${a[1]} — ${a[2]}</option>`).join("")}</select>
    <label class="f">Objetivo</label>
    <select id="cObj">${OBJECTIVES.map(([v, l]) => `<option value="${v}"${v === +P.rateKg ? " selected" : ""}>${l}</option>`).join("")}</select>
    <div class="grid2"><div><label class="f">Peso meta (kg)</label><input type="number" inputmode="decimal" id="cGoal" value="${P.goalKg ?? ""}" placeholder="opcional"></div></div>
    <label class="f">Ajustar a meta depois</label>
    <div class="seg" id="cAdj">${ADJUST.map(([k, l]) => `<button data-adj="${k}" class="${adj === k ? "on" : ""}">${l}</button>`).join("")}</div>
    <div id="cRes"></div>
    <div class="row"><button class="btn sec" id="cBack">Voltar</button><button class="btn" id="cApply" disabled>Aplicar às metas</button></div>`);
  let res = null;
  const upd = () => {
    P.birthYear = num($("#cYear").value); P.heightCm = num($("#cH").value); kg = num($("#cKg").value);
    P.activity = +$("#cAct").value; P.rateKg = +$("#cObj").value;
    res = kg ? calcGoals(P, kg) : null;
    $("#cApply").disabled = !res;
    if (P.birthYear > new Date().getFullYear() - 14 && P.birthYear <= new Date().getFullYear()){ $("#cRes").innerHTML = $t`<div class="note">A calculadora só vale a partir dos 14 anos.</div>`; return; }
    if (!res){ $("#cRes").innerHTML = $t`<div class="note">Preencha sexo, ano de nascimento, altura e peso.</div>`; return; }
    const g = res.goals;
    $("#cRes").innerHTML = $t`<div class="calc">
      <div class="cr"><span>Metabolismo basal</span><b>${fmt(res.bmr, 0)} kcal</b></div>
      <div class="cr"><span>Gasto estimado no dia</span><b>${fmt(res.tdee, 0)} kcal</b></div>
      <div class="cr big"><span>Sua meta</span><b>${fmt(g.kcal, 0)} kcal</b></div>
      <div class="cm">${[["prot", $t("Proteína"), g.prot], ["carb", $t("Carbo"), g.carb], ["gord", $t("Gordura"), g.gord], ["fib", $t("Fibras"), g.fibra]].map(([k, l, v]) => `<div><b>${v} g</b><span>${k === "fib" ? "" : macroTag(k)}${l}</span></div>`).join("")}</div>
      ${res.guard ? `<div class="warnbox">${res.guard} ${$t("Esta meta é pra manter o peso.")}</div>` : ""}
      ${res.floored ? $t`<div class="warnbox">Ajustei pra ${fmt(g.kcal, 0)} kcal, o mínimo recomendado sem acompanhamento. Pra perder mais rápido que isso, fale com um nutricionista.</div>` : ""}
    </div>`;
  };
  upd();
  $("#sheet").oninput = upd; $("#sheet").onchange = upd;
  $("#cSex").onclick = e => { const b = e.target.closest("[data-s]"); if (!b) return; P.sex = b.dataset.s; $("#cSex").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); upd(); };
  $("#cAdj").onclick = e => { const b = e.target.closest("[data-adj]"); if (!b) return; adj = b.dataset.adj; $("#cAdj").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#cBack").onclick = () => inside ? settingsSheet("metas") : closeSheet();
  $("#cApply").onclick = () => {
    if (!res) return;
    const gk = num($("#cGoal").value);
    if (gk && (gk < 30 || gk > 300 || gk / (P.heightCm / 100) ** 2 < 18.5)){ $("#cGoal").focus(); return toast(gk < 30 || gk > 300 ? $t("Confira o peso") : $t("Esse peso fica abaixo do saudável pra sua altura")); }
    const old = {goals: {...S.goals}, profile: {...S.profile}, adjust: S.settings.adjust, start: S.settings.adjustStart, added: false};
    Object.assign(S.goals, res.goals);
    S.profile = {...S.profile, sex: P.sex, birthYear: P.birthYear, heightCm: P.heightCm, activity: P.activity, rateKg: res.rate, goalKg: gk};
    if (adj !== S.settings.adjust) setAdjust(adj);
    if (adj === "semana") S.settings.adjustStart = today(); // a meta acabou de ser calculada: o 1º ajuste vem em 7 dias
    if (kg && kg !== lastWeightKg() && !S.weights.some(w => w.date === today())) { S.weights.push({date: today(), kg: Math.round(kg * 10) / 10}); old.added = true; }
    save(); closeSheet(); renderAll(); celebrate();
    toast($t`Metas atualizadas: ${fmt(res.goals.kcal, 0)} kcal`, {label: $t("Desfazer"), fn: () => { // desfaz tudo que a calculadora mudou, não só as calorias
      S.goals = old.goals; S.profile = old.profile;
      for (const [k, v] of [["adjust", old.adjust], ["adjustStart", old.start]]) if (v === undefined) delete S.settings[k]; else S.settings[k] = v;
      if (old.added) S.weights = S.weights.filter(w => w.date !== today());
      save(); renderAll(); }});
    warnConflict();
  };
}

/* ---------- backup ---------- */
function exportData(){
  const blob = new Blob([JSON.stringify({app: "meu-dia", version: 2, exportedAt: new Date().toISOString(), ...S}, null, 1)], {type: "application/json"});
  const file = new File([blob], `meu-dia-backup-${today()}.json`, {type: "application/json"});
  const done = () => { S.settings.lastExport = Date.now(); save(); renderAll(); };
  if (navigator.canShare?.({files: [file]})){ navigator.share({files: [file], title: $t("Backup Meu Dia")}).then(done).catch(() => {}); return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  done(); toast($t("Backup salvo nos downloads"));
}
const badBackup = () => openSheet($t`<h2>Arquivo inválido</h2><div class="warnbox">Não é um backup do Meu Dia.</div><div class="row"><button class="btn sec" data-close>Fechar</button></div>`);
$("#importInput").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch { return badBackup(); }
  if (!d || d.app !== "meu-dia") return badBackup();
  const n = normalize(d);
  openSheet($t`<h2>Importar backup?</h2><div class="sub">${n.entries.length} registros de comida, ${n.weights.length} pesagens, ${Object.keys(n.products).length} produtos, ${n.combos.length} combos, ${Object.keys(n.workouts).length} treinos.</div>
    <div class="row"><button class="btn sec" id="impMerge">Juntar com o atual</button><button class="btn danger" id="impRepl">Substituir tudo</button></div>
    <div class="row"><button class="btn sec" data-close>Cancelar</button></div>`);
  $("#impRepl").onclick = () => { S = n; save(); applyTheme(); closeSheet(); renderAll(); toast($t("Backup restaurado")); };
  $("#impMerge").onclick = () => {
    const ids = new Set(S.entries.map(x => x.id));
    S.entries.push(...n.entries.filter(x => !ids.has(x.id)));
    S.products = {...n.products, ...S.products};
    const wd = new Set(S.weights.map(w => w.date)); S.weights.push(...n.weights.filter(w => !wd.has(w.date)));
    S.water = {...n.water, ...S.water};
    if (JSON.stringify(S.goals) === JSON.stringify(DEFAULT_GOALS)) S.goals = n.goals; // aparelho novo: traz também metas, perfil e ajustes
    S.profile = {...n.profile, ...Object.fromEntries(Object.entries(S.profile).filter(([, v]) => v != null))};
    S.settings = {...n.settings, ...S.settings};
    S.train = {...n.train, ...S.train};
    for (const k of NEW_KEYS) S[k] = {...n[k], ...S[k]}; // treinos, planos e exercícios: por id
    const ps = new Set(S.periods.map(p => p.start)); S.periods.push(...n.periods.filter(p => !ps.has(p.start)));
    const cids = new Set(S.combos.map(c => c.id)); S.combos.push(...n.combos.filter(c => !cids.has(c.id)));
    save(); closeSheet(); renderAll(); toast($t("Backup juntado"));
  };
};
