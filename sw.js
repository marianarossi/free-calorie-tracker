// Service worker: guarda o app pra abrir rápido e offline. A API do Open Food Facts nunca é guardada aqui.
const CACHE = "meudia-v33";
const SHELL = ["./", "index.html", "style.css", "foods.js", "exercises.js",
  "js/lang-en.js", "js/i18n.js", "js/core.js", "js/food.js", "js/diary.js", "js/cycle.js", "js/checkin.js", "js/energy.js", "js/supps.js", "js/scanner.js", "js/weight.js", "js/progress.js", "js/workout.js", "js/trainviz.js", "js/settings.js", "js/sync.js", "js/health.js", "js/tips.js", "js/report.js", "js/main.js",
  "vendor/zxing.min.js", "vendor/fonts/bricolage-latin.woff2", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("meudia-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // rede primeiro (pega atualizações), cache se estiver offline. "no-cache" confirma cada arquivo com o site: nunca mistura página nova com código velho
  e.respondWith(fetch(e.request, {cache: "no-cache"}).then(r => { if (r.ok){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }) // página de erro não vai pro cache
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
