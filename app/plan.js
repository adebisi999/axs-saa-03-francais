"use strict";
/* Parcours guidé : les étapes de planning.html ouvrent ici la bonne activité (liens ?type=…&step=…),
   la note d'une série valide l'étape toute seule, et le carnet d'erreurs se remplit automatiquement.
   L'état du planning vit dans localStorage « saa_planning_v1 » (partagé avec planning.html).
   Le carnet d'erreurs vit dans etat.carnet : il suit donc l'export, l'import et la synchro du site. */
const CLE_PLAN = "saa_planning_v1";
const SEUILS_PLAN = { vert: 80, orange: 70 };
const classePct = (p) => (p >= SEUILS_PLAN.vert ? "ok" : p >= SEUILS_PLAN.orange ? "mid" : "ko");

/* ---------- État du planning (toujours dans un try/catch) ---------- */
function lirePlan() {
  try { const o = JSON.parse(localStorage.getItem(CLE_PLAN)); return o && typeof o === "object" ? o : {}; } catch { return {}; }
}
function majEtape(id, patch, extra = null) {
  if (!id || !/^[\w-]{1,40}$/.test(id)) return;
  try {
    const p = lirePlan();
    p.steps = p.steps && typeof p.steps === "object" ? p.steps : {};
    p.steps[id] = { ...(p.steps[id] || {}), ...patch, t: Date.now() };
    if (extra) Object.assign(p, extra);
    localStorage.setItem(CLE_PLAN, JSON.stringify(p));
  } catch { /* stockage indisponible : le planning ne sera pas mis à jour */ }
}
const lienPlanning = (jour) => `planning.html${jour ? `?jour=${encodeURIComponent(jour)}` : ""}`;
const boutonRetourPlan = (jour) => `<a class="btn btn-principal" style="text-decoration:none;display:flex;align-items:center;justify-content:center" href="${lienPlanning(jour)}">Retour au planning</a>`;

/* ---------- Choix des questions pour une étape ---------- */
function domainesPlan(d) {
  if (d === "faible") return [domaineFaible()];
  if (d === "perdus") {
    const dernier = etat.examens.at(-1)?.parDomaine;
    const perdus = dernier ? [1, 2, 3, 4].filter((k) => dernier[k]?.[1] && pct(dernier[k][0], dernier[k][1]) < SEUILS_PLAN.vert) : [];
    return perdus.length ? perdus : [domaineFaible()];
  }
  const l = String(d ?? "0").split(",").map(Number).filter((k) => DOMAINES[k]);
  return l.length ? l : [1, 2, 3, 4];
}
// Jamais vues d'abord, puis déjà ratées, puis le reste.
function tirerPlan(pool, n) {
  const vu = (q) => etat.reponses[q.id]?.n || 0;
  const rate = (q) => etat.reponses[q.id]?.dernier === false;
  return [...melanger(pool.filter((q) => !vu(q))), ...melanger(pool.filter((q) => vu(q) && rate(q))), ...melanger(pool.filter((q) => vu(q) && !rate(q)))].slice(0, n);
}
/* ---------- Modules (1.1 à 4.4), séries 1 / 2 / 3 et sujets faibles ---------- */
const SEUIL_FAIBLE = 72;
const modulesPlan = (p) => String(p?.m || "").split(",").filter((x) => /^\d\.\d$/.test(x));
const poolModules = () => poolEtude().filter((q) => q.genre === "module");
// Réussite par tâche (module) d'après toutes les réponses données aux questions des modules.
function statsTaches() {
  const t = {};
  for (const [id, r] of Object.entries(etat.reponses)) {
    const q = PAR_ID[id];
    if (!q || q.genre !== "module") continue;
    const x = (t[q.lesson_id] ||= { ok: 0, n: 0 });
    x.ok += r.ok; x.n += r.n;
  }
  return t;
}
// Sujets faibles : sous 72 %, avec au moins 3 réponses. Avec « top », on complète par les plus bas.
function faiblesTaches(top = 0) {
  const l = Object.entries(statsTaches()).filter(([, x]) => x.n > 0).map(([t, x]) => ({ t, ...x, p: pct(x.ok, x.n) })).sort((a, b) => a.p - b.p || b.n - a.n);
  const faibles = l.filter((x) => x.n >= 3 && x.p < SEUIL_FAIBLE);
  return top ? (faibles.length >= top ? faibles : [...faibles, ...l.filter((x) => !faibles.includes(x))]).slice(0, top) : faibles;
}
function majStatsPlan() {
  try {
    const dom = { 1: { ok: 0, n: 0 }, 2: { ok: 0, n: 0 }, 3: { ok: 0, n: 0 }, 4: { ok: 0, n: 0 } };
    for (const [id, r] of Object.entries(etat.reponses)) { const q = PAR_ID[id]; if (q && dom[q.domaine]) { dom[q.domaine].ok += r.ok; dom[q.domaine].n += r.n; } }
    const p = lirePlan();
    p.stats = { dom, taches: statsTaches(), faibles: faiblesTaches().map((x) => x.t), t: Date.now() };
    localStorage.setItem(CLE_PLAN, JSON.stringify(p));
  } catch { /* le tableau de bord n'aura pas les derniers chiffres */ }
}
function questionsModules(p, n) {
  const mods = modulesPlan(p), pool = poolModules();
  if (p.serie === "1" || p.serie === "2") return tirerPlan(pool.filter((q) => mods.includes(q.lesson_id) && String(q.serie) === p.serie), n);
  const aRevoir = new Set(idsCarnet("tout"));
  const choisies = [];
  const ajouter = (l) => { for (const q of l) if (choisies.length < n && !choisies.includes(q)) choisies.push(q); };
  if (p.serie === "faibles") { // les N sujets les plus faibles : erreurs d'abord, puis questions ratées ou jamais vues
    const cibles = faiblesTaches(+p.top || 3).map((x) => x.t), sur = pool.filter((q) => cibles.includes(q.lesson_id));
    ajouter(melanger(sur.filter((q) => aRevoir.has(q.id)))); ajouter(tirerPlan(sur, n));
    return melanger(choisies);
  }
  // Série 3 : mes erreurs et sujets faibles ; au début (rien de faible), mélange des modules du jour.
  const faibles = faiblesTaches().map((x) => x.t);
  ajouter(melanger(pool.filter((q) => aRevoir.has(q.id) && (mods.includes(q.lesson_id) || faibles.includes(q.lesson_id)))));
  ajouter(tirerPlan(pool.filter((q) => faibles.includes(q.lesson_id)), Math.ceil(n / 2)));
  ajouter(tirerPlan(pool.filter((q) => mods.includes(q.lesson_id)), n));
  return melanger(choisies);
}
function questionsPlan(ds, n) {
  const pool = poolEtude().filter((q) => ds.includes(q.domaine));
  if (ds.length === 1) return tirerPlan(pool, n);
  const poids = ds.reduce((s, d) => s + DOMAINES[d].quota, 0);
  const pris = ds.flatMap((d) => tirerPlan(pool.filter((q) => q.domaine === d), Math.round((n * DOMAINES[d].quota) / poids)));
  const reste = tirerPlan(pool.filter((q) => !pris.includes(q)), Math.max(0, n - pris.length));
  return melanger([...pris, ...reste]).slice(0, n);
}
const nomsDomaines = (ds) => (ds.length === 4 ? "mélange" : ds.map((d) => `D${d}`).join("+"));

/* ---------- Lancement depuis l'adresse (?type=…) ---------- */
let planEnAttente = null;
function paramsPlan() {
  const u = new URLSearchParams(location.search);
  const p = Object.fromEntries(["type", "step", "jour", "d", "n", "chrono", "min", "scope", "filtre", "nouv", "carnet", "m", "serie", "top", "faibles", "jeu", "plus"].map((k) => [k, u.get(k)]));
  if (p.step && !/^[\w-]{1,40}$/.test(p.step)) p.step = null;
  if (p.jour && !/^\d{1,2}$/.test(p.jour)) p.jour = null;
  if (p.m && !/^\d\.\d(,\d\.\d)*$/.test(p.m)) p.m = null;
  if (p.serie && !/^(1|2|3|faibles)$/.test(p.serie)) p.serie = null;
  if (p.jeu && !/^[ABC]$/.test(p.jeu)) p.jeu = null;
  if (p.top && !/^\d$/.test(p.top)) p.top = null;
  return p;
}
function lancerDepuisUrl() {
  const p = paramsPlan();
  if (!p.type && !p.carnet) return false;
  history.replaceState(null, "", location.pathname); // un rechargement ne relance pas l'étape
  if (p.carnet) { rendreCarnet({ vue: "tout" }); return true; }
  lancerEtape(p);
  return true;
}
function lancerEtape(p) {
  if (p.step && p.type !== "manuelle") majEtape(p.step, { etat: "en-cours" });
  if (p.type === "anki") return lancerAnkiPlan(p);
  if (p.type === "qcm") return lancerQcmPlan(p);
  if (p.type === "refaire") return lancerRefairePlan(p);
  if (p.type === "jeu") return lancerJeuPlan(p);
  if (p.type === "correction") return rendreCarnet({ vue: "correction", scope: p.scope || "derniere", step: p.step, jour: p.jour });
  if (p.type === "blanc") return lancerBlancPlan(p);
  allerOnglet("etude");
}
function lancerQcmPlan(p) {
  const serie = serieSauvee();
  if (serie?.origine?.mode === "plan" && serie.origine.p.step === p.step) return reprendreSerie(); // même étape déjà commencée
  const parModule = p.serie || modulesPlan(p).length;
  const ds = parModule ? [...new Set((modulesPlan(p).length ? modulesPlan(p) : ["1.1", "2.1", "3.1", "4.1"]).map((m) => +m[0]))] : domainesPlan(p.d), n = Math.max(1, +p.n || 10);
  const ids = (parModule ? questionsModules(p, n) : questionsPlan(ds, n)).map((q) => q.id);
  const manque = Math.max(0, n - ids.length);
  if (!ids.length) {
    ouvrirFeuille(`${entete("Pas de question")}<p>Aucune question disponible pour ${esc(nomsDomaines(ds))}.</p><div class="boutons-fin"><button class="btn" data-action="plan-accueil">Retour</button></div>`);
    return;
  }
  const titre = parModule ? `Planning · ${p.serie === "faibles" ? "mes sujets les plus faibles" : `série ${p.serie || ""} ${modulesPlan(p).join(" + ")}`}` : `Planning · ${n} questions ${nomsDomaines(ds)}`;
  if (manque) {
    planEnAttente = { ids, p, titre, manque };
    ouvrirFeuille(`${entete("Pas assez de questions")}
      <p>Il y a seulement <strong>${ids.length} question${ids.length > 1 ? "s" : ""}</strong> disponible${ids.length > 1 ? "s" : ""} pour ${esc(nomsDomaines(ds))}, au lieu de ${n} prévues : <strong>il en manque ${manque}</strong>.</p>
      <div class="boutons-fin"><button class="btn btn-principal" data-action="plan-lancer">Lancer avec ${ids.length}</button>
      <button class="btn" data-action="plan-accueil">Annuler</button></div>`);
    return;
  }
  demarrerPlan(ids, titre, p, 0);
}
function demarrerPlan(ids, titre, p, manque) {
  demarrer(ids, titre, "pratique", { mode: "plan", p, manque });
}
function lancerRefairePlan(p) {
  const ids = idsCarnet(p.scope === "jour" ? "jour" : "tout");
  if (!ids.length) {
    ouvrirFeuille(`${entete("Rien à refaire")}<p>Aucune erreur à refaire ${p.scope === "jour" ? "aujourd'hui" : "pour l'instant"}.</p>
      <div class="boutons-fin"><button class="btn btn-principal" data-action="plan-valider-vide" data-step="${esc(p.step || "")}" data-jour="${esc(p.jour || "")}">Valider l'étape</button>
      <button class="btn" data-action="plan-accueil">Retour</button></div>`);
    return;
  }
  demarrerPlan(melanger(ids), "Planning · refaire mes erreurs", p, 0);
}
function lancerBlancPlan(p) {
  const total = Math.max(1, +p.n || EXAMEN.total), minutes = +p.min || Math.round((EXAMEN.minutes * total) / EXAMEN.total);
  if (etat.examenEnCours) return lancerExamen();
  ouvrirFeuille(`${entete(total === EXAMEN.total ? "Examen blanc" : "Demi-blanc")}
    <p><strong>${total} questions en ${minutes} minutes, un seul chrono.</strong> Pas de pause, pas de notes. Les explications n'apparaissent qu'à la fin.</p>
    <p style="margin-top:8px">Tu es prêt ?</p>
    <div class="boutons-fin"><button class="btn btn-principal" data-action="plan-blanc-go" data-n="${total}" data-min="${minutes}" data-step="${esc(p.step || "")}" data-jour="${esc(p.jour || "")}" data-blanc="${total === EXAMEN.total ? 1 : 0}">Je commence</button>
    <button class="btn" data-action="plan-accueil">Pas encore</button></div>`);
}

/* ---------- Anki ---------- */
function lancerAnkiPlan(p) {
  const f = { d: null, cat: null, p: null, sans: p.nouv !== "1", plan: { step: p.step, jour: p.jour } };
  if (p.d && p.d !== "0") f.ds = String(p.d).split(",").map(Number).filter((k) => DOMAINES[k]);
  if (modulesPlan(p).length) { f.taches = modulesPlan(p); f.plus = p.plus === "1"; f.sans = false; } // cartes des modules + (plus) toutes les cartes dues
  if (p.filtre === "ratees") f.rates = true;
  if (p.filtre === "blanc") {
    f.taches = [...new Set(Object.values(etat.carnet).filter((e) => e.src === "examen" && e.statut !== "maitrisee" && e.t).map((e) => e.t))];
    if (!f.taches.length) f.taches = null; // pas d'erreur au blanc : on garde tous les domaines
  }
  fcFiltre = f;
  allerOnglet("cartes", etudierFc);
}
function validerAnkiPlan(f) {
  if (f?.plan?.step) majEtape(f.plan.step, { etat: "fait", note: "cartes du jour terminées" });
}

/* ---------- Carnet d'erreurs ---------- */
const STATUTS = { revoir: "À revoir", cours: "En cours", maitrisee: "Maîtrisée" };
function noterCarnet(q, ok, sel, src) {
  const c = etat.carnet;
  const e = c[q.id];
  if (!ok) {
    c[q.id] = { mot: "", svc: "", note: "", ...(e || {}), date: dateLocale(), d: q.domaine, t: q.lesson_id || "", ma: sel || [], statut: "revoir", suite: 0, src, maj: Date.now() };
  } else if (e) {
    e.suite = (e.suite || 0) + 1;
    e.statut = e.suite >= 2 ? "maitrisee" : "cours";
    e.maj = Date.now();
  }
}
const nbCarnetARevoir = () => Object.entries(etat.carnet).filter(([id, e]) => e.statut === "revoir" && PAR_ID[id]).length;
function idsCarnet(scope) {
  const auj = dateLocale();
  const liste = Object.entries(etat.carnet).filter(([id, e]) => PAR_ID[id] && e.statut !== "maitrisee");
  if (scope === "derniere") return (etat.carnetDernier || []).filter((id) => PAR_ID[id] && etat.carnet[id]);
  return liste.filter(([, e]) => scope !== "jour" || e.date === auj).map(([id]) => id);
}
const tagAnki = (e) => (e.t ? `D${e.d}::${e.t}` : `D${e.d}`);
let carnetVue = { vue: "tout", d: 0, t: "", s: "actives" };
function filtrerCarnet(v) {
  let ids = v.vue === "correction" ? idsCarnet(v.scope || "derniere") : Object.keys(etat.carnet).filter((id) => PAR_ID[id]);
  if (v.vue === "correction") return ids;
  return ids.filter((id) => {
    const e = etat.carnet[id];
    return (!v.d || e.d === v.d) && (!v.t || e.t === v.t)
      && (v.s === "toutes" || (v.s === "actives" ? e.statut !== "maitrisee" : e.statut === v.s));
  }).sort((a, b) => (etat.carnet[b].maj || 0) - (etat.carnet[a].maj || 0));
}
function rendreCarnet(v = null) {
  if (v) carnetVue = { d: 0, t: "", s: "actives", ...v };
  const cv = carnetVue, corr = cv.vue === "correction";
  const ids = filtrerCarnet(cv);
  const taches = [...new Set(Object.values(etat.carnet).map((e) => e.t).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
  const puce = (action, val, actuel, lib) => `<button class="puce" data-action="${action}" data-valeur="${esc(val)}" aria-pressed="${String(val) === String(actuel)}">${esc(lib)}</button>`;
  const faibles = new Set();
  const champ = (id, e) => `<div class="carnet-champs">
      <p class="note" style="text-align:left">Carte Anki liée : <button class="lien" data-action="carnet-anki" data-d="${e.d}" data-t="${esc(e.t)}">${esc(tagAnki(e))}</button> · ${esc(dateFr(e.date))} · ${esc(STATUTS[e.statut] || "")}</p>
      <label for="cm-${esc(id)}">Mot-clé que j'ai manqué</label><input id="cm-${esc(id)}" class="carnet-champ" data-id="${esc(id)}" data-champ="mot" maxlength="200" value="${esc(e.mot || "")}" autocomplete="off">
      <label for="cs-${esc(id)}">Service que j'ai confondu</label><input id="cs-${esc(id)}" class="carnet-champ" data-id="${esc(id)}" data-champ="svc" maxlength="200" value="${esc(e.svc || "")}" autocomplete="off">
      <label for="cn-${esc(id)}">Note</label><textarea id="cn-${esc(id)}" class="carnet-champ" data-id="${esc(id)}" data-champ="note" rows="2" maxlength="1000">${esc(e.note || "")}</textarea></div>`;
  afficher(`
    <header class="entete"><div style="display:flex;gap:12px;align-items:center">
      <button class="btn-icone" data-action="carnet-retour" aria-label="Retour">${ICONES.retour}</button>
      <div><h1>${corr ? "Correction" : "Carnet d'erreurs"}</h1>
      <p class="sous-titre">${corr ? pluriel(ids.length, "erreur") : `${nbCarnetARevoir()} à revoir · ${pluriel(Object.keys(etat.carnet).length, "erreur")} au total`}</p></div></div></header>
    ${corr ? "" : `
      <div class="choix-groupe c4" style="margin-bottom:8px">${["actives", "revoir", "cours", "maitrisee", "toutes"].map((s) => puce("carnet-statut", s, cv.s, s === "actives" ? "En cours + à revoir" : s === "toutes" ? "Toutes" : STATUTS[s])).join("")}</div>
      <div class="choix-groupe c4" style="margin-bottom:8px">${[0, 1, 2, 3, 4].map((d) => puce("carnet-domaine", d, cv.d, d ? `D${d}` : "Tous")).join("")}</div>
      <select id="carnet-tache" class="carnet-select" aria-label="Tâche"><option value="">Toutes les tâches</option>${taches.map((t) => `<option value="${esc(t)}" ${cv.t === t ? "selected" : ""}>Tâche ${esc(t)}</option>`).join("")}</select>`}
    ${ids.length ? ids.map((id, k) => `<div class="carnet-e">${blocRate(PAR_ID[id], k + 1, etat.carnet[id].ma || [], faibles)}${champ(id, etat.carnet[id])}</div>`).join("")
      : `<p class="vide">${corr ? "Aucune erreur à relire." : "Aucune erreur dans ce filtre."}</p>`}
    <div class="boutons-fin">
      ${corr ? `<button class="btn btn-principal" data-action="plan-valider-vide" data-step="${esc(cv.step || "")}" data-jour="${esc(cv.jour || "")}" data-note="${ids.length ? "erreurs relues" : "rien à relire"}">J'ai relu mes erreurs</button>` : ""}
      ${!corr ? `<button class="btn btn-principal" data-action="carnet-refaire" ${idsCarnet("tout").length ? "" : "disabled"}>Refaire mes erreurs</button>` : ""}
      <button class="btn" data-action="carnet-export" data-format="json">Exporter (JSON)</button>
      <button class="btn" data-action="carnet-export" data-format="txt">Exporter (texte)</button>
    </div>`, { nav: false });
}
function exporterCarnet(format) {
  const liste = Object.entries(etat.carnet).filter(([id]) => PAR_ID[id]);
  let contenu, nom;
  if (format === "json") {
    contenu = JSON.stringify(liste.map(([id, e]) => ({ id, ...e, enonce: PAR_ID[id].question, scenario: PAR_ID[id].scenario, anki: tagAnki(e) })), null, 1);
    nom = "carnet-erreurs-saa.json";
  } else {
    contenu = liste.map(([id, e]) => {
      const q = PAR_ID[id];
      const txt = (ks) => ks.map((k) => q.choix[k]).join(" / ") || "(sans réponse)";
      return `[${e.date}] D${e.d}${e.t ? " · " + e.t : ""} · ${STATUTS[e.statut]} · ${tagAnki(e)}\n${q.scenario} ${q.question}\nMa réponse : ${txt(e.ma || [])}\nBonne réponse : ${txt(q.bonnes)}\nMot-clé manqué : ${e.mot || "-"}\nService confondu : ${e.svc || "-"}\nNote : ${e.note || "-"}\n`;
    }).join("\n");
    nom = "carnet-erreurs-saa.txt";
  }
  telechargerFichier(new File([contenu], nom, { type: format === "json" ? "application/json" : "text/plain" }));
}
document.addEventListener("change", (ev) => {
  const el = ev.target;
  if (el.classList?.contains("carnet-champ")) {
    const e = etat.carnet[el.dataset.id];
    if (!e || !["mot", "svc", "note"].includes(el.dataset.champ)) return;
    e[el.dataset.champ] = el.value.trim().slice(0, 1000);
    e.maj = Date.now();
    sauver();
  } else if (el.id === "carnet-tache") {
    carnetVue.t = el.value;
    rendreCarnet();
  }
});

/* ---------- Résultat : pourcentage coloré, tâches perdues, étape validée ---------- */
function blocPct(bons, total) {
  const p = pct(bons, total) ?? 0;
  return `<p class="pct-plan ${classePct(p)}">${p} %</p>`;
}
function blocTaches(ids, estOk) {
  const n = {};
  for (const id of ids) if (!estOk(id)) { const q = PAR_ID[id]; const k = q?.lesson_id ? `${q.lesson_id}` : q ? `D${q.domaine}` : null; if (k) n[k] = (n[k] || 0) + 1; }
  const l = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return l.length ? `<h2 class="section-titre">Où tu as perdu des points</h2><div class="carte"><span class="tags">${l.map(([k, v]) => `<span class="tag faible">${esc(/^\d/.test(k) ? "Tâche " + k : k)} · ${v}</span>`).join("")}</span></div>` : "";
}
function messageBlanc(p) {
  return p >= SEUILS_PLAN.vert ? "Objectif des 80 % atteint." : "Sous 80 % : les séries 3 des prochains jours ciblent tes sujets faibles.";
}
function validerSeriePlan(s, a) {
  majStatsPlan();
  const o = s.origine;
  if (o?.mode !== "plan" || !o.p?.step) return;
  const p = pct(a.bons, a.total) ?? 0;
  majEtape(o.p.step, { etat: "fait", bons: a.bons, n: a.total, pct: p, duree: Math.round((s.fin - s.debut) / 1000),
    manque: o.manque || 0, note: `${a.bons}/${a.total} · ${p} %` });
}
function noterDerniereSerie(ids, estOk) {
  etat.carnetDernier = ids.filter((id) => !estOk(id));
  sauver();
}

/* ---------- Chrono par question (avertit sans bloquer) ---------- */
let chronoQId = null;
const mmss = (ms) => { const s = Math.floor(Math.abs(ms) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function arreterChronoQ() { if (chronoQId) clearInterval(chronoQId); chronoQId = null; }
function demarrerChronoQ() {
  arreterChronoQ();
  const s = session;
  const lim = (+s?.origine?.p?.chrono || 0) * 1000;
  if (!lim || !$("#chrono-q")) return;
  const tic = () => {
    const el = $("#chrono-q");
    if (!el || session !== s || s.mode !== "pratique") return arreterChronoQ();
    const id = s.ids[s.i];
    if (s.qIdx !== s.i) { s.qIdx = s.i; s.qdeb = Date.now(); }
    if (s.rep[id]) { el.textContent = `⏱ ${mmss(s.tq?.[id] ?? 0)}`; el.classList.remove("urgent"); return; }
    const reste = lim - (Date.now() - s.qdeb);
    el.textContent = reste >= 0 ? `⏱ ${mmss(reste)}` : `⏱ +${mmss(reste)} dépassé`;
    el.classList.toggle("urgent", reste < 30000);
  };
  tic();
  chronoQId = setInterval(tic, 1000);
}

const ACTIONS_PLAN = {
  carnet: () => rendreCarnet({ vue: "tout" }),
  "carnet-retour": () => (carnetVue.vue === "correction" ? (location.href = lienPlanning(carnetVue.jour)) : allerOnglet("etude")),
  "carnet-statut": (d) => { carnetVue.s = d.valeur; rendreCarnet(); },
  "carnet-domaine": (d) => { carnetVue.d = +d.valeur; rendreCarnet(); },
  "carnet-export": (d) => exporterCarnet(d.format),
  "carnet-anki": (d) => { fcFiltre = { d: +d.d, cat: null, p: null, taches: d.t ? [d.t] : null }; allerOnglet("cartes", etudierFc); },
  "carnet-refaire": () => {
    const ids = filtrerCarnet({ ...carnetVue, vue: "tout", s: "actives" }).filter((id) => etat.carnet[id].statut !== "maitrisee");
    if (ids.length) demarrer(melanger(ids), "Refaire mes erreurs", "pratique", null);
  },
  "plan-accueil": () => { fermerFeuille(); allerOnglet("etude"); },
  "plan-lancer": () => { const a = planEnAttente; planEnAttente = null; if (a) demarrerPlan(a.ids, a.titre, a.p, a.manque); },
  "plan-valider-vide": (d) => { majEtape(d.step, { etat: "fait", note: d.note || "rien à faire" }); location.href = lienPlanning(d.jour); },
  "plan-blanc-go": (d) => {
    lancerExamen({ total: +d.n, minutes: +d.min, planStep: d.step || null, jour: d.jour || null, blanc: d.blanc === "1" });
  },
  "plan-anki-fini": () => { validerAnkiPlan(fcFiltre); location.href = lienPlanning(fcFiltre?.plan?.jour); },
  "plan-retour": (d) => { location.href = lienPlanning(d.jour); },
};

// Anki du planning terminé : on rafraîchit aussi les chiffres du tableau de bord.
