"use strict";
/* Flashcards : répétition espacée façon Anki (à revoir, difficile, correct, facile).
   Progression dans etat.flashcards (elle suit donc l'export et l'import du site). */
const FC_CATS = {
  1: "Besoin → service",
  2: "Que se passe-t-il si…",
  3: "Différence entre services",
  4: "Trace le chemin",
  5: "Faits à trous",
  notion: "Notion",
  probleme: "Problème",
};
// Modules officiels du guide d'examen SAA-C03 (tâches) et regroupement par fonction (service concerné).
const MODULES_FC = {
  "1.1": "Accès sécurisé aux ressources", "1.2": "Charges de travail et applications sécurisées", "1.3": "Sécurité des données",
  "2.1": "Scalabilité et couplage faible", "2.2": "Haute disponibilité et tolérance aux pannes",
  "3.1": "Stockage performant", "3.2": "Calcul performant", "3.3": "Bases de données performantes", "3.4": "Réseau performant", "3.5": "Ingestion et transformation des données",
  "4.1": "Stockage économique", "4.2": "Calcul économique", "4.3": "Bases de données économiques", "4.4": "Réseau économique",
};
const FONCTIONS_FC = [
  ["Sécurité et accès", ["1.1", "1.2", "1.3"]], ["Résilience et découplage", ["2.1", "2.2"]], ["Stockage", ["3.1", "4.1"]],
  ["Calcul", ["3.2", "4.2"]], ["Bases de données", ["3.3", "4.3"]], ["Réseau", ["3.4", "4.4"]], ["Ingestion et analytique", ["3.5"]],
];
let fcVue = "domaine"; // "domaine" | "fonction"
const FC_NOTES = ["À revoir", "Difficile", "Correct", "Facile"];
const FC_MIN = 60000, FC_JOUR = 86400000;
let FC = [];            // toutes les cartes : domaines + Bonus + mes erreurs
let FC_BASE = [];       // cartes des domaines (data/flashcards.json)
let FC_PAQUETS = [];    // paquets Bonus : { id, nom, cartes } (data/flashcards_bonus.json)
let fcForm = false;     // formulaire « Ajouter une erreur » ouvert
const LIMITE_BONUS = 25; // nouvelles cartes par jour et par paquet Bonus, par défaut
let fcFiltre = {};      // { d, cat } du paquet étudié
let fcOuverts = {};     // domaines dépliés sur l'accueil
let fcCarte = null;     // carte affichée
let fcMessage = "";

async function chargerFlashcards() {
  try {
    FC_BASE = (await lireJson("data/flashcards.json")).cartes;
  } catch {
    FC_BASE = []; // le reste du site fonctionne sans les flashcards
  }
  try {
    FC_PAQUETS = (await lireJson("data/flashcards_bonus.json")).paquets;
  } catch {
    FC_PAQUETS = []; // les paquets Bonus sont facultatifs
  }
  assemblerFc();
}
// Cartes de mes erreurs : saisies dans le site, gardées dans etat.flashcards.perso (suivent l'export).
// Une carte supprimée reste sous forme de marque { sup: true } pour que la synchro ne la ressuscite pas.
function cartesPerso() {
  return Object.entries(progresFc().perso)
    .filter(([id, c]) => c && !c.sup && typeof c.q === "string" && typeof c.b === "string")
    .map(([id, c]) => ({ id, p: "b3", q: c.q, b: c.b, tag: typeof c.tag === "string" ? c.tag : "", perso: true, t: c.t || 0 }))
    .sort((a, b) => a.t - b.t);
}
function assemblerFc() {
  FC = [...FC_BASE, ...FC_PAQUETS.flatMap((pq) => pq.cartes.map((c) => ({ ...c, p: pq.id }))), ...cartesPerso()];
}

/* ---------- Progression ---------- */
function progresFc() {
  const p = (etat.flashcards ||= {});
  p.cartes ||= {};
  if (!Number.isFinite(p.limite)) p.limite = 100;
  if (!Number.isFinite(p.limiteBonus)) p.limiteBonus = LIMITE_BONUS;
  if (!p.perso || typeof p.perso !== "object" || Array.isArray(p.perso)) p.perso = {};
  if (!p.nb || typeof p.nb !== "object" || Array.isArray(p.nb)) p.nb = {};
  const auj = dateLocale();
  if (p.jour !== auj) Object.assign(p, { jour: auj, nouvelles: 0, faites: 0, nb: {} });
  return p;
}
const etatFc = (c) => progresFc().cartes[c.id] || null;
const debutJour = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const enApprentissage = (s) => s && (s.ph === "learn" || s.ph === "relearn");

function dureeFc(min) {
  if (min < 60) return Math.round(min) + " min";
  if (min < 1440) return Math.round(min / 60) + " h";
  const j = min / 1440;
  return j < 30 ? Math.round(j) + " j" : j < 365 ? (j / 30).toFixed(1).replace(".0", "") + " mois" : (j / 365).toFixed(1) + " an";
}
// Délai affiché sous chaque bouton, en minutes.
function apercuFc(s) {
  if (!s || s.ph === "new" || enApprentissage(s)) {
    const step = s && s.ph !== "new" ? s.step : 0;
    return [1, step === 0 ? 6 : 10, step === 0 ? 10 : 1440, 4320].map(dureeFc);
  }
  const iv = s.ivl, e = s.ease;
  return [1, Math.max(1, Math.round(iv * 1.2)) * 1440, Math.max(iv + 1, Math.round(iv * e)) * 1440,
    Math.max(iv + 2, Math.round(iv * e * 1.3)) * 1440].map(dureeFc);
}
function noterFc(c, g) {
  const p = progresFc(), now = Date.now();
  let s = p.cartes[c.id];
  if (!s) { s = { ph: "new", step: 0, ivl: 0, ease: 2.5, due: now, lapses: 0 }; if (c.p) p.nb[c.p] = (p.nb[c.p] || 0) + 1; else p.nouvelles++; }
  if (s.ph === "new" || enApprentissage(s)) {
    const step = s.ph === "new" ? 0 : s.step;
    const phase = s.ph === "relearn" ? "relearn" : "learn";
    if (g === 1) Object.assign(s, { ph: phase, step: 0, due: now + FC_MIN });
    else if (g === 2) Object.assign(s, { ph: phase, step, due: now + (step === 0 ? 6 : 10) * FC_MIN });
    else if (g === 3) {
      if (step === 0) Object.assign(s, { ph: phase, step: 1, due: now + 10 * FC_MIN });
      else { s.ivl = s.ph === "relearn" ? Math.max(1, s.ivl) : 1; s.ph = "review"; s.due = debutJour(now) + s.ivl * FC_JOUR; }
    } else { s.ph = "review"; s.ivl = Math.max(s.ivl, 3); s.due = debutJour(now) + s.ivl * FC_JOUR; }
  } else if (g === 1) {
    s.lapses++;
    s.ease = Math.max(1.3, s.ease - 0.2);
    s.ivl = Math.max(1, Math.round(s.ivl * 0.5));
    Object.assign(s, { ph: "relearn", step: 0, due: now + FC_MIN });
  } else {
    const iv = s.ivl;
    if (g === 2) { s.ease = Math.max(1.3, s.ease - 0.15); s.ivl = Math.max(1, Math.round(iv * 1.2)); }
    else if (g === 3) s.ivl = Math.max(iv + 1, Math.round(iv * s.ease));
    else { s.ease += 0.15; s.ivl = Math.max(iv + 2, Math.round(iv * s.ease * 1.3)); }
    s.due = debutJour(now) + s.ivl * FC_JOUR;
  }
  s.t = now; // dernière révision : la synchro garde la version la plus récente de chaque carte
  p.cartes[c.id] = s;
  p.faites++;
  if (!etat.jours.includes(p.jour)) etat.jours.push(p.jour);
  sauver();
}

/* ---------- Paquets ---------- */
// Les cartes Bonus (c.p) n'entrent que dans leur paquet : jamais dans « Toutes les cartes » ni dans un domaine.
// Filtres du planning : f.ds (plusieurs domaines), f.taches (tâches « 1.1 »), f.rates (déjà ratées), f.sans (pas de nouvelles).
const dansPaquet = (c, f) => (f.p ? c.p === f.p : !c.p) && (f.d == null || c.d === f.d) && (f.cat == null || c.cat === f.cat)
  && (!f.ds || f.ds.includes(c.d)) && (!f.taches || f.plus || f.taches.includes(c.t));
const selonFiltreFc = (s, f) => !f.rates || (s && s.lapses >= 1);
// Nouvelles cartes encore permises aujourd'hui (réglage du site, ou réglage Bonus pour un paquet Bonus).
function quotaFc(f) {
  const p = progresFc();
  return Math.max(0, f.p ? p.limiteBonus - (p.nb[f.p] || 0) : p.limite - p.nouvelles);
}
function compterFc(f) {
  const p = progresFc(), fin = debutJour(Date.now()) + FC_JOUR;
  let n = 0, l = 0, r = 0;
  for (const c of FC) {
    if (!dansPaquet(c, f)) continue;
    const s = p.cartes[c.id];
    if (!selonFiltreFc(s, f)) continue;
    if (!s && f.plus && f.taches && !f.taches.includes(c.t)) continue; // « plus » : les cartes jamais vues restent celles des modules ciblés
    if (!s) { if (!f.sans) n++; }
    else if (enApprentissage(s)) l++;
    else if (s.due < fin) r++;
  }
  return { n: Math.min(n, quotaFc(f)), l, r };
}
function suivanteFc(f) {
  const p = progresFc(), now = Date.now(), fin = debutJour(now) + FC_JOUR;
  const appr = [], rev = [], nouv = [];
  for (const c of FC) {
    if (!dansPaquet(c, f)) continue;
    const s = p.cartes[c.id];
    if (!selonFiltreFc(s, f)) continue;
    if (!s && f.plus && f.taches && !f.taches.includes(c.t)) continue;
    if (!s) { if (!f.sans) nouv.push(c); }
    else if (enApprentissage(s)) { if (s.due <= now) appr.push(c); }
    else if (s.due < fin) rev.push(c);
  }
  const hasard = (t) => t[Math.floor(Math.random() * t.length)];
  if (appr.length) return appr.sort((a, b) => p.cartes[a.id].due - p.cartes[b.id].due)[0];
  if (rev.length) return hasard(rev);
  if (nouv.length && quotaFc(f) > 0) return hasard(nouv);
  return null;
}
// Prochaine carte en apprentissage du paquet, pour dire quand revenir.
function prochaineFc(f) {
  const dues = FC.filter((c) => dansPaquet(c, f) && enApprentissage(etatFc(c))).map((c) => etatFc(c).due);
  return dues.length ? Math.min(...dues) : null;
}

/* ---------- Rendu ---------- */
// Le texte des cartes accepte un HTML sûr (liste blanche) : b, i, br, code, table, SVG simple. Scripts, styles et événements sont retirés.
const FC_TAGS = new Set("b i br code strong em ul ol li p div span table thead tbody tr th td svg g rect circle line path polygon polyline ellipse text tspan".split(" "));
const FC_ATTRS = new Set("viewbox width height x y cx cy r rx ry x1 y1 x2 y2 points d fill stroke stroke-width fill-opacity stroke-dasharray stroke-linecap stroke-linejoin text-anchor font-size font-weight transform role aria-label colspan rowspan".split(" "));
function nettoyerFc(noeud) {
  for (const n of [...noeud.childNodes]) {
    if (n.nodeType === 3) continue;
    if (n.nodeType !== 1 || !FC_TAGS.has(n.localName.toLowerCase())) { n.remove(); continue; }
    for (const a of [...n.attributes]) if (!FC_ATTRS.has(a.name.toLowerCase())) n.removeAttribute(a.name);
    nettoyerFc(n);
  }
}
function texteFc(t) {
  const m = document.createElement("template");
  m.innerHTML = String(t);
  nettoyerFc(m.content);
  return m.innerHTML;
}
// Cartes saisies par moi : aucune balise n'est interprétée, seuls les retours à la ligne sont gardés.
const texteSur = (t) => esc(t).replace(/\r?\n/g, "<br>");
const dosFc = (c) => (c.perso ? texteSur(c.b) : texteFc(c.b));
function questionFc(c, revele) {
  if (c.perso) return texteSur(c.q);
  const t = texteFc(c.q);
  if (!c.cz) return t;
  return t.replace(/\{\{c(\d+)::(.*?)\}\}/g, (m, k, mot) =>
    +k !== c.cz ? mot : revele ? `<span class="fc-trou-rep">${mot}</span>` : `<span class="fc-trou">[…]</span>`);
}
const compteursFc = (k, actif = "") => `<span class="fc-compteurs">
  <span class="fc-n ${k.n ? "" : "zero"} ${actif === "n" ? "actif" : ""}">${k.n}</span>
  <span class="fc-l ${k.l ? "" : "zero"} ${actif === "l" ? "actif" : ""}">${k.l}</span>
  <span class="fc-r ${k.r ? "" : "zero"} ${actif === "r" ? "actif" : ""}">${k.r}</span></span>`;
function lignePaquet(nom, f, { sous = false, depliable = false } = {}) {
  const cle = f.cle ?? f.d;
  const fleche = depliable ? `<span class="fc-plier" data-action="fc-plier" data-cle="${esc(String(cle))}">${fcOuverts[cle] ? "−" : "+"}</span>` : "";
  return `<div class="fc-paquet ${sous ? "sous" : ""}">${fleche}
    <button class="fc-paquet-nom" data-action="fc-etudier" data-d="${f.d ?? ""}" data-cat="${f.cat ?? ""}" data-p="${f.p ?? ""}" data-t="${esc((f.taches || []).join(","))}">${esc(nom)}</button>
    ${compteursFc(compterFc(f))}</div>`;
}

/* ---------- Mes erreurs ---------- */
function blocErreurs() {
  const mes = cartesPerso();
  return `<h2 class="section-titre">Mes erreurs</h2>
    ${fcForm ? `<div class="carte champ">
      <label for="fc-e-q">Recto (la question)</label>
      <textarea id="fc-e-q" rows="3" maxlength="600" autocomplete="off"></textarea>
      <label for="fc-e-b">Verso (la réponse)</label>
      <textarea id="fc-e-b" rows="3" maxlength="1200" autocomplete="off"></textarea>
      <label for="fc-e-t">Étiquette (facultatif, ex. D2::2.2)</label>
      <input id="fc-e-t" maxlength="40" autocomplete="off">
      <p class="note" id="fc-e-msg" role="status"></p>
      <button class="btn btn-principal btn-bloc" data-action="fc-erreur-ajouter">Enregistrer la carte</button>
      <button class="btn btn-bloc" data-action="fc-erreur-annuler">Annuler</button></div>`
      : `<button class="btn btn-bloc" data-action="fc-erreur-ouvrir">+ Ajouter une erreur</button>`}
    ${mes.map((c) => `<div class="fc-paquet sous"><span class="fc-perso">${esc(c.q.length > 60 ? c.q.slice(0, 60) + "…" : c.q)}${c.tag ? ` <small>${esc(c.tag)}</small>` : ""}</span>
      <button class="btn" data-action="fc-supprimer" data-id="${esc(c.id)}" aria-label="Supprimer cette carte">🗑</button></div>`).join("")}`;
}
function ajouterErreur() {
  const q = $("#fc-e-q").value.trim(), b = $("#fc-e-b").value.trim(), tag = $("#fc-e-t").value.trim();
  if (!q || !b) { $("#fc-e-msg").textContent = "Le recto et le verso sont obligatoires."; return; }
  const id = "b3-u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  progresFc().perso[id] = { q, b, tag, t: Date.now() };
  sauver();
  assemblerFc();
  fcForm = false;
  rendreFlashcards();
}
function supprimerErreur(id) {
  const p = progresFc();
  if (!p.perso[id] || !confirm("Supprimer cette carte et sa progression ?")) return false;
  p.perso[id] = { sup: true, t: Date.now() }; // marque de suppression : la synchro ne la ressuscite pas
  delete p.cartes[id];
  sauver();
  assemblerFc();
  return true;
}

function rendreFlashcards() {
  fcCarte = null;
  assemblerFc(); // un import ou une synchro a pu changer mes erreurs
  if (!FC.length) return afficher(`<header class="entete"><h1>Cartes</h1></header><p class="vide">Les flashcards n'ont pas pu être chargées.</p>`);
  const p = progresFc();
  const lignesModules = (mods) => mods.map((m) => lignePaquet(`${m} · ${MODULES_FC[m]}`, { taches: [m] }, { sous: true })).join("");
  const paquets = fcVue === "fonction"
    ? FONCTIONS_FC.map(([nom, mods]) => lignePaquet(nom, { taches: mods, cle: "f:" + nom }, { depliable: true })
      + (fcOuverts["f:" + nom] ? lignesModules(mods) : "")).join("")
    : [1, 2, 3, 4].map((d) => lignePaquet(`D${d} · ${DOMAINES[d].nom}`, { d, cle: d }, { depliable: true })
      + (fcOuverts[d] ? lignesModules(Object.keys(MODULES_FC).filter((m) => m[0] === String(d)))
        + lignePaquet("Notions (tableaux)", { d, cat: "notion" }, { sous: true }) + lignePaquet("Problèmes (schéma de la panne)", { d, cat: "probleme" }, { sous: true }) : "")).join("");
  const vues = [["domaine", "Par domaine"], ["fonction", "Par fonction"]].map(([v, n]) => `<button class="puce-jeu ${fcVue === v ? "actif" : ""}" data-action="fc-vue" data-v="${v}">${n}</button>`).join("");
  afficher(`
    <header class="entete"><div><h1>Cartes</h1>
      <p class="sous-titre">${pluriel(p.faites, "carte")} aujourd'hui · ${Object.keys(p.cartes).length}/${FC.length} vues</p></div>
      <button class="btn" style="white-space:nowrap;flex:none" data-action="exporter">💾 Sauvegarder</button></header>
    ${rappelSauvegarde()}
    <div class="fc-legende"><span>Nouvelles</span><span>En cours</span><span>À réviser</span></div>
    ${lignePaquet("Toutes les cartes", {})}
    <div class="puces-jeu" style="margin:10px 0">${vues}</div>
    ${paquets}
    <p class="note" style="text-align:left">Touche + pour voir les modules, les notions et les problèmes.</p>
    ${FC_PAQUETS.length ? `<h2 class="section-titre">Bonus</h2>${FC_PAQUETS.map((pq) => lignePaquet(pq.nom, { p: pq.id })).join("")}${blocErreurs()}` : ""}
    <h2 class="section-titre">Nouvelles cartes par jour</h2>
    <div class="puces-jeu">${[20, 50, 100, 200].map((t) => `<button class="puce-jeu ${p.limite === t ? "actif" : ""}" data-action="fc-limite" data-t="${t}">${t}</button>`).join("")}</div>
    ${FC_PAQUETS.length ? `<p class="note" style="text-align:left">Paquets Bonus, par paquet :</p>
    <div class="puces-jeu">${[10, 25, 50, 100].map((t) => `<button class="puce-jeu ${p.limiteBonus === t ? "actif" : ""}" data-action="fc-limite-bonus" data-t="${t}">${t}</button>`).join("")}</div>` : ""}
    <h2 class="section-titre">Ancien fichier flashcards</h2>
    <p class="note" style="text-align:left">Si tu avais exporté ta progression depuis le fichier flashcards.html, importe-la ici.</p>
    <label class="btn btn-bloc" style="margin-top:8px">Importer progression-flashcards-saa.json
      <input type="file" id="fc-import" accept=".json,application/json" hidden></label>
    ${fcMessage ? `<p class="note" role="status">${esc(fcMessage)}</p>` : ""}
    <h2 class="section-titre">Sauvegarde</h2>
    ${blocSauvegarde()}
  `);
  fcMessage = "";
}

function etudierFc() {
  const c = suivanteFc(fcFiltre), k = compterFc(fcFiltre);
  fcCarte = c;
  if (!c) {
    const proch = prochaineFc(fcFiltre), plan = fcFiltre.plan?.step ? fcFiltre.plan : null;
    if (plan && !proch) validerAnkiPlan(fcFiltre); // file vide : l'étape du planning est validée
    return afficher(`
      <header class="entete"><button class="btn-icone" data-action="fc-accueil" aria-label="Retour">${ICONES.retour}</button></header>
      <div class="carte fc-carte"><p class="fc-titre">Terminé pour l'instant 🎉</p>
        ${plan && !proch ? `<p class="note">Étape du planning validée.</p>` : ""}
        <p class="note">${proch ? `${pluriel(k.l, "carte")} en cours ${k.l > 1 ? "reviennent" : "revient"} dans ${dureeFc(Math.max(1, (proch - Date.now()) / FC_MIN))}.` : "Plus rien à réviser dans ce paquet aujourd'hui."}</p></div>
      ${proch ? `<button class="btn btn-principal btn-bloc" style="margin-top:12px" data-action="fc-etudier-encore">Reprendre</button>` : ""}
      ${plan ? `<button class="btn ${proch ? "" : "btn-principal"} btn-bloc" style="margin-top:8px" data-action="plan-anki-fini" data-jour="${esc(plan.jour || "")}">${proch ? "J'ai fini mes cartes du jour" : "Retour au planning"}</button>` : ""}
      <button class="btn btn-bloc" style="margin-top:8px" data-action="exporter">💾 Sauvegarder ma progression</button>
    `, { nav: false });
  }
  const s = etatFc(c), actif = !s ? "n" : enApprentissage(s) ? "l" : "r";
  afficher(`
    <header class="entete"><button class="btn-icone" data-action="fc-accueil" aria-label="Retour">${ICONES.retour}</button>${compteursFc(k, actif)}</header>
    <div class="carte fc-carte">
      ${c.p ? `<p class="fc-tag">${esc(FC_PAQUETS.find((q) => q.id === c.p)?.nom || "Bonus")}${c.tag ? " · " + esc(c.tag) : ""}</p>`
        : `<p class="fc-tag">${pastille(c.d)} ${esc(c.t)} · ${esc(MODULES_FC[c.t] || "")} · ${esc(FC_CATS[c.cat] || "")}</p>
      <p class="fc-titre">${esc(c.ti)}</p>`}
      <div class="fc-question">${questionFc(c, false)}</div>
      <div id="fc-reponse"></div>
    </div>
    <div id="fc-boutons" style="margin-top:12px"><button class="btn btn-principal btn-bloc" data-action="fc-montrer">Afficher la réponse</button></div>
    ${fcFiltre.plan?.step ? `<button class="btn btn-bloc" style="margin-top:8px" data-action="plan-anki-fini">J'ai fini mes cartes du jour</button>` : ""}
    ${c.perso ? `<button class="btn btn-bloc" style="margin-top:8px" data-action="fc-supprimer-etude">🗑 Supprimer cette carte</button>` : ""}
  `, { nav: false });
}
function montrerFc() {
  const c = fcCarte;
  if (!c || !$("#fc-reponse")) return;
  $(".fc-question").innerHTML = questionFc(c, true);
  $("#fc-reponse").innerHTML = `<div class="fc-dos">${dosFc(c)}</div>`;
  const ap = apercuFc(etatFc(c));
  $("#fc-boutons").innerHTML = `<div class="fc-notes">${FC_NOTES.map((n, i) =>
    `<button class="btn fc-note n${i + 1}" data-action="fc-noter" data-g="${i + 1}"><small>${ap[i]}</small>${n}</button>`).join("")}</div>`;
}

/* ---------- Import de l'ancien fichier ---------- */
document.addEventListener("change", async (ev) => {
  if (ev.target.id !== "fc-import") return;
  const fichier = ev.target.files[0];
  if (!fichier) return;
  try {
    const o = JSON.parse(await fichier.text());
    if (!o || typeof o.cards !== "object" || Array.isArray(o.cards)) throw new Error("format");
    const connus = new Set(FC.map((c) => c.id)), p = progresFc();
    let n = 0;
    for (const [id, s] of Object.entries(o.cards)) {
      if (!connus.has(id) || !s || !Number.isFinite(s.due) || !Number.isFinite(s.ivl)) continue;
      p.cartes[id] = { ph: s.ph, step: s.step || 0, ivl: s.ivl, ease: s.ease || 2.5, due: s.due, lapses: s.lapses || 0 };
      n++;
    }
    if (Number.isFinite(o.limit)) p.limite = o.limit;
    sauver();
    fcMessage = `${pluriel(n, "carte")} importée(s).`;
  } catch {
    fcMessage = "Ce fichier n'est pas une progression du fichier flashcards.";
  }
  rendreFlashcards();
});

document.addEventListener("keydown", (e) => {
  if (ongletActif !== "cartes" || !fcCarte || e.target.closest("input, textarea")) return;
  if ((e.key === " " || e.key === "Enter") && $('[data-action="fc-montrer"]')) { e.preventDefault(); montrerFc(); return; }
  const b = "1234".includes(e.key) && $(`.fc-note[data-g="${e.key}"]`);
  if (b) b.click();
});

const ACTIONS_FC = {
  "fc-etudier": (d) => { fcFiltre = { d: d.d ? +d.d : null, cat: d.cat || null, p: d.p || null, taches: d.t ? d.t.split(",") : null }; etudierFc(); },
  "fc-vue": (d) => { fcVue = d.v; rendreFlashcards(); },
  "fc-limite-bonus": (d) => { progresFc().limiteBonus = +d.t; sauver(); rendreFlashcards(); },
  "fc-erreur-ouvrir": () => { fcForm = true; rendreFlashcards(); },
  "fc-erreur-annuler": () => { fcForm = false; rendreFlashcards(); },
  "fc-erreur-ajouter": () => ajouterErreur(),
  "fc-supprimer": (d) => { if (supprimerErreur(d.id)) rendreFlashcards(); },
  "fc-supprimer-etude": () => { if (fcCarte?.perso && supprimerErreur(fcCarte.id)) etudierFc(); },
  "fc-etudier-encore": () => etudierFc(),
  "fc-plier": (d) => { fcOuverts[d.cle] = !fcOuverts[d.cle]; rendreFlashcards(); },
  "fc-limite": (d) => { progresFc().limite = +d.t; sauver(); rendreFlashcards(); },
  "fc-montrer": () => montrerFc(),
  "fc-noter": (d) => { if (fcCarte) { noterFc(fcCarte, +d.g); etudierFc(); } },
  "fc-accueil": () => allerOnglet("cartes"),
};
