"use strict";
/* =========================================================
   Alimentos: busca, porção, produto, favoritos,
   meus produtos, receitas e combos
   ========================================================= */

/* ---------- adicionar entradas (com desfazer + metas) ---------- */
function addEntries(list, msg){
  const date = list[0]?.date; if (!date) return;
  // lançando a comida de um planejado sem quantidade: o primeiro alimento tira o plano
  const plan = pendingPlan && !list[0].planned ? S.entries.find(e => e.id === pendingPlan && e.date === date) : null;
  const before = totals(eatenEntries().filter(e => e.date === date)), bh = habitDay(date), bs = streaks(loggedDates()).cur;
  S.entries.push(...list);
  if (plan) S.entries = S.entries.filter(e => e !== plan);
  save(); buzz(); closeSheet(); renderAll();
  const ids = new Set(list.map(e => e.id));
  const undo = {label: $t("Desfazer"), fn: () => { S.entries = S.entries.filter(e => !ids.has(e.id)); if (plan && !S.entries.some(e => e.id === plan.id)) S.entries.push(plan); save(); renderAll(); }};
  if (plan) toast($t`${msg} · plano feito`, [undo, {label: $t("Lançar outro"), fn: () => { curDate = date; pendingMeal = list[0].meal; searchSheet({eat: plan, more: true}); }}]);
  else toast(msg, undo);
  const after = totals(eatenEntries().filter(e => e.date === date)), gp = S.goals.prot;
  if (gp && before.prot < gp && after.prot >= gp){ setTimeout(() => { celebrate(); toast($t("Meta de proteína batida! 💪")); }, 900); }
  else habitCheck(date, bh, bs);
}
function removeEntries(ids, msg = $t("Removido")){
  ids = new Set(ids);
  const removed = S.entries.filter(e => ids.has(e.id)); if (!removed.length) return;
  S.entries = S.entries.filter(e => !ids.has(e.id));
  save(); closeSheet(); renderAll();
  toast(msg, {label: $t("Desfazer"), fn: () => { S.entries.push(...removed); save(); renderAll(); }});
}
function toggleFav(id){
  const p = getProduct(id); if (!p) return false;
  S.products[id] = {...p, fav: !p.fav}; save();
  return S.products[id].fav;
}

/* ---------- consulta por código ---------- */
async function lookup(code){
  code = String(code).replace(/\D/g, "");
  if (scanMode === "catalog") return catalogLookup(code);
  const local = S.products[code];
  if (local) return portionSheet(code, local);
  openSheet($t`<h2>Procurando…</h2><div class="sub">Código ${esc(code)} · Open Food Facts <span class="spin"></span></div>`);
  let p = null, err = false;
  try { p = await offProduct(code); } catch { err = true; }
  if (!sheetOpen) return; // a pessoa fechou enquanto buscava
  if (p && p.hasNutrition){ S.products[code] = p; save(); return portionSheet(code, p); }
  const msg = err
    ? $t`<div class="warnbox">Sem conexão com o Open Food Facts agora. Você pode preencher à mão.</div>`
    : p ? $t`<div class="warnbox">Achei “${esc(p.name)}”, mas sem tabela nutricional na base. Preencha com o rótulo (por 100 ${esc(p.unit)}).</div>`
        : $t`<div class="warnbox">Esse código ainda não está no Open Food Facts. Preencha com o rótulo — fica salvo pra próxima.</div>`;
  productForm(code, p || {}, msg);
}
/* ---------- cadastrar produtos (despensa): escaneia, confere, salva, próximo ---------- */
let catalogCount = 0;
async function catalogLookup(code){
  const local = S.products[code];
  if (local) return productForm(code, local, $t`<div class="okbox">Esse produto já está salvo. Pode editar o nome e os valores.</div>`, code, catalogSaved);
  openSheet($t`<h2>Procurando…</h2><div class="sub">Código ${esc(code)} · Open Food Facts <span class="spin"></span></div>`);
  let p = null, err = false;
  try { p = await offProduct(code); } catch { err = true; }
  if (!sheetOpen) return;
  const missing = p?.hasNutrition ? NUTS.filter(n => p.per100?.[n.k] == null).map(n => n.n.replace(/^(d[ao]s quais|of which) /, "").toLowerCase()) : [];
  const msg = err ? $t`<div class="warnbox">Sem conexão com o Open Food Facts agora. Preencha com o rótulo (por 100).</div>`
    : !p ? $t`<div class="warnbox">Esse código não está no Open Food Facts. Preencha com o rótulo (por 100).</div>`
    : !p.hasNutrition ? $t`<div class="warnbox">Achei “${esc(p.name)}”, mas sem tabela nutricional. Preencha com o rótulo (por 100 ${esc(p.unit)}).</div>`
    : $t`<div class="okbox">Achei no Open Food Facts. Confira com o rótulo e ajuste o nome como quiser.${missing.length ? $t` <b>Faltam: ${esc(missing.join(", "))}</b> (os campos marcados).` : ""}</div>`;
  productForm(code, p || {}, msg, null, catalogSaved);
}
function catalogSaved(id, p){
  catalogCount++; buzz();
  const y = productYield(p);
  openSheet($t`<div class="saved-ill">${icon("check")}</div><h2 style="text-align:center">${esc(p.name)} salvo</h2>
    <div class="sub" style="text-align:center">${p.brand ? esc(p.brand) + " · " : ""}${fmt(num(p.per100?.kcal), 0)} kcal por 100 ${esc(p.unit || "g")}${y ? $t` · rótulo cru, rende ×${fmt(y, 2)}` : ""}<br>Aparece na busca e quando você escanear de novo.${catalogCount > 1 ? $t` <b>${catalogCount} produtos cadastrados agora.</b>` : ""}</div>
    <div class="row"><button class="btn sec" id="cDone">Concluir</button><button class="btn" id="cNext">${icon("scan")} Escanear o próximo</button></div>
    <div class="links"><button class="linkish" id="cType">${icon("keyboard")} Digitar código</button><button class="linkish" id="cNoCode">${icon("edit")} Sem código</button><button class="linkish" id="cAdd">${icon("plus")} Lançar no diário</button></div>`);
  $("#cNext").onclick = () => startScanner("catalog");
  $("#cType").onclick = () => { scanMode = "catalog"; typeSheet(); };
  $("#cNoCode").onclick = () => productForm(null, {}, "", null, catalogSaved);
  $("#cAdd").onclick = () => { scanMode = null; portionSheet(id, S.products[id]); };
  $("#cDone").onclick = () => { scanMode = null; catalogCount = 0; myProductsSheet(); };
}
function catalogStart(){ catalogCount = 0; startScanner("catalog"); }

async function refreshFromOFF(id, back = () => portionSheet(id, S.products[id])){
  const p = S.products[id]; if (!p?.code) return;
  toast($t("Atualizando do Open Food Facts…"));
  let r = null; try { r = await offProduct(p.code); } catch { return toast($t("Sem conexão agora. Tente de novo mais tarde.")); }
  if (!r) return toast($t("Esse código não está mais no Open Food Facts."));
  const edited = p.source === "off+edit";
  S.products[id] = {...p, image: r.image || p.image, nutriscore: r.nutriscore, nova: r.nova,
    ...(edited || !r.hasNutrition ? {} : {per100: r.per100, name: r.name, brand: r.brand, portion: r.portion ?? p.portion, servingLabel: r.servingLabel ?? p.servingLabel})};
  save(); toast(edited ? $t("Atualizado (mantive os valores que você corrigiu)") : $t("Produto atualizado"));
  if (sheetOpen) back();
}

/* ---------- formulário de produto ---------- */
function productForm(code, p, msg, fixedId, after){
  openSheet($t`<h2>${fixedId ? $t("Editar produto") : $t("Produto novo")}</h2>
    <div class="sub">${code ? $t`Código ${esc(code)}` : $t("Sem código")}</div>
    ${msg || ""}
    <label class="f">Nome</label><input type="text" id="pName" value="${esc(p.name || "")}" placeholder="ex: Iogurte grego natural">
    <label class="f">Marca / loja <small class="muted">(opcional)</small></label><input type="text" id="pBrand" value="${esc(p.brand || "")}" placeholder="ex: Milbona (Lidl)">
    <div class="grid2">
      <div><label class="f">Unidade</label><select id="pUnit"><option value="g">g</option><option value="ml"${p.unit === "ml" ? " selected" : ""}>ml</option></select></div>
      <div><label class="f">Porção do rótulo</label><input type="number" inputmode="decimal" id="pPort" value="${p.portion ?? ""}" placeholder="opcional"></div>
    </div>
    <label class="f">Rendimento ao cozinhar <small class="muted">(se o rótulo é do alimento cru)</small></label>
    <select id="pYield">${yieldOptions(p.cooked === 0 ? 0 : num(p.cooked) ?? guessYield(p.name || ""))}</select>
    <input type="number" inputmode="decimal" step="any" id="pYieldC" class="hidden" placeholder="peso cozido ÷ peso cru, ex: 2,8" style="margin-top:8px">
    <div class="sub" style="margin:14px 0 0">Valores <b>por 100</b> do rótulo</div>
    <div class="grid2">${NUTS.map(n => `<div><label class="f">${esc(n.n)} (${n.u})</label><input type="number" inputmode="decimal" step="any" id="v_${n.k}" value="${p.per100?.[n.k] != null ? Math.round(p.per100[n.k] * 100) / 100 : ""}"${p.hasNutrition && p.per100?.[n.k] == null ? ' class="miss"' : ""}></div>`).join("")}</div>
    <div class="warnbox hidden" id="pWarn">Preencha pelo menos o nome e as kcal.</div>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="pSave">Salvar</button></div>
    ${code ? $t`<div class="note">Dica: dá pra adicionar esse produto ao Open Food Facts pelo app oficial deles e ajudar todo mundo.</div>` : ""}`);
  if (!fixedId) setTimeout(() => { if (!$("#pName")?.value) $("#pName")?.focus(); }, 60);
  let yieldTouched = false;
  $("#pYield").onchange = () => { yieldTouched = true; $("#pYieldC").classList.toggle("hidden", $("#pYield").value !== "c"); };
  $("#pName").addEventListener("input", () => { // sugere o rendimento pelo nome enquanto a pessoa não escolheu
    if (yieldTouched || p.cooked != null) return;
    const gy = guessYield($("#pName").value), sel = $("#pYield");
    sel.innerHTML = yieldOptions(gy); $("#pYieldC").classList.toggle("hidden", sel.value !== "c");
  });
  $("#pSave").onclick = () => {
    const per100 = {}; for (const n of NUTS) per100[n.k] = num($("#v_" + n.k).value);
    const name = $("#pName").value.trim();
    if (!name || per100.kcal == null){ $("#pWarn").classList.remove("hidden"); return; }
    const id = fixedId || code || "my-" + uid();
    const old = S.products[id] || {};
    S.products[id] = {...old, ...p, name, brand: $("#pBrand").value.trim() || null, per100, unit: $("#pUnit").value, portion: num($("#pPort").value), code: code || null,
      source: old.source === "off" || p.source === "off" || old.source === "off+edit" ? "off+edit" : "manual", hasNutrition: true};
    delete S.products[id].id;
    const yv = $("#pYield").value, yc = num($("#pYieldC").value);
    const yieldVal = yv === "c" ? (yc > 0.1 && yc < 6 ? yc : null) : yv === "" ? 0 : +yv;
    if (yieldVal == null) delete S.products[id].cooked; else S.products[id].cooked = yieldVal;
    save(); toast($t("Produto salvo"));
    if (after) after(id, S.products[id]); else portionSheet(id, S.products[id]);
  };
}

function yieldOptions(v){
  const known = YIELDS.some(y => y[0] === v);
  return $t`<option value=""${!v ? " selected" : ""}>Não se aplica (já vem pronto / não cozinha)</option>`
    + YIELDS.map(([f, l]) => `<option value="${f}"${f === v ? " selected" : ""}>${esc(l)} · ×${fmt(f, 2)}</option>`).join("")
    + $t`<option value="c"${v && !known ? " selected" : ""}>Outro…${v && !known ? ` (×${fmt(v, 2)})` : ""}</option>`;
}

/* ---------- porção ----------
   opts: grams, meal, entryId, date  (editar entrada)
         pick(g), back()             (escolher ingrediente de receita) */
function portionSheet(id, p, opts = {}){
  const unit = p.unit || "g";
  const units = [...(p.units || [])];
  if (p.portion && !units.some(u => u[1] === p.portion)) units.unshift([p.servingLabel ? $t`1 porção (${p.servingLabel})` : $t("1 porção"), p.portion]);
  const grams0 = opts.grams ?? p.lastGrams ?? units[0]?.[1] ?? 100;
  let meal = opts.meal ?? pendingMeal ?? (curDate === today() ? mealByHour() : 1);
  const quick = [...units.map(u => ({l: `${u[0]}`, g: u[1]})), ...[50, 100, 150, 200].filter(x => !units.some(u => u[1] === x)).map(x => ({l: `${x} ${unit}`, g: x}))].slice(0, 7);
  const fav = !!getProduct(id)?.fav;
  const date = opts.date || curDate;
  const plan = !opts.pick && !opts.entryId && isPlanning(date); // planejando: o botão principal planeja
  const yf = opts.pick ? null : productYield(p);
  let cooked = !!yf && !!(opts.cooked ?? p.lastCooked);
  openSheet($t`<div class="phead">${p.image ? `<img src="${esc(p.image)}" alt="">` : thumb(p)}<div class="pt"><h2>${esc(p.name)}</h2>
      <div class="sub" style="margin:0">${p.brand ? esc(p.brand) + " · " : ""}${fmt(num(p.per100?.kcal), 0)} kcal por 100 ${esc(unit)}${p.generic ? $t(" · valor médio") : ""}${p.recipe ? $t(" · receita") : ""}</div>
      ${badges(p) ? `<div class="badges">${badges(p)}</div>` : ""}</div>
      <button class="round star${fav ? " on" : ""}" id="favP" aria-label="Favorito" aria-pressed="${fav}">${icon("star")}</button></div>
    ${yf ? $t`<div class="ckrow"><label class="f">Quanto? <small class="muted" id="ckHint"></small></label><div class="seg sm" id="ckSeg"><button data-ck="0">Cru</button><button data-ck="1">Cozido</button></div></div>` : $t`<label class="f">Quanto?</label>`}
    <div class="grams"><button class="round" id="gMinus" aria-label="Menos">${icon("minus")}</button><input type="number" inputmode="decimal" id="gIn" value="${Math.round(grams0 * 10) / 10}"><span class="u">${esc(unit)}</span><button class="round" id="gPlus" aria-label="Mais">${icon("plus")}</button></div>
    <div class="quick" id="quick">${quick.map(q => `<button data-g="${q.g}">${esc(q.l)}${/\d\s*(g|ml)\b/.test(q.l) ? "" : ` · ${fmt(q.g, 0)} ${esc(unit)}`}</button>`).join("")}</div>
    ${pots().length && unit === "g" ? $t`<div class="potrow"><small class="muted">Pesou com o pote?</small><div class="quick sm" id="potPick">${pots().map(t => `<button data-pot="${esc(t.id)}">${esc(t.name)} · ${fmt(t.g, 0)} g</button>`).join("")}</div><small class="muted" id="potHint"></small></div>` : ""}
    <div class="macrosum" id="msum"></div>
    ${opts.pick ? "" : $t`<label class="f">Refeição${date !== today() ? ` · ${esc(dateLabel(date))}` : ""}</label>
    <div class="quick" id="mealPick">${MEALS.map((m, i) => `<button data-m="${i}" class="${i === meal ? "on" : ""}">${m}</button>`).join("")}</div>`}
    <details class="ntd"><summary>Tabela nutricional completa</summary><table class="nt" id="ntab"></table></details>
    <div class="row">${opts.back ? $t`<button class="btn sec" id="pBack">Voltar</button>` : $t`<button class="btn sec" data-close>Cancelar</button>`}<button class="btn" id="addE">${opts.pick ? $t("Adicionar à receita") : opts.confirm ? $t`${icon("check")} Comi` : opts.entryId ? $t("Salvar") : plan ? $t`${icon("cal")} Planejar` : opts.tray?.length ? $t`Adicionar ${opts.tray.length + 1}` : $t("Adicionar")}</button></div>
    ${opts.pick || opts.entryId || plan ? "" : $t`<button class="linkish planlink" id="planE">${icon("cal")} Só planejar (ainda não comi)</button>`}
    ${opts.pick ? "" : `<div class="links">${p.recipe ? $t`<button class="linkish" id="editR">${icon("edit")} Editar receita</button>`
      : p.generic ? "" : $t`<button class="linkish" id="editP">${icon("edit")} Corrigir valores</button>`}${p.code && S.products[id] ? $t`<button class="linkish" id="offR">${icon("refresh")} Atualizar do Open Food Facts</button>` : ""}</div>`}`);
  const rawOf = g => cooked ? g / yf : g;
  const G = goalsFor(date), had = totals(dayEntries(date).filter(e => e.id !== opts.entryId && (plan || !e.planned))); // o que o dia já tem, sem este item
  let tare = null; // pote escolhido: o número digitado é com o pote, o que conta é sem
  const netG = () => Math.max(0, (num($("#gIn").value) || 0) - (tare ? tare.g : 0));
  const upd = () => {
    const g = netG(), v = scaleNuts(p.per100, rawOf(g));
    if ($("#potPick")){
      $("#potPick").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.pot === tare?.id));
      $("#potHint").textContent = tare ? $t`Digite o peso com o pote: ${fmt(num($("#gIn").value) || 0, 0)} − ${fmt(tare.g, 0)} = ${fmt(g, 0)} g de comida` : "";
    }
    if (yf){
      $("#ckSeg").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.ck === +cooked));
      $("#ckHint").textContent = cooked ? $t`≈ ${fmt(rawOf(g), 0)} ${unit} cru (rende ×${fmt(yf, 2)})` : $t("peso do rótulo");
    }
    const left = k => { if (opts.pick || !(G[k] > 0)) return ""; const d = Math.round(G[k] - had[k] - (v[k] || 0)); return `<small class="${d < 0 ? "over" : ""}">${d < 0 ? $t`passam ${fmt(-d, 0)}` : $t`sobram ${fmt(d, 0)}`}${k === "kcal" ? $t(" kcal no dia") : " g"}</small>`; };
    $("#msum").innerHTML = `<div class="mk kc"><b>${fmt(v.kcal, 0)}<small> kcal</small></b>${left("kcal")}</div>` + MACROS.map(([k, , l]) =>
      `<div class="mk"><span>${macroTag(k)}${l}</span><b>${fmt(v[k], 1)}<small>g</small></b>${left(k)}</div>`).join("");
    $("#ntab").innerHTML = $t`<tr><th></th><th>por 100${yf ? $t(" cru") : ""}</th><th>${fmt(g, 0)} ${esc(unit)}${cooked ? $t(" cozido") : ""}</th></tr>` + NUTS.map(n => `<tr><td>${n.sub ? "&nbsp;&nbsp;" : ""}${esc(n.n)}</td><td>${fmt(num(p.per100?.[n.k]), n.dec)}</td><td>${fmt(v[n.k], n.dec)} ${n.u}</td></tr>`).join("");
  };
  upd(); $("#gIn").oninput = upd;
  if (yf) $("#ckSeg").onclick = e => { const b = e.target.closest("[data-ck]"); if (b){ cooked = b.dataset.ck === "1"; upd(); } };
  const nudge = d => { const g = num($("#gIn").value) || 0, st = g >= 100 ? 10 : 5; $("#gIn").value = Math.max(0, Math.round((g + d * st) / st) * st); upd(); };
  $("#gMinus").onclick = () => nudge(-1); $("#gPlus").onclick = () => nudge(1);
  $("#quick").onclick = e => { const g = e.target.closest("[data-g]")?.dataset.g; if (g){ tare = null; $("#gIn").value = g; upd(); } };
  if ($("#potPick")) $("#potPick").onclick = e => { const b = e.target.closest("[data-pot]"); if (!b) return;
    const t = pots().find(x => x.id === b.dataset.pot), g = num($("#gIn").value) || 0;
    if (tare?.id === t.id){ $("#gIn").value = Math.round(netG() * 10) / 10; tare = null; } // desmarcar: fica o peso líquido
    else { if (!tare) $("#gIn").value = Math.round((g + t.g) * 10) / 10; else $("#gIn").value = Math.round((g - tare.g + t.g) * 10) / 10; tare = t; }
    upd(); };
  if ($("#mealPick")) $("#mealPick").onclick = e => { const b = e.target.closest("[data-m]"); if (!b) return; meal = +b.dataset.m; $("#mealPick").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#favP").onclick = () => { const on = toggleFav(id); $("#favP").classList.toggle("on", on); $("#favP").setAttribute("aria-pressed", on); buzz(); toast(on ? $t("Adicionado aos favoritos") : $t("Removido dos favoritos")); };
  if ($("#pBack")) $("#pBack").onclick = opts.back;
  // mexeu no produto no meio de uma edição: volta pra mesma edição, com o que já foi digitado (senão "Salvar" viraria um lançamento novo)
  const reopen = () => { const o = {...opts, grams: netG() || opts.grams, meal, cooked}; return () => portionSheet(id, getProduct(id) || p, o); };
  if ($("#editP")) $("#editP").onclick = () => productForm(p.code || null, p, "", id, reopen());
  if ($("#editR")) $("#editR").onclick = () => editRecipe(id, reopen());
  if ($("#offR")) $("#offR").onclick = () => refreshFromOFF(id, reopen());
  const commit = planned => {
    const g = Math.round(netG() * 10) / 10; if (!g || g <= 0){ $("#gIn").focus(); return; }
    if (opts.pick) return opts.pick(g);
    const cur = getProduct(id) || p; // pode ter virado favorito nesta folha
    S.products[id] = {...cur, lastGrams: g, lastUsed: Date.now(), ...(yf ? {lastCooked: cooked} : {})}; delete S.products[id].id;
    if (opts.entryId){
      const e = S.entries.find(x => x.id === opts.entryId);
      if (!e) return closeSheet();
      const bh = habitDay(e.date), bs = streaks(loggedDates()).cur, wasPlanned = !!e.planned;
      Object.assign(e, {name: entryName(p), grams: g, unit, meal, n: scaleNuts(p.per100, rawOf(g)), productId: id});
      if (cooked) e.cooked = true; else delete e.cooked;
      if (p.est) e.est = true; else delete e.est; // produto com valores típicos continua ≈
      if (opts.confirm){ delete e.planned; e.createdAt = Date.now(); }
      save(); buzz(); closeSheet(); renderAll();
      if (opts.confirm){ toast($t("Confirmado · ") + MEALS[meal], {label: $t("Desfazer"), fn: () => replan(e.id)}); if (wasPlanned) habitCheck(e.date, bh, bs); }
      else toast($t("Salvo"));
      return;
    }
    const entry = makeEntry(id, p, g, meal, date, {cooked, planned});
    const more = opts.tray?.length ? commitTray(opts.tray, meal, date, planned) : []; // os que já estavam escolhidos na busca vão juntos
    addEntries([...more, entry], (planned ? $t`Planejado · ${MEALS[meal]}` : $t`Adicionado · ${MEALS[meal]}`) + (more.length ? $t` · ${more.length + 1} itens` : ""));
  };
  $("#addE").onclick = () => commit(plan);
  if ($("#planE")) $("#planE").onclick = () => commit(true);
}

/* ---------- editar entrada ---------- */
function editEntrySheet(eid, extra = {}){
  const e = S.entries.find(x => x.id === eid); if (!e) return;
  if (e.vague) return vagueSheet(e);
  const p = e.productId ? getProduct(e.productId) : null;
  if (!p) return quickSheet({entry: e});
  portionSheet(e.productId, p, {grams: e.grams, meal: e.meal, entryId: eid, date: e.date, cooked: !!e.cooked, confirm: extra.confirm || false});
  if (extra.confirm) return;
  $("#sheet .row").insertAdjacentHTML("afterend", $t`<div class="row three">
    <button class="btn sec" id="dupE">${icon("copy")} Duplicar</button>
    ${e.date !== today() ? $t`<button class="btn sec" id="todayE">${icon("plus")} Pra hoje</button>` : ""}
    <button class="btn sec warn-t" id="delE">${icon("trash")} Remover</button></div>`);
  entryExtras(e);
}
/** planejado sem quantidade: mudar o nome, a refeição ou o dia */
function vagueSheet(e){
  let m = e.meal ?? 1;
  const canEat = e.date <= today();
  openSheet($t`<h2>Planejado</h2><div class="sub">Sem quantidade: não conta nas calorias. Quando comer, toque em Comi e lance os alimentos com o peso.</div>
    <label class="f">O que vai comer?</label><input type="text" id="vName" value="${esc(e.name)}">
    <label class="f">Refeição</label>
    <div class="quick" id="mealPick">${MEALS.map((x, i) => `<button data-m="${i}" class="${i === m ? "on" : ""}">${x}${mealTime(i) ? ` · ${mealTime(i)}` : ""}</button>`).join("")}</div>
    <label class="f">Dia</label><input type="date" id="vDate" value="${e.date}" max="${lastDay()}">
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="vSave">Salvar</button></div>
    <div class="row${canEat ? " three" : ""}">${canEat ? $t`<button class="btn sec" id="vAte">${icon("check")} Comi</button>` : ""}<button class="btn sec" id="dupE">${icon("copy")} Duplicar</button><button class="btn sec warn-t" id="delE">${icon("trash")} Remover</button></div>`);
  $("#mealPick").onclick = ev => { const b = ev.target.closest("[data-m]"); if (!b) return; m = +b.dataset.m; $("#mealPick").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#vSave").onclick = () => {
    const name = $("#vName").value.trim(); if (!name) return $("#vName").focus();
    const d = $("#vDate").value; if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > lastDay()) return toast($t("Escolha um dia válido"));
    const cur = S.entries.find(x => x.id === e.id); if (!cur){ closeSheet(); return toast($t("Esse plano foi apagado em outro aparelho")); }
    Object.assign(cur, {name, meal: m, date: d});
    save(); closeSheet(); renderAll(); toast(d === e.date ? $t("Salvo") : $t`Movido pra ${relDay(d)}`);
  };
  if ($("#vAte")) $("#vAte").onclick = () => { closeSheet(); eatPlan(e); };
  $("#delE").onclick = () => removeEntries([e.id]);
  $("#dupE").onclick = () => addEntries([{...e, id: uid(), createdAt: Date.now()}], $t("Duplicado"));
}
function entryExtras(e){
  $("#delE").onclick = () => removeEntries([e.id]);
  $("#dupE").onclick = () => addEntries([{...e, id: uid(), createdAt: Date.now()}], $t("Duplicado"));
  if ($("#todayE")) $("#todayE").onclick = () => addEntries([{...e, id: uid(), createdAt: Date.now(), date: today(), meal: mealByHour()}], $t("Adicionado hoje"));
}

/* ---------- busca por nome ----------
   opts.onPick(id, p) → modo "escolher ingrediente"; opts.back() → voltar */
let offCache = {};
/** porção de sempre de cada produto: a última comida (de preferência na mesma refeição) */
function usualPortions(meal){
  const m = new Map();
  for (const e of [...eatenEntries()].sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0))){
    if (!e.productId || !(e.grams > 0)) continue;
    const cur = m.get(e.productId), same = e.meal === meal;
    if (!cur || same || !cur.same) m.set(e.productId, {grams: e.grams, cooked: !!e.cooked, same});
  }
  return m;
}
/** o que mais se repete nessa refeição nos últimos 60 dias (pelo menos 2 vezes) */
function mealPicks(meal, max = 6){
  const from = addDays(today(), -60), c = new Map();
  for (const e of eatenEntries()) if (e.meal === meal && e.date >= from && e.productId && S.products[e.productId]){
    const x = c.get(e.productId) || {id: e.productId, days: new Set(), last: ""}; x.days.add(e.date); if (e.date > x.last) x.last = e.date; c.set(e.productId, x); }
  return [...c.values()].filter(x => x.days.size > 1).sort((a, b) => b.days.size - a.days.size || b.last.localeCompare(a.last)).slice(0, max).map(x => x.id);
}
function searchSheet(opts = {}){
  const pick = !!opts.onPick, eat = opts.eat || null;
  if (opts.plan) planMode = true;
  const planning = !pick && !eat && isPlanning(curDate);
  let sMeal = pendingMeal ?? (curDate === today() ? mealByHour() : 1);
  const tray = pick ? [] : opts.tray || []; // escolhidos no "+": [{id, grams, cooked}], entram todos de uma vez
  let usual = usualPortions(sMeal);
  const title = pick ? $t("Adicionar ingrediente") : eat ? (opts.more ? $t("Lançar outro alimento") : $t("O que você comeu?")) : planning ? $t`Planejar · ${dateLabel(curDate)}` : $t("Buscar alimento");
  const sub = eat ? $t`Plano: “${esc(eat.name)}”. Lance cada alimento com o peso${opts.more ? "" : $t("; o plano sai quando você lançar o primeiro")}.`
    : planning ? $t("Escolha o alimento pra planejar com quantidade, ou digite e planeje só o nome. Nada conta nas calorias até você tocar em Comi.")
    : pick ? $t("Seus produtos, receitas, alimentos genéricos (fruta, arroz, frango…) e o Open Food Facts.") : "";
  openSheet($t`<h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}
    ${pick ? "" : `<div class="sday" id="sDay"></div>`}
    ${!pick ? `<div class="quick" id="sMeal">${MEALS.map((x, i) => `<button data-m="${i}" class="${i === sMeal ? "on" : ""}">${x}${planning && mealTime(i) ? ` · ${mealTime(i)}` : ""}</button>`).join("")}</div>` : ""}
    <form id="sForm" class="sfield">${icon("search")}<input type="search" id="sIn" placeholder="${planning ? $t("ex: arroz e frango, iogurte…") : $t("ex: banana, iogurte Danone, arroz…")}" autocomplete="off" enterkeyhint="search"></form>
    ${planning ? `<button class="btn full hidden" id="sPlanName"></button>` : ""}
    <div class="results" id="sLocal"></div>
    <div id="sOffWrap"></div>
    <div id="sMore"><div class="row">${pick ? $t`<button class="btn sec" id="sBack">Voltar à receita</button>` : $t`<button class="btn sec" id="sRecipe">${icon("pot")} Nova receita</button>`}<button class="btn sec" id="sManual">${icon("edit")} Criar manual</button></div>
    ${pick ? "" : $t`<div class="links"><button class="linkish" id="sMine">${icon("box")} Meus produtos</button><button class="linkish" id="sQuick">${icon("bolt")} Só as calorias</button></div>`}</div>
    ${pick ? "" : `<div class="traybar hidden" id="sTray"></div>`}`);
  const input = $("#sIn"); setTimeout(() => input.focus(), 60);
  const choose = (id, p) => pick ? opts.onPick(id, p) : portionSheet(id, p, tray.length ? {tray, meal: sMeal, back: () => { pendingMeal = sMeal; searchSheet({...opts, tray}); }} : {});
  const inTray = id => tray.some(x => x.id === id);
  const row = p => { const u = !pick && usual.get(p.id); return u ? usualRow(p, u, inTray(p.id)) : resRow(p); };
  /** o dia até aqui + o que está escolhido, e o botão que lança tudo */
  const drawTray = () => {
    if (pick) return;
    const add = totals(tray.map(x => trayEntry(x, sMeal, curDate))), had = totals(dayEntries(curDate).filter(e => planning || !e.planned)), g = goalsFor(curDate).kcal || 2000, sum = had.kcal + add.kcal, top = Math.max(g, sum, 1);
    $("#sDay").innerHTML = `<div class="gbar" style="--c:var(--kcal)"><i style="width:${had.kcal / top * 100}%"></i><i class="add" style="left:${had.kcal / top * 100}%;width:${add.kcal / top * 100}%"></i></div><span><b>${fmt(had.kcal, 0)}</b>${tray.length ? ` + ${fmt(add.kcal, 0)}` : ""} <small>/ ${fmt(g, 0)} kcal</small></span>`;
    $("#sDay").classList.toggle("over", sum > g);
    $("#sTray").classList.toggle("hidden", !tray.length); $("#sMore").classList.toggle("hidden", !!tray.length);
    if (tray.length) $("#sTray").innerHTML = `<div>${macroChips(add, {kcal: true})}</div><button class="btn" id="sAddAll">${icon(planning ? "cal" : "check")} ${planning ? $t`Planejar ${tray.length}` : $t`Adicionar ${tray.length}`}</button>`;
  };
  const local = () => {
    const q = norm(input.value).trim();
    const mine = Object.entries(S.products).map(([id, p]) => ({...p, id})).filter(p => !(pick && p.id === opts.exclude));
    let html;
    if (!q){
      const favs = mine.filter(p => p.fav).sort((a, b) => a.name.localeCompare(b.name));
      const picks = pick ? [] : mealPicks(sMeal).map(id => mine.find(p => p.id === id)).filter(p => p && !p.fav), seen = new Set(picks.map(p => p.id));
      const rec = mine.filter(p => p.lastUsed && !p.fav && !seen.has(p.id)).sort((a, b) => b.lastUsed - a.lastUsed).slice(0, 8);
      html = (favs.length ? $t`<div class="sec-title">Favoritos</div>` + (pick ? favs.map(resRow).join("") : `<div class="favrow chips">${favs.map(p => favTile(p, usual.get(p.id), inTray(p.id))).join("")}</div>`) : "")
        + (picks.length ? $t`<div class="sec-title">${MEALS[sMeal]} de sempre</div>` + picks.map(row).join("") : "")
        + (rec.length ? $t`<div class="sec-title">Recentes</div>` + rec.map(row).join("") : "");
    } else {
      const terms = q.split(/\s+/);
      const match = p => { const h = norm(`${p.name} ${p.pt || ""} ${p.brand || ""}`); return terms.every(t => h.includes(t)); };
      const list = [...mine.filter(match).sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || (b.lastUsed || 0) - (a.lastUsed || 0)),
        ...GENERICS.filter(g => !S.products[g.id] && match(g))].slice(0, 25);
      html = list.map(row).join("") || $t`<div class="empty">Nada nos seus produtos nem nos genéricos.</div>`;
    }
    $("#sLocal").innerHTML = html;
    if ($("#sPlanName")){
      const txt = input.value.trim();
      $("#sPlanName").classList.toggle("hidden", !txt);
      $("#sPlanName").innerHTML = $t`${icon("cal")} Planejar só “${esc(txt)}”`;
    }
    $("#sOffWrap").innerHTML = q.length >= 3 ? $t`<button class="btn sec full" id="sOff" style="margin-top:8px">${icon("search")} Buscar “${esc(input.value.trim())}” no Open Food Facts</button>` : "";
    if ($("#sOff")) $("#sOff").onclick = remote;
  };
  const remote = async () => {
    const q = input.value.trim(); if (q.length < 3) return;
    $("#sOffWrap").innerHTML = $t`<div class="note"><span class="spin"></span> Buscando produtos vendidos em Portugal…</div>`;
    try {
      const res = await offSearch(q);
      if (!$("#sOffWrap")) return;
      offCache = Object.fromEntries(res.map(p => ["off-" + p.code, p]));
      $("#sOffWrap").innerHTML = res.length
        ? $t`<div class="sec-title" style="margin-top:14px">Open Food Facts</div><div class="results">${res.map(p => resRow({...p, id: "off-" + p.code})).join("")}</div>`
        : $t`<div class="empty">Nenhum resultado no Open Food Facts.</div>`;
    } catch { if ($("#sOffWrap")) $("#sOffWrap").innerHTML = $t`<div class="warnbox">Não consegui buscar agora (sem conexão ou servidor lento). Tente de novo daqui a pouco.</div>`; }
  };
  input.oninput = local; local(); drawTray();
  $("#sForm").onsubmit = e => { e.preventDefault(); input.blur(); remote(); };
  $("#sManual").onclick = () => productForm(null, {name: input.value.trim()}, "", null, pick ? (id, p) => choose(id, p) : null);
  if ($("#sBack")) $("#sBack").onclick = opts.back;
  if ($("#sRecipe")) $("#sRecipe").onclick = () => newRecipe(input.value.trim());
  if ($("#sMine")) $("#sMine").onclick = myProductsSheet;
  if ($("#sQuick")) $("#sQuick").onclick = () => quickSheet({meal: pendingMeal, name: eat?.name});
  if ($("#sMeal")) $("#sMeal").onclick = e => { const b = e.target.closest("[data-m]"); if (!b) return; sMeal = pendingMeal = +b.dataset.m; $("#sMeal").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); usual = usualPortions(sMeal); local(); drawTray(); };
  if ($("#sPlanName")) $("#sPlanName").onclick = () => {
    const name = input.value.trim(); if (!name) return input.focus();
    addEntries([makeVague(name, sMeal, curDate)], $t`Planejado · ${MEALS[sMeal]} · ${relDay(curDate)}`);
  };
  $("#sheet").onclick = e => {
    if (e.target.closest("#sAddAll")){
      if (!tray.length) return;
      const list = commitTray(tray, sMeal, curDate, planning);
      return addEntries(list, `${planning ? $t`Planejado · ${MEALS[sMeal]}` : $t`Adicionado · ${MEALS[sMeal]}`}${list.length > 1 ? $t` · ${list.length} itens` : ""}`);
    }
    const a = e.target.closest("[data-add]");
    if (a){ // "+": escolhe com a porção de sempre; tocar de novo tira
      const id = a.dataset.add, i = tray.findIndex(x => x.id === id), u = usual.get(id);
      if (i >= 0) tray.splice(i, 1); else if (u) tray.push({id, grams: u.grams, cooked: u.cooked}); else return;
      const on = i < 0;
      $("#sheet").querySelectorAll("[data-add]").forEach(b => { if (b.dataset.add !== id) return; b.classList.toggle("solid", on); b.setAttribute("aria-pressed", on); b.innerHTML = icon(on ? "check" : "plus"); });
      buzz(8); return drawTray();
    }
    const r = e.target.closest("[data-rid]"); if (!r) return;
    const id = r.dataset.rid;
    if (id.startsWith("off-")){ const p = offCache[id]; if (!p) return; S.products[p.code] = {...(S.products[p.code] || {}), ...p}; save(); return choose(p.code, S.products[p.code]); }
    const p = getProduct(id); if (p) choose(id, p);
  };
}
const trayEntry = (x, meal, date, planned = false) => makeEntry(x.id, getProduct(x.id), x.grams, meal, date, {cooked: x.cooked, planned});
/** transforma os escolhidos em lançamentos e guarda a porção como a última usada */
function commitTray(tray, meal, date, planned){
  return tray.filter(x => getProduct(x.id)).map(x => {
    const e = trayEntry(x, meal, date, planned), p = S.products[x.id] = {...getProduct(x.id), lastGrams: x.grams, lastUsed: Date.now(), lastCooked: true};
    if (!x.cooked) delete p.lastCooked; // a última vez foi cru
    delete p.id; return e;
  });
}
const plusBtn = (p, on) => `<button class="round sm addq${on ? " solid" : ""}" data-add="${esc(p.id)}" aria-pressed="${on}" aria-label="${$t("Escolher")} ${esc(p.name)}">${icon(on ? "check" : "plus")}</button>`;
const usualTxt = (p, u) => `${fmt(u.grams, 0)} ${esc(p.unit || "g")}${u.cooked ? $t(" cozido") : ""}`;
/** linha com a porção de sempre (e não por 100 g) e o "+" */
function usualRow(p, u, on){
  return `<div class="res" data-rid="${esc(p.id)}">${thumb(p)}<div class="nm"><div>${p.fav ? `<span class="fav-dot">${icon("star")}</span>` : ""}${esc(p.name)}</div>${macroChips(trayEntry({id: p.id, ...u}).n, {kcal: true})}<small>${usualTxt(p, u)}${p.brand ? ` · ${esc(p.brand)}` : ""}</small></div>${plusBtn(p, on)}</div>`;
}
function favTile(p, u, on){
  return `<div class="favt" data-rid="${esc(p.id)}"><div class="favi">${thumb(p)}${u ? plusBtn(p, on) : ""}</div><span>${esc(p.name)}</span>${u ? `<small>${usualTxt(p, u)}</small>` : ""}</div>`;
}
function resRow(p){
  const tag = p.recipe ? $t`<span class="tag">receita</span>` : p.generic ? $t`<span class="tag">genérico</span>` : "";
  return `<div class="res" data-rid="${esc(p.id)}">${thumb(p)}<div class="nm"><div>${p.fav ? `<span class="fav-dot">${icon("star")}</span>` : ""}${esc(p.name)}${tag}</div>${p.brand || badges(p) ? `<small>${esc(p.brand || "")}${badges(p)}</small>` : ""}${macroChips(p.per100)}</div><div class="k">${fmt(num(p.per100?.kcal), 0)}<small> kcal<br>${$t("por 100")} ${esc(p.unit || "g")}</small></div></div>`;
}

/* ---------- meus produtos ---------- */
function myProductsSheet(){
  openSheet($t`<h2>Meus produtos</h2><div class="sub">Tudo que você já escaneou, criou ou favoritou. Apagar um produto não mexe no que já está no diário.</div>
    <button class="promo" id="mpScan">${icon("scan")}<span><b>Cadastrar produtos</b><small>escaneie o que tem em casa e confira o rótulo, sem lançar no diário</small></span>${icon("right")}</button>
    <div class="links" style="margin-bottom:6px"><button class="linkish" id="mpType">${icon("keyboard")} Digitar código</button><button class="linkish" id="mpNoCode">${icon("edit")} Produto sem código</button></div>
    <form class="sfield" onsubmit="return false">${icon("search")}<input type="search" id="mpIn" placeholder="Filtrar…" autocomplete="off"></form>
    <div id="mpList" class="results"></div>
    ${S.combos.length ? $t`<div class="sec-title">Combos</div><div class="results">${S.combos.map(c => $t`<div class="res" data-cid="${esc(c.id)}"><div class="thumb">${icon("layers")}</div><div class="nm"><div>${esc(c.name)}</div><small>${c.items.length} itens</small>${macroChips(totals(c.items), {kcal: true})}</div><button class="round sm" data-delc="${esc(c.id)}" aria-label="Apagar combo">${icon("trash")}</button></div>`).join("")}</div>` : ""}
    <div class="row"><button class="btn sec" data-close>Fechar</button><button class="btn" id="mpRecipe">${icon("pot")} Nova receita</button></div>`);
  backHead();
  const list = () => {
    const q = norm($("#mpIn").value).trim();
    const items = Object.entries(S.products).map(([id, p]) => ({...p, id})).filter(p => !p.generic || p.fav)
      .filter(p => !q || norm(p.name + " " + (p.brand || "")).includes(q))
      .sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || a.name.localeCompare(b.name));
    $("#mpList").innerHTML = items.map(p => $t`<div class="res" data-mid="${esc(p.id)}">${thumb(p)}<div class="nm"><div>${esc(p.name)}${p.recipe ? $t`<span class="tag">receita</span>` : ""}</div><small>${p.brand ? esc(p.brand) + ", " : ""}por 100 ${esc(p.unit || "g")}</small>${macroChips(p.per100, {kcal: true})}</div>
      <button class="round sm star${p.fav ? " on" : ""}" data-fav="${esc(p.id)}" aria-label="Favorito">${icon("star")}</button>
      ${p.generic ? "" : $t`<button class="round sm" data-del="${esc(p.id)}" aria-label="Apagar">${icon("trash")}</button>`}</div>`).join("")
      || `<div class="empty">${q ? $t("Nada com esse nome.") : $t("Nenhum produto salvo ainda. Escaneie algo!")}</div>`;
  };
  list(); $("#mpIn").oninput = list;
  $("#mpRecipe").onclick = () => newRecipe();
  $("#mpScan").onclick = catalogStart;
  $("#mpType").onclick = () => { catalogCount = 0; scanMode = "catalog"; typeSheet(); };
  $("#mpNoCode").onclick = () => { catalogCount = 0; productForm(null, {}, "", null, catalogSaved); };
  $("#sheet").onclick = e => {
    const f = e.target.closest("[data-fav]"); if (f){ toggleFav(f.dataset.fav); buzz(); return list(); }
    const d = e.target.closest("[data-del]");
    if (d){
      const id = d.dataset.del, old = S.products[id];
      delete S.products[id]; save(); list(); renderAll();
      return toast($t`“${old.name}” apagado`, {label: $t("Desfazer"), fn: () => { S.products[id] = old; save(); renderAll(); if ($("#mpList")) list(); }});
    }
    const dc = e.target.closest("[data-delc]");
    if (dc){
      const i = S.combos.findIndex(c => c.id === dc.dataset.delc), old = S.combos[i];
      S.combos.splice(i, 1); save(); renderAll(); myProductsSheet();
      return toast($t`Combo “${old.name}” apagado`, {label: $t("Desfazer"), fn: () => { S.combos.splice(i, 0, old); save(); renderAll(); }});
    }
    const c = e.target.closest("[data-cid]"); if (c) return comboSheet(c.dataset.cid);
    const r = e.target.closest("[data-mid]"); if (!r) return;
    const id = r.dataset.mid, p = S.products[id];
    if (p.recipe) return editRecipe(id, myProductsSheet);
    if (p.generic) return portionSheet(id, p);
    productForm(p.code || null, p, "", id, () => { toast($t("Produto salvo")); myProductsSheet(); });
  };
}

/* =========================================================
   RECEITAS — viram um produto normal (rec-…), com per100 calculado
   ========================================================= */
let draft = null;
function newRecipe(name = ""){ draft = {id: null, name, items: [], totalGrams: null, servings: 1}; recipeSheet(); }
function editRecipe(id, after){
  const p = S.products[id]; if (!p?.recipe) return;
  draft = {id, name: p.name, items: p.recipe.items.map(x => ({...x})), totalGrams: p.recipe.totalGrams ?? null, servings: p.recipe.servings || 1, after};
  recipeSheet();
}
function recipeCalc(d){
  const sum = Object.fromEntries(NUTS.map(n => [n.k, 0])); let raw = 0, missing = 0;
  for (const it of d.items){
    const p = getProduct(it.productId); raw += it.grams;
    if (!p){ missing++; continue; }
    const v = scaleNuts(p.per100, it.grams); for (const n of NUTS) if (v[n.k] != null) sum[n.k] += v[n.k];
  }
  const total = num(d.totalGrams) || raw, servings = Math.max(1, Math.round(num(d.servings) || 1));
  const per100 = total ? Object.fromEntries(NUTS.map(n => [n.k, sum[n.k] * 100 / total])) : null;
  return {sum, raw, total, servings, per100, serving: total / servings, missing};
}
function recipeSheet(){
  const d = draft;
  openSheet($t`<h2>${d.id ? $t("Editar receita") : $t("Nova receita")}</h2>
    <div class="sub">Junte os ingredientes. Se puder, pese a receita pronta (sem a panela): assim a água que evapora ou que o arroz absorve entra na conta.</div>
    <label class="f">Nome</label><input type="text" id="rName" value="${esc(d.name)}" placeholder="ex: Sopa de legumes da vó">
    <div class="sec-title">Ingredientes</div>
    <div class="card flat" id="rItems">${d.items.length ? d.items.map((it, i) => {
      const p = getProduct(it.productId);
      return $t`<div class="ing"><div class="nm"><div>${esc(p?.name || it.name || $t("Ingrediente removido"))}</div><small>${p ? fmt(num(p.per100?.kcal) * it.grams / 100, 0) + " kcal" : $t("sem dados")}</small></div>
        <input type="number" inputmode="decimal" class="mini" data-ig="${i}" value="${it.grams}"><span class="u">${esc(p?.unit || "g")}</span>
        <button class="round sm" data-idiv="${i}" aria-label="Usei só uma parte">${icon("calc")}</button>
        <button class="round sm" data-ix="${i}" aria-label="Tirar">${icon("x")}</button></div>`; }).join("")
      : $t`<div class="empty">Nenhum ingrediente ainda.</div>`}</div>
    <button class="btn sec full" id="rAdd">${icon("plus")} Adicionar ingrediente</button>
    <div class="grid2">
      <div><label class="f">Peso final pronto (g)</label><input type="text" inputmode="text" id="rTotal" value="${esc(d.totalExpr ?? d.totalGrams ?? "")}" placeholder="soma"></div>
      <div><label class="f">Rende quantas porções?</label><input type="number" inputmode="numeric" id="rServ" value="${d.servings}" min="1"></div>
    </div>
    ${pots().length ? $t`<div class="potrow"><small class="muted">Pesou nos potes? Some os pesos (ex.: 1500+1480) e toque nos potes pra descontar:</small><div class="quick sm" id="rPots">${pots().map(t => `<button data-rpot="${fmt(t.g, 0)}">− ${esc(t.name)} · ${fmt(t.g, 0)} g</button>`).join("")}</div></div>`
      : $t`<small class="muted">Dá pra somar: 1500+1480. Cadastre seus potes em Ajustes pra descontar o peso deles.</small>`}
    <div class="okbox" id="rSum"></div>
    <div class="warnbox hidden" id="rWarn">Dê um nome e adicione pelo menos um ingrediente.</div>
    <div class="row"><button class="btn sec" id="rCancel">Cancelar</button><button class="btn" id="rSave">Salvar receita</button></div>
    ${d.id ? $t`<div class="links"><button class="linkish warn-t" id="rDel">${icon("trash")} Apagar receita</button></div>` : ""}`);
  backHead();
  const sync = () => {
    d.name = $("#rName").value; d.totalExpr = $("#rTotal").value; d.totalGrams = sumExpr(d.totalExpr); d.servings = num($("#rServ").value) || 1;
    $$("[data-ig]").forEach(x => { const g = num(x.value); if (g > 0) d.items[+x.dataset.ig].grams = g; });
    const c = recipeCalc(d);
    $("#rTotal").placeholder = $t`soma: ${fmt(c.raw, 0)}`;
    if (/[+\-]/.test(d.totalExpr || "") && d.totalGrams) $("#rTotal").title = `= ${fmt(d.totalGrams, 0)} g`;
    $("#rSum").innerHTML = d.items.length
      ? $t`<b>${fmt(c.sum.kcal, 0)} kcal</b> no total · ${fmt(c.total, 0)} g${/[+\-]/.test(d.totalExpr || "") && d.totalGrams ? $t(" pronto (somando e tirando os potes)") : ""}<br><b>1 porção ≈ ${fmt(c.serving, 0)} g · ${fmt(c.sum.kcal / c.servings, 0)} kcal</b><br>${macroChips(scaleNuts(c.sum, 100 / c.servings), {dec: 1})}${c.missing ? $t`<br>⚠️ ${c.missing} ingrediente(s) sem dados (apagado)` : ""}`
      : $t("Adicione os ingredientes pra ver as calorias por porção.");
    $("#rItems").querySelectorAll(".ing").forEach((row, i) => { const p = getProduct(d.items[i].productId); if (p) row.querySelector("small").textContent = fmt(num(p.per100?.kcal) * d.items[i].grams / 100, 0) + " kcal"; });
  };
  sync();
  $("#sheet").oninput = sync;
  $("#sheet").onclick = e => {
    const x = e.target.closest("[data-ix]"); if (x){ sync(); d.items.splice(+x.dataset.ix, 1); recipeSheet(); return; }
    const dv = e.target.closest("[data-idiv]"); if (dv){ sync(); splitSheet(+dv.dataset.idiv); return; }
    const pt = e.target.closest("[data-rpot]"); if (pt){ const el = $("#rTotal"), v = el.value.trim(); el.value = (v || "0") + "-" + pt.dataset.rpot; sync(); }
  };
  const pickIng = () => searchSheet({exclude: d.id, back: recipeSheet, onPick: (pid, p) =>
    portionSheet(pid, p, {grams: p.lastGrams ?? 100, back: pickIng, pick: g => { d.items.push({productId: pid, grams: g, name: p.name}); recipeSheet(); }})});
  $("#rAdd").onclick = () => { sync(); pickIng(); };
  $("#rCancel").onclick = () => { const after = d.after; draft = null; after ? after() : closeSheet(); };
  if ($("#rDel")) $("#rDel").onclick = () => {
    const id = d.id, old = S.products[id];
    delete S.products[id]; save(); draft = null; closeSheet(); renderAll();
    toast($t`Receita “${old.name}” apagada`, {label: $t("Desfazer"), fn: () => { S.products[id] = old; save(); renderAll(); }});
  };
  $("#rSave").onclick = () => {
    sync();
    const name = d.name.trim(), c = recipeCalc(d);
    if (!name || !d.items.length || !c.per100){ $("#rWarn").classList.remove("hidden"); return; }
    const id = d.id || "rec-" + uid(), old = S.products[id] || {};
    const units = [[$t("1 porção"), Math.round(c.serving)]]; if (c.servings > 1) units.push([$t("receita inteira"), Math.round(c.total)]);
    S.products[id] = {...old, name, brand: "", unit: "g", per100: c.per100, units, portion: null, source: "recipe", hasNutrition: true,
      recipe: {items: d.items.map(x => ({productId: x.productId, grams: x.grams, name: getProduct(x.productId)?.name || x.name})), totalGrams: num(d.totalGrams) || null, servings: c.servings},
      lastGrams: old.lastGrams ?? Math.round(c.serving), lastUsed: old.lastUsed || Date.now()};
    const after = d.after; draft = null; save(); toast(d.id ? $t("Receita atualizada") : $t("Receita criada 🍲"));
    if (after) after(); else portionSheet(id, S.products[id]);
  };
}

/* Soma "1500+1480-320" (peso pronto em vários potes, menos os potes) */
function sumExpr(v){
  const t = String(v ?? "").replace(/\s/g, "").replace(/,/g, "."); if (!t) return null;
  if (!/^[+\-]?\d+(\.\d+)?([+\-]\d+(\.\d+)?)*$/.test(t)) return num(t);
  const tot = (t.match(/[+\-]?\d+(\.\d+)?/g) || []).reduce((a, x) => a + parseFloat(x), 0);
  return tot > 0 ? tot : null;
}

/* Usou só uma parte de algo já pronto (ex.: 300 g de um frango que rendeu 900 g) → peso cru proporcional */
function splitSheet(i){
  const d = draft, it = d.items[i], p = getProduct(it.productId);
  openSheet($t`<h2>Usei só uma parte</h2>
    <div class="sub">Pra quando você preparou ${esc(p?.name || $t("o ingrediente"))} uma vez e dividiu entre receitas: o app calcula quanto cru foi pra esta.</div>
    <label class="f">Peso cru que foi pra panela (tudo)</label><input type="number" inputmode="decimal" id="spRaw" value="${it.grams}">
    <div class="grid2">
      <div><label class="f">Ficou pronto (g, tudo)</label><input type="number" inputmode="decimal" id="spDone" placeholder="ex: 900"></div>
      <div><label class="f">Usei nesta receita (g)</label><input type="number" inputmode="decimal" id="spUsed" placeholder="ex: 300"></div>
    </div>
    <div class="okbox" id="spRes">Preencha os pesos.</div>
    <div class="row"><button class="btn sec" id="spBack">Voltar</button><button class="btn" id="spOk">Usar este peso</button></div>`);
  const calc = () => { const raw = num($("#spRaw").value), done = num($("#spDone").value), used = num($("#spUsed").value);
    return raw > 0 && done > 0 && used > 0 && used <= done ? Math.round(raw * used / done * 10) / 10 : null; };
  $("#sheet").oninput = () => { const g = calc(); $("#spRes").innerHTML = g ? $t`Nesta receita: <b>${fmt(g, 0)} g cru</b> (${fmt(num($("#spUsed").value) / num($("#spDone").value) * 100, 0)}% do total)` : $t("Preencha os pesos (o usado não pode passar do pronto)."); };
  $("#spBack").onclick = () => recipeSheet();
  $("#spOk").onclick = () => { const g = calc(); if (!g) return $("#spDone").focus(); it.grams = g; recipeSheet(); toast($t`${p?.name || $t("Ingrediente")}: ${fmt(g, 0)} g cru`); };
}

/* Potes: peso da vasilha vazia pra descontar (Ajustes → Meus potes) */
const pots = () => Array.isArray(S.settings.pots) ? S.settings.pots.filter(t => t && t.name && t.g > 0) : [];
function potsSheet(){
  const list = pots();
  openSheet($t`<h2>Meus potes</h2>
    <div class="sub">Pese cada vasilha vazia uma vez. Depois, ao lançar ou ao pesar uma receita pronta, toque no pote e o app desconta o peso dele.</div>
    <div class="card flat" id="potList">${list.length ? list.map(t => $t`<div class="ing"><div class="nm"><div>${esc(t.name)}</div></div>
      <input type="number" inputmode="decimal" class="mini" data-potg="${esc(t.id)}" value="${t.g}"><span class="u">g</span>
      <button class="round sm" data-potx="${esc(t.id)}" aria-label="Apagar">${icon("x")}</button></div>`).join("") : $t`<div class="empty">Nenhum pote ainda.</div>`}</div>
    <div class="grid2"><div><label class="f">Nome</label><input type="text" id="potN" placeholder="ex: Pyrex grande"></div>
      <div><label class="f">Peso vazio (g)</label><input type="number" inputmode="decimal" id="potG" placeholder="ex: 320"></div></div>
    <div class="row"><button class="btn sec" data-close>Fechar</button><button class="btn" id="potAdd">${icon("plus")} Adicionar pote</button></div>`);
  backHead();
  const put = arr => { S.settings.pots = arr; save(); };
  $("#potList").oninput = e => { const id = e.target.dataset.potg; if (!id) return; const g = num(e.target.value); if (g > 0) put(pots().map(t => t.id === id ? {...t, g} : t)); };
  $("#potList").onclick = e => { const id = e.target.closest("[data-potx]")?.dataset.potx; if (!id) return;
    const old = pots(); put(old.filter(t => t.id !== id)); potsSheet(); toast($t("Pote apagado"), {label: $t("Desfazer"), fn: () => { put(old); potsSheet(); }}); };
  $("#potAdd").onclick = () => { const name = $("#potN").value.trim(), g = num($("#potG").value);
    if (!name) return $("#potN").focus(); if (!(g > 0)) return $("#potG").focus();
    put([...pots(), {id: "pt-" + uid(), name, g}]); potsSheet(); toast(`${name} · ${fmt(g, 0)} g`); };
}

/* =========================================================
   COMBOS — um conjunto de itens que você come junto
   ========================================================= */
function saveComboSheet(date, meal){
  const items = S.entries.filter(e => e.date === date && e.meal === meal && !e.vague); if (!items.length) return;
  openSheet($t`<h2>Salvar como combo</h2><div class="sub">${items.length} itens · ${fmt(totals(items).kcal, 0)} kcal. Depois é só um toque pra adicionar tudo de novo.</div>
    <label class="f">Nome do combo</label><input type="text" id="cName" value="${esc($t`Meu ${MEALS[meal].toLowerCase()}`)}">
    <div class="card flat">${items.map(e => `<div class="ing"><div class="nm"><div>${esc(e.name)}</div><small>${e.grams ? `${fmt(e.grams, 0)} ${esc(e.unit || "g")} · ` : ""}${fmt(e.n?.kcal, 0)} kcal</small></div></div>`).join("")}</div>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="cSave">${icon("layers")} Salvar combo</button></div>`);
  setTimeout(() => { const i = $("#cName"); i?.focus(); i?.select(); }, 60);
  $("#cSave").onclick = () => {
    const name = $("#cName").value.trim() || MEALS[meal];
    S.combos.push({id: "cb-" + uid(), name, meal, items: items.map(e => ({productId: e.productId || null, grams: e.grams, unit: e.unit || "g", name: e.name, n: e.n}))});
    save(); closeSheet(); renderAll(); buzz(); toast($t`Combo “${name}” salvo`);
  };
}
function comboSheet(cid){
  const c = S.combos.find(x => x.id === cid); if (!c) return;
  let meal = pendingMeal ?? c.meal ?? mealByHour();
  const plan = isPlanning(curDate);
  const nutsFor = (it, g) => { const p = it.productId ? getProduct(it.productId) : null; if (p) return scaleNuts(p.per100, g); const f = g / (it.grams || 1); return Object.fromEntries(NUTS.map(n => [n.k, it.n?.[n.k] == null ? null : it.n[n.k] * f])); };
  openSheet($t`<h2>${esc(c.name)}</h2><div class="sub">Desmarque o que não comeu hoje ou ajuste as quantidades.</div>
    <div class="card flat" id="cbItems">${c.items.map((it, i) => `<label class="ing chk"><input type="checkbox" data-ck="${i}" checked><div class="nm"><div>${esc(it.name)}</div><small data-kc="${i}"></small></div>
      <input type="number" inputmode="decimal" class="mini" data-cg="${i}" value="${it.grams || 1}"><span class="u">${it.grams ? esc(it.unit || "g") : "×"}</span></label>`).join("")}</div>
    <div class="combosum" id="cbSum"></div>
    <label class="f">Refeição</label>
    <div class="quick" id="mealPick">${MEALS.map((m, i) => `<button data-m="${i}" class="${i === meal ? "on" : ""}">${m}</button>`).join("")}</div>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="cbAdd"></button></div>`);
  const sel = () => c.items.map((it, i) => ({it, on: $(`[data-ck="${i}"]`).checked, g: num($(`[data-cg="${i}"]`).value) || 0, i}));
  const upd = () => {
    let n = 0; const on = [];
    for (const s of sel()){ const v = nutsFor(s.it, s.g); $(`[data-kc="${s.i}"]`).innerHTML = macroChips(v, {kcal: true}); if (s.on && s.g > 0){ n++; on.push({n: v}); } }
    $("#cbSum").innerHTML = macroChips(totals(on), {kcal: true});
    $("#cbAdd").textContent = n ? `${plan ? $t("Planejar") : $t("Adicionar")} ${n} ${n === 1 ? $t("item") : $t("itens")}` : $t("Nada marcado");
    $("#cbAdd").disabled = !n;
  };
  upd(); $("#cbItems").oninput = upd; $("#cbItems").onchange = upd;
  $("#mealPick").onclick = e => { const b = e.target.closest("[data-m]"); if (!b) return; meal = +b.dataset.m; $("#mealPick").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#cbAdd").onclick = () => {
    const list = sel().filter(s => s.on && s.g > 0).map(s => ({id: uid(), createdAt: Date.now(), date: curDate, name: s.it.name, ...(s.it.grams ? {grams: s.g, unit: s.it.unit || "g"} : {grams: null, unit: "", quick: true}), meal, n: nutsFor(s.it, s.g), productId: s.it.productId || undefined, ...(plan ? {planned: true} : {})}));
    if (!list.length) return;
    for (const e of list) if (e.productId && S.products[e.productId]) S.products[e.productId].lastUsed = Date.now();
    addEntries(list, `${c.name} · ${MEALS[meal]}`);
  };
}
