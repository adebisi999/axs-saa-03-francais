"use strict";
/* Schémas SVG des leçons : grille de 6 colonnes sur 360 unités, lisible sur téléphone. */
const GRILLE = { col: 60, rang: 100, boite: 62, haut: 20 };

// Coupe un texte en lignes d'au plus n caractères, sans couper les mots.
function couper(texte, n) {
  const lignes = [];
  for (const mot of String(texte || "").split(/\s+/).filter(Boolean)) {
    const l = lignes[lignes.length - 1];
    if (l !== undefined && (l + " " + mot).length <= n) lignes[lignes.length - 1] = l + " " + mot;
    else lignes.push(mot);
  }
  return lignes;
}

function rectBoite(b) {
  return { x: b.c * GRILLE.col + 3, y: GRILLE.haut + b.r * GRILLE.rang, w: b.w * GRILLE.col - 6, h: GRILLE.boite };
}

function dessinerSchema(s) {
  const boites = Object.fromEntries(s.boites.map((b) => [b.id, b]));
  const rangs = Math.max(...s.boites.map((b) => b.r), ...s.cadres.map((c) => c.r + c.h - 1));
  const hauteur = GRILLE.haut + rangs * GRILLE.rang + GRILLE.boite + 14;
  const marque = `fl-${s.id.replace(/\W/g, "-")}`;

  const cadres = s.cadres.map((c) => {
    const x = c.c * GRILLE.col + 1, y = GRILLE.haut + c.r * GRILLE.rang - 17;
    const h = (c.h - 1) * GRILLE.rang + GRILLE.boite + 24;
    return `<rect class="sv-cadre" x="${x}" y="${y}" width="${c.w * GRILLE.col - 2}" height="${h}" rx="10"/>
      <text class="sv-cadre-nom" x="${x + 8}" y="${y + 12}">${esc(c.nom)}</text>`;
  }).join("");

  const traits = [], etiquettes = [];
  for (const f of s.fleches) {
    const a = rectBoite(boites[f.de]), b = rectBoite(boites[f.vers]);
    let x1, y1, x2, y2;
    if (boites[f.de].r === boites[f.vers].r) {
      const droite = b.x > a.x;
      x1 = droite ? a.x + a.w : a.x; x2 = droite ? b.x - 2 : b.x + b.w + 2;
      y1 = y2 = a.y + a.h / 2;
    } else {
      const bas = b.y > a.y;
      x1 = a.x + a.w / 2; x2 = b.x + b.w / 2;
      y1 = bas ? a.y + a.h : a.y; y2 = bas ? b.y - 2 : b.y + b.h + 2;
    }
    traits.push(`<line class="sv-fleche ${f.pointille ? "pointille" : ""}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#${marque})"/>`);
    if (f.nom) {
      const lignes = couper(f.nom, 22);
      const mx = Math.min(308, Math.max(52, (x1 + x2) / 2)), my = (y1 + y2) / 2 - (lignes.length - 1) * 6 + 3;
      etiquettes.push(`<text class="sv-etiquette" x="${mx}" y="${my}">${lignes.map((l, i) => `<tspan x="${mx}" dy="${i ? 12 : 0}">${esc(l)}</tspan>`).join("")}</text>`);
    }
  }

  const dessins = s.boites.map((b) => {
    const r = rectBoite(b), cx = r.x + r.w / 2;
    const titre = couper(b.titre, Math.floor(r.w / 6.6));
    const detail = couper(b.detail, Math.floor(r.w / 5.4));
    const total = titre.length * 13 + detail.length * 11.5;
    let y = r.y + (r.h - total) / 2 + 10;
    const ligne = (cls, l, pas) => { const t = `<text class="${cls}" x="${cx}" y="${y}">${esc(l)}</text>`; y += pas; return t; };
    return `<g class="sv-boite ${esc(b.famille)}"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="9"/>
      ${titre.map((l) => ligne("sv-titre", l, 13)).join("")}${detail.map((l) => ligne("sv-detail", l, 11.5)).join("")}</g>`;
  }).join("");

  return `<figure class="carte schema-svg">
    <figcaption>${esc(s.titre)}</figcaption>
    <p class="a-regarder">👀 <strong>À regarder :</strong> ${esc(s.aRegarder)}</p>
    <svg viewBox="0 0 360 ${hauteur}" role="img" aria-label="${esc(s.titre)}">
      <defs><marker id="${marque}" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="sv-pointe" d="M0 0 8 4 0 8z"/></marker></defs>
      ${cadres}${traits.join("")}${dessins}${etiquettes.join("")}
    </svg>
    <p class="schema-legende">${esc(s.legende)}</p>
  </figure>`;
}
