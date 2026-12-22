"use strict";
/* Jeux : « Le bon service », « Mot-clé éclair », « Répare l'architecture ».
   Progression dans etat.jeux (elle suit donc l'export et l'import du site). */
const JEUX_CFG = { temps: 15, tailles: [5, 10, 15, 20], delais: [1, 3, 7], points: 10 };
const NOMS_JEUX = {
  A: { nom: "Le bon service", icone: "🎯", detail: "Un besoin, des services proches, 15 secondes", unite: "carte" },
  B: { nom: "Mot-clé éclair", icone: "⚡", detail: "Repère les 2 mots-clés, puis le service", unite: "carte" },
  C: { nom: "Répare l'architecture", icone: "🔧", detail: "Trouve le maillon fautif, puis la bonne correction", unite: "scénario" },
};
let JEUX = {};          // domaine -> { principes, A, B, C }
let CARTES_JEU = {};    // id -> carte, avec jeu et domaine
let partie = null;      // session en cours
let jeuMode = "fonction"; // "fonction" | "domaine" | "tous"
let jeuFonction = "";
let jeuModule = "";
// Services regroupés par fonction (un service absent de cette liste tombe dans « Autres »).
const FONCTIONS_JEU = [
  ["Sécurité et identité", ["IAM", "KMS", "Secrets Manager", "Organizations", "Sécurité (ACM, Config…)"]],
  ["Stockage", ["S3", "EBS", "EFS / FSx"]],
  ["Calcul et conteneurs", ["EC2", "Lambda", "ECS / Fargate", "Auto Scaling"]],
  ["Bases de données", ["Aurora / RDS", "DynamoDB", "ElastiCache"]],
  ["Réseau et distribution", ["VPC", "Route 53", "CloudFront", "ELB", "Direct Connect"]],
  ["Messagerie et intégration", ["SQS", "SNS", "Step Functions"]],
  ["Données et analytique", ["Kinesis", "Glue / Athena"]],
];
const fonctionDe = (service) => FONCTIONS_JEU.find(([, l]) => l.includes(service))?.[0] || "Autres";
let jeuDomaine = 1;
let jeuService = "";
let jeuMinuteur = null;

async function chargerJeux() {
  try {
    const index = await lireJson("data/jeux/index.json");
    const fichiers = (await Promise.all(index.fichiers.map((f) => lireJson("data/jeux/" + f).catch(() => null)))).filter(Boolean);
    JEUX = Object.fromEntries(fichiers.map((f) => [f.domaine, f]));
  } catch {
    JEUX = {}; // le reste du site fonctionne sans les jeux
  }
  CARTES_JEU = {};
  for (const f of Object.values(JEUX)) {
    for (const jeu of ["A", "B", "C"]) for (const c of f[jeu] || []) CARTES_JEU[c.id] = Object.assign(c, { jeu, domaine: f.domaine });
  }
}

/* ---------- Progression et répétition espacée ---------- */
function progresJeux() {
  const j = (etat.jeux ||= {});
  j.cartes ||= {};
  j.historique ||= [];
  j.points ||= 0;
  j.record ||= 0;
  j.services ||= {}; // sujet -> { ok, n } : sert aux points faibles
  if (!JEUX_CFG.tailles.includes(j.taille)) j.taille = 10;
  return j;
}
// Ratée : J+1. Puis chaque réussite à échéance : J+3, J+7. Trois réussites d'affilée : la carte sort du paquet.
function noterCarte(id, ok) {
  const j = progresJeux();
  const r = (j.cartes[id] ||= { serie: 0, vu: 0, ok: 0 });
  const auj = numeroJour(dateLocale());
  r.vu++;
  if (!ok) {
    r.serie = 0;
    r.sortie = false;
    r.due = isoJour(auj + JEUX_CFG.delais[0]);
    return;
  }
  r.ok++;
  if (r.sortie || (r.due && numeroJour(r.due) > auj)) return; // rejouer trop tôt ne fait pas avancer
  r.serie++;
  if (r.serie >= JEUX_CFG.delais.length) { r.sortie = true; delete r.due; }
  else r.due = isoJour(auj + JEUX_CFG.delais[r.serie]);
}
const filtreActuel = () => (jeuMode === "fonction" ? { fonction: jeuFonction, service: jeuService } : jeuMode === "domaine" ? { d: jeuDomaine, module: jeuModule } : {});
const cartesDe = (jeu, f = {}) => Object.values(CARTES_JEU).filter((c) => c.jeu === jeu && (!f.d || c.domaine === f.d) && (!f.service || c.service === f.service)
  && (!f.fonction || fonctionDe(c.service) === f.fonction) && (!f.module || String(c.lesson_id) === f.module));
function servicesPresents() {
  const m = {};
  for (const c of Object.values(CARTES_JEU)) if (c.service) m[c.service] = (m[c.service] || 0) + 1;
  return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0], "fr"));
}
function paquet(jeu, d) { // d : filtre {d, service}
  const j = progresJeux(), p = { dues: [], nouvelles: [], attente: [], sorties: [] };
  for (const c of cartesDe(jeu, d)) {
    const r = j.cartes[c.id];
    if (!r) p.nouvelles.push(c.id);
    else if (r.sortie) p.sorties.push(c.id);
    else if (r.due <= dateLocale()) p.dues.push(c.id);
    else p.attente.push(c.id);
  }
  return p;
}
// D'abord les cartes à revoir, puis les nouvelles, puis celles en attente ; les acquises en dernier recours.
function tirer(jeu, d) {
  const p = paquet(jeu, d), taille = progresJeux().taille;
  const actives = [...melanger(p.dues), ...melanger(p.nouvelles), ...melanger(p.attente)];
  const ids = (actives.length ? actives : melanger(p.sorties)).slice(0, taille);
  return melanger(ids);
}

/* ---------- Accueil des jeux ---------- */
function bandeauPrincipes(d, actifs = []) {
  const f = JEUX[d];
  if (!f) return "";
  return `<div class="principes" aria-label="Principes du domaine ${d}">${f.principes.map((p) => `<span class="principe ${actifs.includes(p.id) ? "actif" : ""}">${esc(p.nom)}</span>`).join("")}</div>`;
}
function pointsFaibles(stats, max = 3) {
  return Object.entries(stats).filter(([, x]) => x.n - x.ok > 0).map(([nom, x]) => ({ nom, ...x }))
    .sort((a, b) => (a.ok / a.n) - (b.ok / b.n) || b.n - a.n).slice(0, max);
}
const htmlFaibles = (l) => l.map((x) => `<div class="barre-domaine"><div class="ligne"><span>${esc(x.nom)}</span><span>${x.n - x.ok} raté${x.n - x.ok > 1 ? "s" : ""} / ${x.n}</span></div>${jauge(pct(x.ok, x.n))}</div>`).join("");
function rendreJeux() {
  arreterJeu();
  partie = null;
  const j = progresJeux();
  if (!Object.keys(JEUX).length) return afficher(`<header class="entete"><h1>Jeux</h1></header><p class="vide">Les jeux n'ont pas pu être chargés.</p>`);
  const services = servicesPresents();
  const parFonction = {}; // fonction -> [[service, nombre de cartes]]
  for (const [n, k] of services) (parFonction[fonctionDe(n)] ||= []).push([n, k]);
  const fonctions = [...FONCTIONS_JEU.map(([n]) => n), "Autres"].filter((n) => parFonction[n]);
  if (!fonctions.includes(jeuFonction)) { jeuFonction = fonctions[0] || ""; jeuService = ""; }
  if (jeuService && !(parFonction[jeuFonction] || []).some(([n]) => n === jeuService)) jeuService = "";
  if (jeuMode === "fonction" && !fonctions.length) jeuMode = "domaine";
  const doms = Object.keys(JEUX).map(Number).sort();
  if (!doms.includes(jeuDomaine)) jeuDomaine = doms[0];
  const modulesDom = [...new Set(Object.values(CARTES_JEU).filter((c) => c.domaine === jeuDomaine).map((c) => String(c.lesson_id)))].sort();
  if (jeuModule && !modulesDom.includes(jeuModule)) jeuModule = "";
  const modes = [["fonction", "Par fonction"], ["domaine", "Par domaine"], ["tous", "Mélangé"]].map(([m, n]) => `<button class="puce-jeu ${jeuMode === m ? "actif" : ""}" data-action="jeu-mode" data-m="${m}">${n}</button>`).join("");
  let choix = "", titre = "";
  if (jeuMode === "fonction") {
    const tot = (l) => l.reduce((s, [, k]) => s + k, 0);
    choix = `<p class="etiquette-choix">Fonction</p><div class="puces-service">${fonctions.map((n) => `<button class="puce-jeu ${jeuFonction === n ? "actif" : ""}" data-action="jeu-fonction" data-f="${esc(n)}">${esc(n)} <small>${tot(parFonction[n])}</small></button>`).join("")}</div>
      <p class="etiquette-choix">Service</p><div class="puces-service"><button class="puce-jeu ${jeuService === "" ? "actif" : ""}" data-action="jeu-service" data-s="">Toute la fonction</button>${(parFonction[jeuFonction] || []).map(([n, k]) => `<button class="puce-jeu ${jeuService === n ? "actif" : ""}" data-action="jeu-service" data-s="${esc(n)}">${esc(n)} <small>${k}</small></button>`).join("")}</div>`;
    titre = jeuService ? `${esc(jeuFonction)} · ${esc(jeuService)}` : esc(jeuFonction);
  } else if (jeuMode === "domaine") {
    choix = `<p class="etiquette-choix">Domaine</p><div class="puces-jeu">${doms.map((d) => `<button class="puce-jeu ${jeuDomaine === d ? "actif" : ""}" data-action="jeu-domaine" data-d="${d}">D${d}</button>`).join("")}</div>
      <p class="etiquette-choix">Module</p><div class="puces-service"><button class="puce-jeu ${jeuModule === "" ? "actif" : ""}" data-action="jeu-module" data-m="">Tout le domaine</button>${modulesDom.map((m) => `<button class="puce-jeu ${jeuModule === m ? "actif" : ""}" data-action="jeu-module" data-m="${esc(m)}">${esc(m)}${typeof MODULES_FC !== "undefined" && MODULES_FC[m] ? ` · ${esc(MODULES_FC[m])}` : ""}</button>`).join("")}</div>`;
    titre = esc(DOMAINES?.[jeuDomaine]?.nom || `Domaine ${jeuDomaine}`) + (jeuModule ? ` · module ${esc(jeuModule)}` : "");
  } else titre = "Tout mélangé : toutes les fonctions et tous les domaines";
  const f = filtreActuel();
  const jeux = ["A", "B", "C"].map((k) => {
    const p = paquet(k, f), total = cartesDe(k, f).length;
    return `<button class="mode" data-action="jeu-lancer" data-jeu="${k}" ${total ? "" : "disabled"}>
      <span class="mode-icone" aria-hidden="true">${NOMS_JEUX[k].icone}</span>
      <span class="mode-texte"><strong>${NOMS_JEUX[k].nom}</strong><span>${NOMS_JEUX[k].detail}</span>
        <span>${p.dues.length} à revoir · ${p.nouvelles.length} nouveaux · ${p.sorties.length}/${total} acquis</span></span>
      <span class="mode-fleche" aria-hidden="true">›</span></button>`;
  }).join("");
  const faibles = pointsFaibles(j.services, 4);
  afficher(`
    <header class="entete"><div><h1>Jeux</h1>
      <p class="sous-titre">🔥 ${pluriel(serieJours(), "jour")} d'affilée · ${j.points} points · meilleur enchaînement ${j.record}</p></div></header>
    <a class="mode" href="architecte.html" style="text-decoration:none;color:inherit"><span class="mode-icone" aria-hidden="true">🏗️</span>
      <span class="mode-texte"><strong>Architecte 3D</strong><span>Place les services sur un plan 3D, envoie des paquets, simule une panne. Identité et gouvernance. Mes services.</span></span>
      <span class="mode-fleche" aria-hidden="true">›</span></a>
    <div class="puces-jeu">${modes}</div>
    ${choix}
    <p class="note" style="text-align:left">${titre}</p>
    ${jeuMode === "domaine" ? bandeauPrincipes(jeuDomaine) : ""}
    ${jeux}
    ${faibles.length ? `<h2 class="section-titre">Points faibles</h2><div class="carte">${htmlFaibles(faibles)}</div>` : ""}
    <h2 class="section-titre">Cartes par session</h2>
    <div class="puces-jeu">${JEUX_CFG.tailles.map((t) => `<button class="puce-jeu ${j.taille === t ? "actif" : ""}" data-action="jeu-taille" data-t="${t}">${t}</button>`).join("")}</div>
    <h2 class="section-titre">Sauvegarde</h2>
    ${blocSauvegarde()}
  `);
}

/* ---------- Session ---------- */
function lancerJeu(jeu, ids = tirer(jeu, filtreActuel())) {
  if (!ids.length) return;
  partie = { jeu, ids, i: 0, res: [], combo: 0, points: 0, filtre: filtreActuel() };
  preparerCarte();
}
// Étape « Jeu » du planning : un des 3 jeux sur les modules du jour (+ sujets faibles), 8 cartes.
function lancerJeuPlan(p) {
  const mods = String(p.m || "").split(",").filter((x) => /^\d\.\d$/.test(x));
  const faibles = typeof faiblesTaches === "function" && (p.faibles || p.top) ? faiblesTaches(+p.top || 0).map((x) => x.t) : [];
  const cibles = p.top && !mods.length ? faibles : [...new Set([...mods, ...faibles])];
  const jeu = ["A", "B", "C"].includes(p.jeu) ? p.jeu : "A";
  let cartes = cartesDe(jeu).filter((c) => cibles.includes(String(c.lesson_id)));
  if (cartes.length < 4) cartes = cartesDe(jeu).filter((c) => cibles.some((m) => String(m)[0] === String(c.lesson_id)[0]));
  const j = progresJeux();
  const rang = (c) => (j.cartes[c.id]?.sortie ? 3 : !j.cartes[c.id] ? 1 : j.cartes[c.id].due <= dateLocale() ? 0 : 2) + (faibles.includes(String(c.lesson_id)) ? -0.5 : 0);
  const ids = melanger(cartes).sort((a, b) => rang(a) - rang(b)).slice(0, 8).map((c) => c.id);
  if (!ids.length) { rendreJeux(); return; }
  lancerJeu(jeu, melanger(ids));
  partie.plan = { step: p.step || null, jour: p.jour || null };
}
function preparerCarte() {
  arreterJeu();
  const c = CARTES_JEU[partie.ids[partie.i]];
  partie.rep = null;
  if (c.jeu === "A") { partie.reste = JEUX_CFG.temps * 1000; rendreCarte(); demarrerTemps(); return; }
  if (c.jeu === "B") Object.assign(partie, { etape: 1, version: "court", sel: [] });
  if (c.jeu === "C") Object.assign(partie, { etape: 1, essais: 0, fautes: 0, mauvais: [], noeudOk: false, ordre: melanger(c.corrections.map((_, k) => k)), choix: null, abandon: false });
  rendreCarte();
}
function enregistrerCarte(c, ok) {
  const j = progresJeux();
  noterCarte(c.id, ok);
  partie.combo = ok ? partie.combo + 1 : 0;
  const gain = ok ? JEUX_CFG.points + 2 * Math.min(partie.combo - 1, 5) : 0;
  partie.points += gain;
  j.points += gain;
  j.record = Math.max(j.record, partie.combo);
  partie.res.push({ id: c.id, ok });
  if (c.service) { const x = (j.services[c.service] ||= { ok: 0, n: 0 }); x.n++; if (ok) x.ok++; }
  partie.rep = { ...(partie.rep || {}), ok };
  const auj = dateLocale();
  if (!etat.jours.includes(auj)) etat.jours.push(auj);
  sauver();
}
function retourPrevu(id) {
  const r = progresJeux().cartes[id];
  if (r.sortie) return "acquise : elle sort du paquet";
  const n = numeroJour(r.due) - numeroJour(dateLocale());
  return n <= 1 ? "elle reviendra demain" : `elle reviendra dans ${n} jours`;
}
function enteteJeu(c) {
  return `<div class="quiz-haut jeu-haut">
      <button class="btn-icone" data-action="jeu-quitter" aria-label="Quitter">✕</button>
      <span>${c.service ? esc(c.service) + " · " : ""}${c.jeu === "C" ? "Scénario" : "Carte"} ${partie.i + 1} / ${partie.ids.length}</span>
      <span>🔥 ${partie.combo} · ${partie.points} pts</span>
    </div>
    ${c.principes ? bandeauPrincipes(c.domaine, c.principes) : ""}`;
}
function piedCorrection(c) {
  const noms = (c.principes || []).map((p) => JEUX[c.domaine].principes.find((x) => x.id === p)?.nom).filter(Boolean);
  const s = typeof SECTION_LECON !== "undefined" && c.section_id ? SECTION_LECON[c.section_id] : null;
  return `<p class="note" style="text-align:left;margin-top:8px">${noms.length ? `Principe : <strong>${esc(noms.join(", "))}</strong> · ` : ""}${retourPrevu(c.id)}</p>
    ${s ? `<p><button class="lien" data-action="revoir-section" data-id="${esc(c.section_id)}">📘 Revoir : leçon ${esc(c.lesson_id)}, section ${s.numero} « ${esc(s.section.titre)} »</button></p>` : ""}`;
}
const boutonSuivant = () => `<button class="btn btn-principal btn-bloc" data-action="jeu-suivant">${partie.i + 1 < partie.ids.length ? "Suivant" : "Voir le bilan"}</button>`;
function rendreCarte(garder = false) {
  const c = CARTES_JEU[partie.ids[partie.i]];
  afficher(enteteJeu(c) + { A: vueA, B: vueB, C: vueC }[c.jeu](c), { nav: false, garder });
}

/* ---------- Jeu A ---------- */
function demarrerTemps() {
  const fin = Date.now() + partie.reste;
  jeuMinuteur = setInterval(() => {
    partie.reste = Math.max(0, fin - Date.now());
    const barre = $(".temps i");
    if (barre) barre.style.width = `${(100 * partie.reste) / (JEUX_CFG.temps * 1000)}%`;
    const sec = $(".temps-sec");
    if (sec) sec.textContent = `${Math.ceil(partie.reste / 1000)} s`;
    if (!partie.reste) repondreA(null);
  }, 150);
}
function arreterJeu() {
  clearInterval(jeuMinuteur);
  jeuMinuteur = null;
}
function vueA(c) {
  const rep = partie.rep;
  const options = c.choix.map((s, k) => {
    const cls = !rep ? "" : k === c.bonne ? "ok" : k === rep.k ? "ko" : "";
    const marque = !rep ? "" : k === c.bonne ? "✓" : k === rep.k ? "✗" : "";
    return `<button class="jeu-opt ${cls}" data-action="jeu-a" data-k="${k}" ${rep ? "disabled" : ""}><span>${esc(s.nom)}</span><span>${marque}</span></button>`;
  }).join("");
  const piege = rep && c.choix[rep.k != null && rep.k !== c.bonne ? rep.k : c.piege];
  return `${rep ? "" : `<div class="temps-ligne"><div class="temps"><i style="width:${(100 * partie.reste) / (JEUX_CFG.temps * 1000)}%"></i></div><span class="temps-sec">${Math.ceil(partie.reste / 1000)} s</span></div>`}
    <div class="carte jeu-besoin"><p class="note" style="text-align:left;margin:0 0 6px">D${c.domaine} · ${esc(c.groupe || c.service || "")}</p><p class="besoin">${esc(c.besoin)}</p></div>
    ${rep ? "" : `<p class="note">Touche le service, ou fais-le glisser sur le besoin.</p>`}
    <div class="jeu-opts">${options}</div>
    ${rep ? `<div class="carte correction ${rep.ok ? "ok" : "ko"}" role="status">
        <p><strong>${rep.ok ? "Juste." : rep.k == null ? "Temps écoulé." : "Raté."}</strong> ${esc(c.pourquoi)}</p>
        <p><strong>${esc(piege.nom)} ne fait PAS :</strong> ${esc(piege.neFaitPas)}</p>
        ${piedCorrection(c)}
      </div>${boutonSuivant()}` : ""}`;
}
function repondreA(k) {
  if (!partie || partie.rep) return;
  arreterJeu();
  const c = CARTES_JEU[partie.ids[partie.i]];
  partie.rep = { k };
  enregistrerCarte(c, k === c.bonne);
  rendreCarte(true);
}

/* ---------- Jeu B ---------- */
function vueB(c) {
  const p = partie, texte = c[p.version].map((m) => {
    if (typeof m === "string") return esc(m);
    const sel = p.sel.includes(m.k), bon = c.fragments[m.k].bon;
    const cls = p.etape === 1 ? (sel ? "choisi" : "") : bon ? "bon" : sel ? "faux" : "";
    return `<button class="motcle ${cls}" data-action="jeu-mot" data-k="${m.k}" ${p.etape === 1 ? `aria-pressed="${sel}"` : "disabled"}>${esc(m.t)}</button>`;
  }).join("");
  const etapes = ["Mots-clés", "Service", "Règle"].map((n, k) => `<span class="${p.etape === k + 1 ? "actif" : ""}">${k + 1} · ${n}</span>`).join("");
  const motsOk = p.sel.length === 2 && p.sel.every((k) => c.fragments[k].bon);
  let suite = "";
  if (p.etape === 1) {
    suite = `<p class="note">Touche les <strong>2 mots-clés</strong> qui imposent le choix · ${p.sel.length} / 2</p>
      <button class="btn btn-principal btn-bloc" data-action="jeu-mots-ok" ${p.sel.length === 2 ? "" : "disabled"}>Valider les mots-clés</button>`;
  } else {
    const opts = c.options.map((o, k) => {
      const cls = p.etape === 2 ? "" : k === c.bonne ? "ok" : k === p.rep.k ? "ko" : "";
      return `<button class="jeu-opt ${cls}" data-action="jeu-b" data-k="${k}" ${p.etape === 2 ? "" : "disabled"}><span>${esc(o)}</span><span>${p.etape === 3 && k === c.bonne ? "✓" : p.etape === 3 && k === p.rep.k ? "✗" : ""}</span></button>`;
    }).join("");
    suite = `<p class="note">${motsOk ? "Bons mots-clés ✓" : "Les mots-clés qui comptaient sont en vert."}${p.etape === 2 ? " Choisis maintenant le service." : ""}</p><div class="jeu-opts">${opts}</div>`;
  }
  if (p.etape === 3) {
    suite += `<div class="carte correction ${p.rep.ok ? "ok" : "ko"}" role="status">
      <p><strong>Règle :</strong> ${esc(c.regle)}</p><p>${esc(c.pourquoi)}</p>${piedCorrection(c)}</div>${boutonSuivant()}`;
  }
  return `<div class="etapes">${etapes}</div>
    <div class="bascule">${[["court", "Version courte"], ["long", "Version longue"]].map(([v, n]) => `<button class="${p.version === v ? "actif" : ""}" data-action="jeu-version" data-v="${v}">${n}</button>`).join("")}</div>
    <div class="carte enonce-jeu">${texte}</div>${suite}`;
}
function repondreB(k) {
  if (!partie || partie.etape !== 2) return;
  const c = CARTES_JEU[partie.ids[partie.i]];
  partie.rep = { k };
  partie.etape = 3;
  enregistrerCarte(c, k === c.bonne && partie.sel.every((m) => c.fragments[m].bon));
  rendreCarte(true);
}

/* ---------- Jeu C : répare l'architecture ---------- */
function schemaC(c) {
  const p = partie, fin = p.etape === 3;
  const noeuds = c.noeuds.map((n, k) => {
    const faute = n.id === c.defaut;
    const cls = fin && faute ? (p.corrige ? "bon" : "faute") : p.noeudOk && faute ? "faute" : p.mauvais.includes(n.id) ? "faux" : "";
    const dis = p.etape !== 1;
    return `${k ? `<span class="nd-fl" aria-hidden="true">↓</span>` : ""}<button class="nd ${cls}" data-action="jeu-noeud" data-id="${esc(n.id)}" ${dis ? "disabled" : ""}>${esc(n.nom)}</button>`;
  }).join("");
  return `<div class="schema-c" role="group" aria-label="Schéma de l'architecture">${noeuds}</div>`;
}
function vueC(c) {
  const p = partie;
  const haut = `<div class="carte jeu-besoin"><p class="note" style="text-align:left;margin:0 0 6px">D${c.domaine} · ${esc(c.titre)}</p><p class="besoin">${esc(c.besoin)}</p></div>`;
  if (p.etape === 1) {
    return `${haut}<p class="note">Touche le maillon <strong>fautif</strong> du schéma · essai ${Math.min(p.essais + 1, 2)} / 2</p>${schemaC(c)}
      ${p.msg ? `<div class="carte correction ko" role="alert"><p><strong>Ce maillon n'est pas le défaut.</strong> ${esc(p.msg)}</p></div>` : ""}`;
  }
  const nd = c.noeuds.find((n) => n.id === c.defaut);
  const defaut = `<div class="carte correction ko" role="status"><p><strong>${p.noeudOk ? "Bien vu : " : "Le défaut était : "}${esc(nd.nom)}.</strong> ${esc(c.defaut_pourquoi)}</p></div>`;
  const bonne = c.corrections.findIndex((x) => x.bonne);
  if (p.etape === 2) {
    const opts = c.corrections.length ? p.ordre.map((k) => `<button class="jeu-opt" data-action="jeu-corr" data-k="${k}"><span>${esc(c.corrections[k].texte)}</span></button>`).join("") : "";
    return `${haut}${schemaC(c)}${defaut}<p class="note">Quelle correction répare ce maillon ?</p><div class="jeu-opts">${opts}</div>`;
  }
  const opts = c.corrections.map((x, k) => `<div class="jeu-opt ${x.bonne ? "ok" : k === p.choix ? "ko" : ""} jeu-expl"><span><strong>${x.bonne ? "✓ Ça marche" : "✗ Ça échoue"}${k === p.choix ? " (ton choix)" : ""} :</strong> ${esc(x.texte)}<br><small>${esc(x.pourquoi)}</small></span></div>`).join("");
  const ok = p.rep.ok;
  return `${haut}${schemaC(c)}
    <div class="carte correction ${ok ? "ok" : "ko"}" role="status"><p><strong>${ok ? "Architecture réparée sans erreur." : p.abandon ? "Voici la solution." : `Réparée, avec ${p.fautes} faute${p.fautes > 1 ? "s" : ""}.`}</strong></p><p>${esc(nd.nom)} : ${esc(c.defaut_pourquoi)}</p>${piedCorrection(c)}</div>
    <div class="jeu-opts">${opts}</div>${boutonSuivant()}`;
}
function toucherNoeud(id) {
  if (!partie || partie.etape !== 1) return;
  const c = CARTES_JEU[partie.ids[partie.i]];
  if (id === c.defaut) { partie.noeudOk = true; partie.msg = ""; partie.etape = 2; }
  else {
    const n = c.noeuds.find((x) => x.id === id);
    partie.fautes++; partie.essais++; partie.mauvais.push(id);
    partie.msg = `« ${n ? n.nom : id} » fonctionne correctement ici.`;
    if (partie.essais >= 2) { partie.msg = ""; partie.etape = 2; }
  }
  rendreCarte(true);
}
function choisirCorrection(k) {
  if (!partie || partie.etape !== 2) return;
  const c = CARTES_JEU[partie.ids[partie.i]];
  partie.choix = k;
  partie.corrige = !!c.corrections[k].bonne;
  if (!partie.corrige) partie.fautes++;
  partie.etape = 3;
  enregistrerCarte(c, partie.fautes === 0);
  rendreCarte(true);
}

/* ---------- Bilan ---------- */
function rendreBilanJeu() {
  arreterJeu();
  const p = partie, bons = p.res.filter((r) => r.ok).length;
  const parPrincipe = {};
  for (const r of p.res) {
    const c = CARTES_JEU[r.id];
    for (const id of c.principes || []) {
      const nom = JEUX[c.domaine].principes.find((q) => q.id === id)?.nom;
      if (!nom) continue;
      const x = (parPrincipe[`${c.domaine}:${id}`] ||= { d: c.domaine, nom, ok: 0, n: 0 });
      x.n++;
      if (r.ok) x.ok++;
    }
  }
  const rates = p.res.filter((r) => !r.ok).map((r) => CARTES_JEU[r.id]);
  const parService = {};
  for (const r of p.res) {
    const c = CARTES_JEU[r.id];
    if (!c.service) continue;
    const x = (parService[c.service] ||= { ok: 0, n: 0 });
    x.n++; if (r.ok) x.ok++;
  }
  const faibles = pointsFaibles(parService, 3);
  if (p.plan?.step && !p.planFait) {
    p.planFait = true;
    majEtape(p.plan.step, { etat: "fait", bons, n: p.res.length, pct: pct(bons, p.res.length) ?? 0, note: `${bons}/${p.res.length}` });
    if (typeof majStatsPlan === "function") majStatsPlan();
  }
  if (!p.enregistre) {
    const j = progresJeux();
    j.historique = [...j.historique, { t: Date.now(), jeu: p.jeu, bons, total: p.res.length, points: p.points }].slice(-50);
    p.enregistre = true;
    sauver();
  }
  afficher(`
    <header class="entete"><div><h1>Bilan</h1><p class="sous-titre">${NOMS_JEUX[p.jeu].nom}</p></div></header>
    <div class="carte"><p class="besoin">${bons} / ${p.res.length} réussis · ${p.points} points</p></div>
    ${Object.keys(parPrincipe).length ? `<h2 class="section-titre">Score par principe</h2>
    <div class="carte">${Object.values(parPrincipe).sort((a, b) => a.ok / a.n - b.ok / b.n).map((x) => `
      <div class="barre-domaine"><div class="ligne"><span>D${x.d} · ${esc(x.nom)}</span><span>${x.ok}/${x.n}</span></div>${jauge(pct(x.ok, x.n))}</div>`).join("")}</div>` : ""}
    ${faibles.length ? `<h2 class="section-titre">Points faibles</h2><div class="carte">${htmlFaibles(faibles)}</div>` : Object.keys(parService).length ? `<p class="note">Aucun point faible : tout est juste. 🎉</p>` : ""}
    ${rates.length ? `<h2 class="section-titre">À revoir</h2>${rates.map((c) => `
      <div class="sujet"><span>${esc(c.besoin || c.titre || c.resume)}</span><span class="note" style="margin:0">${esc(c.service || "")}</span></div>`).join("")}` : ""}
    ${p.plan?.step ? `<a class="btn btn-principal btn-bloc" style="margin-top:12px;text-decoration:none" href="${lienPlanning(p.plan.jour)}">Retour au planning</a>` : ""}
    <button class="btn ${p.plan?.step ? "" : "btn-principal"} btn-bloc" style="margin-top:12px" data-action="jeu-lancer" data-jeu="${p.jeu}">Nouvelle session</button>
    <button class="btn btn-bloc" style="margin-top:8px" data-action="jeu-accueil">Retour aux jeux</button>
  `);
}

const ACTIONS_JEUX = {
  "jeu-mode": (d) => { jeuMode = d.m; rendreJeux(); },
  "jeu-fonction": (d) => { jeuFonction = d.f; jeuService = ""; rendreJeux(); },
  "jeu-service": (d) => { jeuService = d.s || ""; rendreJeux(); },
  "jeu-domaine": (d) => { jeuDomaine = +d.d; jeuModule = ""; rendreJeux(); },
  "jeu-module": (d) => { jeuModule = d.m || ""; rendreJeux(); },
  "jeu-taille": (d) => { progresJeux().taille = +d.t; sauver(); rendreJeux(); },
  "jeu-lancer": (d) => lancerJeu(d.jeu),
  "jeu-a": (d) => repondreA(+d.k),
  "jeu-mot": (d) => {
    const k = +d.k;
    partie.sel = partie.sel.includes(k) ? partie.sel.filter((x) => x !== k) : partie.sel.length < 2 ? [...partie.sel, k] : [partie.sel[1], k];
    rendreCarte(true);
  },
  "jeu-mots-ok": () => { if (partie.sel.length === 2) { partie.etape = 2; rendreCarte(true); } },
  "jeu-version": (d) => { partie.version = d.v; rendreCarte(true); },
  "jeu-b": (d) => repondreB(+d.k),
  "jeu-noeud": (d) => toucherNoeud(d.id),
  "jeu-corr": (d) => choisirCorrection(+d.k),
  "jeu-suivant": () => { if (++partie.i < partie.ids.length) preparerCarte(); else rendreBilanJeu(); },
  "jeu-quitter": () => allerOnglet("jeux"),
  "jeu-accueil": () => allerOnglet("jeux"),
};

/* ---------- Glisser un service sur le besoin (jeu A) ---------- */
let glisse = null, ignorerClic = false;
document.addEventListener("click", (e) => { if (ignorerClic && e.target.closest('[data-action="jeu-a"]')) e.stopPropagation(); }, true);
document.addEventListener("pointerdown", (e) => {
  const el = e.target.closest('[data-action="jeu-a"]');
  if (el && !el.disabled) glisse = { el, x: e.clientX, y: e.clientY, bouge: false };
});
document.addEventListener("pointermove", (e) => {
  if (!glisse) return;
  const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
  if (!glisse.bouge && Math.hypot(dx, dy) < 14) return;
  glisse.bouge = true;
  glisse.el.classList.add("glisse");
  glisse.el.style.transform = `translate(${dx}px, ${dy}px)`;
});
function finGlisse(e) {
  if (!glisse) return;
  const { el, bouge } = glisse;
  glisse = null;
  if (!bouge) return; // simple toucher : le clic s'en charge
  ignorerClic = true; // le clic qui suit un glissement ne doit pas répondre
  setTimeout(() => { ignorerClic = false; }, 50);
  el.style.transform = "";
  el.classList.remove("glisse");
  const cible = $(".jeu-besoin")?.getBoundingClientRect();
  if (e.type === "pointerup" && cible && e.clientX >= cible.left && e.clientX <= cible.right && e.clientY >= cible.top && e.clientY <= cible.bottom) repondreA(+el.dataset.k);
}
document.addEventListener("pointerup", finGlisse);
document.addEventListener("pointercancel", finGlisse);
// Le chrono s'arrête quand l'application passe en arrière-plan.
document.addEventListener("visibilitychange", () => {
  if (!partie || partie.rep || CARTES_JEU[partie.ids[partie.i]]?.jeu !== "A" || !$(".temps")) return;
  if (document.hidden) arreterJeu();
  else if (!jeuMinuteur) demarrerTemps();
});
