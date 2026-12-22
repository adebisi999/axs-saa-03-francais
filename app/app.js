"use strict";

/* =========================================================
   QCM AWS SAA-C03 — application vanilla, sans build.
   Progression stockée dans localStorage (clé CLE_STOCKAGE).
   ========================================================= */

const CLE_STOCKAGE = "qcmSaa.v1";
const CONTENU = 2; // 2 : refonte du site (anciennes questions, scores et carnet retirés)
const LETTRES = "ABCDE";
const NOMBRES = { 2: "DEUX", 3: "TROIS" };
const TAILLES = [5, 10, 15, 20];
const DOMAINES = {
  1: { nom: "Sécurité", long: "Architectures sécurisées", quota: 20 },
  2: { nom: "Résilience", long: "Architectures résilientes", quota: 17 },
  3: { nom: "Performance", long: "Architectures performantes", quota: 15 },
  4: { nom: "Coûts", long: "Architectures optimisées en coûts", quota: 13 },
};
const EXAMEN = { total: 65, minutes: 130, seuil: 720 };
const BILAN = { fort: 80, faible: 60, minQuestions: 2, sessionsGraphe: 10, historiqueMax: 100, nbServicesFaibles: 3 };

const SVG = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONES = {
  fermer: SVG('<path d="M6 6l12 12M18 6 6 18"/>'),
  drapeau: SVG('<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>'),
  grille: SVG('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>'),
  reglages: SVG('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
  retour: SVG('<path d="M15 5l-7 7 7 7"/>'),
};

/* ---------- Données et état ---------- */
let Q = [];
let PAR_ID = {};
let COURS = {};
let etat = chargerEtat();
let session = null;        // série en cours (pratique, jour, revue)
let config = null;         // réglages de la prochaine série
let ongletActif = "etude";
let minuteurId = null;
let confirmerReset = false;
let dernierResultat = null;

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function etatVide() {
  return {
    reponses: {},          // id -> { n, ok, dernier, t }
    erreurs: {},           // id -> nombre de réussites consécutives depuis la dernière erreur
    drapeaux: [],
    jours: [],             // dates (AAAA-MM-JJ) où j'ai étudié
    examens: [],
    historique: [],        // une entrée par série terminée : { t, titre, total, bons, dom: {d: [ok, n]}, svc: {nom: [ok, n]} }
    examenEnCours: null,
    serieEnCours: null,    // série non terminée, pour la reprendre après une actualisation
    questionDuJour: null,  // { date, id, sel, ok }
    cours: {},             // id de section -> { meilleur, dernier, tentatives, date }
    lecons: {},            // id de leçon -> { lue, dernier, meilleur, tentatives, date }
    revisions: {},         // id de question -> { etape, base, due }
    jeux: {},              // { cartes: id -> { serie, due, sortie, vu, ok }, points, record, taille, historique }
    carnet: {},            // id de question -> { date, d, t, ma, mot, svc, note, statut, suite, src, maj } (carnet d'erreurs)
    carnetDernier: [],     // ids ratés de la dernière série (étape « Correction » du planning)
    flashcards: {},        // { cartes: id -> { ph, step, ivl, ease, due, lapses }, limite, jour, nouvelles, faites }
    blancs: {},            // résultats des examens blancs
    reglages: { dateExamen: "2027-01-17" },
    contenu: CONTENU,      // version du contenu : change quand les questions sont refaites (remise à zéro des scores)
  };
}
function chargerEtat() {
  const vide = etatVide();
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE);
    if (!brut) return vide;
    let e = JSON.parse(brut);
    if (e.contenu !== CONTENU) { // anciennes questions retirées : scores, carnet, cartes et jeux repartent de zéro
      const reglages = e.reglages;
      e = { ...vide, reglages: { ...vide.reglages, ...(reglages || {}) } };
    }
    if (["2026-12-15", "2026-12-17", "2026-12-21"].includes(e.reglages?.dateExamen)) e.reglages.dateExamen = vide.reglages.dateExamen; // anciennes valeurs par défaut
    return { ...vide, ...e, reglages: { ...vide.reglages, ...(e.reglages || {}) } };
  } catch {
    return vide;
  }
}
function sauver() {
  try { localStorage.setItem(CLE_STOCKAGE, JSON.stringify(etat)); } catch { /* stockage indisponible */ }
  programmerSauvegardePC();
  marquerSynchroSale(); // part en ligne à la prochaine minute (synchro.js)
}

/* ---------- Sauvegarde automatique sur le PC (serveur local) ----------
   Chaque modification part vers tools/serveur.py, qui l'écrit dans sauvegardes/ sur le PC.
   Si ce navigateur a perdu sa progression (données effacées, autre adresse), on la restaure de là.
   Si le site est ouvert sans le serveur local, l'envoi échoue sans bruit : le bouton Sauvegarder reste le recours. */
const CLE_APPAREIL = "qcmSaa.appareil";
let sauvegardePC = null;   // null : pas encore essayé ; { ok, t } ensuite
let minuteurPC = null;
function idAppareil() {
  let id = null;
  try { id = localStorage.getItem(CLE_APPAREIL); } catch { /* stockage indisponible */ }
  if (!/^[a-z0-9-]{8,40}$/.test(id || "")) {
    id = "app-" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    try { localStorage.setItem(CLE_APPAREIL, id); } catch { /* stockage indisponible */ }
  }
  return id;
}
function programmerSauvegardePC() {
  if (HEBERGE) return;
  clearTimeout(minuteurPC);
  minuteurPC = setTimeout(envoyerSauvegardePC, 1500);
}
async function envoyerSauvegardePC() {
  if (HEBERGE) return;
  clearTimeout(minuteurPC);
  minuteurPC = null;
  const contenu = JSON.stringify({ application: "qcm-saa", version: 1, date: new Date().toISOString(), etat });
  try {
    const r = await fetch("sauvegarde/" + idAppareil(), {
      method: "PUT", body: contenu, headers: { "Content-Type": "application/json" }, keepalive: contenu.length < 60000,
    });
    sauvegardePC = { ok: r.ok, t: Date.now() };
  } catch {
    sauvegardePC = { ok: false, t: Date.now() };
  }
}
// L'onglet passe en arrière-plan ou se ferme : on envoie tout de suite ce qui attendait.
document.addEventListener("visibilitychange", () => { if (document.hidden && minuteurPC) envoyerSauvegardePC(); });
const etatSansProgression = (e) => !Object.keys(e.reponses).length && !e.jours.length && !Object.keys(e.lecons).length
  && !Object.keys(e.flashcards?.cartes || {}).length && !Object.keys(e.jeux?.cartes || {}).length;
async function restaurerDepuisPC() {
  if (HEBERGE) return;
  if (!etatSansProgression(etat)) return;
  try {
    const r = await fetch("sauvegarde", { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (!r.ok) return;
    const recupere = lireProgression(await r.text());
    if (etatSansProgression(recupere)) return;
    etat = recupere;
    try { localStorage.setItem(CLE_STOCKAGE, JSON.stringify(etat)); } catch { /* stockage indisponible */ }
    etat = chargerEtat();
    messageImport = "Progression restaurée automatiquement depuis la sauvegarde du PC.";
  } catch { /* pas de serveur local : rien à restaurer */ }
}

/* ---------- Utilitaires ---------- */
function melanger(t) {
  const a = [...t];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function dateLocale(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function numeroJour(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}
function dateFr(iso, court = false) {
  return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", court ? { day: "numeric", month: "short" } : { day: "numeric", month: "long", year: "numeric" });
}
function duree(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`;
}
const pct = (ok, n) => (n ? Math.round((100 * ok) / n) : null);
const fmtPct = (v) => (v === null ? "—" : `${v} %`);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const memeEnsemble = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const titreSujet = (cle) => COURS[cle]?.titre || cle;

/* ---------- Statistiques ---------- */
function enregistrer(q, ok, sel = [], src = "serie") {
  const r = (etat.reponses[q.id] ||= { n: 0, ok: 0 });
  r.n++;
  if (ok) r.ok++;
  r.dernier = ok;
  r.t = Date.now();
  noterRevision(q, ok);
  noterCarnet(q, ok, sel, src);
  if (!ok) etat.erreurs[q.id] = 0;
  else if (q.id in etat.erreurs) {
    etat.erreurs[q.id]++;
    if (etat.erreurs[q.id] >= 2) delete etat.erreurs[q.id];
  }
  const auj = dateLocale();
  if (!etat.jours.includes(auj)) etat.jours.push(auj);
  sauver();
  if (typeof majStatsPlan === "function") majStatsPlan();
}
function statsGlobales() {
  let n = 0, ok = 0, vues = 0;
  for (const [id, r] of Object.entries(etat.reponses)) {
    if (!PAR_ID[id]) continue;
    n += r.n; ok += r.ok; vues++;
  }
  return { n, ok, vues, taux: pct(ok, n) };
}
function statsDomaines() {
  const s = { 1: { n: 0, ok: 0 }, 2: { n: 0, ok: 0 }, 3: { n: 0, ok: 0 }, 4: { n: 0, ok: 0 } };
  for (const [id, r] of Object.entries(etat.reponses)) {
    const q = PAR_ID[id];
    if (!q) continue;
    s[q.domaine].n += r.n;
    s[q.domaine].ok += r.ok;
  }
  for (const d of Object.values(s)) d.taux = pct(d.ok, d.n);
  return s;
}
function erreursParSujet() {
  const s = {};
  for (const [id, r] of Object.entries(etat.reponses)) {
    const q = PAR_ID[id];
    if (q?.sujet && r.n > r.ok) s[q.sujet] = (s[q.sujet] || 0) + (r.n - r.ok);
  }
  return Object.entries(s).sort((a, b) => b[1] - a[1]);
}
function serieJours() {
  const jours = new Set(etat.jours);
  let j = numeroJour(dateLocale());
  if (!jours.has(dateLocale())) j--; // la série reste valable si on n'a pas encore étudié aujourd'hui
  let n = 0;
  const iso = (num) => new Date(num * 86400000).toISOString().slice(0, 10);
  while (jours.has(iso(j))) { n++; j--; }
  return n;
}
function domaineFaible() {
  const s = statsDomaines();
  // un domaine jamais travaillé passe en premier
  return [1, 2, 3, 4].sort((a, b) => (s[a].taux ?? -1) - (s[b].taux ?? -1))[0];
}
function joursAvantExamen() {
  return numeroJour(etat.reglages.dateExamen) - numeroJour(dateLocale());
}

/* ---------- Bilan par domaine et par service ---------- */
// Compte bonnes réponses / total par domaine et par service pour une liste de questions.
function analyser(ids, estOk) {
  const a = { total: 0, bons: 0, dom: {}, svc: {} };
  const ajouter = (o, k, ok) => { const x = (o[k] ||= [0, 0]); x[1]++; if (ok) x[0]++; };
  for (const id of ids) {
    const q = PAR_ID[id];
    if (!q) continue;
    const ok = estOk(id);
    a.total++;
    if (ok) a.bons++;
    ajouter(a.dom, q.domaine, ok);
    for (const sv of q.services) ajouter(a.svc, sv, ok);
  }
  return a;
}
// Points forts (≥ 80 %) et points à revoir (< 60 % sur au moins 2 questions), domaines et services confondus.
function classer(a) {
  const items = [
    ...Object.entries(a.dom).map(([d, [ok, n]]) => ({ domaine: +d, nom: `D${d} · ${DOMAINES[d].nom}`, ok, n, p: pct(ok, n) })),
    ...Object.entries(a.svc).map(([sv, [ok, n]]) => ({ service: sv, nom: sv, ok, n, p: pct(ok, n) })),
  ];
  return {
    forts: items.filter((i) => i.p >= BILAN.fort).sort((x, y) => y.n - x.n || y.p - x.p),
    revoir: items.filter((i) => i.p < BILAN.faible && i.n >= BILAN.minQuestions).sort((x, y) => x.p - y.p || y.n - x.n),
  };
}
function ajouterHistorique(a, titre) {
  if (!a.total) return;
  etat.historique.push({ t: Date.now(), titre, total: a.total, bons: a.bons, dom: a.dom, svc: a.svc });
  if (etat.historique.length > BILAN.historiqueMax) etat.historique = etat.historique.slice(-BILAN.historiqueMax);
  sauver();
}
// Réussite cumulée par service, sur toutes les réponses enregistrées.
function statsServices() {
  const s = {};
  for (const [id, r] of Object.entries(etat.reponses)) {
    const q = PAR_ID[id];
    if (!q) continue;
    for (const sv of q.services) {
      const x = (s[sv] ||= { n: 0, ok: 0 });
      x.n += r.n;
      x.ok += r.ok;
    }
  }
  return s;
}
// Les services les plus faibles (au moins 2 réponses, sous le seuil « point fort »).
function servicesFaibles(max = BILAN.nbServicesFaibles) {
  const taux = (x) => x.ok / x.n;
  return Object.entries(statsServices())
    .filter(([, x]) => x.n >= BILAN.minQuestions && 100 * taux(x) < BILAN.fort)
    .sort((a, b) => taux(a[1]) - taux(b[1]) || b[1].n - a[1].n)
    .slice(0, max)
    .map(([sv]) => sv);
}
// Pour la révision ciblée : d'abord mes erreurs, puis les questions qui touchent le plus de services faibles, puis les moins réussies.
function choisirFaibles(liste, services, n) {
  const note = (q) => {
    const r = etat.reponses[q.id];
    const touche = q.services.filter((sv) => services.includes(sv)).length;
    return (q.id in etat.erreurs ? -2 : 0) - 0.5 * touche + (r ? r.ok / r.n : 0.4) + 0.3 * Math.random();
  };
  return liste.map((q) => [note(q), q]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, q]) => q);
}

/* ---------- Choix des questions ---------- */
function choisir(liste, n) {
  const vu = (q) => etat.reponses[q.id]?.n || 0;
  return melanger(liste).sort((a, b) => vu(a) - vu(b)).slice(0, n); // les moins vues d'abord
}
// Questions possibles pour une série : celles du mode, filtrées par le domaine choisi (0 = tous).
function poolMode(c) {
  const base = poolBase(c);
  return c.domaine ? base.filter((q) => q.domaine === c.domaine) : base;
}
function poolBase(c) {
  switch (c.mode) {
    case "rapide": return poolEtude().filter((q) => !c.difficulte || q.difficulte === c.difficulte);
    case "faible": return poolEtude();
    case "erreurs": return Q.filter((q) => q.id in etat.erreurs);
    case "marquees": return etat.drapeaux.map((id) => PAR_ID[id]).filter(Boolean);
    case "sujet": return Q.filter((q) => q.sujet === c.sujet);
    case "faibles": return poolEtude().filter((q) => q.services.some((sv) => c.services.includes(sv)));
    case "cours": return SECTIONS[c.section] ? questionsSection(SECTIONS[c.section]) : [];
    default: return [];
  }
}
function questionDuJourId() {
  const ids = poolEtude().map((q) => q.id).sort();
  // permutation fixe, puis une position par jour : une question différente chaque jour
  let graine = 2026;
  const alea = () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids[numeroJour(dateLocale()) % ids.length];
}

/* ---------- Rendu de base ---------- */
function afficher(html, { nav = true, garder = false } = {}) {
  document.body.classList.toggle("sans-nav", !nav);
  const y = window.scrollY;
  $("#ecran").innerHTML = html;
  window.scrollTo(0, garder ? y : 0);
}
function allerOnglet(o, rendu = null) {
  arreterMinuteur();
  arreterJeu();
  fermerFeuille();
  session = null;
  ongletActif = o;
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("actif", b.dataset.onglet === o));
  (rendu || { etude: rendreAccueil, stats: rendreStats, cours: rendreParcours, jeux: rendreJeux, cartes: rendreFlashcards }[o])();
}
const pastille = (d) => `<span class="pastille d${d}">D${d} · ${DOMAINES[d].nom}</span>`;
const jauge = (v, cls = "") => `<div class="jauge ${cls}"><i style="width:${v ?? 0}%"></i></div>`;

/* ---------- Accueil (Étude) ---------- */
function rendreAccueil() {
  if (examenExpire()) return terminerExamen(); // temps écoulé : résumé, et la carte disparaît de l'accueil
  const h = new Date().getHours();
  const salut = h >= 5 && h < 12 ? "Bonjour" : h >= 12 && h < 18 ? "Bon après-midi" : "Bonsoir";
  const j = joursAvantExamen();
  const rebours = j > 1 ? `J-${j} avant l'examen · ${dateFr(etat.reglages.dateExamen)}`
    : j === 1 ? "L'examen, c'est demain !"
    : j === 0 ? "C'est le jour de l'examen. Bonne chance !"
    : "Date d'examen passée : modifie-la dans les réglages";
  const g = statsGlobales();
  const serie = serieJours();
  const sd = statsDomaines();
  const faible = domaineFaible();
  const nbErreurs = Object.keys(etat.erreurs).filter((id) => PAR_ID[id]).length;
  const nbMarquees = etat.drapeaux.filter((id) => PAR_ID[id]).length;
  const faibles = servicesFaibles();
  const sv = serieSauvee();
  const sp = statsLecons();
  const dues = revisionsDues().length;
  const qj = etat.questionDuJour?.date === dateLocale() ? etat.questionDuJour : null;
  const ex = etat.examenEnCours;

  const mode = (m, icone, titre, sous, desactive = false) => `
    <button class="mode" data-action="mode" data-mode="${m}" ${desactive ? "disabled" : ""}>
      <span class="mode-icone" aria-hidden="true">${icone}</span>
      <span class="mode-texte"><strong>${titre}</strong><span>${sous}</span></span>
      <span class="mode-fleche" aria-hidden="true">›</span>
    </button>`;

  afficher(`
    <header class="entete">
      <div>
        <h1>${salut} 👋</h1>
        <p class="sous-titre compte-rebours">${esc(rebours)}</p>
      </div>
      <button class="btn-icone" data-action="reglages" aria-label="Réglages">${ICONES.reglages}</button>
    </header>
    ${rappelSauvegarde()}

    ${sv ? `
    <div class="carte reprise" role="region" aria-label="Série en cours">
      <div class="libelle">Série en cours</div>
      <strong>${esc(sv.titre)}</strong>
      <p class="detail">Question ${sv.i + 1} / ${sv.ids.length} · ${pluriel(Object.keys(sv.rep).length, "réponse")} donnée${Object.keys(sv.rep).length > 1 ? "s" : ""}</p>
      ${jauge(pct(Object.keys(sv.rep).length, sv.ids.length))}
      <div class="grille-2" style="margin-top:12px">
        <button class="btn" data-action="abandonner-serie">Abandonner</button>
        <button class="btn btn-principal" data-action="reprendre-serie">Reprendre la série en cours</button>
      </div>
    </div>` : ""}

    <div class="grille-2">
      <div class="carte stat-carte">
        <div class="libelle">Taux de réussite</div>
        <div class="valeur">${fmtPct(g.taux)}</div>
        <div class="detail">${g.n ? `sur ${pluriel(g.n, "réponse")}` : "Aucune réponse pour l'instant"}</div>
      </div>
      <div class="carte stat-carte">
        <div class="libelle">Série d'étude</div>
        <div class="valeur">${pluriel(serie, "jour")}</div>
        <div class="detail">${etat.jours.includes(dateLocale()) ? "Aujourd'hui ✓" : "Étudie aujourd'hui pour la prolonger"}</div>
      </div>
    </div>

    <h2 class="section-titre">Progression par domaine</h2>
    <div class="carte">
      ${[1, 2, 3, 4].map((d) => `
        <div class="barre-domaine">
          <div class="ligne"><span>D${d} · ${DOMAINES[d].long}</span><span>${fmtPct(sd[d].taux)}</span></div>
          ${jauge(sd[d].taux)}
        </div>`).join("")}
    </div>

    <h2 class="section-titre">Modes d'étude</h2>
    <a class="mode" href="planning.html"><span class="mode-icone" aria-hidden="true">📅</span><span class="mode-texte"><strong>Planning examen</strong><span>Du 3 au 17 janvier : activités du jour, scores, sujets faibles</span></span><span class="mode-fleche" aria-hidden="true">›</span></a>
    <button class="mode" data-action="carnet"><span class="mode-icone" aria-hidden="true">📓</span><span class="mode-texte"><strong>Carnet d'erreurs</strong><span>${nbCarnetARevoir() ? pluriel(nbCarnetARevoir(), "erreur") + " à revoir" : "Aucune erreur à revoir"}</span></span><span class="mode-fleche" aria-hidden="true">›</span></button>
    ${mode("cours", "📘", "Cours", sp.total ? `${sp.validees} / ${sp.total} leçons validées${sp.prochaine ? ` · suite : ${esc(sp.prochaine.titre)}` : ""}` : `${pluriel(GUIDES.length, "guide")} par fonction et par domaine`)}
    ${mode("revision", "🗓️", "Révision du jour", dues ? `${pluriel(dues, "question")} à revoir aujourd'hui` : revisionsAVenir() ? "Rien aujourd'hui, reviens demain" : "Les questions ratées reviennent à J+1, J+3 et J+7", !dues)}
    ${mode("jour", "☀️", "Question du jour", qj ? (qj.ok ? "Réussie aujourd'hui ✓" : "Faite aujourd'hui · à revoir") : "Une nouvelle question chaque jour")}
    ${mode("rapide", "⚡", "Quiz rapide", "5 à 20 questions, domaine et difficulté au choix")}
    ${mode("faible", "🎯", "Domaine le plus faible", `D${faible} · ${DOMAINES[faible].nom} (${sd[faible].taux === null ? "pas encore travaillé" : sd[faible].taux + " %"})`)}
    ${mode("faibles", "🩹", "Réviser mes points faibles", faibles.length ? faibles.join(" · ") : "Réponds à quelques questions pour les repérer", !faibles.length)}
    ${mode("erreurs", "🔁", "Mes erreurs", nbErreurs ? `${pluriel(nbErreurs, "question")} à retravailler` : "Aucune erreur à retravailler", !nbErreurs)}
    ${mode("marquees", "🚩", "Questions marquées", nbMarquees ? pluriel(nbMarquees, "question") : "Aucune question marquée", !nbMarquees)}
    ${mode("examen", "📝", ex ? "Reprendre l'examen blanc" : "Examen blanc", ex ? `<span class="reste-examen">${duree(ex.fin - Date.now())}</span> restantes` : `${sp.fini ? "" : "🔒 après les leçons · "}${EXAMEN.total} questions · ${EXAMEN.minutes} minutes`)}
    <p class="note" style="margin-top:20px">${Q.length} questions dans la banque, dont ${Q.filter((q) => q.lesson_id).length} liées aux leçons</p>
  `);
}

/* ---------- Réglages ---------- */
function rendreReglages(message = "") {
  afficher(`
    <header class="entete">
      <div style="display:flex;gap:12px;align-items:center">
        <button class="btn-icone" data-action="accueil" aria-label="Retour">${ICONES.retour}</button>
        <h1>Réglages</h1>
      </div>
    </header>
    <div class="carte champ">
      <label for="date-examen">Date de mon examen</label>
      <input id="date-examen" type="date" value="${esc(etat.reglages.dateExamen)}">
      <button class="btn btn-principal" data-action="sauver-reglages">Enregistrer</button>
      ${message ? `<p class="message-ok" role="status">${esc(message)}</p>` : ""}
    </div>
    <p class="note" style="margin-top:20px">Ta progression est enregistrée sur ce téléphone, dans ce navigateur.</p>
    <p class="note"><a href="credits.html">Crédits et licences</a></p>
  `);
}

/* ---------- Configuration d'une série ---------- */
const TITRES_MODES = { faibles: "Mes points faibles", rapide: "Quiz rapide", faible: "Domaine le plus faible", erreurs: "Mes erreurs", marquees: "Questions marquées", sujet: "Entraînement ciblé" };

function ouvrirMode(m) {
  if (m === "cours") return allerOnglet("cours");
  if (m === "jour") return lancerQuestionDuJour();
  if (m === "examen") return ouvrirExamen();
  if (m === "revision") return lancerRevision();
  if (m === "marquees") return demarrerSerie({ mode: "marquees", taille: 999 });
  config = { mode: m, taille: config?.taille || 10, domaine: 0, difficulte: 0 };
  if (m === "faible") config.domaine = domaineFaible();
  if (m === "faibles") config.services = servicesFaibles();
  rendreConfig();
}
function rendreConfig() {
  const c = config;
  const dispo = poolMode(c).length;
  const groupe = (action, valeurs, actuel, libelle, cls) => `
    <div class="choix-groupe ${cls}">${valeurs.map((v) => `
      <button class="${action === "taille" ? "choix-taille" : "puce"}" data-action="${action}" data-valeur="${v}" aria-pressed="${v === actuel}">${libelle(v)}</button>`).join("")}
    </div>`;
  afficher(`
    <header class="entete">
      <div style="display:flex;gap:12px;align-items:center">
        <button class="btn-icone" data-action="accueil" aria-label="Retour">${ICONES.retour}</button>
        <div><h1>${TITRES_MODES[c.mode]}</h1>
        ${c.mode === "faible" ? `<p class="sous-titre">Suggestion : ${pastille(domaineFaible())}</p>` : ""}
        ${c.mode === "sujet" ? `<p class="sous-titre">${esc(titreSujet(c.sujet))}</p>` : ""}
        ${c.mode === "faibles" ? `<p class="sous-titre">${tags(c.services)}</p>` : ""}</div>
      </div>
    </header>

    <h2 class="section-titre">Taille de la série</h2>
    ${groupe("taille", TAILLES, c.taille, (v) => v, "c4")}

    <h2 class="section-titre">Domaine</h2>
    ${selecteurDomaine(c)}

    ${c.mode === "rapide" ? `
      <h2 class="section-titre">Difficulté</h2>
      ${groupe("difficulte", [0, 1, 2, 3], c.difficulte, (v) => (v ? "★".repeat(v) : "Toutes"), "c4")}
    ` : ""}

    <p class="disponible">${pluriel(dispo, "question")} disponible${dispo > 1 ? "s" : ""}${dispo && dispo < c.taille ? ` · la série en comptera ${dispo}` : ""}</p>
    <div class="boutons-fin">
      <button class="btn btn-principal btn-bloc" data-action="demarrer" ${dispo ? "" : "disabled"}>Commencer</button>
    </div>
  `);
}
// Tous / Sécurité / Résilience / Performance / Coûts, avec le nombre de questions disponibles et mon taux actuel.
function selecteurDomaine(c) {
  const sd = statsDomaines(), g = statsGlobales();
  return `<div class="domaines-choix" role="radiogroup" aria-label="Domaine">${[0, 1, 2, 3, 4].map((d) => {
    const n = poolMode({ ...c, domaine: d }).length;
    const taux = d ? sd[d].taux : g.taux;
    return `<button class="domaine-option ${d ? `d${d}` : ""}" role="radio" data-action="domaine" data-valeur="${d}" aria-checked="${c.domaine === d}" ${n ? "" : "disabled"}>
      <span class="domaine-nom">${d ? `<i class="point"></i>${DOMAINES[d].nom}` : "Tous les domaines"}</span>
      <span class="domaine-info"><span>${pluriel(n, "question")}</span><span class="${taux === null ? "" : taux >= BILAN.fort ? "score-ok" : taux < BILAN.faible ? "score-ko" : ""}">${taux === null ? "pas encore travaillé" : `${taux} % de réussite`}</span></span>
    </button>`;
  }).join("")}</div>`;
}
function demarrerSerie(c) {
  if (c.mode === "faibles") {
    const services = servicesFaibles();
    if (services.length) c = { ...c, services };
  }
  const pool = poolMode(c);
  const ids = (c.mode === "faibles" ? choisirFaibles(pool, c.services, c.taille) : choisir(pool, c.taille)).map((q) => q.id);
  if (!ids.length) return rendreAccueil();
  demarrer(ids, TITRES_MODES[c.mode], "pratique", c);
}
function demarrer(ids, titre, mode = "pratique", origine = null) {
  fermerFeuille();
  // ordre mélangé des choix, fixé pour toute la série (indices d'origine dans q.choix)
  const ordres = Object.fromEntries(ids.map((id) => [id, melanger(PAR_ID[id].choix.map((_, k) => k))]));
  session = { mode, titre, ids, i: 0, rep: {}, sel: [], debut: Date.now(), fin: null, origine, ordres };
  sauverSerie();
  rendreQuestion();
}
const CHAMPS_SERIE = ["mode", "titre", "ids", "i", "rep", "sel", "debut", "origine", "ordres", "quizSection", "quizLecon"];
// Sauvegarde la série d'entraînement en cours (pas la question du jour ni la revue d'examen).
function sauverSerie() {
  if (session?.mode !== "pratique") return;
  etat.serieEnCours = Object.fromEntries(CHAMPS_SERIE.map((c) => [c, session[c]]));
  sauver();
}
function effacerSerie() {
  etat.serieEnCours = null;
  sauver();
}
function serieSauvee() {
  const sv = etat.serieEnCours;
  return sv && sv.ids?.length && sv.ids.every((id) => PAR_ID[id]) ? sv : null;
}
function reprendreSerie() {
  const sv = serieSauvee();
  if (!sv) return effacerSerie();
  fermerFeuille();
  session = { ...sv, sel: sv.sel || [], fin: null };
  rendreQuestion();
}
function lancerQuestionDuJour() {
  const id = questionDuJourId();
  if (!id) return;
  demarrer([id], "Question du jour", "jour");
  const qj = etat.questionDuJour;
  if (qj?.date === dateLocale() && qj.id === id) {
    session.rep[id] = { sel: qj.sel, ok: qj.ok };
    rendreQuestion();
  }
}

/* ---------- Écran question (entraînement, question du jour, revue) ---------- */
function rendreQuestion(garder = false) {
  const s = session;
  const q = PAR_ID[s.ids[s.i]];
  const r = s.rep[q.id];
  const multiple = q.type === "multiple";
  const dernier = s.i === s.ids.length - 1;
  const marque = etat.drapeaux.includes(q.id);
  const grandeSerie = s.ids.length > 25;

  const segments = grandeSerie ? "" : `<div class="segments" aria-hidden="true">${s.ids.map((id, k) => {
    const x = s.rep[id];
    return `<i class="${x ? (x.ok ? "ok" : "ko") : ""} ${k === s.i ? "courant" : ""}"></i>`;
  }).join("")}</div>`;

  const ordre = s.ordres?.[q.id] || q.choix.map((_, k) => k);
  const choix = ordre.map((k, j) => {
    const texte = q.choix[k];
    let cls = "", lettre = LETTRES[j], expl = "";
    if (r) {
      const bon = q.bonnes.includes(k), choisi = r.sel.includes(k);
      if (bon) { cls = "bon"; lettre = "✓"; }
      else if (choisi) { cls = "mauvais"; lettre = "✗"; }
      else cls = "attenue";
      expl = `<p class="explication ${bon ? "bon" : choisi ? "mauvais" : ""}"><strong>${bon ? "✓ Correct." : "✗ Incorrect."}</strong> ${choisi ? texteOption(q, k, true) : esc(q.explications[k])}</p>`;
    } else if (s.sel.includes(k)) cls = "selectionne";
    return `<div class="choix-bloc">
      <button class="choix ${cls}" data-action="choix" data-index="${k}" ${r ? "disabled" : ""} ${multiple ? `role="checkbox" aria-checked="${s.sel.includes(k)}"` : ""}>
        <span class="lettre">${lettre}</span><span>${esc(texte)}</span>
      </button>${expl}</div>`;
  }).join("");

  const verdict = r ? (r.sel.length === 0
    ? `<p class="verdict ko">Sans réponse</p>`
    : `<p class="verdict ${r.ok ? "ok" : "ko"}">${r.ok ? "Bonne réponse !" : "Mauvaise réponse"}</p>`) : "";

  const suivant = s.mode === "jour" ? "Accueil" : dernier ? "Terminer" : "Suivante";

  afficher(`
    <header class="quiz-haut">
      <div class="rangee">
        <button class="btn-icone" data-action="quitter" aria-label="Fermer">${ICONES.fermer}</button>
        <span class="compteur">${s.mode === "jour" ? "Question du jour" : `Question ${s.i + 1} / ${s.ids.length}`}</span>
        ${s.origine?.p?.chrono ? `<span class="minuteur" id="chrono-q" role="timer"></span>` : ""}
        ${s.mode === "revue" ? `<button class="btn-icone" data-action="grille" aria-label="Toutes les questions">${ICONES.grille}</button>` : pastille(q.domaine)}
      </div>
      ${segments}
    </header>

    ${s.mode === "revue" ? `<p style="margin-bottom:10px">${pastille(q.domaine)}</p>` : ""}
    <p class="scenario">${esc(q.scenario)}</p>
    <p class="enonce">${esc(q.question)}</p>
    ${multiple ? `<span class="consigne">Choisissez ${NOMBRES[q.nbReponses]} réponses</span>` : ""}
    ${verdict}
    <div class="choix-liste ${multiple ? "multiple" : ""}">${choix}</div>

    ${multiple && !r ? `<div class="boutons-fin"><button class="btn btn-principal btn-bloc" data-action="valider" ${s.sel.length === q.nbReponses ? "" : "disabled"}>Valider (${s.sel.length}/${q.nbReponses})</button></div>` : ""}

    ${r ? blocEnrichi(q, ordre) + blocAide(q) : ""}

    <div class="barre-actions"><div class="interieur">
      <button class="btn" data-action="precedente" ${s.i === 0 ? "disabled" : ""}>‹ Précédente</button>
      <button class="btn-icone ${marque ? "actif" : ""}" data-action="drapeau" aria-pressed="${marque}" aria-label="Marquer la question">${ICONES.drapeau}</button>
      <button class="btn ${r ? "btn-principal" : ""}" data-action="suivante">${suivant} ›</button>
    </div></div>
  `, { nav: false, garder });
  demarrerChronoQ();
}
function cliquerChoix(k) {
  const s = session;
  const q = PAR_ID[s.ids[s.i]];
  if (s.rep[q.id]) return;
  if (q.type === "unique") return repondre([k]);
  s.sel = s.sel.includes(k) ? s.sel.filter((x) => x !== k) : s.sel.length < q.nbReponses ? [...s.sel, k] : s.sel;
  sauverSerie();
  rendreQuestion(true);
}
function repondre(sel) {
  const s = session;
  const q = PAR_ID[s.ids[s.i]];
  const ok = memeEnsemble(sel, q.bonnes);
  s.rep[q.id] = { sel, ok };
  s.sel = [];
  (s.tq ||= {})[q.id] = Date.now() - (s.qdeb || Date.now());
  enregistrer(q, ok, sel, "serie");
  sauverSerie();
  if (s.mode === "jour") { etat.questionDuJour = { date: dateLocale(), id: q.id, sel, ok }; sauver(); }
  rendreQuestion(true);
}
function allerA(i) {
  session.i = Math.max(0, Math.min(session.ids.length - 1, i));
  session.sel = [];
  sauverSerie();
  fermerFeuille();
  session.mode === "examen" ? rendreExamen() : rendreQuestion();
}
function suivante() {
  const s = session;
  if (s.mode === "jour") return allerOnglet("etude");
  if (s.i < s.ids.length - 1) return allerA(s.i + 1);
  if (s.mode === "revue") return rendreResultatExamen(dernierResultat);
  rendreFinSerie();
}
function basculerDrapeau(id) {
  etat.drapeaux = etat.drapeaux.includes(id) ? etat.drapeaux.filter((x) => x !== id) : [...etat.drapeaux, id];
  sauver();
}

/* ---------- Blocs du bilan (fin de série, examen, stats) ---------- */
const tags = (liste) => `<span class="tags">${liste.map((sv) => `<span class="tag">${esc(sv)}</span>`).join("")}</span>`;
const classeTaux = (p) => (p >= BILAN.fort ? "vert" : p < BILAN.faible ? "rouge" : "");

function blocDomaines(a) {
  return `<div class="carte">${[1, 2, 3, 4].filter((d) => a.dom[d]).map((d) => {
    const [ok, n] = a.dom[d], p = pct(ok, n);
    return `<div class="barre-domaine">
      <div class="ligne"><span>D${d} · ${DOMAINES[d].nom}</span><span>${ok}/${n} · ${p} %</span></div>
      ${jauge(p, classeTaux(p))}
    </div>`;
  }).join("")}</div>`;
}
function blocServices(a) {
  const lignes = Object.entries(a.svc)
    .map(([sv, [ok, n]]) => ({ sv, ok, n, p: pct(ok, n) }))
    .sort((x, y) => x.p - y.p || y.n - x.n || x.sv.localeCompare(y.sv));
  return `<div class="carte services-liste">${lignes.map((l) => `
    <div class="service-ligne">
      <span class="service-nom">${esc(l.sv)}</span>
      ${jauge(l.p, classeTaux(l.p))}
      <span class="service-val">${l.ok}/${l.n} · ${l.p} %</span>
    </div>`).join("")}</div>`;
}
function blocForcesFaiblesses(a) {
  const { forts, revoir } = classer(a);
  const item = (i) => `<li><span>${i.domaine ? pastille(i.domaine) : `<strong>${esc(i.nom)}</strong>`}</span><span class="${i.p >= BILAN.fort ? "score-ok" : "score-ko"}">${i.ok}/${i.n} · ${i.p} %</span></li>`;
  return `
    <div class="bilan-colonnes">
      <div class="carte bilan forts">
        <h3>💪 Points forts <small>≥ ${BILAN.fort} %</small></h3>
        ${forts.length ? `<ul>${forts.map(item).join("")}</ul>` : `<p class="note" style="text-align:left">Aucun pour cette série.</p>`}
      </div>
      <div class="carte bilan revoir">
        <h3>📌 À revoir <small>&lt; ${BILAN.faible} %, au moins ${BILAN.minQuestions} questions</small></h3>
        ${revoir.length ? `<ul>${revoir.map(item).join("")}</ul>` : `<p class="note" style="text-align:left">Rien sous ${BILAN.faible} % 🎉</p>`}
      </div>
    </div>`;
}
// Une question ratée, dépliable, avec ma réponse, la bonne réponse et leurs explications.
function blocRate(q, num, sel, faibles, ordre = null) {
  const lettre = (k) => LETTRES[ordre ? ordre.indexOf(k) : k];
  const ligne = (k, bon) => `<div class="rate-choix ${bon ? "bon" : "mauvais"}">
      <p><span class="lettre">${lettre(k)}</span>${esc(q.choix[k])}</p>
      <p class="explication ${bon ? "bon" : "mauvais"}"><strong>${bon ? "✓ Correct." : "✗ Incorrect."}</strong> ${bon ? texteOption(q, k, false) : texteOption(q, k, true)}</p>
    </div>`;
  const mauvais = sel.filter((k) => !q.bonnes.includes(k));
  return `<details class="rate-detail">
    <summary>
      <span class="num">Q${num}</span>
      <span class="txt"><span class="rate-question">${esc(q.scenario)}</span>
        <span class="tags">${q.services.map((sv) => `<span class="tag ${faibles.has(sv) ? "faible" : ""}">${esc(sv)}</span>`).join("")}</span></span>
    </summary>
    <div class="rate-corps">
      <p class="enonce petit">${esc(q.question)}</p>
      <h4>${sel.length ? "Ta réponse" : "Sans réponse"}</h4>
      ${mauvais.map((k) => ligne(k, false)).join("")}
      <h4>Bonne${q.bonnes.length > 1 ? "s" : ""} réponse${q.bonnes.length > 1 ? "s" : ""}</h4>
      ${q.bonnes.map((k) => ligne(k, true)).join("")}
      ${blocEnrichi(q, ordre)}
      ${blocAide(q)}
    </div>
  </details>`;
}
// Évolution du taux de réussite par domaine sur les 10 dernières sessions (petits multiples, axe commun).
function blocEvolution() {
  const h = etat.historique.slice(-BILAN.sessionsGraphe);
  if (h.length < 2) return `<p class="vide" style="padding:16px 0">L'évolution s'affichera après ta deuxième série.</p>`;
  const vides = BILAN.sessionsGraphe - h.length;
  const quand = (e) => new Date(e.t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `<div class="carte evolution">
    ${[1, 2, 3, 4].map((d) => {
      const vals = h.map((e) => (e.dom[d] ? pct(...e.dom[d]) : null));
      const connus = vals.map((v, k) => [v, k]).filter(([v]) => v !== null);
      const [dernier] = connus.length ? connus[connus.length - 1] : [null];
      const avant = connus.slice(0, -1).map(([v]) => v);
      const moyenne = avant.length ? Math.round(avant.reduce((x, y) => x + y, 0) / avant.length) : null;
      const delta = dernier !== null && moyenne !== null ? dernier - moyenne : null;
      const tendance = delta === null ? "" : `<small class="${delta > 0 ? "score-ok" : delta < 0 ? "score-ko" : ""}">${delta === 0 ? "= stable" : `${delta > 0 ? "▲ +" : "▼ "}${delta} pts`}</small>`;
      return `<div class="evo-ligne">
        <div class="evo-tete"><span>${pastille(d)}</span>
          <span class="evo-val" id="evo-val-${d}">${dernier === null ? "—" : `${dernier} %`} ${tendance}</span></div>
        <div class="evo-barres">
          ${"<span class='evo-slot'></span>".repeat(vides)}
          ${h.map((e, k) => vals[k] === null
            ? `<span class="evo-slot vide" title="Domaine absent de cette série"></span>`
            : `<button class="evo-slot" data-action="evo" data-d="${d}" data-info="${esc(`${quand(e)} · ${e.dom[d][0]}/${e.dom[d][1]} · ${vals[k]} %`)}" aria-label="${esc(`${e.titre}, ${quand(e)} : ${vals[k]} %`)}"><i class="${classeTaux(vals[k])}" style="height:${Math.max(4, vals[k])}%"></i></button>`).join("")}
        </div>
      </div>`;
    }).join("")}
    <p class="note evo-legende"><span>← plus ancienne</span><span>récente →</span></p>
    <p class="note" style="font-size:12px">Vert ≥ ${BILAN.fort} % · orange entre les deux · rouge &lt; ${BILAN.faible} % · ligne = ${BILAN.fort} %. Touche une barre pour le détail.</p>
  </div>`;
}

/* ---------- Fin de série ---------- */
function rendreFinSerie() {
  const s = session;
  s.fin ||= Date.now();
  const total = s.ids.length;
  const estOk = (id) => !!s.rep[id]?.ok;
  const a = analyser(s.ids, estOk);
  if (!s.enregistre) {
    ajouterHistorique(a, s.titre);
    validerSeriePlan(s, a);
    if (s.mode === "pratique") noterDerniereSerie(s.ids, estOk);
    if (s.quizSection) s.resultatCours = noterQuizSection(s.quizSection, pct(a.bons, a.total));
    if (s.quizLecon) s.resultatLecon = noterQuizLecon(s.quizLecon, pct(a.bons, a.total));
    s.enregistre = true;
  }
  if (s.mode === "pratique") effacerSerie(); // série terminée : plus rien à reprendre
  const bons = a.bons;
  const rates = s.ids.filter((id) => !estOk(id));
  const p = pct(bons, total);
  const faiblesSerie = new Set(classer(a).revoir.filter((i) => i.service).map((i) => i.service));
  const faibles = servicesFaibles();
  afficher(`
    <h1 class="resultat-titre ${p >= 72 ? "ok" : "ko"}" style="margin-top:12px">${p >= 72 ? "Bien joué !" : "Continue, tu progresses"}</h1>
    <div class="score-cercle" style="--p:${p};--c:${p >= 72 ? "var(--vert)" : "var(--rouge)"}"><div><strong>${bons}/${total}</strong><span>${p} % de réussite</span></div></div>
    ${blocPct(bons, total)}
    ${s.quizSection ? blocResultatCours(s.quizSection, s.resultatCours) : ""}
    ${s.quizLecon ? blocResultatLecon(s.quizLecon, s.resultatLecon) : ""}
    <div class="carte">
      <div class="ligne-stat"><span>Temps passé</span><span>${duree(s.fin - s.debut)}</span></div>
      <div class="ligne-stat"><span>Temps moyen par question</span><span>${duree((s.fin - s.debut) / total)}</span></div>
    </div>

    ${blocForcesFaiblesses(a)}
    ${blocTaches(s.ids, estOk)}

    <h2 class="section-titre">Score par domaine</h2>
    ${blocDomaines(a)}

    <h2 class="section-titre">Score par service</h2>
    ${blocServices(a)}

    ${rates.length ? `<h2 class="section-titre">Questions ratées (${rates.length})</h2>
      <p class="note" style="text-align:left;margin:-4px 0 10px">Touche une question pour voir l'explication. Services en rouge = à revoir.</p>
      ${rates.map((id) => blocRate(PAR_ID[id], s.ids.indexOf(id) + 1, s.rep[id]?.sel || [], faiblesSerie, s.ordres?.[id])).join("")}`
      : `<p class="note" style="margin-top:20px">Aucune erreur dans cette série 🎉</p>`}

    <h2 class="section-titre">Évolution par domaine · ${BILAN.sessionsGraphe} dernières sessions</h2>
    ${blocEvolution()}

    <div class="boutons-fin">
      ${s.origine?.mode === "plan" ? boutonRetourPlan(s.origine.p.jour) : ""}
      <button class="btn" data-action="carnet">Carnet d'erreurs (${nbCarnetARevoir()} à revoir)</button>
      <button class="btn ${s.origine?.mode === "plan" ? "" : "btn-principal"}" data-action="reviser-faibles" ${faibles.length ? "" : "disabled"}>
        <span>Réviser mes points faibles${faibles.length ? `<small class="btn-sous">${esc(faibles.join(" · "))}</small>` : ""}</span>
      </button>
      <button class="btn" data-action="refaire-erreurs" ${rates.length ? "" : "disabled"}>Refaire mes erreurs</button>
      <button class="btn" data-action="nouvelle-serie">${s.quizSection || s.quizLecon ? "Refaire le quiz" : "Nouvelle série"}</button>
      ${["cours", "lecon", "fin-domaine"].includes(s.origine?.mode) ? `<button class="btn" data-action="parcours">Retour au cours</button>` : ""}
      <button class="btn" data-action="accueil">Accueil</button>
    </div>
  `, { nav: false });
}

/* ---------- Examen blanc ---------- */
function composerExamen(total = EXAMEN.total) {
  const ids = [];
  for (const d of [1, 2, 3, 4]) ids.push(...choisir(Q.filter((q) => q.domaine === d), Math.round((DOMAINES[d].quota * total) / EXAMEN.total)).map((q) => q.id));
  if (ids.length < total) ids.push(...choisir(Q.filter((q) => !ids.includes(q.id)), total - ids.length).map((q) => q.id));
  return melanger(ids).slice(0, total);
}
function lancerExamen(opts = {}) {
  if (!etat.examenEnCours) {
    const total = opts.total || EXAMEN.total;
    const ids = composerExamen(total);
    if (!ids.length) return;
    const minutes = opts.minutes || Math.round((EXAMEN.minutes * ids.length) / EXAMEN.total); // 2 min par question
    etat.examenEnCours = { ids, rep: {}, marques: [], i: 0, debut: Date.now(), fin: Date.now() + minutes * 60000,
      total, planStep: opts.planStep || null, jour: opts.jour || null, blanc: !!opts.blanc };
    sauver();
  }
  fermerFeuille();
  session = { mode: "examen" };
  if (etat.examenEnCours.fin <= Date.now()) return terminerExamen();
  rendreExamen();
  demarrerMinuteur();
}
function rendreExamen(garder = false) {
  const ex = etat.examenEnCours;
  session.ids = ex.ids;
  session.i = ex.i;
  const q = PAR_ID[ex.ids[ex.i]];
  const sel = ex.rep[q.id] || [];
  const multiple = q.type === "multiple";
  const dernier = ex.i === ex.ids.length - 1;
  const repondues = ex.ids.filter((id) => ex.rep[id]?.length).length;
  const marque = ex.marques.includes(q.id);
  const court = ex.ids.length < (ex.total || EXAMEN.total);

  afficher(`
    <header class="quiz-haut">
      <div class="rangee">
        <button class="btn-icone" data-action="quitter-examen" aria-label="Quitter l'examen">${ICONES.fermer}</button>
        <span class="compteur">Question ${ex.i + 1} / ${ex.ids.length}</span>
        <span class="minuteur" role="timer">${duree(ex.fin - Date.now())}</span>
        <button class="btn-icone" data-action="grille" aria-label="Toutes les questions">${ICONES.grille}</button>
      </div>
      <div style="margin-top:10px">${jauge(pct(repondues, ex.ids.length), "vert")}</div>
    </header>
    ${court ? `<p class="note" style="text-align:left;margin-bottom:12px">Banque encore petite : examen de ${ex.ids.length} questions au lieu de ${EXAMEN.total}.</p>` : ""}

    <p class="scenario">${esc(q.scenario)}</p>
    <p class="enonce">${esc(q.question)}</p>
    ${multiple ? `<span class="consigne">Choisissez ${NOMBRES[q.nbReponses]} réponses (${sel.length}/${q.nbReponses})</span>` : ""}
    <div class="choix-liste ${multiple ? "multiple" : ""}">
      ${q.choix.map((texte, k) => `
        <div class="choix-bloc"><button class="choix ${sel.includes(k) ? "selectionne" : ""}" data-action="choix-examen" data-index="${k}" role="${multiple ? "checkbox" : "radio"}" aria-checked="${sel.includes(k)}">
          <span class="lettre">${LETTRES[k]}</span><span>${esc(texte)}</span>
        </button></div>`).join("")}
    </div>

    <div class="barre-actions"><div class="interieur">
      <button class="btn" data-action="precedente" ${ex.i === 0 ? "disabled" : ""}>‹ Précédente</button>
      <button class="btn-icone ${marque ? "actif" : ""}" data-action="drapeau" aria-pressed="${marque}" aria-label="Marquer à revoir">${ICONES.drapeau}</button>
      <button class="btn ${dernier ? "btn-principal" : ""}" data-action="${dernier ? "demander-fin" : "suivante-examen"}">${dernier ? "Terminer" : "Suivante ›"}</button>
    </div></div>
  `, { nav: false, garder });
}
function cliquerChoixExamen(k) {
  const ex = etat.examenEnCours;
  const q = PAR_ID[ex.ids[ex.i]];
  const sel = ex.rep[q.id] || [];
  if (q.type === "unique") ex.rep[q.id] = [k];
  else ex.rep[q.id] = sel.includes(k) ? sel.filter((x) => x !== k) : sel.length < q.nbReponses ? [...sel, k] : sel;
  sauver();
  rendreExamen(true);
}
function allerExamen(i) {
  const ex = etat.examenEnCours;
  ex.i = Math.max(0, Math.min(ex.ids.length - 1, i));
  sauver();
  fermerFeuille();
  rendreExamen();
}
function demarrerMinuteur() {
  arreterMinuteur();
  const tic = () => {
    const ex = etat.examenEnCours;
    if (!ex || session?.mode !== "examen") return arreterMinuteur();
    const reste = ex.fin - Date.now();
    const el = $(".minuteur");
    if (el) {
      el.textContent = duree(reste);
      el.classList.toggle("urgent", reste < 5 * 60000);
    }
    if (reste <= 0) terminerExamen();
  };
  minuteurId = setInterval(tic, 1000);
}
function arreterMinuteur() {
  if (minuteurId) clearInterval(minuteurId);
  minuteurId = null;
}
function terminerExamen() {
  const ex = etat.examenEnCours;
  if (!ex) return;
  arreterMinuteur();
  fermerFeuille();
  let bons = 0;
  const parDomaine = { 1: [0, 0], 2: [0, 0], 3: [0, 0], 4: [0, 0] };
  const ids = ex.ids.filter((id) => PAR_ID[id]);
  for (const id of ids) {
    const q = PAR_ID[id];
    const sel = ex.rep[id] || [];
    const ok = sel.length > 0 && memeEnsemble(sel, q.bonnes);
    parDomaine[q.domaine][1]++;
    if (ok) { bons++; parDomaine[q.domaine][0]++; }
    if (sel.length) enregistrer(q, ok, sel, "examen");
  }
  const res = {
    date: dateLocale(),
    score: Math.round(100 + (900 * bons) / Math.max(1, ids.length)),
    bons,
    total: ids.length,
    duree: Math.min(Date.now(), ex.fin) - ex.debut,
    parDomaine,
    ids,
    rep: ex.rep,
    planStep: ex.planStep || null,
    jour: ex.jour || null,
    blanc: !!ex.blanc,
  };
  etat.examens.push(res);
  etat.examenEnCours = null;
  noterDerniereSerie(ids, (id) => memeEnsemble(ex.rep[id] || [], PAR_ID[id].bonnes));
  if (ex.planStep) {
    const p = pct(bons, ids.length) ?? 0;
    majEtape(ex.planStep, { etat: "fait", bons, n: ids.length, pct: p, duree: Math.round(res.duree / 1000), note: `${bons}/${ids.length} · ${p} %` },
      ex.blanc ? { score: Math.round((bons * EXAMEN.total) / Math.max(1, ids.length)) } : null);
  }
  ajouterHistorique(analyser(ids, (id) => memeEnsemble(ex.rep[id] || [], PAR_ID[id].bonnes)), "Examen blanc");
  sauver();
  session = null;
  rendreResultatExamen(res);
}
function rendreResultatExamen(res) {
  dernierResultat = res;
  session = null;
  const reussi = res.score >= EXAMEN.seuil;
  const nbRates = res.ids.filter((id) => PAR_ID[id] && !memeEnsemble(res.rep[id] || [], PAR_ID[id].bonnes)).length;
  const bilanExamen = analyser(res.ids, (id) => memeEnsemble(res.rep[id] || [], PAR_ID[id].bonnes));
  afficher(`
    <h1 class="resultat-titre ${reussi ? "ok" : "ko"}" style="margin-top:12px">${reussi ? "Réussi ✓" : "Pas encore réussi"}</h1>
    <div class="score-cercle" style="--p:${res.score / 10};--c:${reussi ? "var(--vert)" : "var(--rouge)"}"><div><strong>${res.score}</strong><span>sur 1 000 · seuil ${EXAMEN.seuil}</span></div></div>
    ${blocPct(res.bons, res.total)}
    ${res.blanc ? `<p class="verdict-plan ${classePct(pct(res.bons, res.total) ?? 0)}">${esc(messageBlanc(pct(res.bons, res.total) ?? 0))}</p>` : ""}
    <p class="note">Score estimé : le vrai barème d'AWS est pondéré et n'est pas publié. Vise au moins 80 % de bonnes réponses pour avoir de la marge.</p>

    <div class="carte" style="margin-top:16px">
      <div class="ligne-stat"><span>Bonnes réponses</span><span>${res.bons} / ${res.total} (${pct(res.bons, res.total)} %)</span></div>
      <div class="ligne-stat"><span>Temps utilisé</span><span>${duree(res.duree)}</span></div>
      <div class="ligne-stat"><span>Date</span><span>${dateFr(res.date)}</span></div>
    </div>

    <h2 class="section-titre">Détail par domaine</h2>
    <div class="carte">
      ${[1, 2, 3, 4].map((d) => {
        const [ok, n] = res.parDomaine[d];
        return `<div class="barre-domaine">
          <div class="ligne"><span>D${d} · ${DOMAINES[d].nom}</span><span>${n ? `${ok}/${n} · ${pct(ok, n)} %` : "—"}</span></div>
          ${jauge(pct(ok, n), pct(ok, n) >= 72 ? "vert" : "")}
        </div>`;
      }).join("")}
    </div>

    ${blocForcesFaiblesses(bilanExamen)}
    ${blocTaches(res.ids, (id) => memeEnsemble(res.rep[id] || [], PAR_ID[id].bonnes))}
    <h2 class="section-titre">Détail par service</h2>
    ${blocServices(bilanExamen)}

    <div class="boutons-fin">
      ${res.planStep || res.jour ? boutonRetourPlan(res.jour) : ""}
      <button class="btn" data-action="carnet">Carnet d'erreurs (${nbCarnetARevoir()} à revoir)</button>
      <button class="btn btn-principal" data-action="revue" data-filtre="tout">Revoir toutes les questions</button>
      <button class="btn" data-action="revue" data-filtre="erreurs" ${nbRates ? "" : "disabled"}>Revoir seulement mes erreurs (${nbRates})</button>
      <button class="btn" data-action="accueil">Accueil</button>
    </div>
  `, { nav: false });
}
function lancerRevue(filtre) {
  const res = dernierResultat;
  const ok = (id) => memeEnsemble(res.rep[id] || [], PAR_ID[id].bonnes);
  const ids = res.ids.filter((id) => PAR_ID[id] && (filtre === "tout" || !ok(id)));
  if (!ids.length) return;
  session = { mode: "revue", titre: "Revue", ids, i: 0, sel: [], debut: Date.now(), rep: {} };
  for (const id of ids) session.rep[id] = { sel: res.rep[id] || [], ok: ok(id) };
  rendreQuestion();
}

/* ---------- Feuilles (superpositions) ---------- */
function ouvrirFeuille(html) {
  const f = $("#feuille");
  f.querySelector(".feuille-contenu").innerHTML = `<div class="feuille-poignee"></div>${html}`;
  f.hidden = false;
  document.body.style.overflow = "hidden";
  f.querySelector(".feuille-contenu").scrollTop = 0;
}
function fermerFeuille() {
  const f = $("#feuille");
  if (!f || f.hidden) return;
  f.hidden = true;
  document.body.style.overflow = "";
}
function entete(titre) {
  return `<div class="feuille-entete"><h2 id="feuille-titre">${esc(titre)}</h2><button class="btn-icone" data-action="fermer-feuille" aria-label="Fermer">${ICONES.fermer}</button></div>`;
}
function ouvrirCours(cle) {
  const c = COURS[cle];
  if (!c) return;
  const nbErr = erreursParSujet().find(([s]) => s === cle)?.[1] || 0;
  const nbQ = Q.filter((q) => q.sujet === cle).length;
  ouvrirFeuille(`
    ${entete(c.titre)}
    ${nbErr ? `<p class="compteur-erreurs">${pluriel(nbErr, "erreur")} sur ce sujet</p>` : ""}
    <h3 class="section-titre">Points essentiels</h3>
    <ul class="cours-liste">${c.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
    <h3 class="section-titre">Pièges d'examen</h3>
    <ul class="cours-liste pieges">${c.pieges.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
    ${!session && nbQ ? `<div class="boutons-fin"><button class="btn btn-principal" data-action="entrainer-sujet" data-sujet="${esc(cle)}">S'entraîner sur ce sujet (${pluriel(nbQ, "question")})</button></div>` : ""}
  `);
}
function ouvrirGrille() {
  const examen = session?.mode === "examen";
  const ex = etat.examenEnCours;
  const ids = examen ? ex.ids : session.ids;
  const courant = examen ? ex.i : session.i;
  ouvrirFeuille(`
    ${entete(examen ? "Toutes les questions" : "Revue de l'examen")}
    <div class="grille-examen">
      ${ids.map((id, k) => {
        let cls = k === courant ? "courant " : "";
        if (examen) cls += (ex.rep[id]?.length ? "repondu " : "") + (ex.marques.includes(id) ? "marque" : "");
        else cls += (session.rep[id]?.ok ? "ok " : "ko ") + (etat.drapeaux.includes(id) ? "marque" : "");
        return `<button class="${cls}" data-action="aller" data-index="${k}" aria-label="Question ${k + 1}">${k + 1}</button>`;
      }).join("")}
    </div>
    <div class="legende">${examen
      ? "<span>Encadré clair = répondue</span><span>● orange = à revoir</span>"
      : "<span style='color:var(--vert)'>Vert = juste</span><span style='color:var(--rouge)'>Rouge = faux</span><span>● = marquée</span>"}</div>
    ${examen ? `<div class="boutons-fin"><button class="btn btn-principal" data-action="demander-fin">Terminer l'examen</button></div>` : ""}
  `);
}
function demanderFinExamen() {
  const ex = etat.examenEnCours;
  const sans = ex.ids.filter((id) => !ex.rep[id]?.length).length;
  ouvrirFeuille(`
    ${entete("Terminer l'examen ?")}
    <p>${sans ? `<strong class="score-ko">${pluriel(sans, "question")} sans réponse</strong> (comptée${sans > 1 ? "s" : ""} fausse${sans > 1 ? "s" : ""}).` : "Toutes les questions ont une réponse."}</p>
    ${ex.marques.length ? `<p style="margin-top:8px">${pluriel(ex.marques.length, "question")} marquée${ex.marques.length > 1 ? "s" : ""} à revoir.</p>` : ""}
    <div class="boutons-fin">
      <button class="btn btn-principal" data-action="terminer-examen">Terminer et voir mon score</button>
      <button class="btn" data-action="fermer-feuille">Continuer l'examen</button>
    </div>
  `);
}
function demanderQuitterExamen() {
  ouvrirFeuille(`
    ${entete("Quitter l'examen ?")}
    <p>Tes réponses sont enregistrées. Le minuteur continue de tourner, comme pour le vrai examen.</p>
    <div class="boutons-fin">
      <button class="btn" data-action="fermer-feuille">Continuer l'examen</button>
      <button class="btn" data-action="accueil">Quitter (reprendre plus tard)</button>
      <button class="btn btn-danger" data-action="abandonner-examen">Abandonner cet examen</button>
    </div>
  `);
}

/* ---------- Stats ---------- */
function rendreStats() {
  const g = statsGlobales();
  const sd = statsDomaines();
  const top = erreursParSujet().slice(0, 5);
  const examens = [...etat.examens].map((e, k) => ({ ...e, k })).reverse();
  const sstats = statsServices();
  const faibles = servicesFaibles();
  afficher(`
    <header class="entete"><h1>Statistiques</h1></header>
    <div class="carte">
      <div class="ligne-stat"><span>Réponses données</span><span>${g.n}</span></div>
      <div class="ligne-stat"><span>Questions différentes vues</span><span>${g.vues} / ${Q.length}</span></div>
      <div class="ligne-stat"><span>Taux de réussite global</span><span class="${g.taux === null ? "" : g.taux >= 72 ? "score-ok" : "score-ko"}">${fmtPct(g.taux)}</span></div>
      <div class="ligne-stat"><span>Série d'étude</span><span>${pluriel(serieJours(), "jour")}</span></div>
    </div>

    <h2 class="section-titre">Réussite par domaine</h2>
    <div class="carte">
      ${[1, 2, 3, 4].map((d) => `
        <div class="barre-domaine">
          <div class="ligne"><span>D${d} · ${DOMAINES[d].nom}</span><span>${sd[d].n ? `${fmtPct(sd[d].taux)} · ${sd[d].ok}/${sd[d].n}` : "—"}</span></div>
          ${jauge(sd[d].taux)}
        </div>`).join("")}
    </div>

    <h2 class="section-titre">Évolution par domaine · ${BILAN.sessionsGraphe} dernières sessions</h2>
    ${blocEvolution()}

    <h2 class="section-titre">Services les plus faibles</h2>
    ${faibles.length ? `<div class="pile">${faibles.map((sv) => `
      <div class="sujet"><span>${esc(sv)}</span><span class="score-ko">${sstats[sv].ok}/${sstats[sv].n} · ${pct(sstats[sv].ok, sstats[sv].n)} %</span></div>`).join("")}
      <button class="btn btn-principal btn-bloc" data-action="reviser-faibles">Réviser mes points faibles</button></div>`
      : `<p class="vide" style="padding:16px 0">Aucun service sous ${BILAN.fort} % (au moins ${BILAN.minQuestions} réponses).</p>`}

    <h2 class="section-titre">Examens blancs</h2>
    ${examens.length ? `<div class="pile">${examens.map((e) => `
      <button class="sujet" data-action="voir-examen" data-index="${e.k}">
        <span>${dateFr(e.date)}<br><span class="note" style="text-align:left">${e.bons}/${e.total} · ${duree(e.duree)}</span></span>
        <span class="${e.score >= EXAMEN.seuil ? "score-ok" : "score-ko"}">${e.score} ${e.score >= EXAMEN.seuil ? "✓" : "✗"}</span>
      </button>`).join("")}</div>` : `<p class="vide" style="padding:16px 0">Aucun examen blanc pour l'instant.</p>`}

    ${Object.keys(COURS).length ? `<h2 class="section-titre">Les 5 sujets les plus ratés</h2>
    ${top.length ? `<div class="pile">${top.map(([s, n]) => `
      <button class="sujet" data-action="cours" data-sujet="${esc(s)}"><span>${esc(titreSujet(s))}</span><span class="compteur-erreurs">${pluriel(n, "erreur")}</span></button>`).join("")}</div>`
      : `<p class="vide" style="padding:16px 0">Pas encore d'erreur enregistrée.</p>`}` : ""}

    <h2 class="section-titre">Données</h2>
    ${blocSauvegarde()}
    ${confirmerReset ? `
      <div class="confirmation" role="alert">
        <p><strong>Tout effacer ?</strong> Réponses, erreurs, drapeaux, série, historique des sessions, progression du cours, des jeux et examens blancs seront supprimés. Cette action est définitive.</p>
        <div class="grille-2">
          <button class="btn" data-action="reset-annuler">Annuler</button>
          <button class="btn btn-danger plein" data-action="reset-confirmer">Oui, effacer</button>
        </div>
      </div>` : `<button class="btn btn-danger btn-bloc" data-action="reset-demande">Réinitialiser ma progression</button>`}
  `);
}

/* ---------- Sauvegarde de la progression ---------- */
let importEnAttente = null;   // progression lue dans un fichier, en attente de confirmation
let messageImport = "";

// Les boutons Exporter et Importer sont dans Stats et dans Jeux.
const rafraichirSauvegarde = () => ({ jeux: rendreJeux, cartes: rendreFlashcards, etude: rendreAccueil }[ongletActif] || rendreStats)();
function blocSauvegarde() {
  const imp = importEnAttente;
  return `${blocSynchro()}<div class="carte" style="margin-bottom:12px">
    <p class="note" style="text-align:left;margin-top:0">${!sauvegardePC ? "Ta progression est enregistrée dans ce navigateur."
      : sauvegardePC.ok ? `✓ Sauvegarde automatique sur ton PC à jour (${new Date(sauvegardePC.t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}). Si ce navigateur perd sa progression, elle revient toute seule.`
      : "Le PC ne répond pas : appuie sur Sauvegarder après chaque révision."}
      ${texteDerniereSauvegarde()}</p>
    <div class="grille-2" style="margin-top:12px">
      <button class="btn btn-principal" data-action="exporter">💾 Sauvegarder</button>
      <button class="btn" data-action="importer">Restaurer</button>
    </div>
    <p class="note" style="text-align:left">Sauvegarder crée un fichier : sur iPhone ou iPad, choisis « Enregistrer dans Fichiers » (iCloud Drive). Restaurer le relit, sur cet appareil ou un autre.</p>
    <input type="file" id="fichier-import" accept=".json,application/json" hidden>
    ${messageImport ? `<p role="status" style="margin-top:12px">${esc(messageImport)}</p>` : ""}
  </div>
  ${imp ? `<div class="confirmation" role="alert" style="margin-bottom:12px">
    <p><strong>Remplacer la progression de ce navigateur ?</strong> Le fichier contient ${pluriel(Object.keys(imp.reponses).length, "question")} avec réponse, ${pluriel(Object.keys(imp.lecons).length, "leçon")} commencée(s) et ${pluriel(Object.keys(imp.flashcards?.cartes || {}).length, "flashcard")} vue(s). La progression actuelle sera perdue.</p>
    <div class="grille-2">
      <button class="btn" data-action="import-annuler">Annuler</button>
      <button class="btn btn-danger plein" data-action="import-confirmer">Oui, remplacer</button>
    </div>
  </div>` : ""}`;
}
const UN_JOUR = 86400000;
function texteDerniereSauvegarde() {
  const t = etat.reglages.derniereSauvegarde;
  if (!t) return "Aucun fichier de sauvegarde pour l'instant.";
  const j = Math.floor((Date.now() - t) / UN_JOUR);
  const quand = j === 0 ? `aujourd'hui à ${new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : j === 1 ? "hier" : `il y a ${j} jours`;
  return `Dernier fichier de sauvegarde : ${quand}.`;
}
// Rappel affiché sur l'accueil et dans Cartes quand rien ne protège la progression depuis plus d'un jour.
function rappelSauvegarde() {
  if (sauvegardePC?.ok || synchro?.ok || etatSansProgression(etat)) return "";
  if (Date.now() - (etat.reglages.derniereSauvegarde || 0) < UN_JOUR) return "";
  return `<div class="carte rappel-sauvegarde" role="note">
    <p><strong>💾 Pense à sauvegarder</strong> · ${esc(texteDerniereSauvegarde())}</p>
    <button class="btn btn-principal btn-bloc" style="margin-top:10px" data-action="exporter">Sauvegarder ma progression</button>
  </div>`;
}
// Sur iPhone et iPad : menu de partage (Enregistrer dans Fichiers, iCloud Drive, AirDrop…). Ailleurs : téléchargement.
async function exporterProgression() {
  const contenu = JSON.stringify({ application: "qcm-saa", version: 1, date: new Date().toISOString(), etat }, null, 1);
  const nom = `qcm-saa-progression-${dateLocale()}.json`;
  const fichier = new File([contenu], nom, { type: "application/json" });
  if (minuteurPC || sauvegardePC?.ok) envoyerSauvegardePC(); // et tout de suite sur le PC s'il est joignable
  if (navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: "Progression QCM SAA" });
      messageImport = "Sauvegarde faite. Garde le fichier dans Fichiers ou iCloud Drive.";
    } catch (err) {
      if (err.name === "AbortError") return; // menu fermé sans rien choisir
      telechargerFichier(fichier);
      messageImport = `Fichier « ${nom} » enregistré dans tes téléchargements.`;
    }
  } else {
    telechargerFichier(fichier);
    messageImport = `Fichier « ${nom} » enregistré dans tes téléchargements.`;
  }
  etat.reglages.derniereSauvegarde = Date.now();
  sauver();
  rafraichirSauvegarde();
}
function telechargerFichier(fichier) {
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(fichier);
  lien.download = fichier.name;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(lien.href), 10000);
}
// Refuse un fichier qui n'a pas la forme d'une progression : chaque champ connu doit garder son type.
function lireProgression(texte) {
  const d = JSON.parse(texte);
  const e = d?.application === "qcm-saa" ? d.etat : null;
  const objet = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  if (!objet(e) || !objet(e.reponses)) throw new Error("format");
  const propre = etatVide();
  for (const [cle, modele] of Object.entries(propre)) {
    if (e[cle] === undefined || e[cle] === null) continue;
    if (Array.isArray(modele) ? !Array.isArray(e[cle]) : !objet(e[cle])) throw new Error("format");
    propre[cle] = e[cle];
  }
  return propre;
}
// Une série ou un examen en cours peut citer des questions absentes de cette version du site.
function ecarterIllisibles() {
  if (etat.examenEnCours && !etat.examenEnCours.ids?.every((id) => PAR_ID[id])) etat.examenEnCours = null;
  if (etat.serieEnCours && !serieSauvee()) etat.serieEnCours = null;
  if (etat.questionDuJour && !PAR_ID[etat.questionDuJour.id]) etat.questionDuJour = null;
}
function confirmerImport() {
  if (!importEnAttente) return;
  etat = importEnAttente;
  importEnAttente = null;
  sauver();
  etat = chargerEtat(); // applique les mêmes mises à niveau qu'au démarrage
  ecarterIllisibles();
  sauver();
  session = null;
  messageImport = "Progression importée.";
  rafraichirSauvegarde();
}
document.addEventListener("change", async (ev) => {
  if (ev.target.id !== "fichier-import") return;
  const fichier = ev.target.files[0];
  if (!fichier) return;
  try {
    importEnAttente = lireProgression(await fichier.text());
    messageImport = "";
  } catch {
    importEnAttente = null;
    messageImport = "Ce fichier n'est pas une progression exportée par ce site.";
  }
  rafraichirSauvegarde();
});

/* ---------- Cours ---------- */
/* ---------- Guides par service (app/cours/*.md) : rangés par fonction et par domaine ---------- */
let GUIDES = []; // [{ fichier, titre }] lus dans cours/index.json
const GUIDES_FONCTIONS = [
  ["🔐 Sécurité et identité", [1, 19, 20, 21, 22, 23, 24, 29]],
  ["🗄️ Stockage et transfert de données", [2, 4, 25, 26, 27]],
  ["🖥️ Calcul, conteneurs et sans serveur", [3, 5, 13, 14, 15]],
  ["🌐 Réseau et distribution", [6, 7, 8, 16, 32, 33]],
  ["🛢️ Bases de données", [9, 10, 11, 12]],
  ["🔗 Messagerie et intégration", [17, 18]],
  ["🏛️ Gouvernance, coûts et architecture", [28, 30, 31, 34, 35, 36, 37]],
];
const GUIDES_DOMAINES = [
  [1, "Architectures sécurisées", [1, 19, 20, 21, 22, 23, 24, 29, 2]],
  [2, "Architectures résilientes", [5, 7, 9, 13, 16, 17, 18, 35, 34]],
  [3, "Architectures performantes", [3, 4, 6, 8, 10, 11, 12, 14, 25, 26, 32, 33]],
  [4, "Architectures optimisées en coûts", [31, 27, 30, 2, 3, 34]],
];
function blocGuides() {
  if (!GUIDES.length) return "";
  const par = Object.fromEntries(GUIDES.map((g) => [parseInt(g.fichier, 10), g]));
  const ligne = (n) => par[n] ? `<a class="guide-ligne" href="guides.html?g=${encodeURIComponent(par[n].fichier)}"><span class="guide-num">${String(n).padStart(2, "0")}</span>
    <span>${esc(par[n].titre.replace(/^Section \d+ : /, ""))}</span><span class="mode-fleche" aria-hidden="true">›</span></a>` : "";
  const groupe = (titre, ids, ouvert = false) => `<details class="groupe-guides" ${ouvert ? "open" : ""}><summary>${titre} <small>${ids.filter((n) => par[n]).length}</small></summary>${ids.map(ligne).join("")}</details>`;
  return `<h2 class="section-titre">Guides par fonction</h2>
    ${GUIDES_FONCTIONS.map(([t, ids], k) => groupe(t, ids, k === 0)).join("")}
    <h2 class="section-titre">Guides par domaine</h2>
    <p class="note" style="text-align:left">Les guides utiles à chaque domaine de l'examen (certains servent à plusieurs).</p>
    ${GUIDES_DOMAINES.map(([d, nom, ids]) => groupe(`D${d} · ${esc(nom)}`, ids)).join("")}`;
}
function rendreCours() {
  const err = erreursParSujet().filter(([s]) => COURS[s]);
  const tous = Object.keys(COURS).sort((a, b) => COURS[a].titre.localeCompare(COURS[b].titre, "fr"));
  const nbQ = (s) => Q.filter((q) => q.sujet === s).length;
  afficher(`
    <header class="entete">
      <div style="display:flex;gap:12px;align-items:center">
        <button class="btn-icone" data-action="parcours" aria-label="Retour au cours">${ICONES.retour}</button>
        <div><h1>Fiches express</h1><p class="sous-titre">${pluriel(tous.length, "sujet")} · points essentiels et pièges d'examen</p></div>
      </div>
    </header>
    ${err.length ? `<h2 class="section-titre">Mes sujets à revoir</h2>
      ${err.map(([s, n]) => `<button class="sujet" data-action="cours" data-sujet="${esc(s)}"><span>${esc(COURS[s].titre)}</span><span class="compteur-erreurs">${pluriel(n, "erreur")}</span></button>`).join("")}` : ""}
    <h2 class="section-titre">Tous les sujets</h2>
    ${tous.map((s) => `<button class="sujet" data-action="cours" data-sujet="${esc(s)}"><span>${esc(COURS[s].titre)}</span><span class="note" style="margin:0">${pluriel(nbQ(s), "question")}</span></button>`).join("")}
  `);
}

/* ---------- Cours : parcours par domaine (contenu dans data/cours/*.json) ---------- */
const COURS_CFG = { seuil: 70, tailleQuiz: 10 };
let PARCOURS = [];   // [{ domaine, titre, sections: [...] }]
let SECTIONS = {};   // id -> section, complétée avec domaine, numero, precedente, suivante

async function chargerParcours() {
  try {
    const index = await lireJson("data/cours/index.json");
    const fichiers = await Promise.all(index.domaines.map((f) => lireJson("data/cours/" + f).catch(() => null)));
    PARCOURS = fichiers.filter((f) => f && Array.isArray(f.sections)).sort((a, b) => a.domaine - b.domaine);
  } catch {
    PARCOURS = []; // le reste du site fonctionne sans le cours
  }
  SECTIONS = {};
  for (const dom of PARCOURS) {
    dom.sections.forEach((sec, k) => {
      Object.assign(sec, { domaine: dom.domaine, numero: k + 1, precedente: dom.sections[k - 1]?.id || null, suivante: dom.sections[k + 1]?.id || null });
      SECTIONS[sec.id] = sec;
    });
  }
}
// Questions du quiz d'une section : celles des sujets (et domaines) indiqués, plus les ids listés.
function questionsSection(sec) {
  const c = sec.quiz || {};
  const ids = new Set(c.ids || []);
  return Q.filter((q) => ids.has(q.id) || ((c.sujets || []).includes(q.sujet) && (!c.domaines || c.domaines.includes(q.domaine))));
}
const sectionValidee = (id) => (etat.cours[id]?.meilleur ?? 0) >= COURS_CFG.seuil;
const sectionOuverte = () => true; // toutes les leçons sont ouvertes
function statsParcours() {
  const toutes = Object.values(SECTIONS);
  return { total: toutes.length, validees: toutes.filter((s) => sectionValidee(s.id)).length, prochaine: toutes.find((s) => sectionOuverte(s) && !sectionValidee(s.id)) };
}
function noterQuizSection(id, score) {
  const avant = sectionValidee(id);
  const r = (etat.cours[id] ||= { meilleur: 0, tentatives: 0 });
  const record = score > r.meilleur;
  r.tentatives++;
  r.dernier = score;
  r.meilleur = Math.max(r.meilleur, score);
  r.date = dateLocale();
  sauver();
  return { score, record, debloque: !avant && sectionValidee(id) };
}
function lancerQuizSection(id) {
  const sec = SECTIONS[id];
  if (!sec || !sectionOuverte(sec)) return allerOnglet("cours");
  const ids = choisir(questionsSection(sec), COURS_CFG.tailleQuiz).map((q) => q.id);
  if (!ids.length) return;
  demarrer(ids, `Quiz · ${sec.titre}`, "pratique", { mode: "cours", section: id, taille: COURS_CFG.tailleQuiz, domaine: 0 });
  session.quizSection = id;
  sauverSerie();
}

function rendreParcours() {
  const sp = statsLecons();
  const ancienne = Object.values(SECTIONS).find((s) => !REECRITS.has(s.domaine) && !sectionValidee(s.id));
  const suite = sp.prochaine
    ? { action: "ouvrir-lecon", id: sp.prochaine.id, texte: `Leçon ${sp.prochaine.id} : ${sp.prochaine.titre}` }
    : ancienne && { action: "lecon", id: ancienne.id, texte: `D${ancienne.domaine} : ${ancienne.titre}` };
  const ligneSection = (sec) => {
    const r = etat.cours[sec.id], ok = sectionValidee(sec.id), ouverte = sectionOuverte(sec);
    const statut = ok ? `Validée · meilleur score ${r.meilleur} %`
      : !ouverte ? `Verrouillée · ${COURS_CFG.seuil} % au quiz précédent`
      : r ? `Meilleur score ${r.meilleur} % · ${COURS_CFG.seuil} % requis` : "À commencer";
    return `<li><button class="cours-section ${ok ? "validee" : ouverte ? "ouverte" : "verrou"}" data-action="lecon" data-id="${esc(sec.id)}" ${ouverte ? "" : "disabled"}>
      <span class="cours-num" aria-hidden="true">${ok ? "✓" : ouverte ? sec.numero : "🔒"}</span>
      <span class="cours-txt"><strong>Section ${sec.numero} · ${esc(sec.titre)}</strong><span>${statut}</span></span>
      ${ouverte ? `<span class="mode-fleche" aria-hidden="true">›</span>` : ""}
    </button></li>`;
  };
  afficher(`
    <header class="entete"><div><h1>Cours</h1>
      <p class="sous-titre">${sp.total ? `${sp.validees} / ${sp.total} leçons validées · ` : ""}${pluriel(GUIDES.length, "guide")} traduits en français, avec schémas et pièges d'examen</p></div></header>
    ${blocGuides()}
    ${suite ? `<button class="mode" data-action="${suite.action}" data-id="${esc(suite.id)}">
        <span class="mode-icone" aria-hidden="true">▶️</span>
        <span class="mode-texte"><strong>Continuer</strong><span>${esc(suite.texte)}</span></span>
        <span class="mode-fleche" aria-hidden="true">›</span></button>` : ""}
    ${[1, 2, 3, 4].map((d) => {
      if (REECRITS.has(d)) return blocLeconsDomaine(d);
      const dom = PARCOURS.find((x) => x.domaine === d);
      if (!dom) return "";
      const v = dom.sections.filter((s) => sectionValidee(s.id)).length;
      return `<section class="cours-domaine">
        <div class="cours-domaine-tete">${pastille(d)}<span>${v} / ${dom.sections.length}</span></div>
        ${jauge(pct(v, dom.sections.length), "vert")}
        <ol class="cours-sections">${dom.sections.map(ligneSection).join("")}</ol>
      </section>`;
    }).join("")}
    ${Object.keys(COURS).length ? `<h2 class="section-titre">Fiches express</h2>
    <button class="sujet" data-action="fiches"><span>${pluriel(Object.keys(COURS).length, "fiche")} : points essentiels et pièges par sujet</span><span class="mode-fleche" aria-hidden="true">›</span></button>` : ""}
  `);
}

function rendreSchema(sch) {
  const boite = (e) => `<div class="schema-boite ${esc(e.type || "")}"><strong>${esc(e.label)}</strong>${e.detail ? `<span>${esc(e.detail)}</span>` : ""}</div>`;
  const corps = sch.etapes.map((e, k) => {
    const groupe = Array.isArray(e);
    const ligne = groupe
      ? `<div class="schema-groupe">${e.map(boite).join("")}</div>`
      : `<div class="schema-ligne">${boite(e)}${e.sortie ? `<span class="schema-sortie ${esc(e.sortieType || "")}">${esc(e.sortie)}</span>` : ""}</div>`;
    const fleche = k < sch.etapes.length - 1
      ? `<div class="schema-fleche"><span aria-hidden="true">↓</span>${!groupe && e.fleche ? `<em>${esc(e.fleche)}</em>` : ""}</div>` : "";
    return ligne + fleche;
  }).join("");
  return `<figure class="carte schema"><figcaption>${esc(sch.titre)}</figcaption>${corps}${sch.legende ? `<p class="schema-legende">${esc(sch.legende)}</p>` : ""}</figure>`;
}

function rendreLecon(id) {
  const sec = SECTIONS[id];
  if (!sec || !sectionOuverte(sec)) return rendreParcours();
  const r = etat.cours[id];
  const nb = Math.min(COURS_CFG.tailleQuiz, questionsSection(sec).length);
  const suivante = SECTIONS[sec.suivante];
  const liste = (items, cls = "") => `<ul class="cours-liste ${cls}">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  afficher(`
    <header class="entete">
      <div style="display:flex;gap:12px;align-items:center">
        <button class="btn-icone" data-action="parcours" aria-label="Retour au cours">${ICONES.retour}</button>
        <p class="sous-titre" style="margin:0">${pastille(sec.domaine)} Section ${sec.numero}</p>
      </div>
    </header>
    <h1 class="lecon-titre">${esc(sec.titre)}</h1>
    <p class="lecon-intro">${esc(sec.intro)}</p>

    <h2 class="section-titre">Notions clés</h2>
    <div class="pile">${sec.notions.map((n) => `<div class="carte notion"><h3>${esc(n.titre)}</h3>${liste(n.points)}</div>`).join("")}</div>

    ${sec.schema ? `<h2 class="section-titre">Schéma d'architecture</h2>${rendreSchema(sec.schema)}` : ""}

    <h2 class="section-titre">Pièges de l'examen</h2>
    <div class="carte">${liste(sec.pieges, "pieges")}</div>

    <h2 class="section-titre">Sources utilisées</h2>
    <div class="carte sources">${liste(sec.sources)}</div>

    <h2 class="section-titre">Quiz de la section</h2>
    <div class="carte quiz-section">
      <p>${pluriel(nb, "question")} sur cette section, avec l'explication de chaque réponse.
        ${COURS_CFG.seuil} % ou plus ${suivante ? "débloque la section suivante" : "valide la section"}.</p>
      ${r ? `<p class="detail">Meilleur score : <strong class="${r.meilleur >= COURS_CFG.seuil ? "score-ok" : "score-ko"}">${r.meilleur} %</strong> · ${pluriel(r.tentatives, "tentative")}</p>` : ""}
      <button class="btn btn-principal btn-bloc" data-action="quiz-section" data-id="${esc(id)}" ${nb ? "" : "disabled"}>${r ? "Refaire le quiz" : "Commencer le quiz"}</button>
    </div>

    <div class="grille-2 lecon-nav">
      <button class="btn" data-action="lecon" data-id="${esc(sec.precedente || "")}" ${sec.precedente ? "" : "disabled"}>‹ Précédente</button>
      <button class="btn" data-action="lecon" data-id="${esc(sec.suivante || "")}" ${suivante && sectionOuverte(suivante) ? "" : "disabled"}>Suivante ›</button>
    </div>
  `);
}

function blocResultatCours(id, res) {
  const sec = SECTIONS[id];
  if (!sec || !res) return "";
  const ok = res.score >= COURS_CFG.seuil;
  const suivante = SECTIONS[sec.suivante];
  return `<div class="carte bilan-cours ${ok ? "ok" : "ko"}" role="status">
    <strong>${ok ? "Section validée ✓" : "Section pas encore validée"}</strong>
    <p>${esc(sec.titre)} · ton score ${res.score} % (${COURS_CFG.seuil} % requis) · meilleur ${etat.cours[id].meilleur} %${res.record && etat.cours[id].tentatives > 1 ? " · nouveau record" : ""}</p>
    <p>${ok ? (suivante ? `${res.debloque ? "Débloquée" : "Ouverte"} : Section ${suivante.numero} · ${esc(suivante.titre)}` : "C'était la dernière section de ce domaine.")
      : "Relis la leçon, surtout les pièges, puis refais le quiz."}</p>
    <div class="grille-2" style="margin-top:12px">
      <button class="btn" data-action="lecon" data-id="${esc(id)}">Relire la leçon</button>
      ${ok && suivante ? `<button class="btn btn-principal" data-action="lecon" data-id="${esc(suivante.id)}">Section suivante</button>`
        : `<button class="btn btn-principal" data-action="quiz-section" data-id="${esc(id)}">Refaire le quiz</button>`}
    </div>
  </div>`;
}

/* ---------- Actions ---------- */
const ACTIONS = {
  ...ACTIONS_LECONS,
  ...ACTIONS_JEUX,
  ...ACTIONS_FC,
  ...ACTIONS_PLAN,
  ...ACTIONS_SYNCHRO,
  mode: (d) => ouvrirMode(d.mode),
  reglages: () => rendreReglages(),
  "sauver-reglages": () => {
    const v = $("#date-examen").value;
    if (v) { etat.reglages.dateExamen = v; sauver(); }
    rendreReglages(v ? "Date enregistrée." : "");
  },
  accueil: () => allerOnglet("etude"),
  taille: (d) => { config.taille = +d.valeur; rendreConfig(); },
  domaine: (d) => { config.domaine = +d.valeur; rendreConfig(); },
  difficulte: (d) => { config.difficulte = +d.valeur; rendreConfig(); },
  demarrer: () => demarrerSerie(config),
  choix: (d) => cliquerChoix(+d.index),
  valider: () => repondre([...session.sel].sort()),
  precedente: () => (session.mode === "examen" ? allerExamen(etat.examenEnCours.i - 1) : allerA(session.i - 1)),
  suivante: () => suivante(),
  drapeau: () => {
    if (session.mode === "examen") {
      const ex = etat.examenEnCours, id = ex.ids[ex.i];
      ex.marques = ex.marques.includes(id) ? ex.marques.filter((x) => x !== id) : [...ex.marques, id];
      sauver();
      rendreExamen(true);
    } else {
      basculerDrapeau(session.ids[session.i]);
      rendreQuestion(true);
    }
  },
  quitter: () => (session.mode === "revue" ? rendreResultatExamen(dernierResultat) : allerOnglet("etude")),
  "refaire-erreurs": () => {
    const rates = session.ids.filter((id) => !session.rep[id]?.ok);
    demarrer(melanger(rates), "Mes erreurs de la série", "pratique", session.origine?.mode === "plan" ? null : session.origine);
  },
  "reviser-faibles": () => demarrerSerie({ mode: "faibles", services: servicesFaibles(), taille: session?.origine?.taille || config?.taille || 10 }),
  evo: (d) => { const el = $(`#evo-val-${d.d}`); if (el) el.textContent = d.info; },
  "reprendre-serie": () => reprendreSerie(),
  "abandonner-serie": () => { effacerSerie(); rendreAccueil(); },
  "nouvelle-serie": () => (session.origine?.mode === "plan" ? lancerEtape(session.origine.p)
    : session.origine?.mode === "lecon" ? lancerQuizLecon(session.origine.id)
    : session.origine?.mode === "fin-domaine" ? lancerQuizDomaine(session.origine.domaine)
    : session.origine?.mode === "revision" ? (revisionsDues().length ? lancerRevision() : allerOnglet("etude"))
    : session.origine?.mode === "cours" ? lancerQuizSection(session.origine.section)
    : session.origine ? demarrerSerie(session.origine) : allerOnglet("etude")),
  parcours: () => allerOnglet("cours"),
  lecon: (d) => allerOnglet("cours", () => rendreLecon(d.id)),
  "quiz-section": (d) => lancerQuizSection(d.id),
  fiches: () => allerOnglet("cours", rendreCours),
  cours: (d) => ouvrirCours(d.sujet),
  "entrainer-sujet": (d) => { fermerFeuille(); config = { mode: "sujet", sujet: d.sujet, taille: config?.taille || 10 }; rendreConfig(); },
  "fermer-feuille": () => fermerFeuille(),
  grille: () => ouvrirGrille(),
  aller: (d) => (session.mode === "examen" ? allerExamen(+d.index) : allerA(+d.index)),
  "choix-examen": (d) => cliquerChoixExamen(+d.index),
  "suivante-examen": () => allerExamen(etat.examenEnCours.i + 1),
  "demander-fin": () => demanderFinExamen(),
  "terminer-examen": () => terminerExamen(),
  "quitter-examen": () => demanderQuitterExamen(),
  "abandonner-examen": () => { etat.examenEnCours = null; sauver(); allerOnglet("etude"); },
  revue: (d) => lancerRevue(d.filtre),
  "voir-examen": (d) => rendreResultatExamen(etat.examens[+d.index]),
  exporter: () => exporterProgression(),
  importer: () => $("#fichier-import").click(),
  "import-annuler": () => { importEnAttente = null; rafraichirSauvegarde(); },
  "import-confirmer": () => confirmerImport(),
  "reset-demande": () => { confirmerReset = true; rendreStats(); },
  "reset-annuler": () => { confirmerReset = false; rendreStats(); },
  "reset-confirmer": () => {
    etat = { ...etatVide(), reglages: etat.reglages };
    sauver();
    confirmerReset = false;
    rendreStats();
  },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action], [data-onglet]");
  if (!el || el.disabled) return;
  if (el.dataset.onglet) {
    confirmerReset = false;
    return allerOnglet(el.dataset.onglet);
  }
  ACTIONS[el.dataset.action]?.(el.dataset, el);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") fermerFeuille();
});
/* ---------- Fin automatique de l'examen blanc ---------- */
function examenExpire() {
  return !!etat.examenEnCours && etat.examenEnCours.fin <= Date.now();
}
// L'examen se termine dès que le temps est écoulé, pendant l'examen ou sur l'accueil.
// Sur un autre écran (série, cours…), il se termine au prochain retour à l'accueil.
function surveillerExamen() {
  if (!etat.examenEnCours) return;
  const surAccueil = !!$(".reste-examen");
  if (examenExpire()) {
    if (session?.mode === "examen" || surAccueil) terminerExamen();
    return;
  }
  if (surAccueil) $(".reste-examen").textContent = duree(etat.examenEnCours.fin - Date.now());
}
setInterval(surveillerExamen, 1000);
// Les minuteurs sont ralentis quand l'onglet est en arrière-plan : on revérifie au retour.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) surveillerExamen();
});

/* ---------- Chargement ---------- */
const CHARGES = new Set(); // fichiers de données lus : gardés pour le mode hors ligne
async function lireJson(chemin) {
  CHARGES.add(chemin);
  const r = await fetch(chemin, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${chemin} (${r.status})`);
  return r.json();
}
// Les questions des examens blancs ne font pas partie de la banque d'entraînement (Q) : seules celles qui sont
// dans le carnet d'erreurs sont ajoutées à PAR_ID, pour que le carnet et « Refaire mes erreurs » les affichent.
function adapterBlanc(b) {
  const lignes = b.enonce.split("\n").filter((l) => l.trim());
  const question = lignes.pop();
  const bonnes = b.options.flatMap((o, k) => (o.correcte ? [k] : []));
  const options = {};
  b.options.forEach((o, k) => { options[k] = o.correcte ? { pourquoi_vraie: o.explication_pourquoi } : { pourquoi_fausse: o.explication_pourquoi, serait_bonne_si: o.serait_bonne_si }; });
  return { id: b.id, lesson_id: b.tache, section_id: null, points: [], domaine: b.domaine, domain: DOMAINES[b.domaine]?.nom, genre: "blanc",
    type: b.type === "deux" ? "multiple" : "unique", nbReponses: b.nb_reponses, difficulte: { facile: 1, moyenne: 2, difficile: 3 }[b.difficulte] || 2,
    services: b.services || [], scenario: lignes.join("\n\n"), question, choix: b.options.map((o) => o.texte), bonnes,
    explications: b.options.map((o) => o.explication_pourquoi), motsCles: b.mots_cles || [], blanc: true,
    enrichi: { pourquoi_bonne: bonnes.map((k) => b.options[k].explication_pourquoi).join(" "), options, piege: b.piege, pour_retenir: b.pour_retenir,
      a_ne_pas_confondre: b.a_ne_pas_confondre, mots_cles: b.mots_cles, lesson_id: b.tache, tag_anki: b.tag_anki } };
}
async function chargerBlancsCarnet() {
  for (const n of [1, 2]) {
    if (!Object.keys(etat.carnet || {}).some((id) => id.startsWith(`BL${n}-`))) continue;
    try {
      const d = await lireJson(`data/examen_blanc_${n}.json`);
      for (const b of d.questions) PAR_ID[b.id] = adapterBlanc(b);
    } catch { /* fichier absent : ces erreurs restent masquées du carnet */ }
  }
}
async function demarrerApp() {
  navigator.storage?.persist?.().catch(() => {}); // demande au navigateur de ne pas effacer les données tout seul
  await restaurerDepuisPC();
  await synchroniser({ envoyer: false }); // récupère ce que tes autres appareils ont fait
  try {
    const index = await lireJson("data/index.json");
    const lots = await Promise.all(index.lots.map((l) => lireJson("data/" + l)));
    Q = [...lots.flat(), ...(await chargerLecons())];
    for (const q of Q) {
      // « domain » (nom) et « domaine » (numéro) : l'un se déduit de l'autre
      q.domaine ??= +Object.keys(DOMAINES).find((d) => DOMAINES[d].nom === q.domain);
      q.domain ??= DOMAINES[q.domaine]?.nom;
      if (!Array.isArray(q.services)) q.services = [];
    }
    PAR_ID = Object.fromEntries(Q.map((q) => [q.id, q]));
    await chargerBlancsCarnet(); // erreurs des examens blancs, pour le carnet
    COURS = await lireJson("data/cours.json");
    await chargerParcours();
    await chargerJeux();
    await chargerFlashcards();
    try { GUIDES = (await lireJson("cours/index.json")).guides || []; } catch { GUIDES = []; }
  } catch (err) {
    $("#ecran").innerHTML = `<p class="vide">Impossible de charger les questions : ${esc(err.message)}.<br>Vérifie ta connexion Internet, puis recharge la page.</p>`;
    return;
  }
  activerHorsLigne();
  ecarterIllisibles();
  envoyerSauvegardePC(); // première sauvegarde de la visite, et affiche l'état de la sauvegarde
  const examenFini = examenExpire(); // l'accueil va afficher son résumé : ne pas le recouvrir
  allerOnglet("etude");
  if (!serieSauvee()) { if (etat.serieEnCours) effacerSerie(); } // série illisible (questions supprimées)
  else if (!examenFini) reprendreSerie(); // reprend exactement là où la série s'était arrêtée
  // sinon : la série reste sauvegardée, sa carte « Série en cours » est sur l'accueil
  lancerDepuisUrl(); // étape du planning (?type=…) ou carnet d'erreurs (?carnet=1)
}
// Mode hors ligne (service worker) : le navigateur ne l'accepte qu'en HTTPS ou sur localhost.
async function activerHorsLigne() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("sw.js");
    const pret = await navigator.serviceWorker.ready;
    pret.active?.postMessage({ type: "garder", urls: [...CHARGES] });
  } catch { /* site servi en http sur le réseau local : pas de mode hors ligne, le reste marche */ }
}
demarrerApp();
