// Service worker do PWA: abre o app mesmo offline (depois da primeira visita).
// Só intercepta arquivos do próprio app; chamadas à API do DOE passam direto.
const CACHE = "cron-doe-v2";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((chave) => chave !== CACHE).map((chave) => caches.delete(chave))))
      .then(() => self.clients.claim()),
  );
});

/** Busca na rede e atualiza o cache apenas quando a resposta é válida. */
function buscarEAtualizar(request, chaveCache) {
  return fetch(request).then((resposta) => {
    if (resposta && resposta.ok) {
      const copia = resposta.clone();
      return caches
        .open(CACHE)
        .then((cache) => cache.put(chaveCache, copia))
        .then(() => resposta);
    }
    return resposta;
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Navegação: rede primeiro; se falhar, usa o index guardado.
  if (request.mode === "navigate") {
    const rede = buscarEAtualizar(request, "./index.html");
    event.waitUntil(rede.catch(() => {}));
    event.respondWith(rede.catch(() => caches.match("./index.html")));
    return;
  }

  // Arquivos estáticos (JS/CSS com hash): cache primeiro, atualizando em segundo plano.
  const rede = buscarEAtualizar(request, request);
  event.waitUntil(rede.catch(() => {}));
  event.respondWith(
    caches
      .match(request, { ignoreSearch: true })
      .then((hit) => hit || rede.catch(() => Response.error())),
  );
});
