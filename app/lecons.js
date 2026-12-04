"use strict";
/* Leçons liées à leurs questions, révision espacée, quiz de fin de domaine. */
const LECON_CFG = { seuil: 75, quizDomaine: 20, delais: [1, 3, 7], domaines: [1, 2, 3, 4] };
let LECONS = [];              // leçons triées
let LECON = {};               // id -> leçon
let SECTION_LECON = {};       // id de section -> { lecon, section, numero }
let REECRITS = new Set();     // domaines qui ont leurs nouvelles leçons

async function chargerLecons() {
  const questions = [];
  try {
    const index = await lireJson("data/lecons/index.json");
    const fichiers = await Promise.all(index.lecons.map((f) => lireJson("data/lecons/" + f)));
    LECONS = fichiers.map((f) => f.lecon).sort((a, b) => a.domaine - b.domaine || a.ordre - b.ordre);
    for (const f of fichiers) questions.push(...f.questions);
  } catch {
    LECONS = []; // le reste du site fonctionne sans les nouvelles leçons
  }
  LECON = Object.fromEntries(LECONS.map((l) => [l.id, l]));
  SECTION_LECON = {};
  for (const l of LECONS) l.sections.forEach((s, k) => { SECTION_LECON[s.id] = { lecon: l, section: s, numero: k + 1 }; });
  REECRITS = new Set(LECONS.map((l) => l.domaine));
  return questions;
}

// Questions des modes d'étude : les nouvelles, plus les anciennes des domaines pas encore réécrits.
const poolEtude = () => Q.filter((q) => q.lesson_id || !REECRITS.has(q.domaine));
const questionsLecon = (id) => Q.filter((q) => q.lesson_id === id);
const leconValidee = (id) => (etat.lecons[id]?.meilleur ?? 0) >= LECON_CFG.seuil;
const leconsDomaine = (d) => LECONS.filter((l) => l.domaine === d);

function statsLecons() {
  const anciennes = Object.values(SECTIONS).filter((s) => !REECRITS.has(s.domaine));
  const total = LECONS.length + anciennes.length;
  const validees = LECONS.filter((l) => leconValidee(l.id)).length + anciennes.filter((s) => sectionValidee(s.id)).length;
  return { total, validees, prochaine: LECONS.find((l) => !leconValidee(l.id)), fini: total > 0 && validees === total };
}

/* ---------- Révision espacée : J+1, J+3, J+7 après l'erreur ---------- */
const isoJour = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
function noterRevision(q, ok) {
  const auj = numeroJour(dateLocale());
  if (!ok) { etat.revisions[q.id] = { etape: 0, base: auj, due: isoJour(auj + LECON_CFG.delais[0]) }; return; }
  const r = etat.revisions[q.id];
  if (!r || numeroJour(r.due) > auj) return;
  r.etape++;
  if (r.etape >= LECON_CFG.delais.length) delete etat.revisions[q.id];
  else r.due = isoJour(Math.max(r.base + LECON_CFG.delais[r.etape], auj + 1));
}
const revisionsDues = () => Object.keys(etat.revisions).filter((id) => PAR_ID[id] && etat.revisions[id].due <= dateLocale());
const revisionsAVenir = () => Object.keys(etat.revisions).filter((id) => PAR_ID[id]).length;
function lancerRevision() {
  const ids = melanger(revisionsDues()).slice(0, 20);
  if (ids.length) demarrer(ids, "Révision du jour", "pratique", { mode: "revision", taille: 20 });
}

/* ---------- Quiz ---------- */
function lancerQuizLecon(id) {
  const ids = melanger(questionsLecon(id)).map((q) => q.id);
  if (!ids.length) return;
  noterLue(id);
  demarrer(ids, `Quiz · leçon ${id}`, "pratique", { mode: "lecon", id });
  session.quizLecon = id;
  sauverSerie();
}
function noterLue(id) {
  const r = (etat.lecons[id] ||= { meilleur: 0, tentatives: 0 });
  r.lue = true;
  sauver();
}
function noterQuizLecon(id, score) {
  const r = (etat.lecons[id] ||= { meilleur: 0, tentatives: 0 });
  r.tentatives++;
  r.dernier = score;
  r.meilleur = Math.max(r.meilleur, score);
  r.date = dateLocale();
  sauver();
  return { score };
}
function lancerQuizDomaine(d) {
  const ids = choisir(Q.filter((q) => q.lesson_id && q.domaine === d), LECON_CFG.quizDomaine).map((q) => q.id);
  if (ids.length) demarrer(ids, `Quiz de fin · domaine ${d}`, "pratique", { mode: "fin-domaine", domaine: d, taille: LECON_CFG.quizDomaine });
}
function blocResultatLecon(id, res) {
  const l = LECON[id];
  if (!l || !res) return "";
  const ok = res.score >= LECON_CFG.seuil;
  const suivante = LECONS[LECONS.indexOf(l) + 1];
  return `<div class="carte bilan-cours ${ok ? "ok" : "ko"}" role="status">
    <strong>${ok ? "Leçon validée ✓" : "Leçon pas encore validée"}</strong>
    <p>${esc(l.id)} · ${esc(l.titre)} · ton score ${res.score} % (${LECON_CFG.seuil} % requis) · meilleur ${etat.lecons[id].meilleur} %</p>
    <p>${ok ? "Les questions ratées reviendront dans la révision du jour." : "Relis les sections liées à tes erreurs, puis refais le quiz."}</p>
    <div class="grille-2" style="margin-top:12px">
      <button class="btn" data-action="ouvrir-lecon" data-id="${esc(id)}">Relire la leçon</button>
      ${ok && suivante ? `<button class="btn btn-principal" data-action="ouvrir-lecon" data-id="${esc(suivante.id)}">Leçon suivante</button>`
        : `<button class="btn btn-principal" data-action="quiz-lecon" data-id="${esc(id)}">Refaire le quiz</button>`}
    </div>
  </div>`;
}

/* ---------- Parcours ---------- */
function blocLeconsDomaine(d) {
  const liste = leconsDomaine(d);
  const v = liste.filter((l) => leconValidee(l.id)).length;
  const ligne = (l) => {
    const r = etat.lecons[l.id], ok = leconValidee(l.id);
    const statut = ok ? `Validée · dernier quiz ${r.dernier} %`
      : r?.tentatives ? `Dernier quiz ${r.dernier} % · ${LECON_CFG.seuil} % requis`
      : r?.lue ? "Lue · quiz à faire" : `${l.duree} min de lecture`;
    return `<li><button class="cours-section ${ok ? "validee" : "ouverte"}" data-action="ouvrir-lecon" data-id="${esc(l.id)}">
      <span class="cours-num" aria-hidden="true">${ok ? "✓" : l.ordre}</span>
      <span class="cours-txt"><strong>${esc(l.id)} · ${esc(l.titre)}</strong><span>${statut}</span></span>
      <span class="mode-fleche" aria-hidden="true">›</span></button></li>`;
  };
  return `<section class="cours-domaine">
    <div class="cours-domaine-tete">${pastille(d)}<span>${v} / ${liste.length}</span></div>
    ${jauge(pct(v, liste.length), "vert")}
    <ol class="cours-sections">${liste.map(ligne).join("")}</ol>
    <button class="btn btn-bloc" style="margin-top:8px" data-action="quiz-domaine" data-d="${d}" ${v === liste.length ? "" : "disabled"}>
      ${v === liste.length ? `Quiz de fin de domaine (${LECON_CFG.quizDomaine} questions)` : "🔒 Quiz de fin de domaine : valide toutes les leçons"}</button>
  </section>`;
}

/* ---------- Leçon ---------- */
// Gras avec **…** dans les textes des leçons.
const riche = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const ENCADRES = {
  retenir: ["📌", "À retenir"], piege: ["⚠️", "Piège d'examen"],
  motscles: ["🔑", "Mots-clés de l'énoncé"], exemple: ["🧪", "Exemple concret"],
};
function rendreBloc(b, lecon) {
  if (b.type === "texte") return `<p class="l-texte">${riche(b.texte)}</p>`;
  if (b.type === "liste") return `<ul class="cours-liste l-liste">${b.elements.map((x) => `<li>${riche(x)}</li>`).join("")}</ul>`;
  if (b.type === "tableau") return `<div class="l-tableau"><table><thead><tr>${b.colonnes.map((c) => `<th>${riche(c)}</th>`).join("")}</tr></thead>
    <tbody>${b.lignes.map((l) => `<tr>${l.map((c, i) => `<td data-col="${esc(b.colonnes[i])}">${riche(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  if (b.type === "schema") return dessinerSchema(lecon.schemas.find((s) => s.id === b.id));
  const [icone, titre] = ENCADRES[b.type];
  return `<aside class="encadre ${b.type}"><div class="encadre-titre">${icone} ${titre}</div><p>${riche(b.texte)}</p></aside>`;
}
function rendreNouvelleLecon(id, sectionId = null) {
  const l = LECON[id];
  if (!l) return rendreParcours();
  const k = LECONS.indexOf(l), prec = LECONS[k - 1], suiv = LECONS[k + 1], r = etat.lecons[id];
  afficher(`
    <header class="entete"><div style="display:flex;gap:12px;align-items:center">
      <button class="btn-icone" data-action="parcours" aria-label="Retour au cours">${ICONES.retour}</button>
      <p class="sous-titre" style="margin:0">${pastille(l.domaine)} Leçon ${esc(l.id)} · ${l.duree} min</p>
    </div></header>
    <h1 class="lecon-titre">${esc(l.titre)}</h1>
    <div class="carte objectifs"><strong>Après cette leçon, tu sauras :</strong>
      <ul class="cours-liste">${l.objectifs.map((o) => `<li>${riche(o)}</li>`).join("")}</ul></div>
    <details class="carte sommaire"><summary>Sommaire</summary>
      ${l.sections.map((s, i) => `<button class="lien" data-action="aller-section" data-id="${esc(s.id)}">${i + 1}. ${esc(s.titre)}</button>`).join("")}</details>
    ${l.sections.map((s, i) => `<section class="l-section" id="sec-${esc(s.id)}">
      <h2><span>${i + 1}</span>${esc(s.titre)}</h2>${s.blocs.map((b) => rendreBloc(b, l)).join("")}</section>`).join("")}
    <div class="carte quiz-section" style="margin-top:28px">
      <p>${pluriel(questionsLecon(id).length, "question")} sur cette leçon, et seulement sur elle. ${LECON_CFG.seuil} % ou plus la valide.</p>
      ${r?.tentatives ? `<p class="detail">Dernier score : <strong class="${r.dernier >= LECON_CFG.seuil ? "score-ok" : "score-ko"}">${r.dernier} %</strong> · ${pluriel(r.tentatives, "tentative")}</p>` : ""}
      <button class="btn btn-principal btn-bloc" data-action="quiz-lecon" data-id="${esc(id)}">Faire le quiz de cette leçon</button>
      <button class="btn btn-bloc" data-action="marquer-lue" data-id="${esc(id)}" ${r?.lue ? "disabled" : ""}>${r?.lue ? "Leçon lue ✓" : "Marquer comme lue"}</button>
    </div>
    <div class="grille-2 lecon-nav">
      <button class="btn" data-action="ouvrir-lecon" data-id="${esc(prec?.id || "")}" ${prec ? "" : "disabled"}>‹ Précédente</button>
      <button class="btn" data-action="ouvrir-lecon" data-id="${esc(suiv?.id || "")}" ${suiv ? "" : "disabled"}>Suivante ›</button>
    </div>
  `);
  if (sectionId) allerSection(sectionId);
}
const allerSection = (sid) => document.getElementById("sec-" + sid)?.scrollIntoView({ block: "start" });

// Sous une question : les mots-clés et le lien vers la partie du cours qui donne la réponse.
function blocAide(q) {
  if (!q.lesson_id) return `<div class="astuce"><div class="astuce-titre">💡 Astuce</div>${esc(q.astuce)}</div>
    <p style="margin-top:14px"><button class="lien" data-action="cours" data-sujet="${esc(q.sujet)}">📘 Mini-cours : ${esc(titreSujet(q.sujet))}</button></p>`;
  const s = SECTION_LECON[q.section_id];
  return `<div class="astuce"><div class="astuce-titre">🔑 Mots-clés qui donnaient la réponse</div>
      <span class="tags">${q.motsCles.map((m) => `<span class="tag">${esc(m)}</span>`).join("")}</span></div>
    ${s ? `<p style="margin-top:14px"><button class="lien" data-action="revoir-section" data-id="${esc(q.section_id)}">📘 Revoir : section ${s.numero} « ${esc(s.section.titre)} » de la leçon ${esc(s.lecon.id)}</button></p>` : ""}`;
}
// La section s'ouvre par-dessus : la série ou le résultat restent en place.
function ouvrirSection(sid) {
  const s = SECTION_LECON[sid];
  if (!s) return;
  ouvrirFeuille(`${entete(s.section.titre)}
    <p class="note" style="text-align:left;margin:0 0 10px">Leçon ${esc(s.lecon.id)} · ${esc(s.lecon.titre)} · section ${s.numero}</p>
    ${s.section.blocs.map((b) => rendreBloc(b, s.lecon)).join("")}
    <div class="boutons-fin"><button class="btn btn-principal" data-action="fermer-feuille">Revenir à mes questions</button></div>`);
}

/* ---------- Examen blanc : après les leçons ---------- */
function ouvrirExamen() {
  const sp = statsLecons();
  if (etat.examenEnCours || sp.fini) return lancerExamen();
  ouvrirFeuille(`${entete("Examen blanc")}
    <p>Il se débloque quand toutes les leçons sont validées : ${sp.validees} / ${sp.total} pour l'instant.</p>
    <div class="boutons-fin">
      <button class="btn btn-principal" data-action="fermer-feuille">Continuer les leçons</button>
      <button class="btn" data-action="examen-quand-meme">Le faire quand même</button>
    </div>`);
}

const ACTIONS_LECONS = {
  "ouvrir-lecon": (d) => allerOnglet("cours", () => rendreNouvelleLecon(d.id)),
  "quiz-lecon": (d) => lancerQuizLecon(d.id),
  "quiz-domaine": (d) => lancerQuizDomaine(+d.d),
  "marquer-lue": (d) => { noterLue(d.id); const y = window.scrollY; rendreNouvelleLecon(d.id); window.scrollTo(0, y); },
  "aller-section": (d) => allerSection(d.id),
  "revoir-section": (d) => ouvrirSection(d.id),
  "examen-quand-meme": () => lancerExamen(),
};
