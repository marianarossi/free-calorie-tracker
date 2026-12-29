"use strict";
/* =========================================================
   SINCRONIZAÇÃO com um arquivo JSON num repositório (privado)
   do GitHub, pela API de conteúdo. Assim o app no celular, o
   app no PC e o Claude (editando o arquivo) veem os mesmos dados.
   Junção em 3 vias: base (última versão sincronizada) × local × remoto,
   item a item (refeições por id, pesos por data, produtos por chave…).
   O token fica só neste aparelho (localStorage), nunca no arquivo.
   ========================================================= */
const SYNC_KEY = "meudia:sync", BASE_KEY = "meudia:syncbase";
const LOCAL_ONLY = ["theme", "palette", "diary", "lastExport"]; // ajustes que são de cada aparelho
let syncBusy = false, syncAgain = false, syncTimer = null, syncState = "idle";

function syncCfg(){ try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || null; } catch { return null; } }
function setSyncCfg(c){ c ? localStorage.setItem(SYNC_KEY, JSON.stringify(c)) : localStorage.removeItem(SYNC_KEY); }
function syncReady(){ const c = syncCfg(); return !!(c?.token && c.owner && c.repo && c.path); }
function syncSoon(ms = 1500){ if (!syncReady()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(), ms); }

/* ---------- documento remoto ---------- */
function toDoc(s){
  const settings = {...s.settings}; for (const k of LOCAL_ONLY) delete settings[k];
  return {products: s.products, entries: s.entries, weights: s.weights, goals: s.goals, profile: s.profile, water: s.water, train: s.train || {}, periods: s.periods || [], combos: s.combos, settings,
    workouts: s.workouts || {}, routines: s.routines || {}, exercises: s.exercises || {}, days: s.days || {}, tips: s.tips || {}};
}
const DOC_ORDER = ["goals", "profile", "settings", "water", "train", "periods", "weights", "combos", "products", "routines", "exercises", "workouts", "days", "tips", "entries"];
const HEAD_KEYS = ["app", "version", "updatedAt"];
/** chaves do arquivo que esta versão do app não conhece (de uma versão mais nova ou da ferramenta): ficam como estão */
const unknownKeys = doc => Object.fromEntries(Object.entries(doc || {}).filter(([k]) => !DOC_ORDER.includes(k) && !HEAD_KEYS.includes(k)));
/** JSON legível e fácil de editar à mão: um item por linha */
function serializeDoc(doc, extra = {}){
  const J = v => JSON.stringify(v);
  const block = (v, isArr) => {
    const items = isArr ? v.map(J) : Object.entries(v).map(([k, x]) => `${J(k)}: ${J(x)}`);
    return items.length ? `${isArr ? "[" : "{"}\n  ${items.join(",\n  ")}\n ${isArr ? "]" : "}"}` : (isArr ? "[]" : "{}");
  };
  const head = {app: "meu-dia", version: 2, updatedAt: new Date().toISOString()};
  const parts = Object.entries(head).map(([k, v]) => ` ${J(k)}: ${J(v)}`);
  for (const k of DOC_ORDER) parts.push(` ${J(k)}: ${block(doc[k] || {}, Array.isArray(doc[k]))}`);
  for (const [k, v] of Object.entries(extra)) parts.push(` ${J(k)}: ${v && typeof v === "object" ? block(v, Array.isArray(v)) : J(v)}`);
  return `{\n${parts.join(",\n")}\n}\n`;
}

function applyDoc(doc){
  const n = normalize({...doc, settings: {...doc.settings, ...Object.fromEntries(LOCAL_ONLY.map(k => [k, S.settings[k]]))}});
  const changed = jstr(toDoc(n)) !== jstr(toDoc(S));
  S = n;
  try { writeLocal(); } catch {}
  return changed;
}

/* ---------- API do GitHub ---------- */
const b64enc = s => { const by = new TextEncoder().encode(s); let bin = ""; for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode(...by.subarray(i, i + 0x8000)); return btoa(bin); };
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), c => c.charCodeAt(0)));
class SyncError extends Error {}
async function ghFetch(c, url, opts = {}, accept = "application/vnd.github+json"){
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
  try {
    return await fetch(url, {...opts, cache: "no-store", signal: ac.signal,
      headers: {Accept: accept, Authorization: "Bearer " + c.token, "X-GitHub-Api-Version": "2022-11-28", ...(opts.body ? {"Content-Type": "application/json"} : {})}});
  } catch (e){ throw new SyncError(e.name === "AbortError" ? $t("o GitHub demorou demais pra responder") : $t("sem conexão com o GitHub")); }
  finally { clearTimeout(t); }
}
function ghError(r, what){
  if (r.status === 401) return new SyncError($t("token inválido ou expirado"));
  if (r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0") return new SyncError($t("limite de uso da API do GitHub, tenta daqui a pouco"));
  if (r.status === 403) return new SyncError($t("o token não tem permissão de escrita (Contents: Read and write)"));
  if (r.status === 404) return new SyncError($t("repositório não encontrado, ou o token não tem acesso a ele"));
  return new SyncError($t`erro ${r.status} ao ${what}`);
}
const contentsURL = c => `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${c.path.split("/").map(encodeURIComponent).join("/")}`;
async function ghGet(c){
  const r = await ghFetch(c, contentsURL(c));
  if (r.status === 404){
    const repo = await ghFetch(c, `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`);
    if (!repo.ok) throw ghError(repo, $t("abrir o repositório"));
    return {doc: null, sha: null};
  }
  if (!r.ok) throw ghError(r, $t("ler os dados"));
  const meta = await r.json();
  let text;
  if (meta.encoding === "base64" && meta.content) text = b64dec(meta.content);
  else { // arquivo grande (> 1 MB): a API não manda o conteúdo junto
    const raw = await ghFetch(c, contentsURL(c), {}, "application/vnd.github.raw+json");
    if (!raw.ok) throw ghError(raw, $t("ler os dados"));
    text = await raw.text();
  }
  let doc;
  try { doc = JSON.parse(text); } catch { throw new SyncError($t`o arquivo ${c.path} no GitHub não é um JSON válido (alguém editou à mão?)`); }
  return {doc, sha: meta.sha};
}
async function ghPut(c, text, sha, message){
  const r = await ghFetch(c, contentsURL(c), {method: "PUT", body: JSON.stringify({message, content: b64enc(text), ...(sha ? {sha} : {})})});
  if (r.status === 409 || r.status === 422 && sha) return {conflict: true};
  if (!r.ok) throw ghError(r, $t("salvar os dados"));
  return {sha: (await r.json()).content?.sha};
}

/* ---------- ciclo de sincronização ---------- */
function loadBase(){ try { return JSON.parse(localStorage.getItem(BASE_KEY)) || null; } catch { return null; } }
function saveBase(doc){ try { localStorage.setItem(BASE_KEY, JSON.stringify(doc)); } catch {} }
function setSyncState(s){ syncState = s; document.documentElement.dataset.sync = s; const el = $("#syncStatus"); if (el) el.innerHTML = syncStatusHTML(); }

/* ---------- trava: não apaga muita coisa do GitHub sem perguntar ----------
   Conta o que a junção tiraria do arquivo remoto e não foi apagado de propósito
   neste navegador (ex.: uma aba antiga que não conhecia os itens novos). */
const MASS_MAX = 5, MASS_PCT = 0.2;
let syncBlocked = null; // {R, gone}: sincronização parada esperando a pessoa decidir
function unexplainedRemovals(R, M){
  const keep = itemKeys(M), marks = deletedMarks();
  return [...itemKeys(R)].filter(k => !keep.has(k) && !marks[k]);
}
function tooMany(R, gone){
  if (gone.length > MASS_MAX) return true;
  const per = {}; for (const k of gone){ const l = k.slice(0, k.indexOf(":")); per[l] = (per[l] || 0) + 1; }
  return Object.entries(per).some(([l, n]) => { const total = OBJ_LISTS.includes(l) ? Object.keys(R[l] || {}).length : R[l].length; return total >= 10 && n / total > MASS_PCT; });
}
function findItem(R, k){
  const i = k.indexOf(":"), list = k.slice(0, i), id = k.slice(i + 1);
  if (OBJ_LISTS.includes(list)) return {list, item: R[list]?.[id], id};
  return {list, item: R[list].find(x => LIST_KEYS[list](x) === id), id};
}
function describeItem(R, k){
  const {list, item, id} = findItem(R, k); if (!item) return k;
  if (list === "entries") return `${fmtDay(item.date)} · ${item.name}${item.planned ? $t(" (planejado)") : ""}`;
  if (list === "products") return $t`Produto: ${item.name || id}`;
  if (list === "weights") return $t`Peso ${fmtDay(item.date)}: ${fmt(item.kg, 1)} kg`;
  if (list === "periods") return $t`Menstruação de ${fmtDay(item.start)}`;
  if (list === "workouts") return $t`Treino ${fmtDay(item.date)}: ${item.name || $t("musculação")}`;
  if (list === "routines") return $t`Plano de treino: ${item.name || id}`;
  if (list === "exercises") return $t`Exercício: ${item.name || id}`;
  if (list === "days") return $t`Anotações de ${fmtDay(id)}`;
  if (list === "tips") return $t`Dica: ${item.title || item.text.slice(0, 40)}`;
  return $t`Combo: ${item.name}`;
}
function blockedSheet(){
  const b = syncBlocked; if (!b) return;
  openSheet($t`<h2>Sincronização parada</h2>
    <div class="warnbox">Esta tela ia apagar <b>${b.gone.length} itens</b> do GitHub que você não apagou aqui. Isso costuma ser uma aba ou um aparelho com dados antigos.</div>
    <div class="card flat">${b.gone.slice(0, 30).map(k => `<div class="ing"><div class="nm"><div>${esc(describeItem(b.R, k))}</div></div></div>`).join("")}${b.gone.length > 30 ? $t`<div class="note">e mais ${b.gone.length - 30}…</div>` : ""}</div>
    <div class="row"><button class="btn sec warn-t" id="sbDel">Apagar mesmo</button><button class="btn" id="sbKeep">Manter tudo</button></div>
    <div class="note">“Manter tudo” traz esses itens de volta do GitHub para cá. Nada é apagado.</div>`);
  $("#sbKeep").onclick = () => {
    for (const k of b.gone){
      const {list, item, id} = findItem(b.R, k); if (!item) continue;
      if (OBJ_LISTS.includes(list)) S[list][id] = item;
      else if (!S[list].some(x => LIST_KEYS[list](x) === id)) S[list].push(item);
    }
    syncBlocked = null; save(); closeSheet(); renderAll(); syncNow({manual: true});
  };
  $("#sbDel").onclick = () => { markDeleted(b.gone); syncBlocked = null; closeSheet(); syncNow({manual: true}); };
}

const HAS_LOCKS = !!navigator.locks?.request;
async function syncNow({manual = false} = {}){
  if (!syncReady()) return false;
  if (syncBusy){ syncAgain = true; return false; }
  if (syncBlocked && !manual) return false; // esperando a pessoa decidir
  if (!navigator.onLine){ setSyncState("offline"); if (manual) toast($t("Sem internet. Sincronizo quando voltar.")); return false; }
  syncBusy = true; setSyncState("busy");
  let ok = false;
  try {
    // uma aba por vez: as outras esperam e depois juntam o resultado
    ok = HAS_LOCKS ? await navigator.locks.request("meudia-sync", () => syncRun(manual)) : await syncRun(manual);
  } finally {
    syncBusy = false;
    setSyncState(ok ? "ok" : syncBlocked ? "error" : navigator.onLine ? "error" : "offline");
    if (syncAgain){ syncAgain = false; syncSoon(300); }
  }
  return ok;
}
async function syncRun(manual){
  const c = syncCfg(); if (!syncReady()) return false;
  let ok = false;
  try {
    for (let attempt = 0; attempt < 4 && !ok; attempt++){
      const remote = await ghGet(c);
      // recarrega antes de juntar: se outra aba gravou, esta não sobe dados velhos
      if (refreshFromStorage() && typeof renderAll === "function") renderAll();
      const base = loadBase(), L0 = structuredClone(toDoc(S)); // cópia: cliques durante o envio não mexem nela
      // arquivo gravado por uma versão antiga (sem treinos): não é "apagou tudo", usa o que já se sabia
      const R = remote.doc ? toDoc(normalize(fillMissing(remote.doc, base || L0))) : null, extra = unknownKeys(remote.doc);
      // 1ª vez neste aparelho: junta tudo; em conflito de metas/perfil, vale quem tem mais registros
      const prefer = base ? "local" : (R && R.entries.length >= L0.entries.length ? "remote" : "local");
      const M = R ? mergeDocs(base, L0, R, prefer) : L0;
      if (R){
        const gone = unexplainedRemovals(R, M);
        if (gone.length && tooMany(R, gone)){
          const first = !syncBlocked;
          syncBlocked = {R, gone};
          setSyncCfg({...syncCfg(), lastError: $t`parada: ia apagar ${gone.length} itens do GitHub`});
          if (!sheetOpen || manual) blockedSheet();
          else if (first) toast($t`Sincronização parada: ia apagar ${gone.length} itens`, {label: $t("Ver"), fn: blockedSheet});
          return false;
        }
      }
      let sha = remote.sha;
      if (!R || jstr(M) !== jstr(R)){
        const res = await ghPut(c, serializeDoc(M, extra), sha, `Meu Dia: sincronizado pelo app (${navigator.userAgentData?.mobile || /Mobi/.test(navigator.userAgent) ? "celular" : "computador"})`);
        if (res.conflict) continue; // alguém salvou no meio: tenta de novo com a versão nova
        sha = res.sha;
      }
      refreshFromStorage("local"); // outra aba pode ter gravado durante o envio
      const now = toDoc(S); // mudanças feitas aqui enquanto sincronizava não se perdem
      const known = new Set([...L0.entries, ...(base?.entries || [])].map(entryKey));
      const arrived = R ? M.entries.filter(e => !known.has(entryKey(e))) : [];
      const changed = applyDoc(mergeDocs(L0, now, M, "local"));
      saveBase(M);
      // séries que o Claude lançou num treino (ex.: ela manda pelo chat durante o treino)
      const setsOf = doc => new Set(Object.values(doc?.workouts || {}).flatMap(w => (w.items || []).flatMap(it => (it.sets || []).filter(x => x.done).map(x => w.id + it.ex + setKey(x)))));
      const knownSets = new Set([...setsOf(L0), ...setsOf(base)]);
      const newSets = R && base ? Object.values(M.workouts || {}).flatMap(w => (w.items || []).flatMap(it => (it.sets || []).filter(x => x.done && x.by === "claude" && !knownSets.has(w.id + it.ex + setKey(x))).map(() => exName(it)))) : [];
      if (newSets.length && !manual) toast(newSets.length === 1 ? $t`Série de ${newSets[0]} chegou do Claude` : $t`${newSets.length} séries chegaram do Claude`, tab !== "train" ? {label: $t("Ver"), fn: () => setTab("train")} : null);
      if (arrived.length && base){ // na 1ª sincronização de um aparelho tudo é "novo": não avisa
        for (const e of arrived) freshIds.add(e.id);
        const byClaude = arrived.every(e => e.by === "claude"), n = arrived.length;
        if (!manual) toast(`${n} ${n === 1 ? $t("item chegou") : $t("itens chegaram")} ${byClaude ? $t("do Claude") : $t("de outro aparelho")}`, arrived[0].date !== curDate ? {label: $t("Ver"), fn: () => { setTab("diary"); setDate(arrived[0].date); }} : null);
      }
      setSyncCfg({...syncCfg(), sha, lastSync: Date.now(), lastError: null});
      ok = true;
      if (changed && typeof renderAll === "function") renderAll();
      if (manual) toast(changed ? $t("Sincronizado · dados novos chegaram") : $t("Tudo sincronizado"));
    }
    if (!ok) throw new SyncError($t("muitas alterações ao mesmo tempo, tenta de novo"));
  } catch (e){
    const msg = e instanceof SyncError ? e.message : $t`erro inesperado (${e.message || e})`;
    const had = syncCfg()?.lastError;
    setSyncCfg({...syncCfg(), lastError: msg});
    if (manual || !had) toast($t`Sincronização falhou: ${msg}`);
  }
  return ok;
}

function ago(t){
  const m = Math.round((Date.now() - t) / 6e4);
  return m < 1 ? $t("agora mesmo") : m < 60 ? $t`há ${m} min` : m < 1440 ? $t`há ${Math.round(m / 60)} h` : $t`há ${Math.round(m / 1440)} d`;
}
function syncStatusHTML(){
  const c = syncCfg();
  if (!syncReady()) return $t("Desligada. Os dados ficam só neste aparelho.");
  if (syncState === "busy") return $t("Sincronizando…");
  if (syncBlocked) return $t`<span class="warn-t">Parada: ia apagar ${syncBlocked.gone.length} itens do GitHub. Toque em Sincronizar agora pra ver.</span>`;
  if (c.lastError) return $t`<span class="warn-t">Falhou: ${esc(c.lastError)}</span>`;
  if (syncState === "offline") return $t("Sem internet. Sincronizo quando voltar.");
  return c.lastSync ? $t`Sincronizado ${ago(c.lastSync)} com <b>${esc(c.owner)}/${esc(c.repo)}</b>` : $t("Conectado, ainda não sincronizou.");
}

/* ---------- folha de configuração ---------- */
function syncSheet(){
  const c = syncCfg() || {path: "data.json"};
  openSheet($t`<h2>Sincronizar com o GitHub</h2>
    <div class="sub">É opcional. Sem isso o app funciona igual, com os dados só neste aparelho.</div>
    <div class="sub">Guarda seus dados num arquivo de um repositório <b>privado</b> seu. Assim o app no celular e no computador mostram a mesma coisa, e o Claude consegue lançar refeições por você editando esse arquivo.</div>
    <details class="howto"><summary>Como configurar (5 min, uma vez só)</summary><ol>
      <li>Crie um repositório <b>privado</b> no GitHub, ex: <code>meu-dia-dados</code> (<a href="https://github.com/new" target="_blank" rel="noopener">github.com/new</a>).</li>
      <li>Crie um token <i>fine-grained</i> em <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>: em <i>Repository access</i> escolha <b>Only select repositories</b> → o repo de dados; em <i>Permissions</i> → <b>Contents: Read and write</b>. Validade: até 1 ano.</li>
      <li>Cole aqui embaixo e toque em Conectar. Repita no outro aparelho (pode usar o mesmo token).</li></ol></details>
    <div class="grid2"><div><label class="f">Usuário do GitHub</label><input id="syOwner" type="text" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(c.owner || "")}" placeholder="seu-usuario"></div>
    <div><label class="f">Repositório</label><input id="syRepo" type="text" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(c.repo || "")}" placeholder="meu-dia-dados"></div></div>
    <label class="f">Arquivo</label><input id="syPath" type="text" autocapitalize="off" spellcheck="false" value="${esc(c.path || "data.json")}">
    <label class="f">Token</label><input id="syToken" type="password" autocomplete="off" spellcheck="false" value="${esc(c.token || "")}" placeholder="github_pat_…">
    <div class="sub" id="syncStatus" style="margin-top:12px">${syncStatusHTML()}</div>
    <div class="row"><button class="btn sec" ${syncReady() ? 'id="syOff"' : "data-close"}>${syncReady() ? $t("Desconectar") : $t("Cancelar")}</button><button class="btn" id="syGo">${icon("refresh")} ${syncReady() ? $t("Sincronizar agora") : $t("Conectar")}</button></div>
    <div class="note">O token fica salvo só neste aparelho. Seus dados continuam também aqui, então dá pra usar offline.</div>`);
  backHead();
  $("#syGo").onclick = async () => {
    const v = id => $(id).value.trim();
    const owner = v("#syOwner").replace(/^https?:\/\/github\.com\//, "").replace(/\/.*$/, ""), repo = v("#syRepo").replace(/\.git$/, ""), path = v("#syPath").replace(/^\/+/, "") || "data.json", token = v("#syToken");
    if (!owner || !repo || !token){ toast($t("Preencha usuário, repositório e token")); return; }
    const old = syncCfg();
    const same = old && old.owner === owner && old.repo === repo && old.path === path;
    if (!same) localStorage.removeItem(BASE_KEY); // outro arquivo: começa a junção do zero
    setSyncCfg({...(same ? old : {}), owner, repo, path, token, lastError: null});
    $("#syGo").disabled = true;
    const ok = await syncNow({manual: true});
    if (!$("#syGo")) return;
    $("#syGo").disabled = false;
    if (ok){ closeSheet(); renderAll(); healthFetch(true); }
  };
  if ($("#syOff")) $("#syOff").onclick = () => {
    setSyncCfg(null); localStorage.removeItem(BASE_KEY); localStorage.removeItem(HEALTH_KEY); setSyncState("idle");
    closeSheet(); toast($t("Sincronização desligada. Os dados continuam neste aparelho."));
  };
}

window.addEventListener("online", () => syncSoon(500));
setInterval(() => { if (!document.hidden && !syncBusy) syncNow(); }, 60000); // pega o que o Claude lançou com o app aberto
