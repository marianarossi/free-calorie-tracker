"use strict";
/* =========================================================
   TREINO: plano, registro das séries na academia, histórico e progresso.
   Dados (sincronizados, objetos por id pra junção funcionar item a item):
     S.routines  {id: {name, days: [{id, name, items: [{ex, sets, reps: [mín, máx]}]}], next?: {day, at}, createdAt, updatedAt}}
     S.workouts  {id: {id, date, createdAt, updatedAt, name, routineId?, dayId?, done?, finishedAt?,
                       items: [{id, ex, name, muscle, mode, uni?, t?, target?: {sets, reps}, from?,
                                tech?, sets: [{kg, reps, done?, warmup?, at?, half?, fail?, help?, part?, drops?: [{kg, reps, done?}]}]}],
                       cardio: [{id, type, min, kcal?, kcalTotal?, kcalEst?, hr?, effort?, dist?, distEst?, pool?, openWater?, speed?, incline?, note?}]}}
                 cardio: kcal = ativas do relógio, kcalTotal = totais do relógio, kcalEst = estimada sem relógio (Claude);
                 hr = FC média; effort = esforço 1–10 do relógio; dist em metros (distEst = chute); natação: pool (m) e openWater;
                 speed = velocidades em km/h na ordem, incline = inclinações em %, ambos listas. Nada disso entra nas calorias.
                 séries com done = feitas; as outras são o que o app sugeriu e ainda não foi feito
     S.exercises {id: {name, muscle, mode, uni?, t?}} exercícios próprios ("my-…");
                 pros da biblioteca, só {note} (ex.: "banco na posição 4")
   Técnicas de uma série: reps = só as completas e sozinha; half = conseguiu mais meia; fail = foi até a falha; help = reps com ajuda;
     part = parciais; drops = sem descanso, com menos peso. Tudo é UMA série; recorde e gráfico usam reps (+ meia), nunca ajuda, parciais ou drops.
   No plano, cada exercício pode ter tech: {drops?: 1–4, part?: true, help?: true, on?: "all" (padrão: só na última série), fail?: "last" | "all"}.
     O meudia.mjs (meu-dia-dados) grava o mesmo formato: mudou aqui, mude lá.
   Biblioteca e planos prontos: exercises.js. Treino NÃO soma calorias no dia.
   ========================================================= */
const EX_LIB = (window.EXERCISES || []).map(([id, name, muscle, fam, mode, o = {}]) =>
  ({id, name: EX_EN ? name : o.pt || name, muscle, fam: fam.split("|"), mode, c: !!o.c, uni: !!o.u, t: !!o.t, aviso: $t(o.aviso || ""), alt: [name, o.pt]}));
const EX_BY_ID = Object.fromEntries(EX_LIB.map(x => [x.id, x]));
const CARDIO = window.CARDIO_TYPES || [["outro", "Cardio"]];
const cardioNamePt = c => CARDIO.find(t => t[0] === c.type)?.[1] || "Cardio"; // o que vai pros dados
const cardioName = c => $t(cardioNamePt(c));
const cardioIcon = c => c.type === "natacao" ? "swim" : "run";
const SPEED_T = ["caminhada", "corrida", "bike"], INCL_T = ["caminhada", "corrida"];
const listTxt = a => (Array.isArray(a) ? a : a != null ? [a] : []).map(v => fmt(+v, 1)).join(" → ");
function cardioDist(c){
  const m = +c.dist; if (!(m > 0)) return "";
  return (c.distEst ? "~" : "") + (c.type === "natacao" || m < 1000 ? `${fmt(m, 0)} m` : `${fmt(m / 1000, 2)} km`);
}
/** ritmo da natação: tempo por 100 m */
function swimPace(c){
  if (c.type !== "natacao" || !(+c.dist > 0) || !(+c.min > 0)) return "";
  const t = Math.round(c.min * 60 / c.dist * 100);
  return `${c.distEst ? "~" : ""}${Math.floor(t / 60)}'${pad(t % 60)}" /100 m`;
}
/** curto, pras listas: "Natação 56 min, ~350 m" */
const cardioShort = c => `${cardioName(c)} ${c.min} min${cardioDist(c) ? ", " + cardioDist(c) : ""}`;
/** os detalhes que foram anotados (menos o nome) */
function cardioBits(c){
  const laps = c.type === "natacao" && +c.pool > 0 && +c.dist > 0 && !c.openWater ? Math.round(c.dist / c.pool * 10) / 10 : 0;
  return [`${c.min} min`,
    cardioDist(c) + (laps ? ` (${fmt(laps, 1)} × ${c.pool} m)` : ""),
    c.type === "natacao" && c.openWater ? $t("águas abertas") : "",
    swimPace(c),
    c.speed?.length ? `${listTxt(c.speed)} km/h` : "",
    c.incline?.length ? $t`inclinação ${listTxt(c.incline)}%` : "",
    c.kcal ? $t`${c.kcal} kcal no relógio${c.kcalTotal ? $t` (${c.kcalTotal} totais)` : ""}` : c.kcalTotal ? $t`${c.kcalTotal} kcal totais no relógio` : "",
    c.kcalEst ? $t`≈ ${c.kcalEst} kcal estimadas` : "",
    c.hr ? $t`FC ${c.hr}${c.hrMax ? $t` (máx. ${c.hrMax})` : ""}` : "", c.effort ? $t`esforço ${c.effort}/10` : ""].filter(Boolean);
}
/** músculos do treino: os mesmos do hábito do Diário (menos "corpo todo") */
const WMUSCLES = MUSCLES.filter(m => m[0] !== "corpo");
const muscleLabel = k => WMUSCLES.find(m => m[0] === k)?.[1] || $t("Outro");
const MODES = {lado: [$t("kg por lado"), $t("kg/lado")], halter: [$t("kg por halter"), $t("kg/halter")], total: [$t("kg total (máquina, polia, barra)"), "kg"],
  placa: [$t("placa ou nível da máquina"), $t("nível")], corpo: [$t("peso do corpo (+ carga extra)"), "+kg"]};
const incOf = (mode, kg) => mode === "placa" ? 1 : mode === "halter" && kg % 2.5 ? 2 : 2.5;
const REST_C = 150, REST_I = 75; // descanso: compostos 2–3 min, isolados 1–1,5 min

/** nome de um exercício próprio: se foi renomeado pra inglês, o nome em português ficou em pt */
const ownName = x => !EX_EN && x?.pt || x?.name;
function exInfo(id){
  const own = S.exercises[id], lib = EX_BY_ID[id];
  if (lib) return {...lib, note: own?.note || ""};
  if (own?.name) return {id, name: ownName(own), muscle: own.muscle || "peito", fam: [], mode: MODES[own.mode] ? own.mode : "total", c: !!own.c, uni: !!own.uni, t: !!own.t, aviso: "", alt: [own.name, own.pt], note: own.note || "", mine: true};
  return null;
}
/** nome atual do exercício de um treino (os treinos antigos guardam o nome da época, às vezes em português) */
const exName = it => EX_BY_ID[it.ex]?.name || ownName(S.exercises[it.ex]) || it.name || it.ex;
/** a busca acha pelo nome em inglês e em português, seja qual for o da tela */
const exMatches = (x, words) => x.alt.some(n => n && words.every(wd => norm(n).includes(wd)));
const allExercises = () => [...EX_LIB.map(x => exInfo(x.id)), ...Object.keys(S.exercises).filter(id => !EX_BY_ID[id] && S.exercises[id]?.name).map(exInfo)];

/* ---------- contas ---------- */
const workoutsSorted = () => Object.values(S.workouts).sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0));
const doneSets = it => (it.sets || []).filter(s => s.done);
const workSets = it => doneSets(it).filter(s => !s.warmup);
/** conta como treino feito: tem séries, cardio, ou foi marcado "feito" sem séries (quick) */
const wHasData = w => !!w.quick || w.items.some(it => doneSets(it).length) || !!(w.cardio || []).length;
const wSetCount = w => w.items.reduce((n, it) => n + workSets(it).length, 0);
const repsOf = s => (+s.reps || 0) + (s.half ? .5 : 0); // completas e sozinha, com a meia
const e1rm = s => +s.kg > 0 && +s.reps > 0 ? s.kg * (1 + repsOf(s) / 30) : 0; // Epley
/** número que mede a série pra recorde e gráfico: 1RM estimado; nível/tempo/reps quando não há kg */
const metric = (it, s) => it.t || (it.mode === "corpo" && !(+s.kg > 0)) ? repsOf(s) : it.mode === "placa" ? +s.kg || 0 : e1rm(s);
const metricName = it => it.t ? $t("segundos") : it.mode === "corpo" ? $t("repetições") : it.mode === "placa" ? $t("nível") : $t("força (1RM estimado)");
const inVal = v => v == null || v === "" ? "" : EN ? String(v) : String(v).replace(".", ",");
function setTxt(s, it){
  const n = `${s.reps ?? "?"}${s.half ? "½" : ""}`;
  if (it.t) return `${+s.kg > 0 ? fmt(+s.kg, 2) + " kg · " : ""}${n} s`;
  if (it.mode === "corpo" && !(+s.kg > 0)) return `${n} reps`;
  return `${fmt(+s.kg, 2)}×${n}`;
}
/** a série com tudo: "20×8½ falha +3 ajuda +5 parciais → 16×6" */
const doneDrops = s => (s.drops || []).filter(d => d.done);
const techBits = s => [s.fail ? $t("falha") : "", +s.help > 0 ? $t`+${s.help} ajuda` : "", +s.part > 0 ? $t`+${s.part} parciais` : ""].filter(Boolean).join(" ");
const setFull = (s, it) => [setTxt(s, it), techBits(s)].filter(Boolean).join(" ") + doneDrops(s).map(d => " → " + setTxt(d, it)).join("");

/* ---------- técnicas do plano ---------- */
/** só os campos que valem; sem nada marcado = null */
function cleanTech(t){
  if (!t || typeof t !== "object") return null;
  const o = {}, n = Math.round(+t.drops || 0);
  if (n > 0) o.drops = Math.min(4, n);
  if (t.part) o.part = true; if (t.help) o.help = true;
  if (t.on === "all" && (o.drops || o.part || o.help)) o.on = "all";
  if (t.fail === "all" || t.fail === "last") o.fail = t.fail;
  return Object.keys(o).length ? o : null;
}
function techTxt(t){
  t = cleanTech(t); if (!t) return "";
  const x = [t.drops ? `${t.drops} ${t.drops === 1 ? "drop" : "drops"}` : "", t.help ? $t("ajuda") : "", t.part ? $t("parciais") : ""].filter(Boolean);
  return [x.length ? `${x.join(" + ")} ${t.on === "all" ? $t("em todas") : $t("na última")}` : "", t.fail ? (t.fail === "all" ? $t("todas até a falha") : $t("última até a falha")) : ""].filter(Boolean).join(" · ");
}
/** a técnica k ("drops", "part", "help", "fail") vale pra série i? */
function techOn(it, i, k){
  const t = cleanTech(it.tech); if (!t || !t[k] || it.t || it.sets[i]?.warmup) return false;
  return (k === "fail" ? t.fail : t.on) === "all" || i === it.sets.length - 1;
}
/** uns 20% a menos, num peso que existe: 5 → 4 → 3 */
function dropKg(kg, mode){
  kg = +kg; if (!(kg > 0)) return null;
  const st = mode === "placa" ? 1 : kg <= 12 ? 1 : mode === "halter" ? 2 : 2.5;
  return Math.max(.5, Math.min(Math.round(kg * .8 / st) * st, Math.round((kg - st) * 100) / 100));
}
/** peso dos drops que ainda não foram feitos, a partir da série */
function fillDrops(it, s){ let kg = s.kg; for (const d of s.drops || []){ if (!d.done) d.kg = dropKg(kg, it.mode); kg = d.kg; } }
/** a série de trabalho igual a esta na última vez */
function prevSet(it, s, last){ const i = it.sets.filter(x => !x.warmup).indexOf(s); return i < 0 || !last || last.it.mode !== it.mode ? null : last.sets[i] || null; }
/** deixa prontos os drops que o plano pede, com os pesos da última vez se a carga for a mesma */
function planDrops(it, last){
  const n = cleanTech(it.tech)?.drops || 0;
  it.sets.forEach((s, i) => {
    if (s.done) return;
    if (!techOn(it, i, "drops")){ delete s.drops; return; }
    const p = prevSet(it, s, last), old = p && +p.kg === +s.kg ? doneDrops(p) : [];
    s.drops = Array.from({length: n}, (_, j) => ({kg: null, reps: old[j]?.reps ?? null}));
    fillDrops(it, s); s.drops.forEach((d, j) => { if (old[j]) d.kg = old[j].kg; });
  });
}
/** comparação com a mesma série da última vez: {t: "+1½ rep", up} */
function vsLast(it, s, last){
  const p = prevSet(it, s, last); if (!p || it.t) return null;
  const dk = Math.round(((+s.kg || 0) - (+p.kg || 0)) * 100) / 100, dr = repsOf(s) - repsOf(p);
  const sg = v => v > 0 ? "+" : "−", half = v => { const a = Math.abs(v), n = Math.floor(a); return `${n || a === 0 ? n : ""}${a % 1 ? "½" : ""}`; };
  const bits = [dk ? `${sg(dk)}${fmt(Math.abs(dk), 2)}${it.mode === "placa" ? "" : " kg"}` : "", dr ? `${sg(dr)}${half(dr)} ${Math.abs(dr) > 1 ? "reps" : "rep"}` : ""].filter(Boolean);
  return {t: bits.length ? $t`${bits.join(", ")} que da última vez` : $t("igual à última vez"), up: metric(it, s) > metric(it, p) + 1e-9};
}
/** cada exercício do treino contra a última vez que foi feito, pela melhor série */
function wCompare(w){
  const r = {up: 0, same: 0, down: 0};
  for (const it of w.items){
    const last = lastOf(it.ex, w.id, w.date), ws = workSets(it); if (!last || !ws.length || last.it.mode !== it.mode) continue;
    const top = (x, l) => Math.max(...l.map(s => metric(x, s))), d = top(it, ws) - top(last.it, last.sets);
    r[d > 1e-9 ? "up" : d < -1e-9 ? "down" : "same"]++;
  }
  return r.up + r.same + r.down ? r : null;
}
/** a última vez que fez o exercício antes deste treino: {w, it, sets} (só séries válidas) */
function lastOf(ex, skipId, until = "9999-12-31"){
  const ws = workoutsSorted();
  for (let i = ws.length - 1; i >= 0; i--){
    const w = ws[i]; if (w.id === skipId || w.date > until) continue;
    const it = w.items.find(x => x.ex === ex && workSets(x).length);
    if (it) return {w, it, sets: workSets(it)};
  }
  return null;
}
function bestBefore(ex, mode, skipId){
  let b = 0;
  for (const w of Object.values(S.workouts)) if (w.id !== skipId) for (const it of w.items) if (it.ex === ex && it.mode === mode) for (const s of workSets(it)) b = Math.max(b, metric(it, s));
  return b;
}
/** duração do treino: da primeira à última série feita (o treino pode ficar aberto horas no celular), mais o cardio.
    Começou o treino e a primeira série veio até 30 min depois: conta desde o "Começar" (aquecimento).
    Uma pausa de mais de 25 min entre séries não conta inteira (vale 4 min): é série anotada depois, não treino. */
const GAP_MAX = 25 * 6e4, GAP_AS = 4 * 6e4;
function wMinutes(w){
  const ats = w.items.flatMap(it => doneSets(it).map(s => +s.at || 0)).filter(Boolean).sort((a, b) => a - b);
  const cardio = (w.cardio || []).reduce((n, c) => n + (+c.min || 0), 0);
  let m = 0;
  if (ats.length > 1 || (ats.length === 1 && w.createdAt && ats[0] - w.createdAt > 0)){
    const start = w.createdAt && w.createdAt <= ats[0] && ats[0] - w.createdAt < 30 * 6e4 ? w.createdAt : ats[0];
    let ms = 0, prev = start;
    for (const a of ats){ const g = a - prev; ms += g > GAP_MAX ? GAP_AS : g; prev = a; }
    m = Math.round(ms / 6e4);
    if (m < 5) m = 0;
  }
  if (!m && w.watch) m = +w.watch.min || 0; // sem hora das séries: vale o tempo do relógio
  m += cardio;
  return m > 0 && m < 300 ? m : 0;
}
/** hora da última coisa feita no treino (série marcada ou edição) */
const wLastAt = w => Math.max(+w.updatedAt || 0, ...w.items.flatMap(it => doneSets(it).map(s => +s.at || 0)));
const IDLE_CLOSE = 90 * 6e4; // treino aberto sem nada novo por 90 min: fecha sozinho

/* ---------- plano ---------- */
function activeRoutine(){
  return S.routines[S.settings.routine] || Object.values(S.routines).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0] || null;
}
/** o próximo dia do plano (segue a ordem, não o dia da semana). Cada volta do plano começa no dia 1 e o próximo é o
    primeiro dia da volta que ainda não foi feito: fez um fora da ordem (perna no lugar de peito)? o próximo volta pro
    que ficou pra trás e a semana se ajeita sozinha. Repetir um dia que já foi feito na volta começa outra volta.
    r.next = {day, at}: alguém escolheu o próximo à mão; vale até o próximo treino registrado depois disso.
    until: pra um dia passado, conta só os treinos antes dele.
    Mesma regra no meudia.mjs (meu-dia-dados): mudou aqui, mude lá. */
function nextDay(r, until){
  if (!r?.days.length) return null;
  const ws = workoutsSorted().filter(w => w.routineId === r.id && wHasData(w) && r.days.some(d => d.id === w.dayId) && (!until || w.date < until));
  const last = ws.at(-1);
  const pin = !until && r.next && r.days.find(d => d.id === r.next.day);
  if (pin && (!last || (last.createdAt || 0) < (+r.next.at || 0))) return pin;
  const done = roundDone(r, ws);
  return r.days.find(d => !done.has(d.id)) || r.days[0];
}
/** os dias do plano já feitos na volta atual (treinos em ordem) */
function roundDone(r, ws){
  let done = new Set(), prev = null;
  for (const w of ws){
    if (w.dayId === prev) continue; // o mesmo dia registrado duas vezes seguidas conta uma vez
    if (done.has(w.dayId)) done = new Set();
    done.add(w.dayId); prev = w.dayId;
    if (r.days.every(d => done.has(d.id))) done = new Set();
  }
  return done;
}
/** muda um dia do plano de lugar (dir -1 sobe, +1 desce) */
function moveDay(rid, id, dir){
  const R = S.routines[rid], k = R?.days.findIndex(d => d.id === id) ?? -1, j = k + dir;
  if (k < 0 || j < 0 || j >= R.days.length) return false;
  const [d] = R.days.splice(k, 1); R.days.splice(j, 0, d); R.updatedAt = Date.now(); save(); return true;
}
const daySets = d => d.items.reduce((n, x) => n + (+x.sets || 0), 0);

/* ---------- treino aberto ---------- */
let viewId = null, trainHome = false, restOn = null, reorderOn = false;
const openItems = new Set(), closedItems = new Set();
let techSet = null; // a série que mostra os botões de técnica: {it: id, i}
const openWorkout = () => workoutsSorted().filter(w => w.date === today() && !w.done).pop() || null;
function shownWorkout(){
  if (viewId && !S.workouts[viewId]) viewId = null;
  if (viewId) return S.workouts[viewId];
  return trainHome ? null : openWorkout();
}
function trainEnter(){ trainDay = null; trainHome = false; if (viewId && S.workouts[viewId]?.done) viewId = null; }
/** tira as séries que não foram feitas e os exercícios sem nenhuma */
function cleanWorkout(w){
  for (const it of w.items){
    it.sets = doneSets(it);
    for (const s of it.sets) if (s.drops){ s.drops = doneDrops(s); if (!s.drops.length) delete s.drops; }
  }
  w.items = w.items.filter(it => it.sets.length);
}
/** treinos de dias anteriores que ficaram abertos: fecha (sem as séries não feitas) */
function finalizeStale(){
  let changed = false;
  for (const w of Object.values(S.workouts)){
    if (w.done) continue;
    const idle = Date.now() - wLastAt(w);
    // de dias anteriores: espera um pouco (treino que passou da meia-noite); de hoje: 90 min sem nada novo
    if (w.date < today() ? idle < 3 * 36e5 : idle < IDLE_CLOSE) continue;
    if (!wHasData(w)){ if (w.date < today() || !w.items.length) { delete S.workouts[w.id]; changed = true; } continue; }
    const last = Math.max(0, ...w.items.flatMap(it => doneSets(it).map(s => +s.at || 0)));
    cleanWorkout(w); w.done = true; w.finishedAt = last || w.updatedAt || Date.now();
    changed = true;
  }
  if (changed) save();
}
/** ela começou o treino no app e o Claude criou o mesmo dia do plano antes de um ver o outro: vira um treino só.
    Fica o dela; as séries do Claude entram no exercício certo, no lugar das que faltavam. */
function joinTwins(){
  const all = Object.values(S.workouts).filter(w => w.dayId && !w.quick && w.items.length); let changed = false;
  for (const c of all.filter(w => w.by === "claude" && !w.done)){
    const mine = all.find(w => w !== c && w.by !== "claude" && !w.done && w.date === c.date && w.dayId === c.dayId && w.routineId === c.routineId);
    if (!mine) continue;
    for (const it of c.items){
      const ds = doneSets(it); if (!ds.length) continue;
      const to = mine.items.find(x => x.ex === it.ex);
      if (to) to.sets = mergeSets([], to.sets, ds, "local"); else mine.items.push({...it, sets: ds});
    }
    mine.cardio = [...(mine.cardio || []), ...(c.cardio || [])]; mine.updatedAt = Math.max(+mine.updatedAt || 0, +c.updatedAt || 0);
    delete S.workouts[c.id]; if (viewId === c.id) viewId = mine.id; changed = true;
  }
  if (changed) save();
}
/** cada cardio é um treino só dele: tira os que ficaram dentro da musculação (registros antigos, outro aparelho com a versão
    velha) e separa os que estão juntos. O id sai do id do cardio, pra dois aparelhos separando o mesmo não duplicarem.
    Mesma regra no meudia.mjs (meu-dia-dados): mudou aqui, mude lá. */
function splitCardio(){
  let changed = false;
  for (const w of Object.values(S.workouts)){
    const cs = w.cardio || [], keep = w.items.length || w.quick || !w.done ? 0 : 1;
    if (cs.length <= keep) continue;
    cs.slice(keep).forEach((c, i) => {
      const cid = c.id || `${w.id}-${i}`, id = "w-" + cid, at = (w.createdAt || 0) + 1 + i;
      if (!S.workouts[id]) S.workouts[id] = {id, date: w.date, createdAt: at, updatedAt: w.updatedAt || at, finishedAt: at, name: cardioNamePt(c), items: [], cardio: [{...c, id: cid}], done: true};
    });
    w.cardio = cs.slice(0, keep);
    if (w.done && !wHasData(w)) delete S.workouts[w.id]; // só tinha o cardio
    changed = true;
  }
  if (changed) save();
}
function saveW(w){ w.updatedAt = Date.now(); save(); syncSoon(20000); } // na academia: junta as séries num envio só
function makeItem(ex, target, w){
  const x = exInfo(ex) || {id: ex, name: ex, muscle: "peito", mode: "total"};
  const last = lastOf(ex, w.id, w.date), mode = last?.it.mode || x.mode;
  const n = target?.sets || last?.sets.length || 3;
  const sets = Array.from({length: n}, (_, i) => { const p = last?.sets[i] || last?.sets.at(-1); return {kg: p ? p.kg ?? null : null, reps: p ? p.reps ?? null : null}; });
  const it = {id: uid(), ex, name: x.name, muscle: x.muscle, mode, sets};
  if (x.uni) it.uni = true;
  if (x.t) it.t = true;
  if (target) it.target = {sets: +target.sets, reps: [...target.reps]};
  const tech = cleanTech(target?.tech); if (tech && !it.t){ it.tech = tech; planDrops(it, last); }
  return it;
}
function startWorkout(day, r, date = today()){
  const w = {id: "w-" + uid(), date, createdAt: Date.now(), updatedAt: Date.now(), name: day ? day.name : "Treino livre", items: [], cardio: []};
  if (day){ w.routineId = r.id; w.dayId = day.id; w.items = day.items.map(x => makeItem(x.ex, x, w)); }
  S.workouts[w.id] = w; viewId = w.id; trainHome = false;
  openItems.clear(); closedItems.clear();
  saveW(w); buzz(); renderTrain(); window.scrollTo(0, 0);
  if (!day) setTimeout(() => addExercise(w.id), 150);
}
/** músculos de um dia do plano */
const dayMuscles = day => MUSCLES.map(m => m[0]).filter(k => (day?.items || []).some(x => exInfo(x.ex)?.muscle === k));
const planDay = w => S.routines[w.routineId]?.days.find(d => d.id === w.dayId) || null;
/** o treino marca o hábito do dia (musculação com os músculos, ou cardio) se ainda não estiver marcado */
function markHabit(w){
  const date = w.date, bh = habitDay(date), cur = S.train[date];
  const did = w.items.filter(it => doneSets(it).length);
  const mus = did.length ? MUSCLES.map(m => m[0]).filter(k => did.some(it => it.muscle === k)) : w.quick ? dayMuscles(planDay(w)) : [];
  if (did.length || w.quick){
    if (!cur || cur.type !== "musc") S.train[date] = mus.length ? {type: "musc", muscles: mus} : {type: "musc"}; // musculação ganha de cardio/outro
    else if (cur.type === "musc"){
      const u = new Set([...(cur.muscles || []), ...mus]), all = MUSCLES.map(m => m[0]).filter(k => u.has(k));
      if (all.length !== (cur.muscles || []).length) S.train[date] = {...cur, muscles: all};
    }
  } else if ((w.cardio || []).length && !cur) S.train[date] = {type: "cardio"};
  if (!bh.train && habitDay(date).train) habitCheck(date, bh);
}

/** "fiz esse treino": marca um dia do plano como feito, sem séries (conta pra ordem do plano e pro hábito) */
function quickDone(day, r, date = today()){
  const dup = workoutsSorted().find(w => w.date === date && w.dayId === day.id && wHasData(w));
  if (dup){ closeSheet(); toast($t`${$name(day.name)} já está marcado nesse dia`); return; }
  const now = Date.now();
  const w = {id: "w-" + uid(), date, createdAt: now, updatedAt: now, finishedAt: now, name: day.name, routineId: r.id, dayId: day.id, items: [], cardio: [], done: true, quick: true};
  S.workouts[w.id] = w;
  markHabit(w); saveW(w); syncSoon(1500); closeSheet(); renderAll(); buzz([12, 40, 12]);
  toast(`${$name(day.name)} ✓`, {label: $t("Registrar séries"), fn: () => fillWorkout(w.id)});
}
/** abre um treino marcado sem séries (ou vazio) já com os exercícios do dia do plano, pra preencher */
function fillWorkout(wid){
  const w = S.workouts[wid]; if (!w) return;
  const day = planDay(w);
  if (day && !w.items.length){ w.items = day.items.map(x => makeItem(x.ex, x, w)); if (w.date === today()) w.done = false; saveW(w); }
  closeSheet(); openItems.clear(); closedItems.clear();
  showWorkout(wid);
}
/** abre um treino na aba Treino, de qualquer lugar (o setTab limpa o treino aberto, por isso vem antes) */
function showWorkout(wid){
  setTab("train"); viewId = wid; trainHome = false; renderTrain(); window.scrollTo(0, 0);
}
/** detalhe curto de um treino, pras listas: "18 séries · 62 min", "10 min", "55 min, 975 m" */
function workoutBrief(w){
  const n = wSetCount(w), cs = w.cardio || [], min = wMinutes(w);
  if (!n && !w.quick && cs.length) return cs.map(c => [`${c.min} min`, cardioDist(c)].filter(Boolean).join(", ")).join(" · ");
  return [n ? `${n} ${n === 1 ? $t("série") : $t("séries")}` : w.quick ? $t("sem séries registradas") : "", min ? `${min} min` : ""].filter(Boolean).join(" · ");
}
/** o botão "Treino" do Diário: um lugar só. Com plano: "fiz esse treino" (um toque), registrar as séries, ou outro dia do plano */
function trainDaySheet(date){
  const r = activeRoutine();
  if (!r?.days.length) return trainSheet(date); // sem plano: escolher o tipo e os músculos
  const ws = workoutsSorted().filter(w => w.date === date && wHasData(w)), cur = S.train[date];
  const sug = ws.length ? null : nextDay(r, date === today() ? null : date);
  const label = date === today() ? $t("hoje") : relDay(date);
  const wRow = w => { const n = wSetCount(w);
    return `<div class="tdrow">${icon("check")}<span><b>${esc($name(w.name))}</b><small>${esc(workoutBrief(w))}</small></span>
      <button class="btn sm sec" data-w="${w.id}">${n || !w.quick ? $t("Abrir") : $t("Registrar séries")}</button></div>`; };
  const others = r.days.filter(d => d !== sug && !ws.some(w => w.dayId === d.id));
  openSheet($t`<h2>Treino · ${esc(label)}</h2>
    ${ws.length ? $t`<div class="sub">Feito ${esc(label)}:</div><div class="card flat tdlist">${ws.map(wRow).join("")}</div>` : `<div class="sub">${date === today() ? $t("Pela ordem do seu plano, hoje é:") : $t("Pela ordem do plano, nesse dia seria:")}</div>`}
    ${sug ? $t`<div class="tdsug"><small>dia ${r.days.indexOf(sug) + 1} de ${r.days.length}</small><b>${esc($name(sug.name))}</b>
      <div class="tprev">${esc(sug.items.slice(0, 3).map(x => exInfo(x.ex)?.name || x.ex).join(" · "))}${sug.items.length > 3 ? ` +${sug.items.length - 3}` : ""}</div>
      <button class="btn hi full big" data-q="${sug.id}">${icon("check")} Fiz esse treino</button>
      <button class="btn ghostl full" data-reg="${sug.id}">${icon("dumbbell")} Registrar as séries</button></div>` : ""}
    <div class="sec-title">${ws.length ? $t("Fiz mais um") : $t("Fiz outro do plano")}</div>
    <div class="quick" id="tdOther">${others.map(d => `<button data-q="${d.id}">${r.days.indexOf(d) + 1} · ${esc($name(d.name))}</button>`).join("")}
      <button data-c="cardio">${icon("run")} Cardio</button><button data-o="esporte">Esporte</button><button data-o="outro">Outro</button></div>
    <div class="note" style="text-align:left">“Fiz esse treino” conta pra ordem do plano e marca os músculos no hábito, sem precisar anotar séries. Dá pra preencher depois.</div>
    <div class="row">${cur && !ws.some(w => wSetCount(w)) ? $t`<button class="btn sec warn-t" id="tdNo">${icon("x")} Não treinei</button>` : ""}<button class="btn sec" data-close>Fechar</button></div>`);
  $("#sheet").onclick = e => {
    const b = e.target.closest("[data-q],[data-reg],[data-w],[data-c],[data-o]"); if (!b) return;
    const R = activeRoutine(), day = d => R?.days.find(x => x.id === d);
    if (b.dataset.q && day(b.dataset.q)) quickDone(day(b.dataset.q), R, date);
    else if (b.dataset.reg && day(b.dataset.reg)){ closeSheet(); setTab("train"); startWorkout(day(b.dataset.reg), R, date); }
    else if (b.dataset.w) fillWorkout(b.dataset.w);
    else if (b.dataset.c) cardioSheet(null, -1, date);
    else if (b.dataset.o){ const bh = habitDay(date); if (!S.train[date]) S.train[date] = {type: b.dataset.o}; save(); closeSheet(); renderAll(); buzz(); habitCheck(date, bh); toast($t("Treino marcado ✓")); }
  };
  if ($("#tdNo")) $("#tdNo").onclick = () => {
    const gone = ws.filter(w => !wSetCount(w));
    for (const w of gone) delete S.workouts[w.id];
    const old = S.train[date]; delete S.train[date];
    save(); closeSheet(); renderAll();
    toast($t("Treino desmarcado"), {label: $t("Desfazer"), fn: () => { for (const w of gone) S.workouts[w.id] = w; if (old) S.train[date] = old; save(); renderAll(); }});
  };
}

/* ---------- tela ---------- */
let trainDay = null; // dia escolhido nas bolinhas (null = hoje)
function renderTrain(){
  finalizeStale();
  const w = shownWorkout(), day = w ? today() : trainDay || today(), cyc = cycleInfo(day);
  const cycTxt = cyc && cyc.day <= 120 ? $t` · dia ${cyc.day} do ciclo${cyc.phase ? `, ${cyc.phase === "menstruação" ? $t("menstruada") : $t`fase ${$t(cyc.phase)}`}` : ""}` : "";
  const top = $("#trainTop");
  if (w){
    const sub = w.date === today() ? (w.done ? $t("feito hoje") : $t("treinando agora")) : fmtDay(w.date, {weekday: "long", day: "numeric", month: "short"});
    top.innerHTML = $t`<button class="round" id="tBack" aria-label="Voltar">${icon("left")}</button>
      <div class="titlebtn grow"><small>${esc(sub)}${w.date === today() ? esc(cycTxt) : ""}</small><h1 class="h1sm">${esc($name(w.name))}</h1></div>
      <button class="round" id="tMenu" aria-label="Opções do treino">${icon("more")}</button>`;
    renderLogger(w);
  } else {
    top.innerHTML = $t`<div class="titlebtn"><small>${esc(fmtDay(day, {weekday: "long", day: "numeric", month: "long"}) + cycTxt)}</small><h1>Treino</h1></div>${gearBtn()}`;
    renderTrainHome();
  }
}

/* ----- início da aba ----- */
function renderTrainHome(){
  const r = activeRoutine(), open = openWorkout(), nd = nextDay(r);
  const doneToday = workoutsSorted().filter(w => w.date === today() && w.done && wHasData(w));
  const day = trainDay || today(), past = day !== today();
  let h = weekStripHTML(day) + (day > today() ? planDayHTML(r, day) : activityHTML(r, day) + dayTrainHTML(day));
  if (past) {} // outro dia: só os números e os treinos dele
  else if (open){
    const n = wSetCount(open), ex = open.items.filter(it => doneSets(it).length).length, min = wMinutes(open);
    h += $t`<div class="hero thero"><small>treino em andamento</small><b>${esc($name(open.name))}</b>
      <div class="tprev">${ex} de ${open.items.length} exercícios · ${n} ${n === 1 ? $t("série") : $t("séries")}${min ? ` · ${min} min` : ""}</div>
      <button class="btn hi full" data-t="continue">${icon("dumbbell")} Continuar</button></div>`;
  } else if (nd){
    h += suggestHTML(r, suggestToday(r), doneToday);
  } else {
    h += $t`<div class="hero thero"><small>comece por aqui</small><b>Seu plano de treino</b>
      <div class="tprev">Com o plano no app, registrar é só confirmar as séries: o app já traz o peso e as repetições da última vez.</div>
      <button class="btn hi full" data-t="templates">${icon("layers")} Escolher um plano pronto</button>
      <button class="btn ghostl full" data-t="blank">${icon("plus")} Montar o meu do zero</button></div>`;
  }
  if (!past) h += $t`<div class="row3"><button class="btn sec" data-t="swim">${icon("swim")} Natação</button><button class="btn sec" data-t="cardio">${icon("run")} Cardio</button><button class="btn sec" data-t="free">${icon("plus")} Livre</button></div>`;
  const hist = workoutsSorted().filter(w => wHasData(w) && w.date !== day).reverse(), allN = workoutsSorted().filter(wHasData).length;
  if (hist.length){
    h += $t`<div class="sec-title"><span>${hist.length < allN ? $t("Outros treinos") : $t("Treinos")}</span>${allN > 8 ? $t`<button class="linkish sm" data-t="allhist">ver todos (${allN})</button>` : ""}</div>
      <div class="hcards">${histVisualHTML(hist)}</div>`;
  }
  h += weeksChartHTML();
  h += weekHTML(r);
  h += progressHTML();
  h += swimVisualHTML();
  if (hist.length && !progList().length) h += $t`<button class="promo alt" data-t="exprog">${icon("chart")}<span><b>Progresso por exercício</b><small>cargas e recordes de cada exercício ao longo do tempo</small></span>${icon("right")}</button>`;
  if (r){
    const n = r.days.length, ro = reorderOn && n > 1;
    h += `<div class="sec-title"><span>${esc($name(r.name) || $t("Meu plano"))}</span><span class="tacts">${n > 1 ? `<button class="linkish sm" data-t="reorder">${ro ? $t("pronto") : $t("setas")}</button>` : ""}${ro ? "" : $t`<button class="linkish sm" data-t="templates">trocar</button>`}</span></div>
      <div class="card plist${ro ? " ro" : ""}">${r.days.map((d, j) => ro
        ? $t`<div class="pday"><i>${j + 1}</i><span><b>${esc($name(d.name))}</b><small>${d.items.length} exercícios · ${daySets(d)} séries</small></span>
            <button class="round sm ghost" data-t="mv" data-dir="-1" data-day="${d.id}" aria-label="Subir ${esc($name(d.name))}"${j ? "" : " disabled"}>${icon("up")}</button><button class="round sm ghost" data-t="mv" data-dir="1" data-day="${d.id}" aria-label="Descer ${esc($name(d.name))}"${j < n - 1 ? "" : " disabled"}>${icon("down")}</button></div>`
        : $t`<div class="pday" data-day="${d.id}"><button class="pdmain" data-t="day" data-day="${d.id}"><i>${j + 1}</i><span><b>${esc($name(d.name))}${d === nd && !open ? $t` <em>próximo</em>` : ""}</b><small>${d.items.length} exercícios · ${daySets(d)} séries</small></span></button>${n > 1 ? $t`<span class="grip" data-grip="${d.id}" role="button" aria-label="Arrastar ${esc($name(d.name))}">${icon("grip")}</span>` : ""}</div>`).join("")}
      ${ro ? "" : $t`<button class="pday add" data-t="addday"><i>${icon("plus")}</i><span><b>Adicionar dia</b></span></button>`}</div>
      <div class="note">${ro ? $t("Use as setas pra mudar a ordem dos dias. O histórico continua ligado a cada dia.")
        : $t("Segure ⋮⋮ e arraste pra mudar a ordem dos dias. Toque num dia pra editar. Fez um fora da ordem? O próximo volta pro que ficou pra trás sozinho.")}</div>`;
  }
  $("#trainBody").innerHTML = h;
}
function histRow(w){
  const n = wSetCount(w), c = cycleInfo(w.date), min = wMinutes(w);
  const cardio = (w.cardio || []).map(cardioShort).join(", ");
  const bits = [n ? `${n} ${n === 1 ? $t("série") : $t("séries")}` : w.quick ? $t("feito, sem séries") : "", cardio, min ? `${min} min` : "", c && c.day <= 60 ? $t`dia ${c.day} do ciclo` : ""].filter(Boolean);
  return `<button class="hrw" data-t="open" data-w="${w.id}"><span><b>${esc($name(w.name))}</b><small>${esc(relDay(w.date))} · ${esc(bits.join(" · "))}</small></span>${icon("right")}</button>`;
}
/** séries válidas por músculo nesta semana (seg–dom); alvo comum 10–20 */
function weekHTML(r){
  const mon = weekStart(today()), t = today(), cnt = {};
  const ws = Object.values(S.workouts).filter(w => w.date >= mon && w.date <= t && wHasData(w));
  for (const w of ws) for (const it of w.items) cnt[it.muscle] = (cnt[it.muscle] || 0) + workSets(it).length;
  const planned = new Set(r ? r.days.flatMap(d => d.items.map(x => exInfo(x.ex)?.muscle)).filter(Boolean) : []);
  const rows = WMUSCLES.filter(([k]) => cnt[k]), missing = WMUSCLES.filter(([k]) => !cnt[k] && planned.has(k)).map(m => m[1].toLowerCase());
  const total = Object.values(cnt).reduce((a, b) => a + b, 0);
  const cardioMin = ws.reduce((n, w) => n + (w.cardio || []).reduce((m, c) => m + (+c.min || 0), 0), 0);
  const swimM = ws.reduce((n, w) => n + (w.cardio || []).reduce((m, c) => m + (c.type === "natacao" && +c.dist > 0 ? +c.dist : 0), 0), 0);
  if (!ws.length) return "";
  return $t`<div class="sec-title"><span>Esta semana</span><span>${ws.length} ${ws.length === 1 ? $t("treino") : $t("treinos")} · ${total} séries${cardioMin ? $t` · ${cardioMin} min cardio` : ""}${swimM ? $t` · ${fmt(swimM, 0)} m nadados` : ""}</span></div>
    <div class="card vol">${rows.map(([k, l]) => { const v = cnt[k] || 0;
      return `<div class="vr${v >= 10 ? " ok" : ""}"><span>${l}</span><div class="vt"><i class="zone"></i><i class="vf" style="width:${Math.min(100, v / 20 * 100)}%"></i></div><b>${v}</b></div>`; }).join("")}
    ${missing.length ? $t`<div class="vmiss">Ainda não nesta semana: ${esc(missing.join(", "))}</div>` : ""}
    <div class="note">Séries válidas (sem aquecimento) desde segunda. A faixa clara é o alvo comum: 10 a 20 por músculo na semana. Em déficit, manter a força já é ótimo.</div></div>`;
}
$("#trainBody").addEventListener("click", e => {
  const b = e.target.closest("[data-t]"); if (!b) return;
  const t = b.dataset.t, r = activeRoutine();
  if (t === "start"){ const d = r?.days.find(x => x.id === b.dataset.day); if (d) startWorkout(d, r); }
  else if (t === "quick"){ const d = r?.days.find(x => x.id === b.dataset.day); if (d) quickDone(d, r); }
  else if (t === "continue"){ viewId = openWorkout()?.id || null; trainHome = false; renderTrain(); window.scrollTo(0, 0); }
  else if (t === "free") startWorkout(null);
  else if (t === "cardio") cardioSheet(null);
  else if (t === "swim") cardioSheet(null, -1, today(), "natacao");
  else if (t === "templates") templatesSheet();
  else if (t === "blank") blankPlan();
  else if (t === "open"){ viewId = b.dataset.w; renderTrain(); window.scrollTo(0, 0); }
  else if (t === "wday"){ trainDay = b.dataset.day === today() ? null : b.dataset.day; renderTrain(); }
  else if (t === "progex"){ const x = $(".exchips")?.scrollLeft; progEx = b.dataset.ex; renderTrainHome(); if ($(".exchips")) $(".exchips").scrollLeft = x; }
  else if (t === "markday") trainDaySheet(b.dataset.day);
  else if (t === "allhist") allHistSheet();
  else if (t === "exprog") exProgressSheet();
  else if (t === "day"){ const d = r?.days.find(x => x.id === b.dataset.day); if (d) dayEditor(r.id, structuredClone(d), false); }
  else if (t === "addday") dayEditor(r.id, {id: "d-" + uid(), name: "", items: []}, true);
  else if (t === "reorder"){ reorderOn = !reorderOn; renderTrain(); }
  else if (t === "mv" && r && moveDay(r.id, b.dataset.day, +b.dataset.dir)) renderTrain();
});
$("#trainTop").addEventListener("click", e => {
  if (e.target.closest("#tBack")) leaveWorkout();
  else if (e.target.closest("#tMenu")) workoutMenu(viewId || shownWorkout()?.id);
});
function leaveWorkout(){
  const w = shownWorkout();
  if (w?.done){ const had = w.items.some(it => it.sets.some(s => !s.done)); if (had){ cleanWorkout(w); saveW(w); } }
  viewId = null; trainHome = true; renderTrain(); window.scrollTo(0, 0);
}

/* ----- registro das séries ----- */
function renderLogger(w){
  for (const it of w.items) if (!MODES[it.mode]) it.mode = "total"; // veio de fora (ferramenta) com um modo que não existe
  const live = !w.done, n = wSetCount(w), exDone = w.items.filter(it => doneSets(it).length).length, min = wMinutes(w);
  const cardioOnly = !w.items.length && (w.cardio || []).length;
  let h = !live && wHasData(w) ? workoutSummaryHTML(w) : cardioOnly ? "" : $t`<div class="wstat"><span><b>${exDone}</b>/${w.items.length} exercícios</span><span><b>${n}</b> ${n === 1 ? $t("série") : $t("séries")}</span>${min ? `<span><b>${min}</b> min</span>` : ""}</div>`;
  h += w.items.map(it => itemHTML(w, it)).join("");
  if (!w.items.length && !cardioOnly) h += w.quick && planDay(w) ? $t`<div class="card empty">Marcado como feito, sem séries.<br><button class="btn sm" data-a="fill" style="margin-top:10px">${icon("dumbbell")} Preencher as séries do ${esc($name(planDay(w).name))}</button></div>`
    : $t`<div class="card empty">Nenhum exercício ainda. Adicione abaixo.</div>`;
  const cardio = w.cardio || [];
  if (cardio.length) h += `<div class="card cardio-list">${cardio.map((c, i) => `<button class="hrw wrap" data-a="cardio" data-ci="${i}">${icon(cardioIcon(c))}<span><b>${esc(cardioName(c))}</b><small>${esc(cardioBits(c).join(" · "))}</small>${c.note ? `<small class="cnote">${esc(c.note)}</small>` : ""}</span>${icon("edit")}</button>`).join("")}</div>`;
  if (!cardioOnly) h += $t`<div class="row2"><button class="btn sec" data-a="addex">${icon("plus")} Exercício</button><button class="btn sec" data-a="addcardio">${icon("run")} Cardio</button></div>`;
  h += live ? $t`<button class="btn full big finish" data-a="finish">${icon("check")} Terminar treino</button>`
    : $t`<button class="btn full sec" data-a="back">${icon("left")} Voltar</button>`;
  $("#trainBody").innerHTML = h;
}
function itemHTML(w, it){
  const x = exInfo(it.ex), last = lastOf(it.ex, w.id, w.date), ds = doneSets(it);
  const allDone = it.sets.length > 0 && ds.length === it.sets.length;
  const open = allDone ? openItems.has(it.id) : !closedItems.has(it.id);
  const sum = workSets(it).map(s => setFull(s, it)).join(" · ");
  if (!open) return `<div class="wx closed${allDone ? " ok" : ""}" data-it="${it.id}"><button class="wxc" data-a="toggle"><i>${icon(allDone ? "check" : "down")}</i><span><b>${esc(exName(it))}</b><small>${esc(sum || $t`${it.sets.length} séries pra fazer`)}</small></span></button></div>`;
  const reps = it.target ? `${it.target.reps[0]}–${it.target.reps[1]}` : "";
  const tgt = it.target ? `${it.target.sets} × ${reps}${it.t ? " s" : ""}${it.uni ? $t(" por lado") : ""}` : it.uni ? $t("reps por lado") : "";
  const hint = progressHint(it, last);
  const pend = it.sets.filter(s => !s.done);
  const same = last && pend.length && it.sets.every((s, i) => s.done || (last.sets[i] && +s.kg === +last.sets[i].kg && +s.reps === +last.sets[i].reps));
  return $t`<div class="wx${allDone ? " ok" : ""}" data-it="${it.id}">
    <div class="wxh"><button class="wxt" data-a="${allDone ? "toggle" : "hist"}"><small>${esc(muscleLabel(it.muscle))}${tgt ? " · " + esc(tgt) : ""}</small><b>${esc(exName(it))}</b></button>
      <button class="round sm" data-a="swap" aria-label="Trocar exercício">${icon("refresh")}</button><button class="round sm ghost" data-a="more" aria-label="Opções do exercício">${icon("more")}</button></div>
    <div class="wxl">${last ? $t`última, ${esc(relDay(last.w.date))}: <b>${esc(last.sets.map(s => setFull(s, last.it)).join(" · "))}</b>${last.it.mode !== it.mode ? ` (${esc(MODES[last.it.mode]?.[1] || "")})` : ""}` : $t("primeira vez: anote o peso e as repetições")}</div>
    ${cleanTech(it.tech) ? `<div class="wxl techl">${icon("flame")}${esc(techTxt(it.tech))}</div>` : ""}
    ${x?.note ? `<div class="wxn">${icon("note")}${esc(x.note)}</div>` : ""}${x?.aviso ? `<div class="wxn warn">${esc(x.aviso)}</div>` : ""}
    ${hint && pend.some(s => (+s.kg || 0) < hint.kg) ? $t`<div class="uphint">${icon("up")}<span>Da última vez você bateu ${it.target.reps[1]} em todas: hora de subir pra <b>${fmt(hint.kg, 2)} ${MODES[it.mode][1]}</b>.</span><button class="btn sm" data-a="bump">Subir</button></div>` : ""}
    <div class="sets">${it.sets.map((s, i) => rowHTML(it, s, i) + techHTML(it, s, i, last)).join("")}</div>
    <div class="wxa"><button class="linkish" data-a="addset">${icon("plus")} Série</button>${pend.length ? `<button class="btn sm alld" data-a="all">${icon("check")} ${same ? $t("Igual à última") : pend.length === it.sets.length ? $t("Todas feitas") : $t("Resto feito")}</button>` : allDone ? $t`<button class="btn sm sec" data-a="toggle">${icon("up")} Fechar</button>` : ""}</div>
  </div>`;
}
function rowHTML(it, s, i){
  const n = it.sets.slice(0, i + 1).filter(x => !x.warmup).length;
  const ph = it.target ? it.target.reps.join("–") : it.t ? (EN ? "sec" : "seg") : "reps";
  return $t`<div class="srow${s.done ? " done" : ""}${s.warmup ? " warm" : ""}" data-s="${i}">
    <button class="sn" data-a="setmenu" aria-label="Série ${s.warmup ? $t("de aquecimento") : n}: opções">${s.warmup ? "A" : n}</button>
    <label class="kg"><input data-f="kg" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${inVal(s.kg)}" placeholder="${it.mode === "corpo" ? "0" : "–"}" aria-label="Peso (${MODES[it.mode][0]})"><span>${MODES[it.mode][1]}</span></label>
    <div class="rp"><button data-a="r-" aria-label="Uma repetição a menos">${icon("minus")}</button><input data-f="reps" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${inVal(s.reps)}" placeholder="${ph}" aria-label="${it.t ? $t("Segundos") : $t("Repetições")}"><button data-a="r+" aria-label="Uma repetição a mais">${icon("plus")}</button></div>
    <button class="ck" data-a="check" aria-pressed="${!!s.done}" aria-label="${s.done ? $t("Feita (toque pra desfazer)") : $t("Marcar série como feita")}">${icon("check")}</button>
  </div>`;
}
/** embaixo da série: os drops, o resumo das técnicas e, na última que ela marcou, os botões */
function techHTML(it, s, i, last){
  if (it.t || s.warmup) return "";
  const on = s.done && techSet?.it === it.id && techSet.i === i, bits = techBits(s), v = s.done ? vsLast(it, s, last) : null;
  const drops = (s.drops || []).map((d, j) => $t`<div class="srow drop${d.done ? " done" : ""}" data-s="${i}" data-d="${j}">
    <button class="sn" data-a="dropdel" aria-label="Tirar o drop ${j + 1}">${icon("x")}</button>
    <label class="kg"><input data-f="kg" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${inVal(d.kg)}" placeholder="${it.mode === "corpo" ? "0" : "–"}" aria-label="Peso do drop ${j + 1}"><span>drop ${j + 1}</span></label>
    <div class="rp"><button data-a="r-" aria-label="Uma repetição a menos">${icon("minus")}</button><input data-f="reps" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${inVal(d.reps)}" placeholder="reps" aria-label="Repetições do drop ${j + 1}"><button data-a="r+" aria-label="Uma repetição a mais">${icon("plus")}</button></div>
    <button class="ck" data-a="check" aria-pressed="${!!d.done}" aria-label="${d.done ? $t("Feito (toque pra desfazer)") : $t("Marcar drop como feito")}">${icon("check")}</button></div>`).join("");
  if (!s.done) return drops;
  const cmp = v ? `<span class="vs${v.up ? " up" : ""}">${esc(v.t)}</span>` : "";
  if (!on) return drops + (bits || cmp ? `<button class="tsum" data-a="techopen" data-s="${i}">${bits ? `<b>${esc(bits)}</b>` : ""}${cmp}</button>` : "");
  const tog = (k, l) => `<button class="tchip${s[k] ? " on" : ""}" data-a="tech" data-k="${k}" aria-pressed="${!!s[k]}">${l}</button>`;
  const cnt = (k, l) => +s[k] > 0 ? $t`<span class="tchip on cnt"><button data-a="techn" data-k="${k}" data-n="-1" aria-label="Menos um">${icon("minus")}</button><b>${s[k]}</b> ${l}<button data-a="techn" data-k="${k}" data-n="1" aria-label="Mais um">${icon("plus")}</button></span>`
    : `<button class="tchip${techOn(it, i, k) ? " hintt" : ""}" data-a="techn" data-k="${k}" data-n="0">+ ${l}</button>`;
  return $t`${drops}<div class="techb" data-s="${i}">${cmp}<div class="tchips">${tog("half", $t("+ ½ rep"))}${tog("fail", $t("Falha"))}${cnt("help", $t("com ajuda"))}${cnt("part", $t("parciais"))}${(s.drops || []).length < 4 ? `<button class="tchip" data-a="dropadd">+ Drop</button>` : ""}</div></div>`;
}
/** progressão dupla: bateu o topo da faixa em todas as séries da última vez → sobe a carga */
function progressHint(it, last){
  if (!it.target || !last || it.t || it.mode === "corpo" || last.it.mode !== it.mode) return null;
  const hi = it.target.reps[1];
  if (last.sets.length < it.target.sets || !last.sets.every(s => +s.reps >= hi)) return null;
  const top = Math.max(...last.sets.map(s => +s.kg || 0)); if (!top) return null;
  return {kg: Math.round((top + incOf(it.mode, top)) * 100) / 100};
}

/* ----- ações nas séries ----- */
const findItem2 = (w, id) => w?.items.find(x => x.id === id);
function setOk(it, s){ return (+s.reps > 0) && (it.mode === "corpo" || it.t || +s.kg > 0); }
function focusMissing(itId, i, s, it){
  const f = !(+s.kg > 0) && it.mode !== "corpo" && !it.t ? "kg" : "reps";
  $(`#trainBody [data-it="${itId}"] [data-s="${i}"] [data-f="${f}"]`)?.focus();
  toast(f === "kg" ? $t("Falta o peso dessa série") : $t("Faltam as repetições dessa série"));
}
$("#trainBody").addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if (!b) return;
  flushInput();
  const w = shownWorkout(); if (!w) return;
  const a = b.dataset.a, itEl = b.closest("[data-it]"), it = itEl && findItem2(w, itEl.dataset.it), si = b.closest("[data-s]") ? +b.closest("[data-s]").dataset.s : -1;
  if (a === "finish") return finishWorkout(w.id);
  if (a === "fill") return fillWorkout(w.id);
  if (a === "back") return leaveWorkout();
  if (a === "addex") return addExercise(w.id);
  if (a === "addcardio") return cardioSheet(null, -1, w.date);
  if (a === "cardio") return cardioSheet(w.id, +b.dataset.ci);
  if (!it) return;
  if (a === "toggle"){
    const allDone = it.sets.length && doneSets(it).length === it.sets.length;
    if (allDone) openItems.has(it.id) ? openItems.delete(it.id) : openItems.add(it.id);
    else closedItems.has(it.id) ? closedItems.delete(it.id) : closedItems.add(it.id);
    return renderLogger(w);
  }
  if (a === "hist") return exHistorySheet(it.ex);
  if (a === "swap") return swapItem(w.id, it.id);
  if (a === "more") return itemMenu(w.id, it.id);
  if (a === "setmenu") return setMenu(w.id, it.id, si);
  const di = b.closest("[data-d]") ? +b.closest("[data-d]").dataset.d : -1;
  if (di >= 0) return dropAction(w, it, si, di, a);
  if (a === "techopen"){ techSet = {it: it.id, i: si}; return renderLogger(w); }
  if (a === "tech" || a === "techn" || a === "dropadd") return techAction(w, it, si, a, b.dataset);
  if (a === "r-" || a === "r+"){
    const s = it.sets[si], v = Math.max(0, (+s.reps || (a === "r+" ? 0 : (it.target?.reps[1] || 1))) + (a === "r+" ? 1 : -1));
    s.reps = v; saveW(w); buzz(6); return renderLogger(w);
  }
  if (a === "check"){
    const s = it.sets[si];
    if (s.done){ delete s.done; delete s.at; if (techSet?.it === it.id && techSet.i === si) techSet = null; saveW(w); return renderLogger(w); }
    if (!setOk(it, s)) return focusMissing(it.id, si, s, it);
    const best = s.warmup ? 0 : Math.max(bestBefore(it.ex, it.mode, w.id), ...workSets(it).map(x => metric(it, x)));
    s.done = true; s.at = Date.now(); if (techOn(it, si, "fail")) s.fail = true;
    markHabit(w); saveW(w); buzz(12);
    const allDone = doneSets(it).length === it.sets.length;
    if (techSet && techSet.it !== it.id) openItems.delete(techSet.it); // foi pro próximo: o anterior fecha
    techSet = {it: it.id, i: si};
    if (allDone) it.t ? openItems.delete(it.id) : openItems.add(it.id); // fica aberto: é na última série que entram drop, ajuda e parciais
    renderLogger(w);
    if (!s.warmup && best > 0 && metric(it, s) > best + 1e-9){ celebrate(); toast($t`Recorde em ${exName(it)}: ${setTxt(s, it)} 🏆`); }
    restAfter(w, it, s);
    return;
  }
  if (a === "all"){
    const bad = it.sets.findIndex(s => !s.done && !setOk(it, s));
    if (bad >= 0) return focusMissing(it.id, bad, it.sets[bad], it);
    const best = Math.max(bestBefore(it.ex, it.mode, w.id), ...workSets(it).map(x => metric(it, x)));
    const now = Date.now(); it.sets.forEach((s, i) => { if (!s.done){ s.done = true; s.at = now + i; if (techOn(it, i, "fail")) s.fail = true; for (const d of s.drops || []) if (setOk(it, d)) d.done = true; } });
    openItems.delete(it.id); techSet = null;
    markHabit(w); saveW(w); buzz([12, 40, 12]); renderLogger(w);
    const pr = best > 0 ? workSets(it).filter(s => metric(it, s) > best + 1e-9).sort((x, y) => metric(it, y) - metric(it, x))[0] : null;
    if (pr){ celebrate(); toast($t`Recorde em ${exName(it)}: ${setTxt(pr, it)} 🏆`); }
    const nx = w.items.find(x => doneSets(x).length < x.sets.length);
    if (nx) setTimeout(() => $(`#trainBody [data-it="${nx.id}"]`)?.scrollIntoView({behavior: REDUCED_MOTION.matches ? "auto" : "smooth", block: "start"}), 80);
    return;
  }
  if (a === "addset"){
    const p = it.sets.filter(s => !s.warmup).at(-1) || it.sets.at(-1);
    it.sets.push({kg: p?.kg ?? null, reps: p?.reps ?? null});
    closedItems.delete(it.id); if (doneSets(it).length) openItems.add(it.id);
    saveW(w); return renderLogger(w);
  }
  if (a === "bump"){
    const h = progressHint(it, lastOf(it.ex, w.id, w.date)); if (!h) return;
    for (const s of it.sets) if (!s.done && !s.warmup) s.kg = h.kg;
    saveW(w); buzz(); renderLogger(w); toast($t`Carga nova: ${fmt(h.kg, 2)} ${MODES[it.mode][1]}. Se não passar da reps mínima, volte.`);
  }
});
/** o descanso começa quando a série acaba de verdade: com drop por fazer, espera */
function restAfter(w, it, s){
  if (w.done || S.settings.restTimer === false) return;
  if (s?.drops?.some(d => !d.done)) return stopRest();
  if (w.items.every(x => doneSets(x).length === x.sets.length)) return stopRest();
  startRest(exInfo(it.ex)?.c ? REST_C : REST_I, w.id);
}
function techAction(w, it, i, a, ds){
  const s = it.sets[i]; if (!s?.done) return;
  const k = ds.k, p = prevSet(it, s, lastOf(it.ex, w.id, w.date));
  techSet = {it: it.id, i};
  if (a === "tech"){ if (s[k]) delete s[k]; else s[k] = true; }
  else if (a === "techn"){
    const v = +ds.n ? (+s[k] || 0) + +ds.n : +p?.[k] || 3; // começa no que fez da última vez
    if (v > 0) s[k] = Math.min(50, v); else delete s[k];
    if (v > 0) s.fail = true; // só precisa de ajuda ou parcial quem já falhou
  } else {
    const l = s.drops ||= [], prev = l.at(-1) || s;
    l.push({kg: dropKg(prev.kg, it.mode), reps: null}); stopRest();
  }
  buzz(8); saveW(w); renderLogger(w);
  if (a === "techn" && !+ds.n && restOn) restAfter(w, it, s); // ajuda e parciais acabaram agora: o descanso conta daqui
}
function dropAction(w, it, i, j, a){
  const s = it.sets[i], d = s?.drops?.[j]; if (!d) return;
  if (a === "dropdel"){ s.drops.splice(j, 1); if (!s.drops.length) delete s.drops; saveW(w); buzz(8); return renderLogger(w); }
  if (a === "r-" || a === "r+") d.reps = Math.max(0, (+d.reps || 0) + (a === "r+" ? 1 : -1));
  else if (a === "check"){
    if (d.done){ delete d.done; saveW(w); return renderLogger(w); }
    if (!s.done) return toast($t("Marque a série antes do drop"));
    if (!setOk(it, d)){ $(`#trainBody [data-it="${it.id}"] [data-s="${i}"][data-d="${j}"] [data-f="${!(+d.kg > 0) && it.mode !== "corpo" ? "kg" : "reps"}"]`)?.focus(); return toast($t("Falta o peso ou as repetições do drop")); }
    d.done = true; techSet = {it: it.id, i};
  } else return;
  buzz(a === "check" ? 12 : 6); saveW(w); renderLogger(w);
  if (a === "check") restAfter(w, it, s);
}
/** digitou o peso ou as reps: grava e vale pras próximas séries ainda não feitas que estavam iguais (ou vazias).
    Não redesenha a tela (senão o campo que ela tocou em seguida some e o teclado fecha). */
function commitInput(inp){
  const w = shownWorkout(), itEl = inp.closest("[data-it]"), it = findItem2(w, itEl?.dataset.it); if (!it) return;
  const i = +inp.closest("[data-s]").dataset.s, f = inp.dataset.f, s = it.sets[i]; if (!s) return;
  let v = num(inp.value); if (v != null) v = f === "reps" ? Math.max(0, Math.round(v)) : Math.max(0, Math.round(v * 100) / 100);
  const dr = inp.closest("[data-d]"), d = dr && s.drops?.[+dr.dataset.d];
  if (dr){ if (d && v !== (d[f] ?? null)){ d[f] = v; saveW(w); } return; }
  const old = s[f] ?? null; if (v === old) return;
  s[f] = v;
  if (s.done && !setOk(it, s)){ delete s.done; delete s.at; if (techSet?.it === it.id && techSet.i === i) techSet = null; saveW(w); setTimeout(() => { if (shownWorkout() === w && !document.activeElement?.matches?.("#trainBody [data-f]")) renderLogger(w); }, 0); return; } // apagou o número: não fica "feita" vazia
  const redrop = (o, j) => { if (f !== "kg" || o.done || !o.drops) return; fillDrops(it, o); o.drops.forEach((x, n) => { const el = itEl.querySelector(`[data-s="${j}"][data-d="${n}"] [data-f="kg"]`); if (el) el.value = inVal(x.kg); }); };
  redrop(s, i);
  if (!s.done) it.sets.forEach((o, j) => {
    if (j <= i || o.done || !!o.warmup !== !!s.warmup || (o[f] != null && o[f] !== old)) return;
    o[f] = v; const el = itEl.querySelector(`[data-s="${j}"] [data-f="${f}"]`); if (el) el.value = inVal(v); redrop(o, j);
  });
  saveW(w);
}
$("#trainBody").addEventListener("change", e => { const inp = e.target.closest("[data-f]"); if (inp) commitInput(inp); });
/** no iPhone tocar num botão não tira o foco do campo: grava o que foi digitado antes de agir */
function flushInput(){ const a = document.activeElement; if (a?.matches?.("#trainBody [data-f]")){ commitInput(a); a.blur(); } }
$("#trainBody").addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  const inp = e.target.closest("[data-f]"); if (!inp) return;
  e.preventDefault();
  if (inp.dataset.f === "kg") inp.closest(".srow").querySelector('[data-f="reps"]').focus(); else inp.blur();
});
$("#trainBody").addEventListener("focusin", e => { const i = e.target.closest("[data-f]"); if (i) setTimeout(() => i.select?.(), 0); });

/* arrastar uma série pra esquerda apaga (com desfazer). Tocar no número da série também abre "Apagar série". */
(() => {
  let sw = null;
  const body = $("#trainBody");
  body.addEventListener("touchstart", e => {
    const row = e.target.closest(".srow"); if (!row || row.classList.contains("drop") || e.target.closest("input")) return;
    sw = {row, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, lock: null};
  }, {passive: true});
  body.addEventListener("touchmove", e => {
    if (!sw) return;
    const dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
    if (sw.lock == null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) sw.lock = Math.abs(dx) > Math.abs(dy) * 1.3 ? "x" : "y";
    if (sw.lock !== "x") return;
    sw.dx = Math.min(0, dx);
    sw.row.style.transition = "none"; sw.row.style.transform = `translateX(${sw.dx}px)`;
    sw.row.classList.toggle("swipe-del", sw.dx < -90);
  }, {passive: true});
  body.addEventListener("touchend", () => {
    if (!sw) return;
    const {row, dx} = sw; sw = null;
    row.style.transition = ""; row.style.transform = ""; row.classList.remove("swipe-del");
    if (dx > -90) return;
    const w = shownWorkout(), it = findItem2(w, row.closest("[data-it]")?.dataset.it), i = +row.dataset.s;
    if (!it || !it.sets[i]) return;
    flushInput();
    const [old] = it.sets.splice(i, 1), wid = w.id, itId = it.id;
    techSet = null; saveW(w); buzz(10); renderLogger(w);
    toast($t("Série apagada"), {label: $t("Desfazer"), fn: () => { const W = S.workouts[wid], I = findItem2(W, itId); if (!I) return; I.sets.splice(Math.min(i, I.sets.length), 0, old); saveW(W); renderTrain(); }});
  });
})();
function setMenu(wid, itId, i){
  const w = S.workouts[wid], it = findItem2(w, itId), s = it?.sets[i]; if (!s) return;
  const go = fn => () => { const W = S.workouts[wid], I = findItem2(W, itId); if (!I) return closeSheet(); fn(W, I); saveW(W); closeSheet(); renderTrain(); };
  actionSheet($t`Série ${i + 1} · ${exName(it)}`, [
    ...(s.done && !s.warmup && !it.t ? [{icon: "bolt", label: $t("Falha, ajuda, parciais e drop"), sub: techBits(s) || $t("o que você fez além das repetições completas"), fn: () => { techSet = {it: itId, i}; openItems.add(itId); closeSheet(); renderTrain(); }}] : []),
    {icon: "flame", label: s.warmup ? $t("Não é aquecimento") : $t("Série de aquecimento"), sub: $t("aquecimento não conta no volume nem nos recordes"), fn: go((W, I) => { I.sets[i].warmup ? delete I.sets[i].warmup : I.sets[i].warmup = true; })},
    {icon: "copy", label: $t("Duplicar série"), fn: go((W, I) => { const c = {...I.sets[i]}; delete c.done; delete c.at; I.sets.splice(i + 1, 0, c); })},
    {icon: "trash", label: $t("Apagar série"), danger: true, fn: go((W, I) => { I.sets.splice(i, 1); })},
  ]);
}
function itemMenu(wid, itId){
  const w = S.workouts[wid], it = findItem2(w, itId); if (!it) return;
  const idx = w.items.indexOf(it), x = exInfo(it.ex);
  const go = fn => () => { const W = S.workouts[wid], I = findItem2(W, itId); if (!I) return closeSheet(); fn(W, I); saveW(W); closeSheet(); renderTrain(); };
  actionSheet(exName(it), [
    {icon: "chart", label: $t("Ver progresso"), sub: $t("histórico, recordes e gráfico"), fn: () => exHistorySheet(it.ex)},
    {icon: "refresh", label: $t("Trocar por outro"), sub: $t("só hoje ou no plano"), fn: () => swapItem(wid, itId)},
    ...(it.t ? [] : [{icon: "bolt", label: $t("Técnica do exercício"), sub: techTxt(it.tech) || $t("drop set, falha, ajuda e parciais"), fn: () => techSheet(exName(it), it.tech, t => {
      const W = S.workouts[wid], I = findItem2(W, itId); if (!I) return closeSheet();
      if (t) I.tech = t; else delete I.tech;
      planDrops(I, lastOf(I.ex, W.id, W.date)); saveW(W); closeSheet(); renderTrain();
      const find = () => S.routines[W.routineId]?.days.find(d => d.id === W.dayId)?.items.find(x => x.ex === (I.from || I.ex));
      toast($t("Mudou só hoje"), find() ? {label: $t("Usar sempre"), fn: () => { const P = find(); if (!P) return; if (t) P.tech = t; else delete P.tech; S.routines[W.routineId].updatedAt = Date.now(); save(); renderTrain(); toast($t("Plano atualizado")); }} : null);
    })}]),
    {icon: "scale", label: $t("Como anotar o peso"), sub: MODES[it.mode][0], fn: () => modeSheet(wid, itId)},
    {icon: "note", label: x?.note ? $t("Editar nota") : $t("Nota do exercício"), sub: x?.note || $t("ex.: banco na posição 4, máquina 3 (aparece sempre)"), fn: () => noteSheet(it.ex, exName(it))},
    ...(idx > 0 ? [{icon: "up", label: $t("Subir na lista"), fn: go((W, I) => { const k = W.items.indexOf(I); W.items.splice(k, 1); W.items.splice(k - 1, 0, I); })}] : []),
    {icon: "trash", label: $t("Tirar do treino de hoje"), danger: true, fn: go((W, I) => { W.items = W.items.filter(y => y !== I); })},
  ]);
}
/** escolher a técnica de um exercício (no treino de hoje ou no plano) */
function techSheet(name, cur, onSave, back){
  const t = {...(cleanTech(cur) || {})};
  const draw = () => {
    const seg = (k, l, v) => `<div class="seg" data-k="${k}">${l.map(([x, n]) => `<button data-v="${x}" class="${String(v) === x ? "on" : ""}">${n}</button>`).join("")}</div>`;
    openSheet($t`<h2>Técnica</h2><div class="sub">${esc(name)}</div>
      <label class="f">Drop set: quantas vezes baixa o peso</label>${seg("drops", [["0", $t("Sem")], ["1", "1"], ["2", "2"], ["3", "3"]], t.drops || 0)}
      <label class="f">Depois da falha</label><div class="seg" data-multi><button data-v="help" class="${t.help ? "on" : ""}" aria-pressed="${!!t.help}">Com ajuda</button><button data-v="part" class="${t.part ? "on" : ""}" aria-pressed="${!!t.part}">Parciais</button></div>
      ${t.drops || t.help || t.part ? $t`<label class="f">Em quais séries</label>` + seg("on", [["last", $t("Só na última")], ["all", $t("Em todas")]], t.on || "last") : ""}
      <label class="f">Até a falha</label>${seg("fail", [["", $t("Não marcar")], ["last", $t("Só na última")], ["all", $t("Em todas")]], t.fail || "")}
      <div class="note" style="text-align:left">Os drops já aparecem prontos no treino e a falha é marcada sozinha. Cada série com drops conta como uma só.</div>
      <div class="row"><button class="btn sec" id="tcBack">${back ? $t("Voltar") : $t("Cancelar")}</button><button class="btn" id="tcSave">Salvar</button></div>`);
    $("#sheet").onclick = e => {
      const b = e.target.closest("[data-v]"); if (!b) return;
      const v = b.dataset.v, k = b.parentElement.dataset.k;
      if (!k){ if (t[v]) delete t[v]; else t[v] = true; } else if (k === "drops") t.drops = +v; else t[k] = v;
      buzz(8); draw();
    };
    $("#tcBack").onclick = back || (() => closeSheet()); $("#tcSave").onclick = () => onSave(cleanTech(t));
  };
  draw();
}
function modeSheet(wid, itId){
  const it = findItem2(S.workouts[wid], itId); if (!it) return;
  actionSheet($t("Como anotar o peso"), Object.entries(MODES).map(([k, [l]]) => ({icon: k === it.mode ? "check" : "scale", label: l,
    sub: {lado: $t("máquinas com anilhas: o que tem de um lado"), halter: $t("o peso de um halter"), total: $t("o número da máquina/polia ou a barra com as anilhas"), placa: $t("máquinas que só mostram o número do pino"), corpo: $t("flexão, barra, prancha: anote só a carga extra (se tiver)")}[k],
    fn: () => { const W = S.workouts[wid], I = findItem2(W, itId); if (I){ I.mode = k; saveW(W); } closeSheet(); renderTrain(); }})),
    $t("Vale pra este exercício daqui pra frente. O app não soma nem converte: guarda o número que você digitar."));
}
function noteSheet(ex, name){
  const cur = S.exercises[ex]?.note || "";
  openSheet($t`<h2>Nota · ${esc(name)}</h2><div class="sub">Aparece sempre que esse exercício estiver no treino.</div>
    <input type="text" id="exNote" value="${esc(cur)}" placeholder="ex.: banco na posição 4, pegada fechada" maxlength="120">
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="exNoteSave">Salvar</button></div>`);
  setTimeout(() => $("#exNote")?.focus(), 60);
  $("#exNoteSave").onclick = () => {
    const v = $("#exNote").value.trim(), o = {...(S.exercises[ex] || {})};
    if (v) o.note = v; else delete o.note;
    if (Object.keys(o).length) S.exercises[ex] = o; else delete S.exercises[ex];
    save(); closeSheet(); renderTrain(); toast(v ? $t("Nota salva") : $t("Nota apagada"));
  };
}
function workoutMenu(wid){
  const w = S.workouts[wid]; if (!w) return;
  const timer = S.settings.restTimer !== false;
  const cardioOnly = !w.items.length && (w.cardio || []).length;
  actionSheet($name(w.name), [
    ...(cardioOnly ? [] : [{icon: "plus", label: $t("Adicionar exercício"), fn: () => addExercise(wid)}]),
    {icon: "run", label: cardioOnly ? $t("Adicionar outro cardio") : $t("Adicionar cardio"), sub: $t("fica separado, no mesmo dia"), fn: () => cardioSheet(null, -1, w.date)},
    {icon: "bolt", label: $t`Descanso automático: ${timer ? $t("ligado") : $t("desligado")}`, sub: $t("conta o descanso depois de cada série (2–3 min nos compostos, 1–1,5 min nos isolados)"),
      fn: () => { S.settings.restTimer = !timer; save(); closeSheet(); toast(timer ? $t("Descanso automático desligado") : $t("Descanso automático ligado")); }},
    ...(timer ? [{icon: "clock", label: $t`Som no fim do descanso: ${restSound() ? $t("ligado") : $t("desligado")}`, sub: $t("toca com o app aberto e deixa a tela acesa enquanto conta"),
      fn: () => { const on = !restSound(); S.settings.restSound = on; save(); closeSheet(); if (on){ restAudio(); restBeep(); } toast(on ? $t("Som do descanso ligado") : $t("Som do descanso desligado")); }}] : []),
    {icon: "edit", label: $t("Mudar nome ou data"), fn: () => renameSheet(wid)},
    {icon: "trash", label: $t("Apagar este treino"), danger: true, fn: () => {
      const old = S.workouts[wid]; delete S.workouts[wid]; save(); closeSheet(); viewId = null; trainHome = true; stopRest(); renderAll();
      toast($t("Treino apagado"), {label: $t("Desfazer"), fn: () => { S.workouts[wid] = old; save(); renderAll(); }});
    }},
  ]);
}
function renameSheet(wid){
  const w = S.workouts[wid]; if (!w) return;
  openSheet($t`<h2>Nome e data</h2><label class="f">Nome</label><input type="text" id="wName" value="${esc($name(w.name))}">
    <label class="f">Data</label><input type="date" id="wDate2" value="${w.date}" max="${today()}">
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="wRen">Salvar</button></div>`);
  $("#wRen").onclick = () => {
    const W = S.workouts[wid]; if (!W) return closeSheet();
    const nm = $("#wName").value.trim(); if (nm && nm !== $name(W.name)) W.name = nm;
    const d = $("#wDate2").value; if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today()) W.date = d;
    if (wHasData(W)) markHabit(W);
    saveW(W); closeSheet(); renderAll(); toast($t("Salvo"));
  };
}
/** "contra a última vez": em quantos exercícios a melhor série subiu */
function compareHTML(w){
  const c = wCompare(w); if (!c) return "";
  const x = [[c.up, $t("subiu"), "up"], [c.same, $t("igual"), ""], [c.down, $t("desceu"), ""]].filter(y => y[0]);
  return $t`<div class="wcmp"><small>Contra a última vez, por exercício</small><div>${x.map(([n, l, k]) => `<span class="${k}"><b>${n}</b> ${l}</span>`).join("")}</div></div>`;
}
function finishWorkout(wid){
  const w = S.workouts[wid]; if (!w) return;
  stopRest();
  if (!wHasData(w)){
    delete S.workouts[wid]; save(); viewId = null; trainHome = false; renderAll(); toast($t("Treino vazio descartado")); return;
  }
  const skipped = w.items.filter(it => !doneSets(it).length).map(it => exName(it));
  const prs = [];
  for (const it of w.items){
    const best = bestBefore(it.ex, it.mode, w.id), top = workSets(it).sort((a, b) => metric(it, b) - metric(it, a))[0];
    if (best > 0 && top && metric(it, top) > best + 1e-9) prs.push(`${exName(it)}: ${setTxt(top, it)}`);
  }
  cleanWorkout(w); w.done = true; w.finishedAt = Date.now();
  markHabit(w); saveW(w); syncSoon(1000);
  viewId = null; trainHome = false; renderAll(); celebrate();
  if (!wSetCount(w) && !(w.cardio || []).length){ toast($t`${$name(w.name)} ✓ marcado como feito`); return; }
  const n = wSetCount(w), min = wMinutes(w), mus = [...new Set(w.items.map(it => muscleLabel(it.muscle)))];
  openSheet($t`<h2>Treino feito! 💪</h2><div class="sub">${esc($name(w.name))}${min ? ` · ${min} min` : ""}</div>
    <div class="tiles mini"><div class="tile"><span>séries válidas</span><b>${n}</b></div><div class="tile"><span>exercícios</span><b>${w.items.length}</b></div></div>
    ${compareHTML(w)}
    ${mus.length ? `<div class="quick">${mus.map(m => `<button tabindex="-1">${esc(m)}</button>`).join("")}</div>` : ""}
    ${prs.length ? $t`<div class="okbox">🏆 <b>Recorde${prs.length > 1 ? "s" : ""}</b><br>${prs.map(esc).join("<br>")}</div>` : ""}
    ${skipped.length ? $t`<div class="note" style="text-align:left">Ficou de fora: ${esc(skipped.join(", "))}.</div>` : ""}
    <div class="note" style="text-align:left">O treino marcou o hábito do dia. Não entra nas calorias.</div>
    <div class="row"><button class="btn" data-close>Fechar</button></div>`);
}

/* ----- trocar / adicionar exercício ----- */
function swapItem(wid, itId){
  const it = findItem2(S.workouts[wid], itId); if (!it) return;
  exPicker({title: $t("Trocar exercício"), sub: $t`No lugar de ${exName(it)}`, cur: it.ex, onPick: ex => {
    const w = S.workouts[wid], I = findItem2(w, itId); if (!I) return closeSheet();
    if (ex === I.ex) return closeSheet();
    const planEx = I.from || I.ex, ni = makeItem(ex, I.target && {...I.target, tech: I.tech}, w);
    ni.from = planEx;
    if (doneSets(I).length){ I.sets = doneSets(I); w.items.splice(w.items.indexOf(I) + 1, 0, ni); } // já fez séries: as feitas ficam
    else { ni.id = I.id; w.items[w.items.indexOf(I)] = ni; }
    saveW(w); closeSheet(); renderTrain();
    const r = S.routines[w.routineId], day = r?.days.find(d => d.id === w.dayId), pi = day?.items.find(x => x.ex === planEx);
    toast($t`Trocado só hoje`, pi ? {label: $t("Usar sempre"), fn: () => {
      const R = S.routines[w.routineId], D = R?.days.find(d => d.id === w.dayId), P = D?.items.find(x => x.ex === planEx);
      if (!P) return;
      P.ex = ex; R.updatedAt = Date.now(); save(); renderTrain(); toast($t`Plano atualizado: ${exInfo(ex)?.name}`);
    }} : null);
  }});
}
function addExercise(wid){
  exPicker({title: $t("Adicionar exercício"), onPick: ex => {
    const w = S.workouts[wid]; if (!w) return closeSheet();
    const it = makeItem(ex, null, w); w.items.push(it);
    saveW(w); closeSheet(); renderTrain();
    setTimeout(() => $(`#trainBody [data-it="${it.id}"]`)?.scrollIntoView({block: "center"}), 60);
  }});
}
/** escolher exercício: parecidos primeiro (mesma família), depois o mesmo músculo; busca e criar um novo */
function exPicker({title, sub = "", cur = null, onPick}){
  const c = cur ? exInfo(cur) : null;
  let q = "", mus = c?.muscle || "";
  openSheet($t`<h2>${esc(title)}</h2>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}
    <div class="sfield">${icon("search")}<input type="search" id="exQ" placeholder="Buscar exercício" autocomplete="off"></div>
    <div class="chips mchips" id="exMus"><button data-m="" class="chip${mus ? "" : " on"}">Todos</button>${WMUSCLES.map(([k, l]) => `<button data-m="${k}" class="chip${mus === k ? " on" : ""}">${l}</button>`).join("")}</div>
    <div class="results" id="exList"></div>`);
  const row = x => `<button class="res" data-ex="${esc(x.id)}"><span class="nm"><div>${esc(x.name)}${x.mine ? $t`<span class="tag">meu</span>` : ""}</div><small>${esc(muscleLabel(x.muscle))} · ${esc(MODES[x.mode]?.[1] || "kg")}${x.uni ? $t(" · unilateral") : ""}${x.note ? " · " + esc(x.note) : ""}${x.aviso ? ` · <span class="warn-t">${esc(x.aviso)}</span>` : ""}</small></span>${x.id === cur ? $t`<span class="tag">atual</span>` : ""}</button>`;
  const draw = () => {
    const all = allExercises(), words = norm(q).split(/\s+/).filter(Boolean);
    let h = "";
    if (!words.length && c && (!mus || mus === c.muscle)){
      const fam = all.filter(x => x.id !== cur && x.fam.some(f => c.fam.includes(f)));
      const same = all.filter(x => x.id !== cur && !fam.includes(x) && x.muscle === c.muscle);
      if (fam.length) h += $t`<div class="sec-title">Parecidos</div>` + fam.map(row).join("");
      if (same.length) h += $t`<div class="sec-title">Outros de ${esc(muscleLabel(c.muscle).toLowerCase())}</div>` + same.map(row).join("");
    } else {
      const hits = all.filter(x => (!mus || x.muscle === mus) && exMatches(x, words));
      h += hits.length ? hits.map(row).join("") : $t`<div class="empty">Nada com esse nome${mus ? $t(" nesse músculo") : ""}.</div>`;
    }
    h += $t`<button class="res new" data-new="1">${icon("plus")}<span class="nm"><div>Criar exercício${q.trim() ? ` “${esc(q.trim())}”` : ""}</div><small>um que não está na lista</small></span></button>`;
    $("#exList").innerHTML = h;
  };
  draw();
  $("#exQ").oninput = e => { q = e.target.value; draw(); };
  $("#exMus").onclick = e => { const b = e.target.closest("[data-m]"); if (!b) return; mus = b.dataset.m; $("#exMus").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); draw(); };
  $("#exList").onclick = e => {
    if (e.target.closest("[data-new]")) return newExerciseSheet(q.trim(), mus || c?.muscle || "", onPick);
    const b = e.target.closest("[data-ex]"); if (b){ buzz(8); onPick(b.dataset.ex); }
  };
}
function newExerciseSheet(name, muscle, onPick){
  let mus = muscle || "peito", mode = "total";
  openSheet($t`<h2>Novo exercício</h2>
    <label class="f">Nome</label><input type="text" id="nxName" value="${esc(name)}" placeholder="ex.: TRX row" maxlength="80">
    <label class="f">Músculo principal</label><div class="quick" id="nxMus">${WMUSCLES.map(([k, l]) => `<button data-m="${k}" class="${k === mus ? "on" : ""}">${l}</button>`).join("")}</div>
    <label class="f">Como anota o peso</label><select id="nxMode">${Object.entries(MODES).map(([k, [l]]) => `<option value="${k}"${k === mode ? " selected" : ""}>${l}</option>`).join("")}</select>
    <label class="ing chk"><input type="checkbox" id="nxUni"><span>Unilateral (reps por lado)</span></label>
    <label class="ing chk"><input type="checkbox" id="nxC"><span>Composto (descanso maior)</span></label>
    <div class="row"><button class="btn sec" data-close>Cancelar</button><button class="btn" id="nxSave">Criar</button></div>`);
  $("#nxMus").onclick = e => { const b = e.target.closest("[data-m]"); if (!b) return; mus = b.dataset.m; $("#nxMus").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
  if (!name) setTimeout(() => $("#nxName")?.focus(), 60);
  $("#nxSave").onclick = () => {
    const nm = $("#nxName").value.trim(); if (!nm){ $("#nxName").focus(); return; }
    const dup = allExercises().find(x => x.alt.some(n => n && norm(n) === norm(nm))); if (dup) return onPick(dup.id);
    const id = "my-" + uid(), o = {name: nm, muscle: mus, mode: $("#nxMode").value};
    if ($("#nxUni").checked) o.uni = true;
    if ($("#nxC").checked) o.c = true;
    S.exercises[id] = o; save(); onPick(id);
  };
}

/* ----- cardio ----- */
/** lista de números ("4 → 3,5 → 3", "4; 3,5; 3", "4 3,5 3") */
const numList = (v, lo, hi) => String(v || "").trim().split(/\s*(?:;|\/|→|->|>|,\s+|\s+)\s*/).map(num).filter(x => x != null && x >= lo && x <= hi);
function cardioSheet(wid, ci = -1, date = today(), preset = null){
  const w = wid ? S.workouts[wid] : null, cur = w && ci >= 0 ? w.cardio[ci] : null;
  let type = cur?.type || preset || "caminhada", open = !!cur?.openWater;
  const iv = k => inVal(cur?.[k]), lv = k => cur?.[k]?.length ? cur[k].map(inVal).join(" → ") : "";
  const distIn = () => cur?.dist ? inVal(type === "natacao" ? cur.dist : Math.round(cur.dist) / 1000) : "";
  const lapsIn = cur?.type === "natacao" && +cur.pool > 0 && +cur.dist > 0 ? inVal(Math.round(cur.dist / cur.pool * 10) / 10) : "";
  const nIn = (id, ph, val, dec) => `<input type="text" inputmode="${dec ? "decimal" : "numeric"}" autocomplete="off" id="${id}" value="${val}" placeholder="${ph}">`;
  openSheet($t`<h2>${cur ? $t("Editar cardio") : $t("Cardio")}</h2><div class="sub">Fica como um treino separado e marca o hábito. ${exPct() ? $t`${exPct()}% das kcal entram na meta do dia.` : $t("As kcal são só informação: não entram nas calorias do dia.")}</div>
    <div class="quick" id="cType">${CARDIO.map(([k, l]) => `<button data-c="${k}" class="${k === type ? "on" : ""}">${$t(l)}</button>`).join("")}</div>
    <div class="grid2"><div><label class="f">Minutos</label>${nIn("cMin", "25", iv("min"))}</div>
    <div><label class="f" id="cDistL">Distância</label>${nIn("cDist", "—", distIn(), true)}</div></div>
    <div class="quick" id="cQuick">${[15, 20, 25, 30, 45, 60].map(m => `<button data-m="${m}">${m} min</button>`).join("")}</div>
    <div id="cSwim"><div class="quick" id="cWhere"><button data-o="0" class="${open ? "" : "on"}">Piscina</button><button data-o="1" class="${open ? "on" : ""}">Águas abertas</button></div>
      <div class="grid2" id="cPoolRow"><div><label class="f">Piscina (m)</label>${nIn("cPool", "25", inVal(cur?.pool ?? 25))}</div>
      <div><label class="f">Piscinas que fez</label>${nIn("cLaps", "—", lapsIn, true)}</div></div></div>
    <div class="grid2" id="cWalk"><div id="cSpeedW"><label class="f">Velocidade (km/h)</label><input type="text" inputmode="decimal" autocomplete="off" id="cSpeed" value="${lv("speed")}" placeholder="4 → 3,5 → 3"></div>
      <div id="cInclW"><label class="f">Inclinação (%)</label><input type="text" inputmode="decimal" autocomplete="off" id="cIncl" value="${lv("incline")}" placeholder="12"></div></div>
    <div class="note cest" id="cEst"></div>
    <label class="ing chk"><input type="checkbox" id="cDistEst"${cur?.distEst ? " checked" : ""}><span>A distância é um chute (estimada)</span></label>
    <label class="f">Do relógio (opcional)</label>
    <div class="grid3"><div><label class="f sm">kcal ativas</label>${nIn("cKcal", "—", iv("kcal"))}</div><div><label class="f sm">kcal totais</label>${nIn("cKcalT", "—", iv("kcalTotal"))}</div><div><label class="f sm">FC média</label>${nIn("cHr", "bpm", iv("hr"))}</div></div>
    <div class="grid2"><div><label class="f sm">Esforço (1 a 10)</label>${nIn("cEff", "—", iv("effort"))}</div><div><label class="f sm">kcal estimadas, sem relógio</label>${nIn("cKcalE", "—", iv("kcalEst"))}</div></div>
    <label class="f">Nota</label><input type="text" id="cNote" autocomplete="off" maxlength="200" value="${esc(cur?.note || "")}" placeholder="ex.: relógio no modo errado">
    <div class="row">${cur ? $t`<button class="btn sec warn-t" id="cDel">${icon("trash")} Apagar</button>` : $t`<button class="btn sec" data-close>Cancelar</button>`}<button class="btn" id="cSave">Salvar</button></div>`);
  const show = () => {
    const sw = type === "natacao";
    $("#cSwim").classList.toggle("hidden", !sw); $("#cPoolRow").classList.toggle("hidden", !sw || open);
    $("#cWalk").classList.toggle("hidden", !SPEED_T.includes(type)); $("#cInclW").classList.toggle("hidden", !INCL_T.includes(type));
    $("#cDistL").textContent = sw ? $t("Distância (m)") : $t("Distância (km)");
    $("#cDist").placeholder = sw ? "350" : "—";
  };
  show();
  $("#cType").onclick = e => { const b = e.target.closest("[data-c]"); if (!b) return; type = b.dataset.c; $("#cType").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); show(); };
  $("#cWhere").onclick = e => { const b = e.target.closest("[data-o]"); if (!b) return; open = b.dataset.o === "1"; $("#cWhere").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); show(); };
  $("#cQuick").onclick = e => { const b = e.target.closest("[data-m]"); if (b) $("#cMin").value = b.dataset.m; };
  // piscinas × tamanho = distância (e o contrário)
  const fromLaps = () => { const l = num($("#cLaps").value), p = num($("#cPool").value); if (l > 0 && p > 0) $("#cDist").value = inVal(Math.round(l * p)); };
  $("#cLaps").oninput = fromLaps; $("#cPool").oninput = fromLaps;
  $("#cDist").oninput = () => { if (type !== "natacao") return; const d = num($("#cDist").value), p = num($("#cPool").value); $("#cLaps").value = d > 0 && p > 0 ? inVal(Math.round(d / p * 10) / 10) : ""; };
  const est = () => { // sem relógio: mostra quanto deve ter gastado
    const min = num($("#cMin").value), sw = type === "natacao", dv = num($("#cDist").value), known = num($("#cKcal").value) || num($("#cKcalT").value) || num($("#cKcalE").value);
    $("#cEst").textContent = !(min > 0) || known ? "" : $t`≈ ${fmt(cardioKcalEst({type, min, dist: dv > 0 ? sw ? dv : dv * 1000 : null, speed: SPEED_T.includes(type) ? numList($("#cSpeed").value, 0.5, 40) : null, incline: INCL_T.includes(type) ? numList($("#cIncl").value, 0, 40) : null}), 0)} kcal, estimadas pelo tipo, tempo e velocidade`;
  };
  $("#sheet").oninput = est; for (const id of ["#cType", "#cQuick"]) $(id).addEventListener("click", est); est();
  $("#cSave").onclick = () => {
    const min = Math.round(num($("#cMin").value) || 0);
    if (!(min > 0 && min < 600)){ $("#cMin").focus(); toast($t("Faltam os minutos")); return; }
    const int = (id, lo, hi) => { const v = Math.round(num($(id).value) || 0); return v >= lo && v <= hi ? v : null; };
    const sw = type === "natacao", dv = num($("#cDist").value), dist = dv > 0 ? Math.round(sw ? dv : dv * 1000) : null;
    // guarda o que já existia (campos que esta versão não conhece continuam lá)
    const c = {...(cur || {}), id: cur?.id || uid(), type, min};
    const opt = {kcal: int("#cKcal", 1, 5000), kcalTotal: int("#cKcalT", 1, 6000), kcalEst: int("#cKcalE", 1, 5000), hr: int("#cHr", 40, 230), effort: int("#cEff", 1, 10),
      dist: dist > 0 && dist < 200000 ? dist : null, distEst: dist > 0 && $("#cDistEst").checked ? true : null,
      pool: sw && !open ? int("#cPool", 5, 100) : null, openWater: sw && open ? true : null,
      speed: SPEED_T.includes(type) ? numList($("#cSpeed").value, 0.5, 40) : null, incline: INCL_T.includes(type) ? numList($("#cIncl").value, 0, 40) : null,
      note: $("#cNote").value.trim().slice(0, 200) || null};
    for (const [k, v] of Object.entries(opt)) if (v == null || (Array.isArray(v) && !v.length)) delete c[k]; else c[k] = v;
    let W = cur ? Object.values(S.workouts).find(x => (x.cardio || []).some(k => k.id === cur.id)) || S.workouts[wid] : null;
    if (!W){ W = {id: "w-" + uid(), date, createdAt: Date.now(), updatedAt: Date.now(), name: cardioNamePt(c), items: [], cardio: [], done: true, finishedAt: Date.now()}; S.workouts[W.id] = W; }
    W.cardio = W.cardio || [];
    const at = cur ? W.cardio.findIndex(k => k.id === cur.id) : -1;
    if (at >= 0) W.cardio[at] = c; else W.cardio.push(c);
    if (cur && !W.items.length && [cardioNamePt(cur), "Cardio"].includes(W.name)) W.name = cardioNamePt(c); // mudou o tipo: o nome acompanha
    markHabit(W); saveW(W); syncSoon(1500); closeSheet(); renderAll(); buzz();
    toast(`${cardioShort(c)} ✓`);
  };
  if (cur) $("#cDel").onclick = () => {
    const W = Object.values(S.workouts).find(x => (x.cardio || []).some(k => k.id === cur.id)); if (!W) return closeSheet();
    W.cardio = W.cardio.filter(k => k.id !== cur.id);
    if (!wHasData(W) && W.done) delete S.workouts[W.id]; else saveW(W);
    save(); closeSheet(); renderAll();
  };
}

/* ----- descanso ----- */
let restT = null, restCtx = null, restLock = null;
const restSound = () => S.settings.restSound !== false;
/** o iPhone só deixa tocar som se o áudio for ligado num toque: chamado ao marcar a série */
function restAudio(){
  try {
    if (navigator.audioSession) navigator.audioSession.type = "ambient"; // não para a música
    restCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (restCtx.state !== "running") restCtx.resume().catch(() => {});
  } catch {}
}
/** três toques, o último mais agudo */
function restBeep(){
  if (!restCtx) return;
  const play = () => [[0, 880], [.22, 880], [.44, 1320]].forEach(([at, hz]) => {
    const o = restCtx.createOscillator(), g = restCtx.createGain(), t = restCtx.currentTime + at;
    o.frequency.value = hz; o.connect(g); g.connect(restCtx.destination);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .2);
    o.start(t); o.stop(t + .21);
  });
  if (restCtx.state === "running") play(); else restCtx.resume().then(play).catch(() => {});
}
/** tela acesa enquanto conta: com ela apagada o iPhone pausa o app e o som não toca */
async function restAwake(){
  if (!restOn || !restSound() || restLock || document.hidden || !navigator.wakeLock) return;
  try {
    const l = await navigator.wakeLock.request("screen");
    if (!restOn || restLock) return void l.release();
    restLock = l; l.addEventListener("release", () => { if (restLock === l) restLock = null; });
  } catch {} // bateria fraca, por exemplo: segue sem
}
/** guardado só neste aparelho: o iPhone fecha o app em segundo plano, e na volta o descanso continua de onde estaria */
const REST_KEY = "meudia:rest", REST_KEEP = 30 * 60000;
function keepRest(){ try { restOn ? localStorage.setItem(REST_KEY, JSON.stringify({end: restOn.end, secs: restOn.secs, rang: restOn.rang, w: restOn.w})) : localStorage.removeItem(REST_KEY); } catch {} }
/** ao abrir o app: devolve true se havia um descanso (ou um "Bora!" ainda não visto) do treino aberto */
function restoreRest(){
  let r = null; try { r = JSON.parse(localStorage.getItem(REST_KEY)); } catch {}
  const w = r && S.workouts[r.w];
  if (!w || w.done || !(r.end > Date.now() - REST_KEEP) || S.settings.restTimer === false){ keepRest(); return false; }
  restOn = r; tickRest(); restAwake(); return true;
}
document.addEventListener("visibilitychange", () => { if (!restOn) return; restOn.seen = null; if (!document.hidden) tickRest(); restAwake(); });
document.addEventListener("click", () => { if (restOn && !restOn.rang && restSound() && restCtx?.state !== "running") restAudio(); }, true); // ao voltar, o som só religa com um toque
function startRest(secs, w){ restOn = {end: Date.now() + secs * 1000, secs, rang: false, w}; keepRest(); if (restSound()) restAudio(); tickRest(); restAwake(); }
function stopRest(){ restOn = null; keepRest(); clearTimeout(restT); $("#restPill").classList.add("hidden"); restLock?.release().catch(() => {}); restLock = null; }
function tickRest(){
  clearTimeout(restT);
  const el = $("#restPill");
  if (!restOn){ el.classList.add("hidden"); return; }
  const left = Math.round((restOn.end - Date.now()) / 1000);
  if (left <= 0 && !restOn.rang){ restOn.rang = true; keepRest(); buzz([180, 90, 180]); if (restSound() && left > -5) restBeep(); } // voltou pro app bem depois: não toca atrasado
  if (left <= 0 && !document.hidden) restOn.seen ||= Date.now(); // o "Bora!" fica 25 s na tela, contados só com o app aberto
  if (Date.now() - restOn.end > REST_KEEP || (restOn.seen && Date.now() - restOn.seen > 25000)){ stopRest(); return; }
  const mm = Math.floor(Math.max(0, left) / 60), ss = pad(Math.max(0, left) % 60);
  el.classList.remove("hidden");
  el.classList.toggle("go", left <= 0);
  el.innerHTML = left > 0 ? $t`${icon("bolt")}<b>${mm}:${ss}</b><span>descanso</span><button data-r="+30" aria-label="Mais 30 segundos">+30s</button><button data-r="x" aria-label="Parar o descanso">${icon("x")}</button>`
    : $t`${icon("check")}<b>Bora!</b><span>próxima série</span><button data-r="x" aria-label="Fechar">${icon("x")}</button>`;
  restT = setTimeout(tickRest, 500);
}
$("#restPill").onclick = e => {
  const b = e.target.closest("[data-r]"); if (!b) return;
  if (b.dataset.r === "x") stopRest(); else { restOn.end += 30000; restOn.rang = false; restOn.seen = null; keepRest(); tickRest(); }
};

/* ----- plano: dias, planos prontos ----- */
function templatesSheet(){
  const cur = activeRoutine();
  actionSheet(cur ? $t("Trocar de plano") : $t("Planos prontos"), [
    ...(window.PLAN_TEMPLATES || []).map(t => ({icon: "layers", label: $name(t.name), sub: $t`${t.days.length} treinos · ${$t(t.sub)}`, fn: () => useTemplate(t)})),
    {icon: "plus", label: $t("Montar do zero"), sub: $t("começa com um dia vazio"), fn: blankPlan},
  ], cur ? $t("O plano atual é substituído. Os treinos que você já registrou continuam no histórico.") : $t("Depois você edita tudo: nomes, exercícios, séries e repetições."));
}
function setRoutine(r){
  const old = activeRoutine();
  if (old) delete S.routines[old.id];
  S.routines[r.id] = r; S.settings.routine = r.id;
  save(); closeSheet(); trainHome = true; viewId = null; renderAll();
  toast(old ? $t("Plano trocado") : $t("Plano pronto ✓"), old ? {label: $t("Desfazer"), fn: () => { delete S.routines[r.id]; S.routines[old.id] = old; S.settings.routine = old.id; save(); renderAll(); }} : null);
}
function useTemplate(t){
  const now = Date.now();
  setRoutine({id: "r-" + uid(), name: t.name, createdAt: now, updatedAt: now,
    days: t.days.map(d => ({id: "d-" + uid(), name: d.name, items: d.items.map(([ex, sets, lo, hi, tech]) => ({ex, sets, reps: [lo, hi], ...(tech ? {tech: {...tech}} : {})}))}))});
}
function blankPlan(){
  const r = {id: "r-" + uid(), name: $t("Meu plano"), createdAt: Date.now(), updatedAt: Date.now(), days: []};
  if (!activeRoutine()){ S.routines[r.id] = r; S.settings.routine = r.id; save(); }
  else { setRoutine(r); }
  dayEditor(r.id, {id: "d-" + uid(), name: "", items: []}, true);
}
/** editar um dia do plano (rascunho; só grava no Salvar) */
function dayEditor(rid, draft, isNew){
  const r = S.routines[rid]; if (!r) return;
  const pos = r.days.findIndex(d => d.id === draft.id);
  openSheet($t`<h2>${isNew ? $t("Novo dia") : $t("Editar dia")}${pos >= 0 ? $t` <small class="muted">· dia ${pos + 1}</small>` : ""}</h2>
    <label class="f">Nome</label><input type="text" id="dName" value="${esc($name(draft.name))}" placeholder="ex.: Peito + tríceps" maxlength="60">
    <div class="sec-title"><span>Exercícios</span><span>séries × reps</span></div>
    <div id="dItems">${draft.items.map((x, i) => { const e = exInfo(x.ex);
      return $t`<div class="pit" data-i="${i}"><button class="pnm" data-a="swap"><b>${esc(e?.name || x.ex)}</b><small>${esc(muscleLabel(e?.muscle))} · toque pra trocar</small></button>
        <div class="pnum"><input data-f="sets" inputmode="numeric" value="${x.sets}" aria-label="Séries"><span>×</span><input data-f="lo" inputmode="numeric" value="${x.reps[0]}" aria-label="Reps mínimas"><span>–</span><input data-f="hi" inputmode="numeric" value="${x.reps[1]}" aria-label="Reps máximas">
        <button class="round sm ghost" data-a="up" aria-label="Subir"${i ? "" : " disabled"}>${icon("up")}</button><button class="round sm ghost" data-a="del" aria-label="Tirar">${icon("x")}</button></div>
        ${e?.t ? "" : `<button class="linkish sm ptech" data-a="tech">${icon("bolt")} ${esc(techTxt(x.tech) || $t("Técnica: normal"))}</button>`}</div>`; }).join("") || $t`<div class="empty">Nenhum exercício ainda.</div>`}</div>
    <button class="btn sec full" id="dAdd">${icon("plus")} Adicionar exercício</button>
    ${pos > 0 ? $t`<button class="linkish" id="dMove">${icon("up")} Fazer este dia antes do dia ${pos}</button>` : ""}
    ${pos >= 0 && pos < r.days.length - 1 ? $t`<button class="linkish" id="dMoveDn">${icon("down")} Fazer este dia depois do dia ${pos + 2}</button>` : ""}
    ${pos >= 0 && nextDay(r)?.id !== draft.id ? $t`<button class="linkish" id="dNext">${icon("right")} Deixar este como o próximo treino</button>` : ""}
    <div class="row">${isNew ? $t`<button class="btn sec" data-close>Cancelar</button>` : $t`<button class="btn sec warn-t" id="dDel">${icon("trash")} Apagar dia</button>`}<button class="btn" id="dSave">Salvar</button></div>`);
  const sync = () => { const nm = $("#dName").value; if (nm !== $name(draft.name)) draft.name = nm; };
  $("#sheet").oninput = e => {
    const f = e.target.dataset?.f; if (!f) return sync();
    const x = draft.items[+e.target.closest("[data-i]").dataset.i], v = Math.round(num(e.target.value) || 0);
    if (f === "sets") x.sets = clamp(v, 1, 10); else if (f === "lo") x.reps[0] = clamp(v, 1, 100); else x.reps[1] = clamp(v, 1, 100);
  };
  $("#dItems").onclick = e => {
    const b = e.target.closest("[data-a]"); if (!b) return; sync();
    const i = +b.closest("[data-i]").dataset.i;
    if (b.dataset.a === "del"){ draft.items.splice(i, 1); dayEditor(rid, draft, isNew); }
    else if (b.dataset.a === "up" && i > 0){ const [x] = draft.items.splice(i, 1); draft.items.splice(i - 1, 0, x); dayEditor(rid, draft, isNew); }
    else if (b.dataset.a === "tech"){ const x = draft.items[i], bk = () => dayEditor(rid, draft, isNew); techSheet(exInfo(x.ex)?.name || x.ex, x.tech, t => { if (t) x.tech = t; else delete x.tech; bk(); }, bk); }
    else if (b.dataset.a === "swap") exPicker({title: $t("Trocar exercício"), cur: draft.items[i].ex, onPick: ex => { draft.items[i].ex = ex; dayEditor(rid, draft, isNew); }});
  };
  $("#dAdd").onclick = () => { sync(); exPicker({title: $t("Adicionar ao dia"), onPick: ex => { const c = exInfo(ex)?.c; draft.items.push({ex, sets: 3, reps: c ? [8, 12] : [10, 15]}); dayEditor(rid, draft, isNew); }}); };
  for (const [sel, dir] of [["#dMove", -1], ["#dMoveDn", 1]]) if ($(sel)) $(sel).onclick = () => { sync(); if (moveDay(rid, draft.id, dir)) renderTrain(); dayEditor(rid, draft, isNew); };
  if ($("#dNext")) $("#dNext").onclick = () => {
    const R = S.routines[rid]; if (!R) return closeSheet();
    R.next = {day: draft.id, at: Date.now()}; R.updatedAt = Date.now(); save(); closeSheet(); renderTrain();
    toast($t`Próximo treino: ${$name(R.days.find(d => d.id === draft.id)?.name) || $t("este dia")}`);
  };
  $("#dSave").onclick = () => {
    sync();
    const R = S.routines[rid]; if (!R) return closeSheet();
    for (const x of draft.items) if (x.reps[0] > x.reps[1]) x.reps.reverse();
    const d = {id: draft.id, name: draft.name.trim() || $t`Dia ${R.days.length + (isNew ? 1 : 0)}`, items: draft.items};
    const k = R.days.findIndex(x => x.id === d.id);
    if (k >= 0) R.days[k] = d; else R.days.push(d);
    R.updatedAt = Date.now(); S.settings.routine = R.id;
    save(); closeSheet(); renderTrain(); toast(isNew ? $t("Dia criado ✓") : $t("Dia salvo ✓"));
  };
  if ($("#dDel")) $("#dDel").onclick = () => {
    const R = S.routines[rid], k = R.days.findIndex(x => x.id === draft.id); if (k < 0) return closeSheet();
    const [old] = R.days.splice(k, 1); R.updatedAt = Date.now(); save(); closeSheet(); renderTrain();
    toast($t("Dia apagado"), {label: $t("Desfazer"), fn: () => { const RR = S.routines[rid]; if (RR){ RR.days.splice(k, 0, old); save(); renderTrain(); } }});
  };
}

/* ----- histórico e progresso ----- */
function allHistSheet(){
  const hist = workoutsSorted().filter(wHasData).reverse();
  openSheet($t`<h2>Todos os treinos</h2><div class="sub">${hist.length} treinos registrados</div><div class="hcards">${histVisualHTML(hist, 9999)}</div>
    <div class="row"><button class="btn sec" data-close>Fechar</button></div>`);
  $("#sheet").onclick = e => { const b = e.target.closest("[data-w]"); if (b){ viewId = b.dataset.w; closeSheet(); setTab("train"); renderTrain(); window.scrollTo(0, 0); } };
}
/** sessões de um exercício: [{w, it, best (melhor série), m (métrica)}] */
function exSessions(ex){
  return workoutsSorted().map(w => { const it = w.items.find(x => x.ex === ex && workSets(x).length); if (!it) return null;
    const best = [...workSets(it)].sort((a, b) => metric(it, b) - metric(it, a))[0]; return {w, it, best, m: metric(it, best)}; }).filter(Boolean);
}
function exProgressSheet(){
  const ids = [...new Set(workoutsSorted().flatMap(w => w.items.filter(it => workSets(it).length).map(it => it.ex)))];
  const rows = ids.map(ex => { const ss = exSessions(ex), l = ss.at(-1); return {ex, ss, l, name: exName(l.it)}; }).sort((a, b) => b.l.w.date.localeCompare(a.l.w.date));
  openSheet($t`<h2>Progresso por exercício</h2><div class="sub">Toque num exercício pra ver o gráfico e os recordes.</div>
    <div class="hlist">${rows.map(r => { const f = r.ss.filter(s => s.it.mode === r.l.it.mode)[0], d = r.l.it.t || r.l.it.mode === "corpo" ? 0 : (+r.l.best.kg || 0) - (+f.best.kg || 0);
      return $t`<button class="hrw" data-ex="${esc(r.ex)}"><span><b>${esc(r.name)}</b><small>${esc(relDay(r.l.w.date))} · melhor série ${esc(setTxt(r.l.best, r.l.it))} · ${r.ss.length}×${d > 0 ? ` · <span class="upk">+${fmt(d, 2)} ${MODES[r.l.it.mode][1]}</span>` : ""}</small></span>${icon("right")}</button>`; }).join("") || $t`<div class="empty">Ainda nada registrado.</div>`}</div>
    <div class="row"><button class="btn sec" data-close>Fechar</button></div>`);
  $("#sheet").onclick = e => { const b = e.target.closest("[data-ex]"); if (b) exHistorySheet(b.dataset.ex, exProgressSheet); };
}
function exHistorySheet(ex, back){
  const all = exSessions(ex), x = exInfo(ex);
  const name = x?.name || (all.length ? exName(all.at(-1).it) : ex);
  const mode = all.at(-1)?.it.mode || x?.mode || "total", ss = all.filter(s => s.it.mode === mode);
  const rec = [...ss].sort((a, b) => b.m - a.m)[0];
  const it0 = ss.at(-1)?.it || {mode, t: x?.t};
  openSheet($t`<h2>${esc(name)}</h2><div class="sub">${esc(muscleLabel(x?.muscle || all.at(-1)?.it.muscle))} · ${esc(MODES[mode]?.[0] || "")}</div>
    ${ss.length ? $t`<div class="tiles mini"><div class="tile"><span>recorde</span><b>${esc(setTxt(rec.best, rec.it))}</b><em>${esc(relDay(rec.w.date))}${!rec.it.t && rec.it.mode !== "corpo" && rec.it.mode !== "placa" ? $t` · 1RM ≈ ${fmt(rec.m, 1)} kg` : ""}</em></div>
      <div class="tile"><span>vezes</span><b>${ss.length}</b><em>desde ${esc(fmtDay(ss[0].w.date))}</em></div></div>
      ${ss.length >= PROG_MIN ? $t`<div class="card flat chart">${lineChart(ss.map(s => ({date: s.w.date, v: s.m})))}<div class="note" style="margin:4px 0 0">Melhor ${esc(metricName(it0))} em cada treino. Conta só o que você fez sozinha; ajuda, parciais e drops ficam de fora.</div></div>` : $t`<div class="note">O gráfico aparece a partir da 3ª vez: antes disso não dá pra falar em progressão.</div>`}
      <div class="sec-title">Treinos</div>
      <div class="hlist">${[...all].reverse().slice(0, 25).map(s => `<div class="hrw static"><span><b>${esc(relDay(s.w.date))}</b><small>${esc(workSets(s.it).map(z => setFull(z, s.it)).join(" · "))}${s.it.mode !== mode ? ` (${esc(MODES[s.it.mode]?.[1] || "")})` : ""}</small></span></div>`).join("")}</div>`
      : $t`<div class="empty">Ainda não tem séries registradas desse exercício.</div>`}
    <div class="row">${back ? $t`<button class="btn sec" id="exBack">${icon("left")} Voltar</button>` : ""}<button class="btn sec" data-close>Fechar</button></div>`);
  if (back) $("#exBack").onclick = back;
}
function lineChart(pts){
  if (pts.length < 2) return $t`<div class="empty">Faça mais uma vez pra ver a evolução.</div>`;
  const W = 340, H = 150, L = 34, R = 10, T = 12, B = 22;
  const t0 = +parseYmd(pts[0].date), t1 = Math.max(+parseYmd(pts.at(-1).date), t0 + 864e5);
  let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v));
  const padV = Math.max(1, (hi - lo) * 0.15); lo = Math.max(0, lo - padV); hi += padV;
  const x = d => L + (parseYmd(d) - t0) / (t1 - t0) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const step = [1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s <= 5) || 100;
  let grid = "";
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 5}" y="${y(v) + 3}" text-anchor="end">${fmt(v, 0)}</text>`;
  const lp = pts.map(p => `${x(p.date)},${y(p.v)}`).join(" ");
  return $t`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução do exercício">${grid}
    <polyline fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${lp}"/>
    ${pts.map(p => `<circle cx="${x(p.date)}" cy="${y(p.v)}" r="3" fill="var(--card)" stroke="var(--accent)" stroke-width="1.8"/>`).join("")}
    <text x="${L}" y="${H - 5}">${fmtDay(pts[0].date)}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${fmtDay(pts.at(-1).date)}</text></svg>`;
}
