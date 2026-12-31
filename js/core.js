"use strict";
/* =========================================================
   Meu Dia — núcleo: constantes, utilidades, estado,
   Open Food Facts, folha, toast e navegação (botão voltar).
   Dados salvos só neste aparelho (localStorage).
   Produtos: Open Food Facts (openfoodfacts.org, licença ODbL)
   ========================================================= */

/* ---------- nutrientes ---------- */
const NUTS = [
  {k:"kcal", n:$t("Energia"),              u:"kcal", c:"--kcal", goal:2000, dec:0},
  {k:"prot", n:$t("Proteínas"),            u:"g",    c:"--prot", goal:50,   dec:1},
  {k:"carb", n:$t("Carboidratos"),         u:"g",    c:"--carb", goal:260,  dec:1},
  {k:"acuc", n:$t("dos quais açúcares"),   u:"g",    c:"--acuc", goal:90,   dec:1, sub:true, limit:true},
  {k:"gord", n:$t("Gorduras"),             u:"g",    c:"--gord", goal:70,   dec:1, limit:true},
  {k:"sat",  n:$t("das quais saturadas"),  u:"g",    c:"--sat", goal:20,   dec:1, sub:true, limit:true},
  {k:"fibra",n:$t("Fibras"),               u:"g",    c:"--fib",  goal:25,   dec:1},
  {k:"sal",  n:$t("Sal"),                  u:"g",    c:"--sal",  goal:6,    dec:2, limit:true},
];
const DEFAULT_GOALS = Object.fromEntries(NUTS.map(n => [n.k, n.goal]));
const MEALS = [$t("Café da manhã"), $t("Almoço"), $t("Lanche"), $t("Jantar"), $t("Outros")];
const MEAL_COLORS = ["--move", "--water", "--pink", "--fib", "--sal"]; // só no ícone da refeição
const MEAL_ICONS = ["sun", "bowl", "apple", "moon", "cookie"];
const KCAL_PER_KG = 7700;
const OFF = "https://world.openfoodfacts.org";
const OFF_FIELDS = "code,product_name,product_name_pt,generic_name_pt,brands,nutriments,serving_quantity,serving_size,quantity,product_quantity_unit,image_front_small_url,nutriscore_grade,nova_group";
const REDUCED_MOTION = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = v => { if (v == null || v === "") return null; const x = typeof v === "string" ? parseFloat(v.replace(",", ".")) : +v; return Number.isFinite(x) ? x : null; };
const fmt = (v, d = 1) => v == null || !Number.isFinite(v) ? "—" : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString(EN ? LOCALE : "pt-PT", {maximumFractionDigits: d});
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const icon = (n, cls = "") => `<svg class="ic${cls ? " " + cls : ""}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const fmtDay = (s, o = {day: "numeric", month: "short"}) => parseYmd(s).toLocaleDateString(LOCALE, o).replace(/\./g, "");

/* ---------- macros na tela: a letra na cor + o número, igual em todo lugar ---------- */
const MACROS = [["prot", "P", $t("Proteína")], ["carb", "C", $t("Carbo")], ["gord", FAT, $t("Gordura")]];
const macroTag = k => { const l = MACROS.find(m => m[0] === k)[1]; return `<i class="mq ${k[0]}" aria-hidden="true">${l}</i>`; };
/** 🔥 635 [P] 35 [C] 90 [G] 15 — n = nutrientes; kcal: mostra as calorias antes; dec: casas decimais */
function macroChips(n, {kcal = false, dec = 0} = {}){
  const v = k => { const x = num(n?.[k]); return x == null ? "–" : fmt(x, dec); };
  return `<span class="mch">${kcal ? `<span title="${$t("Calorias")}">${icon("flame")}${v("kcal")}</span>` : ""}${MACROS.map(([k, , l]) =>
    `<span title="${l}">${macroTag(k)}<span class="vhs">${l} </span>${v(k)}</span>`).join("")}</span>`;
}

function scaleNuts(per100, g){ const o = {}; for (const n of NUTS){ const v = num(per100?.[n.k]); o[n.k] = v == null ? null : v * g / 100; } return o; }
function totals(list){ const t = Object.fromEntries(NUTS.map(n => [n.k, 0])); for (const e of list) for (const n of NUTS){ const v = num(e.n?.[n.k]); if (v != null) t[n.k] += v; } return t; }
function eanValid(code){
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const d = code.split("").map(Number), check = d.pop();
  const sum = d.reverse().reduce((s, x, i) => s + x * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - sum % 10) % 10 === check;
}
function mealByHour(){ const h = new Date().getHours() + new Date().getMinutes() / 60; return h < 11 ? 0 : h < 15.5 ? 1 : h < 18.5 ? 2 : h < 22.5 ? 3 : 4; }
function groupByDate(list){ const m = new Map(); for (const e of list){ if (!m.has(e.date)) m.set(e.date, []); m.get(e.date).push(e); } return m; }
/** regressão linear simples: pontos [{x, y}] → {slope, at(x)} */
function regress(pts){
  const n = pts.length; if (n < 2) return null;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n;
  let sxy = 0, sxx = 0; for (const p of pts){ sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; }
  if (!sxx) return null;
  const slope = sxy / sxx;
  return {slope, at: x => my + slope * (x - mx)};
}

/* ---------- armazenamento local ---------- */
const KEY = "meudia:v1";
const DEFAULT_MEAL_TIMES = ["08:00", "13:00", "17:00", "20:00"]; // café, almoço, lanche, jantar (Outros sem horário)
const DEFAULT_SETTINGS = {theme: "dark", palette: "grafite", diary: "simples", waterGoal: 2000, waterStep: 250, lastExport: null, mealTimes: DEFAULT_MEAL_TIMES};
function normalize(d){
  const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const arr = v => Array.isArray(v) ? v : [];
  const objOf = (v, ok) => Object.fromEntries(Object.entries(obj(v)).filter(([, x]) => ok(x)));
  d = obj(d);
  return {
    products: obj(d.products),
    entries: arr(d.entries).filter(e => e && typeof e.date === "string"),
    weights: arr(d.weights).filter(w => w && typeof w.date === "string" && Number.isFinite(+w.kg)),
    goals: {...DEFAULT_GOALS, ...obj(d.goals)},
    profile: obj(d.profile),
    water: obj(d.water),
    combos: arr(d.combos).filter(c => c && Array.isArray(c.items)),
    train: obj(d.train),
    workouts: objOf(d.workouts, w => w && typeof w.date === "string" && Array.isArray(w.items)),
    routines: objOf(d.routines, r => r && Array.isArray(r.days)),
    exercises: objOf(d.exercises, x => x && typeof x === "object"),
    days: objOf(d.days, x => x && typeof x === "object"),   // por data: {completo?, fome? (1–5), energia? (1–5), nota?, supl? {id: doses}}
    tips: objOf(d.tips, x => x && typeof x === "object" && typeof x.text === "string"), // dicas gravadas pelo Claude: {id, date, ate?, title, text, cat}
    periods: arr(d.periods).filter(p => p && /^\d{4}-\d{2}-\d{2}$/.test(p.start) && (!p.end || (/^\d{4}-\d{2}-\d{2}$/.test(p.end) && p.end >= p.start))),
    settings: {...DEFAULT_SETTINGS, ...obj(d.settings), mealTimes: mealTimesOf(obj(d.settings).mealTimes)},
  };
}
const isTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || "");
function mealTimesOf(v){ return DEFAULT_MEAL_TIMES.map((t, i) => isTime(v?.[i]) ? v[i] : t); }
/* ---------- junção em 3 vias: base × local × outro (item a item) ----------
   Usada pela sincronização (base = última versão sincronizada, outro = GitHub)
   e entre abas (base = o que esta aba viu por último, outro = o que outra aba gravou). */
/** JSON com as chaves dos objetos em ordem: dois dados iguais dão sempre o mesmo texto */
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(kk => [kk, x[kk]])) : x);
const jstr = canon;
function merge3(b = {}, l = {}, r = {}, prefer = "local"){
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])){
    const bv = jstr(b[k]), lv = jstr(l[k]), rv = jstr(r[k]);
    let v;
    if (lv === rv) v = l[k];
    else if (lv === bv) v = r[k];          // só o outro lado mudou (ou apagou)
    else if (rv === bv) v = l[k];          // só aqui mudou (ou apagou)
    else if (l[k] === undefined) v = r[k]; // apagado de um lado, editado do outro: a edição ganha
    else if (r[k] === undefined) v = l[k];
    else v = prefer === "remote" ? r[k] : l[k];
    if (v !== undefined) out[k] = v;
  }
  return out;
}
/** água: se os dois lados mudaram o mesmo dia, soma o que cada um acrescentou */
function mergeWater(b, l = {}, r = {}, prefer){
  const out = merge3(b || {}, l, r, prefer);
  if (!b) return out; // sem base (1ª sincronização) não dá pra saber o que cada lado somou
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])){
    const bv = +b[k] || 0, lv = +l[k] || 0, rv = +r[k] || 0;
    if (lv !== bv && rv !== bv && lv !== rv){ const v = Math.max(0, Math.round(lv + rv - bv)); if (v) out[k] = v; else delete out[k]; }
  }
  return out;
}
const byKey = (list, f) => Object.fromEntries((list || []).map(x => [f(x), x]));
const entryKey = e => e.id || "~" + JSON.stringify(e);
const LIST_KEYS = {entries: entryKey, weights: w => w.date, periods: p => p.start, combos: c => c.id || "~" + JSON.stringify(c)};
/** treinos (por id), planos e exercícios próprios: chegaram depois, versões antigas do app e da ferramenta não conhecem */
const NEW_KEYS = ["workouts", "routines", "exercises", "days", "tips"];
/** coleções que são objetos {id: item} e contam item a item na trava de apagar */
const OBJ_LISTS = ["products", ...NEW_KEYS];
/** um documento gravado por uma versão antiga não tem as chaves novas: isso não quer dizer "apagou tudo", e sim "não sabia delas".
    Usa o que se tinha visto (base) no lugar, pra junção não apagar os treinos. */
function fillMissing(raw, from){
  if (raw && typeof raw === "object" && from) for (const k of NEW_KEYS) if (!(k in raw) && from[k]) raw[k] = from[k];
  return raw;
}
/* ---------- treinos: os dois lados mexeram no mesmo treino (ex.: ela marca séries no celular enquanto o Claude lança
   outras) → junta exercício por exercício e série por série, em vez de um lado apagar o que o outro fez.
   Série feita é reconhecida pela hora em que foi marcada (at). */
const setKey = s => s && s.done && s.at ? "a" + s.at + ":" + s.kg + "x" + s.reps : null;
function mergeSets(b = [], l = [], r = [], prefer){
  const [P, O] = prefer === "remote" ? [r, l] : [l, r];
  const inB = new Set(b.map(setKey).filter(Boolean)), inO = new Set(O.map(setKey).filter(Boolean)), inP = new Set(P.map(setKey).filter(Boolean));
  // séries feitas que o outro lado apagou (existiam na base) saem; as que só o outro lado tem entram
  const at = (list, k) => list.find(s => setKey(s) === k);
  const keep = P.filter(s => { const k = setKey(s); return !k || !inB.has(k) || inO.has(k); })
    .map(s => { const k = setKey(s), o = k && at(O, k), p = k && at(b, k); return o && p && jstr(s) === jstr(p) ? o : s; }); // drop, falha, parciais… postos só do outro lado
  const add = O.filter(s => { const k = setKey(s); return k && !inB.has(k) && !inP.has(k) && !keep.some(x => x.done && x.at === s.at); }); // os dois corrigiram a mesma série: vale a do lado preferido, sem duplicar
  if (!add.length) return keep;
  const done = [...keep.filter(s => s.done), ...add].sort((x, y) => (x.at || 0) - (y.at || 0)), pend = keep.filter(s => !s.done);
  // cada série nova do outro lado ocupa o lugar de uma ainda por fazer; correção de uma que já existia (mesma hora) não ocupa
  const fresh = add.filter(s => !b.some(x => x.done && x.at === s.at)).length;
  return [...done, ...pend.slice(0, Math.max(0, pend.length - fresh))];
}
function mergeWorkout(b, l, r, prefer){
  b = b || {};
  const items = (o) => Object.fromEntries((o.items || []).map(it => [it.id, it]));
  const bi = items(b), li = items(l), ri = items(r), mi = merge3(bi, li, ri, prefer);
  for (const id of Object.keys(mi)) if (li[id] && ri[id] && jstr(li[id]) !== jstr(ri[id]) && jstr(li[id]) !== jstr(bi[id]) && jstr(ri[id]) !== jstr(bi[id])){
    const bare = ({sets, ...x} = {}) => x; // campo por campo: o Claude trocou o exercício enquanto ela marcava uma série
    mi[id] = {...merge3(bare(bi[id]), bare(li[id]), bare(ri[id]), prefer), sets: mergeSets(bi[id]?.sets, li[id].sets, ri[id].sets, prefer)};
  }
  // ordem dos exercícios: vale a de quem mudou (se os dois mudaram, a do lado preferido)
  const ids = o => (o.items || []).map(it => it.id), seq = o => ids(o).filter(x => bi[x] && li[x] && ri[x]).join(), moved = o => seq(o) !== seq(b);
  const first = moved(l) === moved(r) ? (prefer === "remote" ? r : l) : moved(r) ? r : l, order = [...ids(first), ...ids(first === l ? r : l)];
  const cardio = o => Object.fromEntries((o.cardio || []).map((c, i) => [c.id || "~" + i, c]));
  const cm = merge3(cardio(b), cardio(l), cardio(r), prefer), corder = [...(l.cardio || []), ...(r.cardio || [])].map((c, i) => c.id);
  const rest = k => Object.fromEntries(Object.entries(k).filter(([x]) => x !== "items" && x !== "cardio"));
  const top = merge3(rest(b), rest(l), rest(r), prefer);
  // treino "terminado" de um lado e com série nova do outro: continua aberto se quem tem a série nova não fechou
  return {...top, items: [...new Set(order)].filter(id => mi[id]).map(id => mi[id]), cardio: [...new Set(corder.filter(Boolean))].filter(id => cm[id]).map(id => cm[id]).concat(Object.entries(cm).filter(([k]) => k.startsWith("~")).map(([, c]) => c))};
}
function mergeWorkouts(b = {}, l = {}, r = {}, prefer){
  const out = merge3(b, l, r, prefer);
  for (const id of Object.keys(out)) if (l[id] && r[id] && jstr(l[id]) !== jstr(r[id]) && jstr(l[id]) !== jstr(b[id]) && jstr(r[id]) !== jstr(b[id]))
    out[id] = mergeWorkout(b[id], l[id], r[id], prefer);
  return out;
}
/** dia mexido dos dois lados (ex.: creatina marcada no celular e fome anotada no computador): junta campo por campo */
function mergeDays(b = {}, l = {}, r = {}, prefer){
  const out = merge3(b, l, r, prefer);
  for (const d of Object.keys(out)) if (l[d] && r[d] && jstr(l[d]) !== jstr(r[d])){
    const x = merge3(b[d], l[d], r[d], prefer), supl = merge3(b[d]?.supl, l[d].supl, r[d].supl, prefer);
    if (Object.keys(supl).length) x.supl = supl; else delete x.supl;
    if (Object.keys(x).length) out[d] = x; else delete out[d];
  }
  return out;
}
function mergeDocs(b, l, r, prefer){
  const hasBase = !!b; b = b || {};
  const out = {};
  for (const [k, f] of Object.entries(LIST_KEYS)) out[k] = Object.values(merge3(byKey(b[k], f), byKey(l[k], f), byKey(r[k], f), prefer));
  for (const k of ["products", "train", "goals", "profile", "settings", ...NEW_KEYS]) out[k] = k === "workouts" ? mergeWorkouts(b[k], l[k], r[k], prefer) : k === "days" ? mergeDays(b[k], l[k], r[k], prefer) : merge3(b[k], l[k], r[k], prefer);
  out.water = mergeWater(hasBase ? b.water || {} : null, l.water, r.water, prefer);
  out.entries.sort((x, y) => x.date.localeCompare(y.date) || (x.createdAt || 0) - (y.createdAt || 0) || String(x.id).localeCompare(String(y.id)));
  out.weights.sort((x, y) => x.date.localeCompare(y.date));
  out.periods.sort((x, y) => x.start.localeCompare(y.start));
  return out;
}

/* ---------- o que foi apagado de propósito neste navegador (7 dias) ----------
   A sincronização só aceita apagar muita coisa do GitHub se veio daqui. */
const DELETED_KEY = "meudia:deleted", DELETED_DAYS = 7;
/** chaves de cada item: "entries:<id>", "products:<id>", "weights:<data>"… */
function itemKeys(d){
  const ks = new Set();
  for (const [k, f] of Object.entries(LIST_KEYS)) for (const x of d?.[k] || []) ks.add(k + ":" + f(x));
  for (const k of OBJ_LISTS) for (const id of Object.keys(d?.[k] || {})) ks.add(k + ":" + id);
  return ks;
}
function deletedMarks(){
  let m = {}; try { m = JSON.parse(localStorage.getItem(DELETED_KEY)) || {}; } catch {}
  const old = Date.now() - DELETED_DAYS * 864e5;
  for (const k in m) if (m[k] < old) delete m[k];
  return m;
}
function markDeleted(keys){
  keys = [...keys]; if (!keys.length) return;
  const m = deletedMarks(), now = Date.now();
  for (const k of keys) m[k] = now;
  try { localStorage.setItem(DELETED_KEY, JSON.stringify(m)); } catch {}
}

/* ---------- várias abas: cada uma tem S na memória, mas o localStorage é um só ---------- */
const BROKEN_KEY = "meudia:estragado"; // cópia do que não deu pra ler
let tabSeen = null; // o texto do localStorage que esta aba leu ou gravou por último
function load(){
  let d = {};
  try { tabSeen = localStorage.getItem(KEY); d = JSON.parse(tabSeen || "{}"); }
  catch { // texto estragado: guarda uma cópia antes que o próximo save escreva por cima, e a sincronização volta a juntar tudo do zero
    try { if (tabSeen){ localStorage.setItem(BROKEN_KEY, tabSeen); localStorage.removeItem("meudia:syncbase"); } } catch {}
  }
  return normalize(d);
}
let S = load();
/** se outra aba gravou depois desta, junta o que ela fez com o que está aqui (em vez de sobrescrever ou apagar) */
function refreshFromStorage(prefer = "remote"){
  let raw; try { raw = localStorage.getItem(KEY); } catch { return false; }
  if (!raw || raw === tabSeen) return false;
  let other, base = null;
  try { if (tabSeen) base = normalize(JSON.parse(tabSeen)); } catch {}
  try { other = normalize(fillMissing(JSON.parse(raw), base || S)); } catch { return false; }
  S = normalize(mergeDocs(base, S, other, prefer));
  tabSeen = raw;
  return true;
}
function writeLocal(){
  const raw = JSON.stringify(S);
  localStorage.setItem(KEY, raw);
  tabSeen = raw;
}
function save(){
  let before = null; try { before = JSON.parse(tabSeen || "null"); } catch {}
  refreshFromStorage("local"); // o que esta aba acabou de fazer ganha
  if (before){ const now = itemKeys(S); markDeleted([...itemKeys(before)].filter(k => !now.has(k))); } // apagado aqui ou em outra aba: de propósito
  try { writeLocal(); }
  catch { setTimeout(() => toast($t("Não consegui salvar (armazenamento cheio?). Exporte um backup nos ajustes.")), 60); } // depois do "Salvo" de quem chamou, pra não ficar escondido por ele
  if (typeof syncSoon === "function") syncSoon();
}
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

/* ---------- desenhar nunca atrapalha salvar ----------
   Um erro ao desenhar a tela não pode parar quem acabou de gravar (a folha ficava aberta, sem aviso, e cada toque gravava de novo).
   O último erro fica guardado neste aparelho e aparece em Ajustes > Backup. */
const ERROR_KEY = "meudia:erro";
function safely(where, fn){
  try { return fn(); }
  catch (e){
    console.error(where, e);
    try { localStorage.setItem(ERROR_KEY, JSON.stringify({at: Date.now(), where, msg: String(e?.message || e).slice(0, 200)})); } catch {}
  }
}
const lastError = () => { try { return JSON.parse(localStorage.getItem(ERROR_KEY)); } catch { return null; } };

/* ---------- comido × planejado, hábitos, sequência ---------- */
const eatenEntries = () => S.entries.filter(e => !e.planned);
const PLAN_AHEAD = 60; // dá pra planejar até 60 dias pra frente
const lastDay = () => addDays(today(), PLAN_AHEAD);
let planMode = false;  // a folha aberta está planejando (mesmo pra hoje)
let pendingPlan = null; // id de um planejado sem quantidade que está virando comida de verdade
const isPlanning = d => planMode || d > today();
const mealTime = i => S.settings.mealTimes?.[i] || "";
/** planejado só com o nome ("arroz e frango"), sem quantidade nem calorias */
function makeVague(name, meal, date){
  return {id: uid(), createdAt: Date.now(), date, meal, name, planned: true, vague: true, grams: null, unit: "", n: Object.fromEntries(NUTS.map(x => [x.k, null]))};
}
function loggedDates(){ return new Set(eatenEntries().map(e => e.date)); }
/** sequência atual (conta hoje se já registrou, senão termina ontem) e recorde */
function streaks(dates){
  const t = today();
  let cur = 0, d = dates.has(t) ? t : addDays(t, -1);
  while (dates.has(d)){ cur++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const s of [...dates].sort()){ run = prev && daysBetween(prev, s) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = s; }
  return {cur, best};
}
const TRAIN_TYPES = [["musc", $t("Musculação"), "dumbbell"], ["cardio", $t("Cardio"), "run"], ["esporte", $t("Esporte"), "ball"], ["outro", $t("Outro"), "bolt"]];
/** grupos musculares da musculação: S.train[d] = {type: "musc", muscles: ["peito", "triceps"]} */
const MUSCLES = [["peito", $t("Peito")], ["costas", $t("Costas")], ["ombro", $t("Ombros")], ["biceps", $t("Bíceps")], ["triceps", $t("Tríceps")], ["quadriceps", $t("Quadríceps")],
  ["posterior", $t("Posterior de coxa")], ["gluteo", $t("Glúteos")], ["adutor", $t("Adutores")], ["panturrilha", $t("Panturrilha")], ["abdomen", $t("Abdômen")], ["corpo", $t("Corpo todo")]];
const muscleNames = tr => (Array.isArray(tr?.muscles) ? tr.muscles : []).map(m => MUSCLES.find(x => x[0] === m)?.[1]).filter(Boolean);
/** último dia (até 'before', sem contar ele) em que cada músculo foi treinado */
function muscleLast(before = "9999-12-31"){
  const last = {};
  for (const [d, tr] of Object.entries(S.train)) if (d < before && Array.isArray(tr?.muscles)) for (const m of tr.muscles) if (!last[m] || d > last[m]) last[m] = d;
  return last;
}
function habitDay(d, logged = loggedDates()){
  return {train: !!S.train[d], water: (S.water[d] || 0) >= (S.settings.waterGoal || 2000), log: logged.has(d)};
}
function habitDates(k){
  if (k === "train") return new Set(Object.keys(S.train));
  if (k === "water") return new Set(Object.keys(S.water).filter(d => S.water[d] >= (S.settings.waterGoal || 2000)));
  return loggedDates();
}

/* ---------- ciclo menstrual ---------- */
const PERIOD_CAP = 10; // menstruação sem fim registrado: conta no máximo 10 dias
function periodsSorted(){ return [...S.periods].sort((a, b) => a.start.localeCompare(b.start)); }
function periodEnd(p){ if (p.end) return p.end; const cap = addDays(p.start, PERIOD_CAP - 1), t = today(); return t < cap ? t : cap; }
function onPeriod(d){ return tracksCycle() && S.periods.some(p => p.start <= d && d <= periodEnd(p)); }
function openPeriod(){ const l = periodsSorted().at(-1); return l && !l.end && daysBetween(l.start, today()) < PERIOD_CAP ? l : null; }
/** dia do ciclo, média, previsão (só com 3+ ciclos completos) e fase aproximada */
function cycleInfo(d = today()){
  if (!tracksCycle()) return null;
  const all = periodsSorted(), before = all.filter(p => p.start <= d);
  if (!before.length) return null;
  const last = before.at(-1), day = daysBetween(last.start, d) + 1;
  const lens = []; for (let i = 1; i < all.length; i++) lens.push(daysBetween(all[i - 1].start, all[i].start));
  const recent = lens.slice(-6), avg = recent.length ? Math.round(recent.reduce((s, x) => s + x, 0) / recent.length) : null;
  const ended = all.filter(p => p.end), bleedLen = ended.length ? Math.round(ended.reduce((s, p) => s + daysBetween(p.start, p.end) + 1, 0) / ended.length) : 5;
  const canPredict = lens.length >= 3, lastStart = all.at(-1).start;
  const next = canPredict ? addDays(lastStart, avg) : null;
  const bleeding = onPeriod(d);
  let phase = bleeding ? "menstruação" : null, preMenstrual = false;
  if (!bleeding && canPredict && last.start === lastStart){
    const toNext = daysBetween(d, next);
    preMenstrual = toNext >= 0 && toNext <= 10;
    phase = day > avg - 14 ? "lútea" : "folicular";
  }
  return {start: last.start, day, lens, avg, bleedLen, canPredict, next, bleeding, phase, preMenstrual, lastLen: lens.at(-1) ?? null};
}
function predictedPeriod(d){
  const c = cycleInfo(); if (!c?.canPredict || d <= today() || onPeriod(d)) return false;
  return d >= c.next && d <= addDays(c.next, c.bleedLen - 1);
}

/* ---------- cru × cozido: rendimento = peso cozido ÷ peso cru ---------- */
const YIELDS = [
  [2.8, $t("Arroz"), /\barroz\b/],
  [2.3, $t("Massa"), /\b(massa|esparguete|spaghetti|macarr|penne|fusilli|talharim|lasanha|cuscuz|couscous|noodle)/],
  [2.5, $t("Feijão, grão, lentilha (secos)"), /\b(feij|grao|grão|lentilha|ervilha seca|gr[aã]o-de-bico)/],
  [2.6, $t("Quinoa, bulgur"), /\b(quinoa|quinua|bulgur|trigo)/],
  [0.75, $t("Carne vermelha ou moída"), /\b(carne|bovin|vaca|novilho|porco|su[ií]n|picad|mo[ií]d|hamb[uú]rguer|burger|almôndega|almondega|lombo|bife)/],
  [0.7, $t("Frango ou peru"), /\b(frango|galinha|peru|chicken|turkey|aves?)\b/],
  [0.8, $t("Peixe"), /\b(peixe|salm[aã]o|bacalhau|pescada|atum fresco|dourada|robalo|tilápia|tilapia|merluza)/],
];
function guessYield(name){
  const n = norm(name);
  if (/\bcozid|\bassad|\bgrelhad|\bfrit|\benlatad|\bem lata|\bao natural/.test(n)) return null; // já está pronto
  return YIELDS.find(y => y[2].test(n))?.[0] ?? null;
}
const productYield = p => !p || p.cooked === 0 ? null : num(p.cooked) || (!p.generic && !p.recipe ? guessYield(p.name) : null);

/* ---------- produtos ---------- */
const GENERICS = (window.GENERIC_FOODS || []).map((r, i) => ({
  id: "gen-" + i, name: $t(r[0]), pt: r[0], generic: true, unit: "g",
  per100: {kcal:r[1], prot:r[2], carb:r[3], acuc:r[4], gord:r[5], sat:r[6], fibra:r[7], sal:r[8]},
  units: (r[9] || []).map(([l, g]) => [$t(l), g]), ...(r[10]?.est ? {est: true} : {}),
}));
function getProduct(id){ return S.products[id] || GENERICS.find(g => g.id === id) || null; }
const entryName = p => p.brand && !p.name.includes(p.brand) ? `${p.name} · ${p.brand}` : p.name;
/** grams = o que foi pesado; cooked = pesado cozido (usa o rendimento do produto pra voltar ao peso cru do rótulo) */
function makeEntry(id, p, grams, meal, date, {cooked = false, planned = false} = {}){
  const raw = cooked ? grams / (productYield(p) || 1) : grams;
  const e = {id: uid(), createdAt: Date.now(), date, name: entryName(p), grams, unit: p.unit || "g", meal, n: scaleNuts(p.per100, raw), productId: id};
  if (cooked) e.cooked = true;
  if (planned) e.planned = true;
  if (p.est) e.est = true; // comida de fora com valores típicos: fica marcada como estimada (≈)
  return e;
}
function thumb(p){
  if (p?.image) return `<img src="${esc(p.image)}" alt="" loading="lazy" class="thumb">`;
  return `<div class="thumb">${icon(p?.recipe ? "pot" : p?.generic ? "bowl" : "box")}</div>`;
}
function badges(p){
  let h = "";
  if (p?.nutriscore) h += `<span class="ns ns-${p.nutriscore}" title="Nutri-Score ${p.nutriscore.toUpperCase()}">${p.nutriscore.toUpperCase()}</span>`;
  if (p?.nova) h += `<span class="nova nova-${p.nova}" title="NOVA ${p.nova}: ${["", $t("in natura / minimamente processado"), $t("ingrediente culinário"), $t("processado"), $t("ultraprocessado")][p.nova]}">NOVA ${p.nova}</span>`;
  return h;
}

/* ---------- Open Food Facts ---------- */
async function fetchJSON(url, ms = 12000){
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, {signal: ac.signal}); if (!r.ok) throw new Error("http " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
function fromOFF(p){
  const n = p.nutriments || {};
  const g = k => num(n[k + "_100g"]);
  let kcal = g("energy-kcal");
  if (kcal == null){ const kj = g("energy-kj") ?? g("energy"); if (kj != null) kcal = kj / 4.184; }
  let sal = g("salt"); if (sal == null){ const so = g("sodium"); if (so != null) sal = so * 2.5; }
  const per100 = {kcal, prot:g("proteins"), carb:g("carbohydrates"), acuc:g("sugars"), gord:g("fat"), sat:g("saturated-fat"), fibra:g("fiber"), sal};
  const name = (p.product_name_pt || p.product_name || p.generic_name_pt || "").trim();
  const brand = (p.brands || "").split(",")[0].trim();
  const unit = /^(ml|cl|l)$/i.test(p.product_quantity_unit || "") || /\d\s*(ml|cl|l)\b/i.test(p.quantity || "") ? "ml" : "g";
  return {
    name: name || brand || $t("Produto ") + p.code, brand, code: p.code, unit,
    per100, portion: num(p.serving_quantity), servingLabel: p.serving_size || null,
    image: p.image_front_small_url || null, source: "off",
    nutriscore: /^[a-e]$/.test(p.nutriscore_grade || "") ? p.nutriscore_grade : null,
    nova: [1, 2, 3, 4].includes(+p.nova_group) ? +p.nova_group : null,
    hasNutrition: kcal != null,
  };
}
async function offProduct(code){
  const j = await fetchJSON(`${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}&lc=pt`);
  if (j.status !== 1 || !j.product) return null;
  return fromOFF({...j.product, code: j.product.code || code});
}
async function offSearch(q){
  const url = `${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&lc=pt&sort_by=unique_scans_n`
    + `&tagtype_0=countries&tag_contains_0=contains&tag_0=portugal&fields=${OFF_FIELDS}`;
  const j = await fetchJSON(url, 15000);
  return (j.products || []).map(fromOFF).filter(p => p.hasNutrition);
}

/* =========================================================
   NAVEGAÇÃO: o botão voltar fecha folha/scanner em vez de sair
   ========================================================= */
const nav = {pending: false, repush: false};
function navOpen(){
  if (nav.pending){ nav.repush = true; return; }
  if (!history.state?.ov) history.pushState({ov: 1}, "");
}
function navClose(){
  if (nav.pending){ nav.repush = false; return; }
  if (history.state?.ov){ nav.pending = true; history.back(); }
}

/* ---------- folha (modal inferior) ---------- */
let sheetBack = null; // página dos ajustes de onde a folha veio
function backHead(){
  const h = $("#sheet h2"); if (sheetBack == null || !h || $("#setBack")) return;
  const w = document.createElement("div"); w.className = "sethead"; h.before(w);
  w.innerHTML = `<button class="round sm ghost" id="setBack" aria-label="${$t("Voltar")}">${icon("left")}</button>`; w.append(h);
  const to = sheetBack; $("#setBack").onclick = () => settingsSheet(to);
}
let sheetOpen = false, pendingMeal = null;
function openSheet(html){
  const sh = $("#sheet");
  sh.onclick = sh.oninput = sh.onchange = null; sh.style.transform = "";
  sh.innerHTML = `<div class="handle" aria-hidden="true"></div>` + html;
  sh.scrollTop = 0;
  if (!sheetOpen){ sheetOpen = true; $("#veil").classList.add("on"); navOpen(); }
}
function closeSheet(fromPop){
  if (!sheetOpen) return;
  sheetOpen = false; sheetBack = null;
  $("#veil").classList.remove("on"); $("#sheet").innerHTML = ""; $("#sheet").onclick = $("#sheet").oninput = $("#sheet").onchange = null;
  pendingMeal = null; planMode = false; pendingPlan = null;
  if (!fromPop) navClose();
}
$("#veil").addEventListener("click", e => { if (e.target.id === "veil" || e.target.closest("[data-close]")) closeSheet(); });
(() => { // arrastar pra baixo fecha
  const sh = $("#sheet"); let drag = null;
  sh.addEventListener("touchstart", e => {
    if (sh.scrollTop > 0 || e.target.closest("input,select,textarea,.chips,.hscroll")) return;
    drag = {y: e.touches[0].clientY, dy: 0};
  }, {passive: true});
  sh.addEventListener("touchmove", e => {
    if (!drag) return;
    drag.dy = e.touches[0].clientY - drag.y;
    if (drag.dy > 0){ sh.style.transition = "none"; sh.style.transform = `translateY(${drag.dy}px)`; }
  }, {passive: true});
  sh.addEventListener("touchend", () => {
    if (!drag) return;
    sh.style.transition = ""; const far = drag.dy > 110; drag = null;
    if (far) closeSheet(); else sh.style.transform = "";
  });
})();
/** menu de ações: items = [{icon, label, sub?, fn, danger?}] */
function actionSheet(title, items, sub){
  openSheet($t`<h2>${esc(title)}</h2>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}<div class="actions">${items.map((it, i) =>
    `<button class="act${it.danger ? " danger" : ""}" data-act="${i}">${icon(it.icon)}<span><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span></button>`).join("")}</div>
    <div class="row"><button class="btn sec" data-close>Fechar</button></div>`);
  $("#sheet").onclick = e => { const b = e.target.closest("[data-act]"); if (b) items[+b.dataset.act].fn(); };
}

/* ---------- toast ---------- */
let toastT = null;
/** action: {label, fn} ou uma lista delas */
function toast(msg, action){
  const t = $("#toast"), acts = !action ? [] : Array.isArray(action) ? action : [action];
  t.innerHTML = `<span>${esc(msg)}</span>${acts.map((a, i) => `<button data-ti="${i}">${esc(a.label)}</button>`).join("")}`;
  t.classList.remove("on"); void t.offsetWidth; t.classList.add("on");
  t.querySelectorAll("button").forEach(b => { b.onclick = () => { t.classList.remove("on"); acts[+b.dataset.ti].fn(); }; });
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), acts.length ? 5000 : 2400);
}

/* ---------- micro-interações ---------- */
const buzz = (ms = 15) => navigator.vibrate?.(ms);
function celebrate(){
  buzz([20, 40, 20]);
  if (REDUCED_MOTION.matches) return;
  const box = document.createElement("div"); box.className = "confetti";
  const cols = ["var(--accent)", "var(--prot)", "var(--carb)", "var(--gord)", "var(--water)"];
  for (let i = 0; i < 28; i++){
    const s = document.createElement("i");
    s.style.cssText = `left:${50 + (Math.random() - .5) * 30}%;background:${cols[i % cols.length]};--dx:${(Math.random() - .5) * 340}px;--dy:${-160 - Math.random() * 260}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 80}ms`;
    box.appendChild(s);
  }
  document.body.appendChild(box); setTimeout(() => box.remove(), 1600);
}
/** anima o número de um elemento até 'to' */
function countUp(el, to, dec = 0){
  const from = num(el.dataset.v) ?? 0; el.dataset.v = to;
  if (REDUCED_MOTION.matches || from === to || !document.body.contains(el)){ el.textContent = fmt(to, dec); return; }
  const t0 = performance.now(), dur = 450;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3; el.textContent = fmt(from + (to - from) * e, dec); if (k < 1 && el.dataset.v == to) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
