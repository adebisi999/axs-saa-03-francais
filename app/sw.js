/* Mode hors ligne : le site reste utilisable sans réseau une fois ouvert avec Internet.
   Stratégie « réseau d'abord » : en ligne, on sert toujours la dernière version (et on la garde) ;
   sans réseau, ou si le réseau traîne, on sert la copie gardée. Rien ne peut donc rester périmé. */
const CACHE = "qcm-saa";
const DELAI = 4000; // ms avant de servir la copie quand le réseau ne répond pas
const COQUILLE = ["./", "index.html", "style.css", "app.js", "lecons.js", "schemas.js", "jeux.js", "flashcards.js", "synchro.js", "plan.js", "enrichi.js", "planning.html", "credits.html", "guides.html", "architecte.html", "architecte.js", "architecte_gouv.js", "examen_blanc.html", "examen_blanc.js",
  "manifest.json", "icons/icon.svg", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];
const POLICES = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE.map((u) => new Request(u, { cache: "no-cache" })))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

// La page envoie la liste des fichiers de données qu'elle a chargés : on les garde pour le hors-ligne.
self.addEventListener("message", (e) => {
  if (e.data?.type !== "garder" || !Array.isArray(e.data.urls)) return;
  e.waitUntil(caches.open(CACHE).then((c) =>
    Promise.all(e.data.urls.map((u) => c.add(new Request(u, { cache: "no-cache" })).catch(() => {})))));
});

async function copie(requete) {
  const c = await caches.open(CACHE);
  return (await c.match(requete)) ||
    (await c.match(requete, { ignoreSearch: true })) || // style.css?v=6 retrouve style.css
    (requete.mode === "navigate" ? (await c.match("./")) || c.match("index.html") : undefined);
}

async function reseauDabord(e) {
  const requete = e.request;
  const reseau = fetch(requete).then(async (r) => {
    if (r.ok) {
      const c = await caches.open(CACHE);
      await c.put(requete, r.clone());
    }
    return r;
  });
  e.waitUntil(reseau.catch(() => {})); // la mise à jour de la copie continue même si on a servi la copie
  const delai = new Promise((ok) => setTimeout(ok, DELAI));
  const premier = await Promise.race([reseau.catch(() => null), delai]);
  if (premier) return premier;
  return (await copie(requete)) || reseau; // pas de copie : on attend quand même le réseau
}

async function copieDabord(requete) {
  const c = await caches.open(CACHE);
  const garde = await c.match(requete);
  if (garde) return garde;
  const r = await fetch(requete);
  if (r.ok || r.type === "opaque") await c.put(requete, r.clone());
  return r;
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin && !url.pathname.includes("/sauvegarde") && !url.pathname.includes("/api/")) e.respondWith(reseauDabord(e));
  else if (POLICES.includes(url.hostname)) e.respondWith(copieDabord(e.request));
});
