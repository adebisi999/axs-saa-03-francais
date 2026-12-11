"use strict";
/* Flashcards : répétition espacée façon Anki (à revoir, difficile, correct, facile).
   Progression dans etat.flashcards (elle suit donc l'export et l'import du site). */
const FC_CATS = {
  1: "Besoin → service",
  2: "Que se passe-t-il si…",
  3: "Différence entre services",
  4: "Trace le chemin",
  5: "Faits à trous",
};
const FC_NOTES = ["À revoir", "Difficile", "Correct", "Facile"];
const FC_MIN = 60000, FC_JOUR = 86400000;
let FC = [];            // cartes
let fcFiltre = {};      // { d, cat } du paquet étudié
let fcOuverts = {};     // domaines dépliés sur l'accueil
let fcCarte = null;     // carte affichée
let fcMessage = "";

async function chargerFlashcards() {
  try {
    FC = (await lireJson("data/flashcards.json")).cartes;
  } catch {
    FC = []; // le reste du site fonctionne sans les flashcards
  }
}

/* ---------- Progression ---------- */
function progresFc() {
  const p = (etat.flashcards ||= {});
  p.cartes ||= {};
  if (!Number.isFinite(p.limite)) p.limite = 100;
  const auj = dateLocale();
  if (p.jour !== auj) Object.assign(p, { jour: auj, nouvelles: 0, faites: 0 });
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
  if (!s) { s = { ph: "new", step: 0, ivl: 0, ease: 2.5, due: now, lapses: 0 }; p.nouvelles++; }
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
const dansPaquet = (c, f) => (f.d == null || c.d === f.d) && (f.cat == null || c.cat === f.cat);
function compterFc(f) {
  const p = progresFc(), fin = debutJour(Date.now()) + FC_JOUR;
  let n = 0, l = 0, r = 0;
  for (const c of FC) {
    if (!dansPaquet(c, f)) continue;
    const s = p.cartes[c.id];
    if (!s) n++;
    else if (enApprentissage(s)) l++;
    else if (s.due < fin) r++;
  }
  return { n: Math.min(n, Math.max(0, p.limite - p.nouvelles)), l, r };
}
function suivanteFc(f) {
  const p = progresFc(), now = Date.now(), fin = debutJour(now) + FC_JOUR;
  const appr = [], rev = [], nouv = [];
  for (const c of FC) {
    if (!dansPaquet(c, f)) continue;
    const s = p.cartes[c.id];
    if (!s) nouv.push(c);
    else if (enApprentissage(s)) { if (s.due <= now) appr.push(c); }
    else if (s.due < fin) rev.push(c);
  }
  const hasard = (t) => t[Math.floor(Math.random() * t.length)];
  if (appr.length) return appr.sort((a, b) => p.cartes[a.id].due - p.cartes[b.id].due)[0];
  if (rev.length) return hasard(rev);
  if (nouv.length && p.nouvelles < p.limite) return hasard(nouv);
  return null;
}
// Prochaine carte en apprentissage du paquet, pour dire quand revenir.
function prochaineFc(f) {
  const dues = FC.filter((c) => dansPaquet(c, f) && enApprentissage(etatFc(c))).map((c) => etatFc(c).due);
  return dues.length ? Math.min(...dues) : null;
}

/* ---------- Rendu ---------- */
// Le texte des cartes n'utilise que <b>, <br> et <code> : tout le reste est échappé.
const texteFc = (t) => esc(t).replace(/&lt;(\/?b|br|\/?code)&gt;/g, "<$1>");
function questionFc(c, revele) {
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
  const fleche = depliable ? `<span class="fc-plier" data-action="fc-plier" data-d="${f.d}">${fcOuverts[f.d] ? "−" : "+"}</span>` : "";
  return `<div class="fc-paquet ${sous ? "sous" : ""}">${fleche}
    <button class="fc-paquet-nom" data-action="fc-etudier" data-d="${f.d ?? ""}" data-cat="${f.cat ?? ""}">${esc(nom)}</button>
    ${compteursFc(compterFc(f))}</div>`;
}

function rendreFlashcards() {
  fcCarte = null;
  if (!FC.length) return afficher(`<header class="entete"><h1>Cartes</h1></header><p class="vide">Les flashcards n'ont pas pu être chargées.</p>`);
  const p = progresFc();
  const paquets = [1, 2, 3, 4].map((d) => lignePaquet(`D${d} · ${DOMAINES[d].nom}`, { d }, { depliable: true })
    + (fcOuverts[d] ? Object.keys(FC_CATS).map((k) => lignePaquet(FC_CATS[k], { d, cat: k }, { sous: true })).join("") : "")).join("");
  afficher(`
    <header class="entete"><div><h1>Cartes</h1>
      <p class="sous-titre">${pluriel(p.faites, "carte")} aujourd'hui · ${Object.keys(p.cartes).length}/${FC.length} vues</p></div>
      <button class="btn" style="white-space:nowrap;flex:none" data-action="exporter">💾 Sauvegarder</button></header>
    ${rappelSauvegarde()}
    <div class="fc-legende"><span>Nouvelles</span><span>En cours</span><span>À réviser</span></div>
    ${lignePaquet("Toutes les cartes", {})}
    ${paquets}
    <p class="note" style="text-align:left">Touche + pour voir les 5 types de cartes d'un domaine.</p>
    <h2 class="section-titre">Nouvelles cartes par jour</h2>
    <div class="puces-jeu">${[20, 50, 100, 200].map((t) => `<button class="puce-jeu ${p.limite === t ? "actif" : ""}" data-action="fc-limite" data-t="${t}">${t}</button>`).join("")}</div>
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
    const proch = prochaineFc(fcFiltre);
    return afficher(`
      <header class="entete"><button class="btn-icone" data-action="fc-accueil" aria-label="Retour">${ICONES.retour}</button></header>
      <div class="carte fc-carte"><p class="fc-titre">Terminé pour l'instant 🎉</p>
        <p class="note">${proch ? `${pluriel(k.l, "carte")} en cours ${k.l > 1 ? "reviennent" : "revient"} dans ${dureeFc(Math.max(1, (proch - Date.now()) / FC_MIN))}.` : "Plus rien à réviser dans ce paquet aujourd'hui."}</p></div>
      ${proch ? `<button class="btn btn-principal btn-bloc" style="margin-top:12px" data-action="fc-etudier-encore">Reprendre</button>` : ""}
      <button class="btn btn-bloc" style="margin-top:8px" data-action="exporter">💾 Sauvegarder ma progression</button>
    `, { nav: false });
  }
  const s = etatFc(c), actif = !s ? "n" : enApprentissage(s) ? "l" : "r";
  afficher(`
    <header class="entete"><button class="btn-icone" data-action="fc-accueil" aria-label="Retour">${ICONES.retour}</button>${compteursFc(k, actif)}</header>
    <div class="carte fc-carte">
      <p class="fc-tag">${pastille(c.d)} ${esc(c.t)} · ${esc(FC_CATS[c.cat])}</p>
      <p class="fc-titre">${esc(c.ti)}</p>
      <div class="fc-question">${questionFc(c, false)}</div>
      <div id="fc-reponse"></div>
    </div>
    <div id="fc-boutons" style="margin-top:12px"><button class="btn btn-principal btn-bloc" data-action="fc-montrer">Afficher la réponse</button></div>
  `, { nav: false });
}
function montrerFc() {
  const c = fcCarte;
  if (!c || !$("#fc-reponse")) return;
  $(".fc-question").innerHTML = questionFc(c, true);
  $("#fc-reponse").innerHTML = `<div class="fc-dos">${texteFc(c.b)}</div>`;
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
  "fc-etudier": (d) => { fcFiltre = { d: d.d ? +d.d : null, cat: d.cat || null }; etudierFc(); },
  "fc-etudier-encore": () => etudierFc(),
  "fc-plier": (d) => { fcOuverts[d.d] = !fcOuverts[d.d]; rendreFlashcards(); },
  "fc-limite": (d) => { progresFc().limite = +d.t; sauver(); rendreFlashcards(); },
  "fc-montrer": () => montrerFc(),
  "fc-noter": (d) => { if (fcCarte) { noterFc(fcCarte, +d.g); etudierFc(); } },
  "fc-accueil": () => allerOnglet("cartes"),
};
