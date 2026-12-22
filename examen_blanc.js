"use strict";
/* Examen blanc complet : 65 questions, 130 minutes, un seul chrono, aucune correction avant la fin.
   Page autonome (examen_blanc.html?exam=1 ou 2). Elle lit data/examen_blanc_N.json et écrit, dans localStorage :
   - saa_blancN_v1 : l'examen en cours (réponses, marques, heure de fin) → reprise après rechargement, sans pause ;
   - qcmSaa.v1 : le résultat (etat.blancs), le carnet d'erreurs (etat.carnet) et la dernière série ratée ;
   - saa_planning_v1 : l'étape du planning (validée toute seule) et le score du blanc 1.
   Tous les accès au stockage sont dans des try/catch ; tout texte affiché est échappé. */
const PARAMS = new URLSearchParams(location.search);
const NUM = parseInt(PARAMS.get("exam"), 10) === 2 ? 2 : 1;
const ID_EXAMEN = "blanc" + NUM;
const CLE_SITE = "qcmSaa.v1", CLE_PLAN = "saa_planning_v1", CLE_COURS = `saa_blanc${NUM}_v1`;
const DUREE_MS = 130 * 60000;
const LETTRES = "ABCDE";
const NOMS_DOMAINES = { 1: "Sécurité", 2: "Résilience", 3: "Performance", 4: "Coûts" };
const STEP_URL = /^[\w-]{1,40}$/.test(PARAMS.get("step") || "") ? PARAMS.get("step") : null;
const JOUR_URL = /^\d{1,2}$/.test(PARAMS.get("jour") || "") ? PARAMS.get("jour") : null;

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lire = (cle) => { try { const o = JSON.parse(localStorage.getItem(cle)); return o && typeof o === "object" ? o : null; } catch { return null; } };
const ecrire = (cle, o) => { try { localStorage.setItem(cle, JSON.stringify(o)); return true; } catch { return false; } };
const effacer = (cle) => { try { localStorage.removeItem(cle); } catch { /* stockage indisponible */ } };
const pct = (a, n) => (n ? Math.round((100 * a) / n) : 0);
const dateLocale = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const hms = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const mmss = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`; };
const classePct = (p) => (p >= 80 ? "ok" : p >= 70 ? "mid" : "ko");
const bonnes = (q) => q.options.flatMap((o, k) => (o.correcte ? [k] : []));
const memeEnsemble = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

let EX = null;          // données de l'examen
let prog = null;        // examen en cours
let minuteur = null;
let tDebutQ = 0;        // moment où la question affichée est apparue
let vue = "debut";      // debut | question | liste | resultat | revue
let filtreRevue = "toutes";

/* ---------- Écrans ---------- */
const afficher = (html) => { $("#ecran").innerHTML = html; window.scrollTo(0, 0); };
const lienRetour = () => `<a class="btn large" href="planning.html${JOUR_URL ? `?jour=${encodeURIComponent(JOUR_URL)}` : ""}">Retour au planning</a>`;

function ecranDebut(erreur = "") {
  vue = "debut";
  arreterMinuteur();
  const res = (lire(CLE_SITE)?.blancs || {})[ID_EXAMEN];
  afficher(`
    <a class="note" href="planning.html" style="display:inline-block;min-height:44px;line-height:44px;color:var(--texte-2);text-decoration:none">‹ Planning</a>
    <h1>${esc(EX ? EX.titre : "Examen blanc " + NUM)}</h1>
    <div class="carte">
      <p><strong>65 questions · 130 minutes · un seul chrono.</strong></p>
      <p style="margin-top:8px">Pas de pause, pas de notes, pas de correction avant la fin. Tu peux marquer des questions et revenir en arrière. Si tu recharges la page, l'examen reprend, mais le temps continue de s'écouler.</p>
      <p style="margin-top:8px">12 questions demandent <strong>deux</strong> réponses : il faut choisir exactement deux options, sans point partiel.</p>
      <p class="note" style="margin-top:8px">Tu es prêt ?</p>
    </div>
    ${erreur ? `<p class="carte ko">${esc(erreur)}</p>` : ""}
    ${EX ? `<button class="btn btn-principal large" id="commencer">Je commence</button>` : ""}
    ${res ? `<div class="carte"><p class="note">Dernier résultat enregistré (${esc(res.date)})</p>
      <p><strong class="${classePct(res.pct)}">${res.bons} / ${res.total} · ${res.pct} %</strong></p>
      <button class="btn large" id="revoir">Revoir la correction</button></div>` : ""}
    <a class="btn large" href="./?carnet=1">📓 Carnet d'erreurs</a>`);
  $("#commencer")?.addEventListener("click", () => {
    if (res && !confirm("Repasser cet examen remplacera le résultat enregistré. Continuer ?")) return;
    demarrer();
  });
  $("#revoir")?.addEventListener("click", () => { filtreRevue = "toutes"; ecranRevue(res); });
}

function demarrer() {
  const maintenant = Date.now();
  prog = { debut: maintenant, fin: maintenant + DUREE_MS, rep: {}, marques: [], i: 0, tq: {}, a30: false, a5: false,
    step: STEP_URL, jour: JOUR_URL };
  ecrire(CLE_COURS, prog);
  majPlan({ etat: "en-cours" });
  history.replaceState(null, "", `examen_blanc.html?exam=${NUM}`);
  ecranQuestion();
  lancerMinuteur();
}

function etatQuestion(q) {
  const sel = prog.rep[q.id] || [];
  if (!sel.length) return "vide";
  return sel.length === q.nb_reponses ? "rep" : "inc";
}
function cumulerTemps() {
  if (!prog || vue !== "question" || !tDebutQ) return;
  const q = EX.questions[prog.i];
  prog.tq[q.id] = (prog.tq[q.id] || 0) + (Date.now() - tDebutQ);
  tDebutQ = Date.now();
}
function sauverProg() { cumulerTemps(); ecrire(CLE_COURS, prog); }

function enteteExamen() {
  const n = EX.questions.length;
  const repondues = EX.questions.filter((q) => etatQuestion(q) === "rep").length;
  return `<div class="haut">
    <div class="rangee"><span class="note">Question ${prog.i + 1} / ${n}</span>
      <span class="chrono" id="chrono" role="timer" aria-label="Temps restant">${hms(prog.fin - Date.now())}</span>
      <button class="btn" id="liste" style="min-height:44px" aria-label="Liste des questions">☰ Liste</button></div>
    <div class="barre" aria-hidden="true"><i style="width:${pct(repondues, n)}%"></i></div>
    <div id="alerte" role="alert"></div></div>`;
}

function ecranQuestion() {
  vue = "question";
  const q = EX.questions[prog.i];
  const sel = prog.rep[q.id] || [];
  const deux = q.type === "deux";
  const marque = prog.marques.includes(q.id);
  const dernier = prog.i === EX.questions.length - 1;
  const lignes = q.enonce.split("\n").filter((l) => l.trim());
  const question = lignes.pop();
  afficher(`${enteteExamen()}
    <p class="enonce">${esc(lignes.join("\n\n"))}<span class="q">${esc(question)}</span></p>
    ${deux ? `<span class="consigne" id="consigne">Choisissez exactement 2 réponses (${sel.length}/2)</span>` : ""}
    <div role="${deux ? "group" : "radiogroup"}" aria-label="Réponses">
      ${q.options.map((o, k) => `<button class="choix" data-k="${k}" role="${deux ? "checkbox" : "radio"}" aria-checked="${sel.includes(k)}"><span class="lettre">${o.lettre}</span><span>${esc(o.texte)}</span></button>`).join("")}
    </div>
    <div class="barre-bas">
      <button class="btn" id="prec" ${prog.i === 0 ? "disabled" : ""}>‹ Préc.</button>
      <button class="btn ${marque ? "marque" : ""}" id="marquer" aria-pressed="${marque}">⚑ ${marque ? "Marquée" : "Marquer"}</button>
      <button class="btn ${dernier ? "btn-principal" : ""}" id="suiv">${dernier ? "Revue ›" : "Suiv. ›"}</button>
    </div>`);
  tDebutQ = Date.now();
  document.querySelectorAll(".choix").forEach((b) => b.addEventListener("click", () => choisir(+b.dataset.k)));
  $("#prec").addEventListener("click", () => aller(prog.i - 1));
  $("#suiv").addEventListener("click", () => (dernier ? ecranListe() : aller(prog.i + 1)));
  $("#marquer").addEventListener("click", () => {
    prog.marques = prog.marques.includes(q.id) ? prog.marques.filter((x) => x !== q.id) : [...prog.marques, q.id];
    sauverProg();
    ecranQuestion();
  });
  $("#liste").addEventListener("click", () => ecranListe());
}

function choisir(k) {
  const q = EX.questions[prog.i];
  const sel = prog.rep[q.id] || [];
  if (q.type === "unique") prog.rep[q.id] = [k];
  else if (sel.includes(k)) prog.rep[q.id] = sel.filter((x) => x !== k);
  else if (sel.length < 2) prog.rep[q.id] = [...sel, k];
  else { dire("Deux réponses déjà choisies : décoche-en une d'abord."); return; }
  sauverProg();
  const y = window.scrollY;
  ecranQuestion();
  window.scrollTo(0, y);
}
function aller(i) {
  sauverProg();
  prog.i = Math.max(0, Math.min(EX.questions.length - 1, i));
  ecrire(CLE_COURS, prog);
  ecranQuestion();
}
function dire(t) {
  const el = $("#alerte");
  if (!el) return;
  el.innerHTML = `<p class="alerte-bandeau">${esc(t)}</p>`;
  setTimeout(() => { if ($("#alerte") === el) el.innerHTML = ""; }, 6000);
}

function ecranListe() {
  cumulerTemps();
  vue = "liste";
  const qs = EX.questions;
  const n = (e) => qs.filter((q) => etatQuestion(q) === e).length;
  const vides = qs.filter((q) => etatQuestion(q) !== "rep");
  const marquees = qs.filter((q) => prog.marques.includes(q.id));
  const num = (liste) => liste.map((q) => q.numero).join(", ");
  afficher(`<div class="haut"><div class="rangee"><span class="note">Revue avant de rendre</span>
      <span class="chrono" id="chrono" role="timer" aria-label="Temps restant">${hms(prog.fin - Date.now())}</span></div><div id="alerte" role="alert"></div></div>
    <div class="grille">${qs.map((q, i) => `<button class="case ${etatQuestion(q) === "rep" ? "rep" : etatQuestion(q) === "inc" ? "inc" : ""} ${i === prog.i ? "cur" : ""} ${prog.marques.includes(q.id) ? "flag" : ""}" data-i="${i}" aria-label="Question ${q.numero}, ${etatQuestion(q) === "rep" ? "répondue" : etatQuestion(q) === "inc" ? "réponse incomplète" : "sans réponse"}${prog.marques.includes(q.id) ? ", marquée" : ""}">${q.numero}</button>`).join("")}</div>
    <div class="legende"><span>🟩 répondue (${n("rep")})</span><span>🟧 incomplète (${n("inc")})</span><span>⬜ sans réponse (${n("vide")})</span><span>⚑ marquée (${marquees.length})</span></div>
    <div class="carte">
      <p><strong>Sans réponse ou incomplètes : ${vides.length}</strong></p><p class="note">${vides.length ? esc(num(vides)) : "Aucune."}</p>
      <p style="margin-top:10px"><strong>Marquées pour revoir : ${marquees.length}</strong></p><p class="note">${marquees.length ? esc(num(marquees)) : "Aucune."}</p></div>
    <button class="btn large" id="retour">‹ Retour à la question ${prog.i + 1}</button>
    <button class="btn btn-principal large" id="rendre">Rendre l'examen</button>`);
  document.querySelectorAll(".case").forEach((b) => b.addEventListener("click", () => aller(+b.dataset.i)));
  $("#retour").addEventListener("click", () => ecranQuestion());
  $("#rendre").addEventListener("click", () => {
    const manque = vides.length;
    if (confirm(manque ? `Il reste ${manque} question(s) sans réponse complète. Rendre quand même ? Tu ne pourras plus modifier tes réponses.` : "Rendre l'examen ? Tu ne pourras plus modifier tes réponses.")) rendre(false);
  });
}

/* ---------- Chrono ---------- */
function lancerMinuteur() {
  arreterMinuteur();
  minuteur = setInterval(tic, 1000);
}
function arreterMinuteur() { if (minuteur) clearInterval(minuteur); minuteur = null; }
function tic() {
  if (!prog) return arreterMinuteur();
  const reste = prog.fin - Date.now();
  if (reste <= 0) return rendre(true);
  const el = $("#chrono");
  if (el) { el.textContent = hms(reste); el.classList.toggle("alerte", reste < 30 * 60000); el.classList.toggle("urgent", reste < 5 * 60000); }
  if (reste < 5 * 60000 && !prog.a5) { prog.a5 = true; prog.a30 = true; ecrire(CLE_COURS, prog); dire("Plus que 5 minutes !"); }
  else if (reste < 30 * 60000 && !prog.a30) { prog.a30 = true; ecrire(CLE_COURS, prog); dire("Il te reste 30 minutes."); }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && prog) tic(); });
window.addEventListener("pagehide", () => { if (prog) sauverProg(); });

/* ---------- Correction ---------- */
function corriger(p) {
  const parDomaine = { 1: [0, 0], 2: [0, 0], 3: [0, 0], 4: [0, 0] };
  const parTache = {};
  const deux = [0, 0];
  const ids = [], rates = [], ok = {};
  let bons = 0;
  for (const q of EX.questions) {
    const sel = p.rep[q.id] || [];
    const bon = sel.length === q.nb_reponses && memeEnsemble(sel, bonnes(q));
    ids.push(q.id);
    ok[q.id] = bon;
    if (bon) bons++; else rates.push(q.id);
    parDomaine[q.domaine][1]++;
    (parTache[q.tache] ||= [0, 0])[1]++;
    if (bon) { parDomaine[q.domaine][0]++; parTache[q.tache][0]++; }
    if (q.type === "deux") { deux[1]++; if (bon) deux[0]++; }
  }
  return { bons, rates, ids, ok, parDomaine, parTache, deux };
}

function rendre(tempsEcoule) {
  if (!prog) return;
  arreterMinuteur();
  cumulerTemps();
  const p = prog;
  const c = corriger(p);
  const total = EX.questions.length;
  const duree = Math.min(Date.now(), p.fin) - p.debut;
  const res = { id: ID_EXAMEN, t: Date.now(), date: dateLocale(), bons: c.bons, total, pct: pct(c.bons, total), duree,
    tempsMoyen: Math.round(duree / total), parDomaine: c.parDomaine, parTache: c.parTache, deux: c.deux,
    rep: p.rep, marques: p.marques, tq: p.tq, tempsEcoule: !!tempsEcoule };
  // 1) site : résultat, carnet d'erreurs, dernière série ratée
  const e = lire(CLE_SITE) || {};
  e.blancs = e.blancs && typeof e.blancs === "object" ? e.blancs : {};
  e.blancs[ID_EXAMEN] = { ...res, essais: (e.blancs[ID_EXAMEN]?.essais || 0) + 1 };
  e.carnet = e.carnet && typeof e.carnet === "object" ? e.carnet : {};
  for (const q of EX.questions) {
    const sel = p.rep[q.id] || [];
    const prev = e.carnet[q.id];
    if (!c.ok[q.id]) {
      e.carnet[q.id] = { mot: "", svc: "", note: "", ...(prev || {}), date: dateLocale(), d: q.domaine, t: q.tache, ma: sel,
        statut: "revoir", suite: 0, src: "blanc", maj: Date.now() };
    } else if (prev) {
      prev.suite = (prev.suite || 0) + 1;
      prev.statut = prev.suite >= 2 ? "maitrisee" : "cours";
      prev.maj = Date.now();
    }
  }
  e.carnetDernier = c.rates;
  e.jours = Array.isArray(e.jours) ? e.jours : [];
  if (!e.jours.includes(dateLocale())) e.jours.push(dateLocale());
  const ecrit = ecrire(CLE_SITE, e);
  // 2) planning : étape validée toute seule, score du blanc 1
  majPlan({ etat: "fait", bons: c.bons, n: total, pct: res.pct, duree: Math.round(duree / 1000), note: `${c.bons}/${total} · ${res.pct} %` },
    NUM === 1 ? { score: c.bons } : null, p.step);
  effacer(CLE_COURS);
  prog = null;
  filtreRevue = "toutes";
  ecranResultat(e.blancs[ID_EXAMEN], { ecrit, tempsEcoule: !!tempsEcoule, jour: p.jour });
}

function majPlan(patch, extra = null, step = null) {
  const id = step || prog?.step || STEP_URL;
  if (!id || !/^[\w-]{1,40}$/.test(id)) return;
  try {
    const pl = lire(CLE_PLAN) || {};
    pl.steps = pl.steps && typeof pl.steps === "object" ? pl.steps : {};
    pl.steps[id] = { ...(pl.steps[id] || {}), ...patch, t: Date.now() };
    if (extra) Object.assign(pl, extra);
    localStorage.setItem(CLE_PLAN, JSON.stringify(pl));
  } catch { /* stockage indisponible : le planning ne sera pas mis à jour */ }
}

/* ---------- Résultat ---------- */
function messageNiveau(p) {
  if (p >= 80) return "Au-dessus de la cible : tu as de la marge.";
  if (p >= 72) return "Autour du seuil : continue de travailler tes points faibles.";
  if (p >= 70) return "Juste en dessous de la zone de sécurité : cible tes erreurs.";
  return "En dessous du seuil : relis tes erreurs et décide avec Claude s'il faut décaler la date.";
}
function ecranResultat(res, info = {}) {
  vue = "resultat";
  const dom = [1, 2, 3, 4].map((d) => { const [a, n] = res.parDomaine[d]; const p = pct(a, n); return `<div style="margin-top:10px"><div class="ligne" style="border:0;padding:0"><span>D${d} · ${NOMS_DOMAINES[d]}</span><span class="${classePct(p)}">${a} / ${n} · ${p} %</span></div><div class="jauge"><i style="width:${p}%;background:var(--${p >= 80 ? "vert" : p >= 70 ? "accent" : "rouge"})"></i></div></div>`; }).join("");
  const taches = Object.entries(res.parTache).sort((a, b) => a[0].localeCompare(b[0], "fr", { numeric: true }))
    .map(([t, [a, n]]) => `<div class="ligne"><span>Tâche ${esc(t)}</span><span class="${classePct(pct(a, n))}">${a} / ${n} · ${pct(a, n)} %</span></div>`).join("");
  afficher(`
    <h1>${esc(EX.titre)} · résultat</h1>
    ${info.tempsEcoule ? `<p class="carte mid">Le temps était écoulé : l'examen a été rendu automatiquement.</p>` : ""}
    ${info.ecrit === false ? `<p class="carte ko">Le stockage du navigateur est indisponible : le résultat n'a pas pu être enregistré.</p>` : ""}
    <p class="score ${classePct(res.pct)}">${res.bons} / ${res.total}</p>
    <p><strong class="${classePct(res.pct)}">${res.pct} %</strong> · ${esc(messageNiveau(res.pct))}</p>
    <p class="note" style="margin-top:6px">720/1000 correspond à environ 72 %. Estimation seulement : AWS applique une mise à l'échelle que ce site ne reproduit pas.</p>
    <div class="carte">
      <div class="ligne"><span>Questions « Choisissez DEUX »</span><span>${res.deux[0]} / ${res.deux[1]} · ${pct(res.deux[0], res.deux[1])} %</span></div>
      <div class="ligne"><span>Temps utilisé</span><span>${esc(mmss(res.duree))}</span></div>
      <div class="ligne"><span>Temps moyen par question</span><span>${esc(mmss(res.tempsMoyen))}</span></div>
    </div>
    <h2>Par domaine</h2><div class="carte">${dom}</div>
    <h2>Par tâche</h2><div class="carte">${taches}</div>
    <p class="note" style="margin-top:10px">${res.total - res.bons} erreur(s) ajoutée(s) au carnet d'erreurs, avec la carte Anki liée à la tâche.</p>
    <button class="btn btn-principal large" id="correction">Revoir question par question</button>
    <a class="btn large" href="./?carnet=1">📓 Carnet d'erreurs</a>
    ${lienRetour()}`);
  $("#correction").addEventListener("click", () => ecranRevue(res));
}

/* ---------- Revue détaillée (après l'examen seulement) ---------- */
function blocQuestion(q, res) {
  const sel = res.rep[q.id] || [];
  const bon = sel.length === q.nb_reponses && memeEnsemble(sel, bonnes(q));
  const lignes = q.enonce.split("\n").filter((l) => l.trim());
  const question = lignes.pop();
  const opts = q.options.map((o, k) => {
    const choisie = sel.includes(k);
    return `<div class="opt ${o.correcte ? "vraie" : "fausse"} ${choisie ? "choisie" : ""}">
      <p><strong>${o.lettre}.</strong> ${esc(o.texte)} ${o.correcte ? "✓" : ""}${choisie ? ` <span class="note">(ta réponse)</span>` : ""}</p>
      <p class="expl">${esc(o.explication_pourquoi)}${o.correcte ? "" : `<span class="serait">Elle serait bonne si : ${esc(o.serait_bonne_si)}</span>`}</p></div>`;
  }).join("");
  const conf = (q.a_ne_pas_confondre || []).map((c) => `<p><strong>${esc(c.service)}</strong> : ${esc(c.diff)}</p>`).join("");
  return `<details class="rev" ${filtreRevue !== "toutes" ? "open" : ""}><summary>
      <span class="num ${bon ? "bon" : "mauvais"}">${q.numero}</span>
      <span><span>${esc(question)}</span><span class="tags"><span class="tag">${bon ? "Bonne réponse" : sel.length ? "Mauvaise réponse" : "Sans réponse"}</span><span class="tag">D${q.domaine} · ${esc(q.tache)}</span><span class="tag">${esc(q.difficulte)}</span>${res.marques?.includes(q.id) ? `<span class="tag">⚑ marquée</span>` : ""}${q.type === "deux" ? `<span class="tag">Choisissez DEUX</span>` : ""}</span></span></summary>
    <div class="corps">
      <p class="enonce">${esc(lignes.join("\n\n"))}<span class="q">${esc(question)}</span></p>
      ${opts}
      <div class="bloc piege"><h4>⚠️ Piège</h4><p>${esc(q.piege)}</p></div>
      <div class="bloc retenir"><h4>🧠 Pour retenir</h4><p>${esc(q.pour_retenir)}</p></div>
      <div class="bloc"><h4>À ne pas confondre</h4>${conf}</div>
      <p class="note" style="margin-top:12px">Documentation : ${/^https:\/\/docs\.aws\.amazon\.com\//.test(q.doc_ref) ? `<a href="${esc(q.doc_ref)}" target="_blank" rel="noopener">${esc(q.doc_ref.replace(/^https:\/\/docs\.aws\.amazon\.com\//, ""))}</a>` : esc(q.doc_ref)} · Carte Anki liée : ${esc(q.tag_anki)}</p>
      ${q.confiance === "a_verifier" ? `<p class="verifier">Cette question est marquée « à vérifier » : confirme le point avec la documentation AWS avant de t'y fier.</p>` : ""}
    </div></details>`;
}
function ecranRevue(res) {
  vue = "revue";
  const ok = (q) => { const sel = res.rep[q.id] || []; return sel.length === q.nb_reponses && memeEnsemble(sel, bonnes(q)); };
  const filtres = { toutes: () => true, erreurs: (q) => !ok(q), marquees: (q) => res.marques?.includes(q.id), deux: (q) => q.type === "deux" };
  const lib = { toutes: "Toutes", erreurs: "Mes erreurs", marquees: "Marquées", deux: "Choisissez DEUX" };
  const liste = EX.questions.filter(filtres[filtreRevue]);
  afficher(`<a class="btn" href="#" id="retour" style="min-height:44px">‹ Résultat</a>
    <h1 style="margin-top:10px">Correction</h1>
    <div class="puces">${Object.keys(lib).map((f) => `<button class="puce" data-f="${f}" aria-pressed="${f === filtreRevue}">${lib[f]}</button>`).join("")}</div>
    <p class="note" style="margin-top:10px">${liste.length} question(s)</p>
    ${liste.map((q) => blocQuestion(q, res)).join("") || `<p class="carte note">Aucune question dans ce filtre.</p>`}`);
  $("#retour").addEventListener("click", (ev) => { ev.preventDefault(); ecranResultat(res, {}); });
  document.querySelectorAll(".puce").forEach((b) => b.addEventListener("click", () => { filtreRevue = b.dataset.f; ecranRevue(res); }));
}

/* ---------- Démarrage ---------- */
async function init() {
  const chemins = [`data/examen_blanc_${NUM}.json`];
  try {
    const r = await fetch(chemins[0], { cache: "no-cache" });
    if (!r.ok) throw new Error(String(r.status));
    EX = await r.json();
    if (!Array.isArray(EX.questions) || EX.questions.length !== 65) throw new Error("fichier incomplet");
  } catch (err) {
    return ecranDebut(`Impossible de charger les questions (${err.message}). Ouvre le site depuis le serveur, pas en double-cliquant sur le fichier.`);
  }
  try {
    navigator.serviceWorker?.ready.then((r) => r.active?.postMessage({ type: "garder", urls: chemins })).catch(() => {});
  } catch { /* pas de mode hors ligne */ }
  const sauve = lire(CLE_COURS);
  if (sauve && Number.isFinite(sauve.fin) && sauve.rep && Array.isArray(sauve.marques)) {
    prog = sauve;
    prog.tq = prog.tq && typeof prog.tq === "object" ? prog.tq : {};
    prog.i = Math.max(0, Math.min(EX.questions.length - 1, +prog.i || 0));
    if (prog.fin <= Date.now()) return rendre(true);
    ecranQuestion();
    lancerMinuteur();
    return;
  }
  ecranDebut();
}
init();
