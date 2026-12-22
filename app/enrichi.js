"use strict";
/* Correction enrichie : s'affiche quand la question a un champ « enrichi » (données ajoutées par tools/enrichir.py).
   Sans ce champ, la correction reste celle d'avant (explications courtes). Tout le texte est échappé. */
const enr = (q) => (q.enrichi && typeof q.enrichi === "object" ? q.enrichi : null);

// Explication d'une option : détaillée si elle existe, sinon l'ancienne explication courte.
function texteOption(q, k, choisie) {
  const e = enr(q), o = e?.options?.[k];
  if (!o) return esc(q.explications[k]);
  if (q.bonnes.includes(k)) return esc(o.pourquoi_vraie || q.explications[k]);
  const serait = o.serait_bonne_si ? `<span class="serait">Elle serait bonne si : ${esc(o.serait_bonne_si)}</span>` : "";
  return `${esc(o.pourquoi_fausse || q.explications[k])}${serait}`;
}

// Bloc placé après la bonne réponse : pourquoi, piège, mémo, toutes les options, services proches, tag Anki.
function blocEnrichi(q, ordre = null) {
  const e = enr(q);
  if (!e) return "";
  const idx = ordre || q.choix.map((_, k) => k);
  const toutes = idx.map((k, j) => {
    const bon = q.bonnes.includes(k);
    return `<div class="rate-choix ${bon ? "bon" : "mauvais"}"><p><span class="lettre">${bon ? "✓" : LETTRES[j]}</span>${esc(q.choix[k])}</p>
      <p class="explication ${bon ? "bon" : "mauvais"}">${texteOption(q, k, false)}</p></div>`;
  }).join("");
  return `<div class="enrichi">
    <div class="bloc-enr bon"><h4>Pourquoi c'est la bonne réponse</h4><p>${esc(e.pourquoi_bonne)}</p></div>
    <div class="bloc-enr piege"><h4>⚠️ Piège</h4><p>${esc(e.piege)}</p></div>
    <div class="bloc-enr retenir"><h4>🧠 Pour retenir</h4><p>${esc(e.pour_retenir)}</p></div>
    ${Array.isArray(e.mots_cles) && e.mots_cles.length ? `<div class="bloc-enr"><h4>🔑 Mots décisifs</h4><p>${e.mots_cles.map(esc).join(" · ")}</p></div>` : ""}
    ${typeof e.doc === "string" && /^https:\/\/docs\.aws\.amazon\.com\//.test(e.doc) ? `<p class="note" style="text-align:left"><a href="${esc(e.doc)}" target="_blank" rel="noopener">📖 Documentation AWS</a></p>` : ""}
    <details class="rate-detail"><summary><span class="txt">Voir toutes les options</span></summary><div class="rate-corps">${toutes}</div></details>
    ${Array.isArray(e.a_ne_pas_confondre) && e.a_ne_pas_confondre.length ? `<div class="bloc-enr confondre"><h4>À ne pas confondre</h4>
      ${e.a_ne_pas_confondre.map((c) => `<p><strong>${esc(c.service)}</strong> : ${esc(c.diff)}</p>`).join("")}</div>` : ""}
    ${e.tag_anki ? `<p class="note" style="text-align:left;margin-top:10px">Carte Anki liée : <button class="lien" data-action="carnet-anki" data-d="${q.domaine}" data-t="${esc(q.lesson_id || "")}">${esc(e.tag_anki)}</button></p>` : ""}
  </div>`;
}
