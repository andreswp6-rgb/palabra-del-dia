// Service worker: guarda una copia para abrir sin conexión, pero pide siempre
// la versión más nueva a internet. Cada vez que cambies la versión aquí, el
// navegador instalado en el teléfono detecta la actualización.
const VERSION = "v10";
const CACHE = `palabra-del-dia-${VERSION}`;
const ARCHIVOS = [
  "./",
  "./index.html",
  "./styles.css",
  "./words.js",
  "./app.js",
  "./manifest.json",
  "./icon.png"
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  if (evento.request.method !== "GET") return;
  evento.respondWith(
    fetch(evento.request, { cache: "no-cache" })
      .then((respuesta) => {
        const copia = respuesta.clone();
        caches.open(CACHE).then((cache) => cache.put(evento.request, copia));
        return respuesta;
      })
      .catch(() =>
        caches.match(evento.request).then((guardada) => guardada || caches.match("./index.html"))
      )
  );
});
