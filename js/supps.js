"use strict";
/* =========================================================
   SUPLEMENTOS: a pessoa cadastra o que toma todo dia e marca um quadradinho por dose no Diário.
   settings.supps = [{id, name, n (doses por dia = quadradinhos), dose ("10 g", "1 cápsula"; opcional), since}]
   S.days[data].supl = {id: quantas doses tomou}. Não entra nas calorias.
   ========================================================= */
const SUPP_MAX = 10;
const SUPP_IDEAS = [$t("Creatina"), $t("Ômega 3"), $t("Vitamina D"), $t("Magnésio"), $t("Multivitamínico")];
const supps = () => (Array.isArray(S.settings.supps) ? S.settings.supps : []).filter(s => s && s.id && s.name).map(s => ({...s, n: clamp(Math.round(num(s.n) || 1), 1, SUPP_MAX)}));
const suppTaken = (s, d) => clamp(Math.round(num(dayInfo(d).supl?.[s.id]) || 0), 0, s.n);
/** os do dia: num dia antes do cadastro, só aparece o que foi marcado */
const suppsOn = d => supps().filter(s => !s.since || s.since <= d || suppTaken(s, d) > 0);

function renderSupps(){
  const el = $("#supps"), d = curDate, list = d > today() ? [] : suppsOn(d);
  if (!list.length){ el.innerHTML = ""; return; }
  const all = list.reduce((t, s) => t + s.n, 0), got = list.reduce((t, s) => t + suppTaken(s, d), 0);
  el.innerHTML = `<div class="card supps"><button class="suph" data-supedit aria-label="${$t("Editar suplementos")}">${icon("pill")}<b>${$t("Suplementos")}</b><span>${got}/${all}</span>${icon("right")}</button>${list.map(s => {
    const k = suppTaken(s, d);
    return `<div class="supr"><span><b>${esc(s.name)}</b>${s.dose ? `<small>${s.n > 1 ? `${s.n} × ` : ""}${esc(s.dose)}</small>` : ""}</span><div>${Array.from({length: s.n}, (_, i) =>
      `<button class="tik${i < k ? " on" : ""}" data-sup="${esc(s.id)}" data-i="${i}" aria-pressed="${i < k}" aria-label="${esc(s.name)}: ${i + 1}/${s.n}"><i>${i < k ? icon("check") : ""}</i></button>`).join("")}</div></div>`; }).join("")}</div>`;
}
$("#supps").onclick = e => {
  if (e.target.closest("[data-supedit]")) return settingsSheet("supl");
  const b = e.target.closest("[data-sup]"), s = b && supps().find(x => x.id === b.dataset.sup); if (!s) return;
  const d = curDate, i = +b.dataset.i, k = suppTaken(s, d), supl = {...dayInfo(d).supl}, n = i < k ? k - 1 : k + 1; // cada toque é uma dose a mais ou a menos
  if (n) supl[s.id] = n; else delete supl[s.id];
  setDayInfo(d, {supl: Object.keys(supl).length ? supl : null}); buzz(8); renderSupps();
  $("#supps").querySelector(`[data-sup="${CSS.escape(s.id)}"][data-i="${i}"]`)?.focus({preventScroll: true});
  if (n > k && suppsOn(d).every(x => suppTaken(x, d) === x.n)) toast($t("Todos os suplementos marcados ✓"));
};

/* ---------- cadastro (Ajustes > Suplementos, ou tocando no título do bloco) ---------- */
const suppLine = s => `${s.n}× ${$t("por dia")}${s.dose ? ` · ${s.dose}` : ""}`;
function suppsPage(){
  const list = supps();
  setOpen(setHead($t("Suplementos")) + $t`<div class="sub">O que você toma todo dia. No Diário aparece um quadradinho pra cada dose.</div>
    ${list.length ? `<div class="setlist">${list.map(s => `<button data-supid="${esc(s.id)}">${icon("pill")}<span><b>${esc(s.name)}</b><small>${esc(suppLine(s))}</small></span>${icon("right")}</button>`).join("")}</div>` : `<div class="empty">${$t("Nenhum suplemento ainda.")}</div>`}
    <div class="row"><button class="btn" id="supNew">${icon("plus")} Adicionar suplemento</button></div>
    <div class="note">Suplementos não entram nas calorias.</div>`);
  $("#supNew").onclick = () => suppSheet();
  $("#sheet").onclick = e => { const b = e.target.closest("[data-supid]"); if (b) suppSheet(b.dataset.supid); };
}
function suppSheet(id){
  const s = supps().find(x => x.id === id), have = new Set(supps().map(x => norm(x.name))), ideas = s ? [] : SUPP_IDEAS.filter(x => !have.has(norm(x)));
  const put = list => { S.settings.supps = list; save(); renderAll(); };
  setOpen(setHead(s ? $t("Editar suplemento") : $t("Novo suplemento")) + $t`${ideas.length ? `<div class="quick" id="supIdeas">${ideas.map(x => `<button data-idea="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}
    <label class="f" for="supName">Nome</label><input type="text" id="supName" maxlength="40" autocomplete="off" value="${esc(s?.name || "")}" placeholder="ex: Creatina">
    <div class="grid2"><div><label class="f" for="supN">Doses por dia</label><input type="number" inputmode="numeric" min="1" max="${SUPP_MAX}" id="supN" value="${s?.n ?? 1}"></div>
    <div><label class="f" for="supDose">Quanto em cada dose</label><input type="text" id="supDose" maxlength="24" autocomplete="off" value="${esc(s?.dose || "")}" placeholder="ex: 10 g"></div></div>
    <div class="note" style="text-align:left">Cada dose vira um quadradinho. 2 cápsulas = 2 doses de 1 cápsula; 10 g de uma vez = 1 dose de 10 g.</div>
    <div class="row">${s ? `<button class="btn sec warn-t" id="supDel">${icon("trash")} ${$t("Remover")}</button>` : ""}<button class="btn" id="setSave">Salvar</button></div>`);
  $("#setBack").onclick = () => setLeave(() => settingsSheet("supl"));
  if (ideas.length) $("#supIdeas").onclick = e => { const b = e.target.closest("[data-idea]"); if (!b) return; $("#supName").value = b.dataset.idea; $("#supIdeas").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#setSave").onclick = () => {
    const name = $("#supName").value.trim(), n = num($("#supN").value), dose = $("#supDose").value.trim();
    if (!name) return badField("#supName", $t("Escreva o nome do suplemento"));
    if (!(Number.isInteger(n) && n >= 1 && n <= SUPP_MAX)) return badField("#supN", $t`As doses por dia precisam ficar entre 1 e ${SUPP_MAX}`);
    if (supps().some(y => y.id !== s?.id && norm(y.name) === norm(name))) return badField("#supName", $t`${name} já está na sua lista`);
    const cur = supps(), x = {id: s?.id || "sp-" + uid(), name, n, ...(dose ? {dose} : {}), since: s ? s.since : today()};
    S.settings.supps = cur.some(y => y.id === x.id) ? cur.map(y => y.id === x.id ? x : y) : [...cur, x];
    setSaved("supl", $t`${name} salvo ✓`);
  };
  if (s) $("#supDel").onclick = () => {
    const old = supps(), at = old.findIndex(x => x.id === s.id);
    put(old.filter(x => x.id !== s.id)); settingsSheet("supl");
    toast($t("Suplemento removido"), {label: $t("Desfazer"), fn: () => { const l = supps().filter(x => x.id !== s.id); l.splice(at, 0, s); put(l); if (sheetOpen) settingsSheet("supl"); }});
  };
}
