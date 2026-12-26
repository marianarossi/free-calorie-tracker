"use strict";
/* =========================================================
   IDIOMA. O texto do app é escrito em português no código, sempre dentro de $t:
     $t("Ajustes salvos")            texto simples
     $t`<h2>Ajustes</h2> … ${x} …`   HTML ou texto com valores (o que está em ${} nunca é traduzido)
   A tradução fica em js/lang-en.js: a chave é o texto em português como aparece aqui, com {0}, {1}… no lugar dos valores.
   No HTML, cada trecho entre tags é uma chave (só <b>, </b>, <em>, </em> e <br> ficam dentro da frase).
   Sem tradução, aparece o português.
   settings.lang: "mix" (padrão: português com os exercícios em inglês), "pt" (tudo em português), "en" (tudo em inglês).
   O idioma vale desde o carregamento da página: ao mudar, o app recarrega.
   ========================================================= */
const LANGS = ["pt", "en", "mix"];
const LANG_MODE = (() => {
  let l; try { l = JSON.parse(localStorage.getItem("meudia:v1") || "{}")?.settings?.lang; } catch {}
  return LANGS.includes(l) ? l : "mix";
})();
const EN = LANG_MODE === "en";
const EX_EN = LANG_MODE !== "pt"; // nomes dos exercícios em inglês
const LOCALE = EN ? "en-GB" : "pt-BR";
const FAT = EN ? "F" : "G"; // letra da gordura em "P · C · G"

const I18N_ATTR = /(\s(?:title|placeholder|aria-label|alt)=")([^"]*)(")/g;
const I18N_MARK = /\x01(\d+)\x02/g;
const hasWords = s => /\p{L}{2,}/u.test(s.replace(I18N_MARK, " ").replace(/<[^>]*>|&\w+;/g, " "));
/** um trecho → {chave com {0}…, valores na ordem} */
function i18nKey(run){
  const idx = [], key = run.replace(I18N_MARK, (_, i) => `{${idx.push(+i) - 1}}`).replace(/\s+/g, " ");
  return {key, idx};
}
function i18nRun(run, dict, miss){
  if (!hasWords(run)) return run;
  let [, a, mid, z] = run.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const w = mid.match(/^(<(b|em)>)((?:(?!<\/?\2>)[\s\S])*)(<\/\2>)$/); // a frase inteira em <b>: a chave é só o texto
  if (w){ a += w[1]; mid = w[3]; z = w[4] + z; }
  const {key, idx} = i18nKey(mid), en = dict[key];
  if (en === undefined){ miss?.(key); return run; }
  return a + en.replace(/\{(\d+)\}/g, (_, i) => `\x01${idx[i]}\x02`) + z;
}
/** traduz os trechos de um HTML (com os valores trocados por marcas) */
function i18nHTML(src, dict, miss){
  return src.split(/(<(?!\/?(?:b|em|br)>)[^>]*>)/).map((p, i) =>
    i % 2 ? p.replace(I18N_ATTR, (_, a, v, z) => a + i18nRun(v, dict, miss) + z) : i18nRun(p, dict, miss)).join("");
}
const i18nCache = new Map();
function $t(s, ...vals){
  if (!s?.raw){ if (!EN || s == null) return s; const {key} = i18nKey(String(s)); return window.LANG_EN?.[key] ?? s; }
  if (!EN) return s.reduce((o, x, i) => o + vals[i - 1] + x);
  let parts = i18nCache.get(s);
  if (!parts){ parts = i18nHTML(s.reduce((o, x, i) => o + `\x01${i - 1}\x02` + x), window.LANG_EN || {}).split(I18N_MARK); i18nCache.set(s, parts); }
  return parts.map((p, i) => i % 2 ? vals[p] : p).join("");
}
/** nomes que ficam nos dados mas são do app (dias dos planos prontos, "Treino livre", tipo de cardio): traduz só na tela.
    "Peito + tríceps" vai pedaço por pedaço, e só se todos forem conhecidos; o que a pessoa escreveu fica como está. */
function $name(s){
  if (!EN || !s) return s;
  const N = window.LANG_EN_NAMES || {};
  if (N[s]) return N[s];
  const parts = String(s).split(/( \+ | · |, | e |(?= \([AB]\)$))/), out = parts.map((p, i) => i % 2 ? (p === " e " ? " and " : p || "") : N[p] ?? (/^ ?\([AB]\)$/.test(p) ? p : null));
  return out.includes(null) ? s : out.join("");
}
// textos fixos do index.html
if (EN){
  document.documentElement.lang = "en";
  document.querySelectorAll("body *").forEach(el => {
    for (const a of ["title", "placeholder", "aria-label", "alt"]) if (el.hasAttribute(a)) el.setAttribute(a, $t(el.getAttribute(a).trim()));
    for (const n of el.childNodes) if (n.nodeType === 3 && hasWords(n.data)) n.data = n.data.replace(/\S[\s\S]*\S/, x => $t(x));
  });
}
