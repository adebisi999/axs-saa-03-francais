"use strict";
/* Architecte 3D : vue « Identité et gouvernance » (comptes, UO, SCP, rôles, politiques, limites, STS, IAM Identity Center). */
(function () {
  let sc = null, sel = null, pos = {}, resultat = null;
  const $$ = (id) => document.getElementById(id);
  const gdire = (t, c) => { const m = $$("gmsg"); m.className = c || ""; m.textContent = t; };
  window.demarrerGouv = function () {
    const G = window.GOUVERNANCE_DATA || GOUV; if (!G || !G.scenarios || !G.scenarios.length) { $$("gpb").innerHTML = '<div class="carte">Aucun scénario pour le moment.</div>'; return; }
    const f = $$("gfiltre"); f.innerHTML = G.scenarios.map((s, i) => '<option value="' + i + '">' + (ETAT.gouv && ETAT.gouv[s.id] ? "✓ " : "") + esc(s.titre) + "</option>").join("");
    const d = (ETAT.dernier || {}).gv, k = Math.max(0, G.scenarios.findIndex((s) => s.id === d)); f.value = k;
    f.onchange = () => ouvrir(G.scenarios[+f.value]); ouvrir(G.scenarios[k]);
  };
  function ouvrir(s) {
    ETAT.dernier = Object.assign(ETAT.dernier || {}, { gv: s.id }); sauver();
    sc = s; pos = {}; sel = null; resultat = null; gdire("Pose les politiques sur l'arbre, puis lance les requêtes.");
    $$("gpb").innerHTML = '<div class="carte"><b>' + esc(s.titre) + "</b><br>" + esc(s.histoire) + "</div>";
    $$("gpal").innerHTML = ""; s.politiques.forEach((p) => { const b = document.createElement("button"); b.dataset.id = p.id; b.innerHTML = esc(p.nom) + '<span class="cat">' + esc(p.couche) + "</span>"; b.onclick = () => { sel = p.id; majPal(); gdire(p.nom + " (" + p.couche + ") : " + p.texte + "\nTouche maintenant un emplacement."); }; $$("gpal").appendChild(b); });
    arbre(); reqs();
  }
  function majPal() { [...$$("gpal").children].forEach((b) => (b.className = b.dataset.id === sel ? "on" : "")); }
  function arbre() {
    const rendre = (parent, niveau) => sc.noeuds.filter((n) => (n.parent || null) === parent).map((n) => {
      const slots = (n.slots || []).map((sl) => { const l = pos[sl.id] || []; return '<button data-s="' + sl.id + '" class="' + (l.length ? "rempli" : "") + '">' + esc(sl.nom) + " : " + (l.length ? l.map((i) => esc(sc.politiques.find((p) => p.id === i).nom)).join(" + ") : "vide") + "</button>"; }).join("");
      const ic = n.type === "compte" ? "👤" : n.type === "racine" ? "🌳" : "📁";
      return '<div class="noeud ' + (n.type === "compte" ? "compte" : "") + '">' + ic + " <b>" + esc(n.nom) + '</b> <small class="mut">' + esc(n.detail || "") + '</small><div class="empl">' + slots + "</div>" + rendre(n.id, niveau + 1) + "</div>";
    }).join("");
    $$("garbre").innerHTML = rendre(null, 0);
    $$("garbre").querySelectorAll("button[data-s]").forEach((b) => (b.onclick = () => poser(b.dataset.s)));
  }
  function poser(slotId) {
    const slot = sc.noeuds.flatMap((n) => n.slots || []).find((x) => x.id === slotId);
    if (!sel) { if ((pos[slotId] || []).length) { pos[slotId] = []; resultat = null; arbre(); reqs(); gdire("Emplacement vidé."); } else gdire("Choisis d'abord une politique."); return; }
    const p = sc.politiques.find((x) => x.id === sel);
    if (!slot.accepte.includes(sel)) { gdire("❌ " + ((p.pieges && p.pieges[slotId]) || p.nom + " ne se pose pas sur « " + slot.nom + " ». " + (p.texte || "")), "ko"); return; }
    pos[slotId] = pos[slotId] || []; if (!pos[slotId].includes(sel)) pos[slotId].push(sel); resultat = null; arbre(); reqs(); gdire("« " + p.nom + " » posée sur « " + slot.nom + " ».");
  }
  function evalue(r) {
    // d'abord les refus explicites (interdit), puis les autorisations requises, dans l'ordre d'écriture
    const ordre = [...r.verifs].sort((a, b) => (b.interdit ? 1 : 0) - (a.interdit ? 1 : 0));
    for (const v of ordre) {
      const l = pos[v.slot] || [];
      if (v.interdit && l.some((i) => v.interdit.includes(i))) return { res: "refusé", pourquoi: v.echec };
      if (v.ids && !l.some((i) => v.ids.includes(i))) return { res: "refusé", pourquoi: v.echec };
    }
    return { res: "autorisé", pourquoi: r.pourquoiOk || "Toutes les couches l'autorisent et aucun refus explicite ne s'applique." };
  }
  function reqs() {
    $$("greqs").innerHTML = sc.requetes.map((r, i) => { const x = resultat && resultat[i]; return '<div class="req ' + (x ? (x.bon ? "ok" : "ko") : "") + '"><b>' + (i + 1) + ".</b> " + esc(r.texte) + ' <small class="mut">attendu : ' + r.attendu + "</small>" + (x ? "<br>" + (x.bon ? "✅ " : "❌ ") + "<b>" + x.res + "</b> — " + esc(x.bon ? x.pourquoi : (x.res === "autorisé" ? r.siAutorise || x.pourquoi : x.pourquoi)) : "") + "</div>"; }).join("");
  }
  $$("gtest").onclick = () => {
    if (!sc) return; resultat = sc.requetes.map((r) => { const e = evalue(r); return Object.assign(e, { bon: e.res === r.attendu }); });
    const ok = resultat.every((x) => x.bon); reqs();
    sc.requetes.forEach((r, i) => { /* aucune statistique par requête */ });
    if (ok) { ETAT.gouv = ETAT.gouv || {}; const prem = !ETAT.gouv[sc.id]; ETAT.gouv[sc.id] = 1; if (prem) (sc.services || []).forEach((s) => { stat(s).ok++; }); sauver(); gdire("✅ Toutes les requêtes donnent le résultat attendu. " + sc.victoire, "ok"); }
    else { (sc.services || []).forEach((s) => stat(s).ko++); sauver(); gdire("❌ " + resultat.filter((x) => !x.bon).length + " requête(s) ne donnent pas le résultat attendu. Lis l'explication sous chaque requête.", "ko"); }
  };
  $$("greset").onclick = () => sc && ouvrir(sc);
})();
