"use strict";
/* Synchronisation entre appareils (iPhone, tablette…) via le serveur du PC (tools/serveur.py, /api/progression).
   Un code secret relie les appareils. Toutes les minutes, s'il y a du nouveau, et à chaque retour dans l'app :
   on lit la progression gardée sur le PC, on la FUSIONNE avec celle de l'appareil (rien n'est écrasé), puis on renvoie le tout. */
const CLE_SYNCHRO = "qcmSaa.synchro";
const SYNCHRO_CFG = { intervalle: 60000, delai: 8000 };
const ALPHABET_CODE = "abcdefghjkmnpqrstuvwxyz23456789"; // sans 0/o, 1/l/i : se recopie sans erreur
let synchro = null;          // null : jamais essayé ; { ok, t, message }
let synchroSale = false;     // modifications pas encore envoyées
let synchroEnCours = false;
let messageSynchro = "";
let saisieCode = false;

function codeSynchro() {
  try { return localStorage.getItem(CLE_SYNCHRO) || ""; } catch { return ""; }
}
function normaliserCode(t) {
  const brut = String(t).toLowerCase().replace(/[^a-z0-9]/g, "");
  return brut.length === 20 ? brut.match(/.{4}/g).join("-") : "";
}
function nouveauCode() {
  const octets = crypto.getRandomValues(new Uint8Array(20));
  return normaliserCode([...octets].map((o) => ALPHABET_CODE[o % ALPHABET_CODE.length]).join(""));
}
function marquerSynchroSale() { synchroSale = true; }

/* ---------- Fusion de deux progressions ---------- */
const objet = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
function fusionnerMap(a, b, choisir) {
  const r = { ...objet(a) };
  for (const [k, v] of Object.entries(objet(b))) r[k] = k in r ? choisir(r[k], v) : v;
  return r;
}
const plusRecent = (cle) => (x, y) => ((y?.[cle] ?? 0) > (x?.[cle] ?? 0) ? y : x);
function unionPar(a = [], b = [], cle) {
  const vus = new Map();
  for (const e of [...a, ...b]) vus.set(cle(e), e);
  return [...vus.values()];
}
// Suit l'appareil qui a répondu le plus récemment à la question (erreurs et révisions en dépendent).
function selonDerniereReponse(a, b, champ) {
  const r = {};
  for (const id of new Set([...Object.keys(objet(a[champ])), ...Object.keys(objet(b[champ]))])) {
    const src = (b.reponses[id]?.t ?? 0) > (a.reponses[id]?.t ?? 0) ? b : a;
    if (id in objet(src[champ])) r[id] = src[champ][id];
  }
  return r;
}
const meilleurEssai = (x, y) => {
  const base = (y.tentatives ?? 0) > (x.tentatives ?? 0) ? y : x;
  return { ...base, meilleur: Math.max(x.meilleur ?? 0, y.meilleur ?? 0), lue: !!(x.lue || y.lue) || undefined };
};
function fusionnerEtats(a, b) {
  const r = { ...a };
  r.reponses = fusionnerMap(a.reponses, b.reponses, plusRecent("t"));
  r.erreurs = selonDerniereReponse(a, b, "erreurs");
  r.revisions = selonDerniereReponse(a, b, "revisions");
  r.drapeaux = [...new Set([...(a.drapeaux || []), ...(b.drapeaux || [])])];
  r.jours = [...new Set([...(a.jours || []), ...(b.jours || [])])].sort();
  r.examens = unionPar(a.examens, b.examens, (e) => `${e.date}|${e.score}|${e.duree}`).sort((x, y) => (x.date < y.date ? -1 : 1));
  r.historique = unionPar(a.historique, b.historique, (e) => e.t).sort((x, y) => x.t - y.t).slice(-BILAN.historiqueMax);
  r.carnet = fusionnerMap(a.carnet, b.carnet, plusRecent("maj")); // carnet d'erreurs
  r.blancs = fusionnerMap(a.blancs, b.blancs, plusRecent("t")); // résultats des examens blancs du site
  r.cours = fusionnerMap(a.cours, b.cours, meilleurEssai);
  r.lecons = fusionnerMap(a.lecons, b.lecons, meilleurEssai);
  const ja = objet(a.jeux), jb = objet(b.jeux);
  r.jeux = { ...jb, ...ja,
    cartes: fusionnerMap(ja.cartes, jb.cartes, plusRecent("vu")),
    points: Math.max(ja.points ?? 0, jb.points ?? 0),
    record: Math.max(ja.record ?? 0, jb.record ?? 0),
    historique: unionPar(ja.historique, jb.historique, (e) => e.t).sort((x, y) => x.t - y.t).slice(-50) };
  const fa = objet(a.flashcards), fb = objet(b.flashcards);
  const carteFc = (x, y) => ((y.t ?? 0) !== (x.t ?? 0) ? plusRecent("t")(x, y) : plusRecent("due")(x, y));
  r.flashcards = { ...fb, ...fa, cartes: fusionnerMap(fa.cartes, fb.cartes, carteFc) };
  r.flashcards.perso = fusionnerMap(fa.perso, fb.perso, plusRecent("t")); // mes erreurs (et leurs marques de suppression)
  if (fa.jour && fa.jour === fb.jour) r.flashcards.nb = fusionnerMap(fa.nb, fb.nb, Math.max);
  if (fa.jour && fa.jour === fb.jour) Object.assign(r.flashcards, { nouvelles: Math.max(fa.nouvelles ?? 0, fb.nouvelles ?? 0), faites: Math.max(fa.faites ?? 0, fb.faites ?? 0) });
  else if ((fb.jour ?? "") > (fa.jour ?? "")) Object.assign(r.flashcards, { jour: fb.jour, nouvelles: fb.nouvelles, faites: fb.faites, nb: fb.nb });
  r.reglages = { ...objet(b.reglages), ...objet(a.reglages),
    derniereSauvegarde: Math.max(a.reglages?.derniereSauvegarde ?? 0, b.reglages?.derniereSauvegarde ?? 0) || undefined };
  // examenEnCours, serieEnCours, questionDuJour : propres à cet appareil, on garde ceux d'ici.
  return r;
}

/* Site hébergé (GitHub Pages…) : pas de serveur sur un PC, donc ni sauvegarde automatique ni synchro entre appareils.
   La progression reste dans le navigateur ; « Sauvegarder » / « Importer » servent à la déplacer. */
const HEBERGE = !/^(localhost|127\.|\[?::1|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);

/* ---------- Échanges avec le serveur du PC ---------- */
async function synchroniser({ envoyer = true } = {}) {
  const code = codeSynchro();
  if (HEBERGE || !code || synchroEnCours) return;
  synchroEnCours = true;
  const entetes = { "X-Code-Synchro": code };
  try {
    const r = await fetch("api/progression", { headers: entetes, cache: "no-store", signal: AbortSignal.timeout(SYNCHRO_CFG.delai) });
    if (r.ok) {
      const distant = lireProgression(await r.text());
      const fusion = fusionnerEtats(etat, distant);
      for (const k of Object.keys(etat)) delete etat[k];
      Object.assign(etat, fusion); // même objet : les écrans ouverts voient la progression fusionnée
      try { localStorage.setItem(CLE_STOCKAGE, JSON.stringify(etat)); } catch { /* stockage indisponible */ }
      envoyer ||= JSON.stringify(fusion) !== JSON.stringify(distant);
    } else if (r.status === 404 && r.headers.get("content-type")?.includes("json")) {
      envoyer = true; // premier appareil sur ce code
    } else throw new Error(r.status === 400 ? "code refusé" : "PC injoignable");
    if (envoyer) {
      const sale = synchroSale;
      synchroSale = false;
      const p = await fetch("api/progression", {
        method: "PUT", headers: { ...entetes, "Content-Type": "application/json" }, signal: AbortSignal.timeout(SYNCHRO_CFG.delai),
        body: JSON.stringify({ application: "qcm-saa", version: 1, date: new Date().toISOString(), etat }),
      });
      if (!p.ok) { synchroSale ||= sale; throw new Error("envoi refusé"); }
    }
    synchro = { ok: true, t: Date.now() };
  } catch (err) {
    synchro = { ok: false, t: Date.now(), message: err.message === "PC injoignable" || err.name === "TypeError" ? "PC injoignable" : navigator.onLine === false ? "hors ligne" : err.name === "TimeoutError" ? "réseau trop lent" : err.message };
  } finally {
    synchroEnCours = false;
  }
}
setInterval(() => { if (synchroSale) synchroniser(); }, SYNCHRO_CFG.intervalle);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (synchroSale) synchroniser(); }
  else synchroniser({ envoyer: synchroSale }); // retour dans l'app : récupère ce que l'autre appareil a fait
});
window.addEventListener("online", () => synchroniser({ envoyer: synchroSale }));

/* ---------- Interface ---------- */
function heureCourte(t) { return new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); }
function blocSynchro() {
  if (HEBERGE) return "";
  const code = codeSynchro();
  const msg = messageSynchro ? `<p role="status" style="margin-top:10px">${esc(messageSynchro)}</p>` : "";
  messageSynchro = "";
  if (!code) {
    return `<div class="carte synchro" style="margin-bottom:12px">
      <p><strong>🔄 Synchro iPhone ↔ tablette</strong> · désactivée</p>
      <p class="note" style="text-align:left">Ta progression part toute seule sur ton PC chaque minute et se retrouve sur tous tes appareils (iPhone, tablette). Active-la sur le premier appareil, puis entre le même code sur l'autre.</p>
      ${saisieCode ? `<label class="note" style="text-align:left;display:block" for="code-synchro">Code reçu sur ton autre appareil</label>
        <input id="code-synchro" class="champ-code" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="xxxx-xxxx-xxxx-xxxx-xxxx">
        <div class="grille-2" style="margin-top:10px">
          <button class="btn" data-action="synchro-annuler">Annuler</button>
          <button class="btn btn-principal" data-action="synchro-valider">Relier</button>
        </div>`
      : `<div class="grille-2" style="margin-top:10px">
          <button class="btn btn-principal" data-action="synchro-activer">Activer</button>
          <button class="btn" data-action="synchro-saisir">J'ai déjà un code</button>
        </div>`}
      ${msg}
    </div>`;
  }
  const etatTxt = !synchro ? "connexion…" : synchro.ok ? `✓ à jour (${heureCourte(synchro.t)})${synchroSale ? " · envoi dans moins d'une minute" : ""}`
    : `⚠️ pas synchronisé : ${esc(synchro.message || "erreur")}. Tes réponses restent sur l'appareil et partiront dès que possible.`;
  return `<div class="carte synchro" style="margin-bottom:12px">
    <p><strong>🔄 Synchro iPhone ↔ tablette</strong> · ${etatTxt}</p>
    <p class="note" style="text-align:left">Code de cet appareil, à entrer sur ton autre appareil (et à noter quelque part) :</p>
    <p class="code-synchro">${esc(code)}</p>
    <div class="grille-2" style="margin-top:10px">
      <button class="btn btn-principal" data-action="synchro-maintenant">Synchroniser</button>
      <button class="btn" data-action="synchro-desactiver">Désactiver</button>
    </div>
    ${msg}
  </div>`;
}
async function activerCode(code, message) {
  try { localStorage.setItem(CLE_SYNCHRO, code); } catch { /* stockage indisponible */ }
  saisieCode = false;
  synchro = null;
  rafraichirSauvegarde();
  await synchroniser({ envoyer: true });
  messageSynchro = synchro?.ok ? message : "";
  rafraichirSauvegarde();
}
const ACTIONS_SYNCHRO = {
  "synchro-activer": () => activerCode(nouveauCode(), "Synchro activée. Entre ce code sur ton autre appareil."),
  "synchro-saisir": () => { saisieCode = true; rafraichirSauvegarde(); $("#code-synchro")?.focus(); },
  "synchro-annuler": () => { saisieCode = false; rafraichirSauvegarde(); },
  "synchro-valider": () => {
    const code = normaliserCode($("#code-synchro")?.value || "");
    if (!code) { messageSynchro = "Ce code n'a pas le bon format (20 lettres et chiffres)."; return rafraichirSauvegarde(); }
    activerCode(code, "Appareil relié : les progressions des deux appareils sont réunies.");
  },
  "synchro-maintenant": async () => {
    await synchroniser({ envoyer: true });
    messageSynchro = synchro?.ok ? "Synchronisé." : "";
    rafraichirSauvegarde();
  },
  "synchro-desactiver": () => {
    try { localStorage.removeItem(CLE_SYNCHRO); } catch { /* stockage indisponible */ }
    synchro = null;
    messageSynchro = "Synchro désactivée sur cet appareil. Ta progression reste ici, et la copie sur le PC est conservée.";
    rafraichirSauvegarde();
  },
};
