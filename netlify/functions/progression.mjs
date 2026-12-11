// Synchronisation de la progression entre appareils (iPhone, tablette…), hébergée par Netlify.
// GET  /api/progression  -> la progression enregistrée pour ce code (404 s'il n'y en a pas)
// PUT  /api/progression  -> enregistre la progression (et une copie par jour, 60 jours)
// Le code de synchro arrive dans l'en-tête X-Code-Synchro ; il n'est jamais stocké en clair :
// la clé de stockage est son empreinte SHA-256.
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

const TAILLE_MAX = 5 * 1024 * 1024;
const JOURS_GARDES = 60;
const json = (code, objet) => new Response(JSON.stringify(objet), {
  status: code, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});

export default async (req) => {
  const code = req.headers.get("x-code-synchro") || "";
  if (!/^[a-z0-9]{4}(-[a-z0-9]{4}){4}$/.test(code)) return json(400, { erreur: "code invalide" });
  const cle = createHash("sha256").update(code).digest("hex");
  const store = getStore({ name: "progression", consistency: "strong" });

  if (req.method === "GET") {
    const contenu = await store.get(`actuel/${cle}`, { type: "text" });
    return contenu ? new Response(contenu, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } })
      : json(404, { erreur: "aucune progression pour ce code" });
  }
  if (req.method === "PUT") {
    const contenu = await req.text();
    if (!contenu || contenu.length > TAILLE_MAX) return json(413, { erreur: "taille refusée" });
    try {
      const d = JSON.parse(contenu);
      if (d?.application !== "qcm-saa" || !d.etat || typeof d.etat !== "object") throw new Error();
    } catch {
      return json(400, { erreur: "progression illisible" });
    }
    const jour = new Date().toISOString().slice(0, 10);
    await store.set(`actuel/${cle}`, contenu);
    await store.set(`historique/${cle}/${jour}`, contenu);
    // Ménage : on ne garde que les 60 dernières copies quotidiennes de ce code.
    const { blobs } = await store.list({ prefix: `historique/${cle}/` });
    const vieux = blobs.map((b) => b.key).sort().slice(0, -JOURS_GARDES);
    await Promise.all(vieux.map((k) => store.delete(k)));
    return json(200, { ok: true });
  }
  return json(405, { erreur: "méthode non permise" });
};

export const config = { path: "/api/progression" };
