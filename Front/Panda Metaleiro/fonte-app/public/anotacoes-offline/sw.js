/* Cache somente da interface desta pagina. Dados, API e credenciais nunca entram aqui. */
const CACHE = "maestro-anotacoes-shell-__VERSAO_BUILD__"
const BASE = new URL("./", self.location.href)
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const response = await fetch(BASE.href, { cache: "reload" })
      if (!response.ok) throw new Error("Interface indisponivel")
      const html = await response.clone().text()
      await cache.put(BASE.href, response)
      const assets = [...html.matchAll(/(?:src|href)="([^"<>]+\.(?:js|css)(?:\?[^"<>]*)?)"/g)].map(
        (match) => new URL(match[1], BASE).href,
      )
      await Promise.all(
        assets
          .filter((url) => new URL(url).origin === BASE.origin)
          .map(async (url) => {
            const r = await fetch(url)
            if (r.ok) await cache.put(url, r)
          }),
      )
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter((name) => name.startsWith("maestro-anotacoes-shell-") && name !== CACHE)
          .map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener("fetch", (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (
    request.method !== "GET" ||
    request.headers.has("Authorization") ||
    url.origin !== BASE.origin ||
    /\/api\//.test(url.pathname)
  )
    return
  const shell = request.mode === "navigate" && url.pathname === BASE.pathname
  if (
    !shell &&
    (!url.pathname.startsWith(new URL("../assets/", BASE).pathname) ||
      !/\.(js|css|woff2?|png|svg|ico)$/.test(url.pathname))
  )
    return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const saved = await cache.match(shell ? BASE.href : request)
      if (saved) return saved
      const response = await fetch(request)
      if (response.ok && response.type !== "opaque") await cache.put(request, response.clone())
      return response
    })(),
  )
})
