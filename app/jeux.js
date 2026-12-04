"use strict";
/* Jeux : « Le bon service », « Mot-clé éclair », « Construis l'architecture ».
   Progression dans etat.jeux (elle suit donc l'export et l'import du site). */
const JEUX_CFG = { temps: 15, tailles: [5, 10, 15, 20], delais: [1, 3, 7], points: 10 };
const NOMS_JEUX = {
  A: { nom: "Le bon service", icone: "🎯", detail: "Un besoin, des services proches, 15 secondes", unite: "carte" },
  B: { nom: "Mot-clé éclair", icone: "⚡", detail: "Repère les 2 mots-clés, puis le service", unite: "carte" },
  C: { nom: "Construis l'architecture", icone: "🧱", detail: "Assemble les briques dans le bon ordre", unite: "scénario" },
};
let JEUX = {};          // domaine -> { principes, A, B, C }
let CARTES_JEU = {};    // id -> carte, avec jeu et domaine
let partie = null;      // session en cours
let jeuDomaine = 2;     // 0 = domaines mélangés
let jeuMinuteur = null;

async function chargerJeux() {
  try {
    const index = await lireJson("data/jeux/index.json");
    const fichiers = await Promise.all(index.fichiers.map((f) => lireJson("data/jeux/" + f)));
    JEUX = Object.fromEntries(fichiers.map((f) => [f.domaine, f]));
  } catch {
    JEUX = {}; // le reste du site fonctionne sans les jeux
  }
  CARTES_JEU = {};
  for (const f of Object.values(JEUX)) {
    for (const jeu of ["A", "B", "C"]) for (const c of f[jeu]) CARTES_JEU[c.id] = Object.assign(c, { jeu, domaine: f.domaine });
  }
}

/* ---------- Progression et répétition espacée ---------- */
function progresJeux() {
  const j = (etat.jeux ||= {});
  j.cartes ||= {};
  j.historique ||= [];
  j.points ||= 0;
  j.record ||= 0;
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
const cartesDe = (jeu, d) => Object.values(CARTES_JEU).filter((c) => c.jeu === jeu && (!d || c.domaine === d));
function paquet(jeu, d) {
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
function rendreJeux() {
  arreterJeu();
  partie = null;
  const j = progresJeux();
  if (!Object.keys(JEUX).length) return afficher(`<header class="entete"><h1>Jeux</h1></header><p class="vide">Les jeux n'ont pas pu être chargés.</p>`);
  const choix = [1, 2, 3, 4, 0].map((d) => `<button class="puce-jeu ${jeuDomaine === d ? "actif" : ""}" data-action="jeu-domaine" data-d="${d}">${d ? `D${d}` : "Mélangés"}</button>`).join("");
  const jeux = ["A", "B", "C"].map((k) => {
    const p = paquet(k, jeuDomaine), total = cartesDe(k, jeuDomaine).length;
    return `<button class="mode" data-action="jeu-lancer" data-jeu="${k}">
      <span class="mode-icone" aria-hidden="true">${NOMS_JEUX[k].icone}</span>
      <span class="mode-texte"><strong>${NOMS_JEUX[k].nom}</strong><span>${NOMS_JEUX[k].detail}</span>
        <span>${p.dues.length} à revoir · ${p.nouvelles.length} nouveaux · ${p.sorties.length}/${total} acquis</span></span>
      <span class="mode-fleche" aria-hidden="true">›</span></button>`;
  }).join("");
  afficher(`
    <header class="entete"><div><h1>Jeux</h1>
      <p class="sous-titre">🔥 ${pluriel(serieJours(), "jour")} d'affilée · ${j.points} points · meilleur enchaînement ${j.record}</p></div></header>
    <div class="puces-jeu">${choix}</div>
    <p class="note" style="text-align:left">${jeuDomaine ? esc(DOMAINES[jeuDomaine].nom) : "Les 4 domaines mélangés, pour la semaine des examens blancs"}</p>
    ${jeuDomaine ? bandeauPrincipes(jeuDomaine) : ""}
    ${jeux}
    <h2 class="section-titre">Cartes par session</h2>
    <div class="puces-jeu">${JEUX_CFG.tailles.map((t) => `<button class="puce-jeu ${j.taille === t ? "actif" : ""}" data-action="jeu-taille" data-t="${t}">${t}</button>`).join("")}</div>
    <h2 class="section-titre">Sauvegarde</h2>
    ${blocSauvegarde()}
  `);
}

/* ---------- Session ---------- */
function lancerJeu(jeu, ids = tirer(jeu, jeuDomaine)) {
  if (!ids.length) return;
  partie = { jeu, ids, i: 0, res: [], combo: 0, points: 0 };
  preparerCarte();
}
function preparerCarte() {
  arreterJeu();
  const c = CARTES_JEU[partie.ids[partie.i]];
  partie.rep = null;
  if (c.jeu === "A") { partie.reste = JEUX_CFG.temps * 1000; rendreCarte(); demarrerTemps(); return; }
  if (c.jeu === "B") Object.assign(partie, { etape: 1, version: "court", sel: [] });
  if (c.jeu === "C") Object.assign(partie, { posees: [], fautes: 0, refus: null, abandon: false });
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
      <span>${c.jeu === "C" ? "Scénario" : "Carte"} ${partie.i + 1} / ${partie.ids.length}</span>
      <span>🔥 ${partie.combo} · ${partie.points} pts</span>
    </div>
    ${bandeauPrincipes(c.domaine, c.principes)}`;
}
function piedCorrection(c) {
  const noms = c.principes.map((p) => JEUX[c.domaine].principes.find((x) => x.id === p)?.nom).filter(Boolean);
  const s = SECTION_LECON[c.section_id];
  return `<p class="note" style="text-align:left;margin-top:8px">Principe : <strong>${esc(noms.join(", "))}</strong> · ${retourPrevu(c.id)}</p>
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
    <div class="carte jeu-besoin"><p class="note" style="text-align:left;margin:0 0 6px">D${c.domaine} · ${esc(c.groupe)}</p><p class="besoin">${esc(c.besoin)}</p></div>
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

/* ---------- Jeu C ---------- */
function vueC(c) {
  const p = partie, n = c.solution.length, fini = !!p.rep;
  const cases = Array.from({ length: n }, (_, k) => {
    const b = p.posees[k] != null ? c.briques[p.posees[k]] : null;
    return `<div class="fleche-case" aria-hidden="true">↓</div><div class="case-jeu ${b ? "posee" : ""}">${k + 1} · ${b ? esc(b.nom) : k === p.posees.length ? "touche la brique suivante" : ""}</div>`;
  }).join("");
  const haut = `<div class="carte jeu-besoin"><p class="note" style="text-align:left;margin:0 0 6px">D${c.domaine} · ${esc(c.titre)}</p><p class="besoin">${esc(c.besoin)}</p></div>`;
  if (fini) {
    return `${haut}
      <div class="carte correction ${p.rep.ok ? "ok" : "ko"}" role="status"><p><strong>${p.rep.ok ? "Architecture réussie sans erreur." : p.abandon ? "Voici la solution." : `Architecture terminée, avec ${p.fautes} refus.`}</strong></p>${piedCorrection(c)}</div>
      ${dessinerSchema(c.schema)}
      <ol class="roles">${c.solution.map((k) => `<li><strong>${esc(c.briques[k].nom)}</strong> : ${esc(c.briques[k].texte)}</li>`).join("")}</ol>
      ${boutonSuivant()}`;
  }
  return `${haut}
    <div class="case-jeu posee depart">Départ · ${esc(c.depart)}</div>${cases}
    ${p.refus ? `<div class="carte correction ko" role="alert"><p><strong>${esc(p.refus.titre)}</strong> ${esc(p.refus.texte)}</p></div>` : ""}
    <div class="briques">${c.briques.map((b, k) => `<button class="brique" data-action="jeu-brique" data-k="${k}" ${p.posees.includes(k) ? "disabled" : ""}>${esc(b.nom)}</button>`).join("")}</div>
    <p style="text-align:center"><button class="lien" data-action="jeu-solution">Voir la solution</button></p>`;
}
function poserBrique(k) {
  if (!partie || partie.rep) return;
  const c = CARTES_JEU[partie.ids[partie.i]], b = c.briques[k];
  if (c.solution[partie.posees.length] === k) {
    partie.posees.push(k);
    partie.refus = null;
    if (partie.posees.length === c.solution.length) enregistrerCarte(c, partie.fautes === 0);
  } else if (c.solution.includes(k)) {
    partie.refus = { titre: `${b.nom} : pas encore.`, texte: "Cette brique sert, mais une autre doit venir avant elle." };
  } else {
    partie.fautes++;
    partie.refus = { titre: `${b.nom} : refusée.`, texte: b.texte };
  }
  rendreCarte(true);
}
function voirSolution() {
  if (!partie || partie.rep) return;
  const c = CARTES_JEU[partie.ids[partie.i]];
  partie.abandon = true;
  partie.posees = [...c.solution];
  enregistrerCarte(c, false);
  rendreCarte();
}

/* ---------- Bilan ---------- */
function rendreBilanJeu() {
  arreterJeu();
  const p = partie, bons = p.res.filter((r) => r.ok).length;
  const parPrincipe = {};
  for (const r of p.res) {
    const c = CARTES_JEU[r.id];
    for (const id of c.principes) {
      const x = (parPrincipe[`${c.domaine}:${id}`] ||= { d: c.domaine, nom: JEUX[c.domaine].principes.find((q) => q.id === id).nom, ok: 0, n: 0 });
      x.n++;
      if (r.ok) x.ok++;
    }
  }
  const rates = p.res.filter((r) => !r.ok).map((r) => CARTES_JEU[r.id]);
  if (!p.enregistre) {
    const j = progresJeux();
    j.historique = [...j.historique, { t: Date.now(), jeu: p.jeu, bons, total: p.res.length, points: p.points }].slice(-50);
    p.enregistre = true;
    sauver();
  }
  afficher(`
    <header class="entete"><div><h1>Bilan</h1><p class="sous-titre">${NOMS_JEUX[p.jeu].nom}</p></div></header>
    <div class="carte"><p class="besoin">${bons} / ${p.res.length} réussis · ${p.points} points</p></div>
    <h2 class="section-titre">Score par principe</h2>
    <div class="carte">${Object.values(parPrincipe).sort((a, b) => a.ok / a.n - b.ok / b.n).map((x) => `
      <div class="barre-domaine"><div class="ligne"><span>D${x.d} · ${esc(x.nom)}</span><span>${x.ok}/${x.n}</span></div>${jauge(pct(x.ok, x.n))}</div>`).join("")}</div>
    ${rates.length ? `<h2 class="section-titre">À revoir</h2>${rates.map((c) => `
      <button class="sujet" data-action="revoir-section" data-id="${esc(c.section_id)}"><span>${esc(c.besoin || c.titre || c.resume)}</span><span class="note" style="margin:0">leçon ${esc(c.lesson_id)}</span></button>`).join("")}` : ""}
    <button class="btn btn-principal btn-bloc" style="margin-top:12px" data-action="jeu-lancer" data-jeu="${p.jeu}">Nouvelle session</button>
    <button class="btn btn-bloc" style="margin-top:8px" data-action="jeu-accueil">Retour aux jeux</button>
  `);
}

const ACTIONS_JEUX = {
  "jeu-domaine": (d) => { jeuDomaine = +d.d; rendreJeux(); },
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
  "jeu-brique": (d) => poserBrique(+d.k),
  "jeu-solution": () => voirSolution(),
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
