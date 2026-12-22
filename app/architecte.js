"use strict";
/* Architecte 3D : moteur des problèmes d'architecture (plan 3D, câbles, paquets, pannes) + page « Mes services ». */
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const CLE = "archi3d.v2";
const DOMAINES = { 1: "Sécurité", 2: "Résilience", 3: "Performance", 4: "Coûts" };
let SV = {}, SVLISTE = [], PB = [], GOUV = null, ETAT = { pb: {}, sv: {} };
let cur = null, put = {}, selSvc = null, selSlot = null, bad = null, dead = [], okFlux = false, anim = null;
let yaw = 0.5, pitch = 0.95, zoom = 1, panX = 0, panY = 0, W = 300, H = 300;
const cv = $("c"), g = cv.getContext("2d");

function charger() { try { const e = JSON.parse(localStorage.getItem(CLE)); if (e && e.pb) ETAT = e; } catch (e) {} }
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(ETAT)); } catch (e) {} }
const parentDe = (id) => (SV[id] && SV[id].parent) || id;
const stat = (id) => { id = parentDe(id); return (ETAT.sv[id] = ETAT.sv[id] || { ok: 0, ko: 0 }); };
const nomDe = (id) => (SV[id] ? SV[id].nom : id);
const FOND = { region: "#6b7a99", vpc: "#3b6ea8", az: "#2f8f6b", subnet: "#8a6fd1", externe: "#b58a3a", compte: "#3b8f9f" };

/* ---------- icônes dessinées au canvas (repère -1..1) ---------- */
function icone(ctx, glyphe, x, y, r, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(r, r); ctx.lineWidth = 0.16; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineJoin = ctx.lineCap = "round";
  const P = (f) => { ctx.beginPath(); f(); };
  const ell = (cx, cy, rx, ry) => ctx.ellipse(cx, cy, rx, ry, 0, 0, 7);
  switch (glyphe) {
    case "bucket": P(() => { ctx.moveTo(-.7, -.5); ctx.lineTo(-.55, .8); ctx.lineTo(.55, .8); ctx.lineTo(.7, -.5); ell(0, -.5, .7, .25); }); ctx.stroke(); break;
    case "disk": P(() => { ell(0, 0, .85, .85); }); ctx.stroke(); P(() => ell(0, 0, .2, .2)); ctx.fill(); break;
    case "folder": P(() => { ctx.moveTo(-.85, -.6); ctx.lineTo(-.2, -.6); ctx.lineTo(0, -.35); ctx.lineTo(.85, -.35); ctx.lineTo(.85, .65); ctx.lineTo(-.85, .65); ctx.closePath(); }); ctx.stroke(); break;
    case "server": [-.55, 0, .55].forEach((o) => { P(() => ctx.rect(-.8, o - .22, 1.6, .44)); ctx.stroke(); P(() => ctx.arc(.55, o, .06, 0, 7)); ctx.fill(); }); break;
    case "box": P(() => { ctx.moveTo(0, -.9); ctx.lineTo(.8, -.45); ctx.lineTo(.8, .45); ctx.lineTo(0, .9); ctx.lineTo(-.8, .45); ctx.lineTo(-.8, -.45); ctx.closePath(); ctx.moveTo(-.8, -.45); ctx.lineTo(0, 0); ctx.lineTo(.8, -.45); ctx.moveTo(0, 0); ctx.lineTo(0, .9); }); ctx.stroke(); break;
    case "db": P(() => { ctx.moveTo(-.7, -.6); ctx.lineTo(-.7, .6); ctx.moveTo(.7, -.6); ctx.lineTo(.7, .6); ell(0, -.6, .7, .25); ctx.moveTo(-.7, 0); ctx.ellipse(0, 0, .7, .25, 0, 0, Math.PI); ctx.moveTo(-.7, .6); ctx.ellipse(0, .6, .7, .25, 0, 0, Math.PI); }); ctx.stroke(); break;
    case "lb": P(() => { ctx.moveTo(-.8, 0); ctx.lineTo(-.1, 0); ctx.moveTo(-.1, 0); ctx.lineTo(.7, -.6); ctx.moveTo(-.1, 0); ctx.lineTo(.7, 0); ctx.moveTo(-.1, 0); ctx.lineTo(.7, .6); }); ctx.stroke(); [[.75, -.6], [.75, 0], [.75, .6]].forEach((a) => { P(() => ctx.arc(a[0], a[1], .13, 0, 7)); ctx.fill(); }); break;
    case "cloud": P(() => { ctx.arc(-.35, .1, .4, Math.PI * .5, Math.PI * 1.5); ctx.arc(0, -.2, .45, Math.PI, 0); ctx.arc(.4, .15, .35, -Math.PI / 2, Math.PI / 2); ctx.closePath(); }); ctx.stroke(); break;
    case "net": [[0, -.6], [-.7, .5], [.7, .5]].forEach((a, i, t) => { P(() => ctx.arc(a[0], a[1], .2, 0, 7)); ctx.fill(); const b = t[(i + 1) % 3]; P(() => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }); ctx.stroke(); }); break;
    case "key": P(() => { ctx.arc(-.4, 0, .4, 0, 7); ctx.moveTo(0, 0); ctx.lineTo(.8, 0); ctx.moveTo(.5, 0); ctx.lineTo(.5, .3); ctx.moveTo(.8, 0); ctx.lineTo(.8, .3); }); ctx.stroke(); break;
    case "user": P(() => ctx.arc(0, -.4, .3, 0, 7)); ctx.stroke(); P(() => ctx.arc(0, .85, .65, Math.PI, 0)); ctx.stroke(); break;
    case "bell": P(() => { ctx.moveTo(-.6, .4); ctx.lineTo(.6, .4); ctx.moveTo(-.45, .4); ctx.arc(0, -.05, .45, Math.PI, 0); ctx.lineTo(.45, .4); }); ctx.stroke(); P(() => ctx.arc(0, .65, .12, 0, 7)); ctx.fill(); break;
    case "queue": [-.55, 0, .55].forEach((o) => { P(() => ctx.rect(o - .2, -.35, .4, .7)); ctx.stroke(); }); break;
    case "wall": P(() => { ctx.rect(-.8, -.6, 1.6, 1.2); ctx.moveTo(-.8, 0); ctx.lineTo(.8, 0); ctx.moveTo(-.3, -.6); ctx.lineTo(-.3, 0); ctx.moveTo(.3, 0); ctx.lineTo(.3, .6); }); ctx.stroke(); break;
    case "shield": P(() => { ctx.moveTo(0, -.9); ctx.lineTo(.7, -.6); ctx.lineTo(.7, .1); ctx.quadraticCurveTo(.6, .6, 0, .9); ctx.quadraticCurveTo(-.6, .6, -.7, .1); ctx.lineTo(-.7, -.6); ctx.closePath(); }); ctx.stroke(); break;
    case "bolt": P(() => { ctx.moveTo(.2, -.9); ctx.lineTo(-.55, .15); ctx.lineTo(-.05, .15); ctx.lineTo(-.2, .9); ctx.lineTo(.55, -.2); ctx.lineTo(.05, -.2); ctx.closePath(); }); ctx.fill(); break;
    case "stream": [-.5, 0, .5].forEach((o) => { P(() => { ctx.moveTo(-.8, o); ctx.bezierCurveTo(-.4, o - .35, .1, o + .35, .8, o); }); ctx.stroke(); }); break;
    case "chart": P(() => { ctx.moveTo(-.8, -.8); ctx.lineTo(-.8, .8); ctx.lineTo(.8, .8); }); ctx.stroke(); P(() => { ctx.moveTo(-.5, .4); ctx.lineTo(-.1, -.1); ctx.lineTo(.2, .2); ctx.lineTo(.7, -.5); }); ctx.stroke(); break;
    case "doc": P(() => { ctx.rect(-.55, -.8, 1.1, 1.6); ctx.moveTo(-.3, -.35); ctx.lineTo(.3, -.35); ctx.moveTo(-.3, 0); ctx.lineTo(.3, 0); ctx.moveTo(-.3, .35); ctx.lineTo(.1, .35); }); ctx.stroke(); break;
    case "tree": P(() => { ctx.moveTo(0, -.7); ctx.lineTo(0, -.2); ctx.moveTo(-.6, .2); ctx.lineTo(-.6, -.2); ctx.lineTo(.6, -.2); ctx.lineTo(.6, .2); }); ctx.stroke(); [[0, -.8], [-.6, .4], [.6, .4]].forEach((a) => { P(() => ctx.arc(a[0], a[1], .2, 0, 7)); ctx.fill(); }); break;
    case "gear": P(() => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(Math.cos(a) * .55, Math.sin(a) * .55); ctx.lineTo(Math.cos(a) * .85, Math.sin(a) * .85); } ctx.moveTo(.55, 0); ctx.arc(0, 0, .55, 0, 7); }); ctx.stroke(); break;
    case "route": P(() => { ctx.moveTo(-.8, .3); ctx.lineTo(0, .3); ctx.lineTo(0, -.5); ctx.lineTo(.7, -.5); ctx.moveTo(.45, -.75); ctx.lineTo(.75, -.5); ctx.lineTo(.45, -.25); }); ctx.stroke(); break;
    case "lock": P(() => { ctx.rect(-.6, -.1, 1.2, .9); ctx.moveTo(-.35, -.1); ctx.arc(0, -.1, .35, Math.PI, 0); }); ctx.stroke(); break;
    case "brain": P(() => { ctx.arc(-.3, -.1, .45, 0, 7); ctx.moveTo(.75, .1); ctx.arc(.3, .1, .45, 0, 7); }); ctx.stroke(); break;
    case "tool": P(() => { ctx.moveTo(-.7, .7); ctx.lineTo(.3, -.3); ctx.moveTo(.1, -.7); ctx.arc(.35, -.55, .3, Math.PI * 1.2, Math.PI * .6, true); }); ctx.stroke(); break;
    case "move": P(() => { ctx.moveTo(-.8, -.3); ctx.lineTo(.6, -.3); ctx.moveTo(.3, -.6); ctx.lineTo(.65, -.3); ctx.lineTo(.3, 0); ctx.moveTo(.8, .4); ctx.lineTo(-.6, .4); ctx.moveTo(-.3, .1); ctx.lineTo(-.65, .4); ctx.lineTo(-.3, .7); }); ctx.stroke(); break;
    case "coin": P(() => { ctx.arc(0, 0, .8, 0, 7); }); ctx.stroke(); ctx.font = "bold 1.1px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("$", 0, .05); break;
    default: P(() => ctx.rect(-.6, -.6, 1.2, 1.2)); ctx.stroke();
  }
  ctx.restore();
}

/* ---------- projection ---------- */
let CX = 0, CZ = 0, BASE = 30;
function cadrer() {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  cur.zones.forEach((z) => { a = Math.min(a, z.x - z.w / 2); b = Math.max(b, z.x + z.w / 2); c = Math.min(c, z.z - z.d / 2); d = Math.max(d, z.z + z.d / 2); });
  cur.noeuds.forEach((n) => { a = Math.min(a, n.x - 1); b = Math.max(b, n.x + 1); c = Math.min(c, n.z - 1); d = Math.max(d, n.z + 1); });
  CX = (a + b) / 2; CZ = (c + d) / 2; const R = Math.hypot(b - a, d - c) / 2 + 0.3;
  BASE = Math.min(W, H * 1.25) / (2 * R) * 1.02;
}
function P(x, y, z) {
  const c = Math.cos(yaw), s = Math.sin(yaw), dx = x - CX, dz = z - CZ, X = dx * c - dz * s, D = dx * s + dz * c, k = BASE * zoom;
  return [W / 2 + panX + X * k, H / 2 + panY + (D * Math.sin(pitch) - y * Math.cos(pitch)) * k, D, k];
}
function poly(p, f, s, dash) {
  g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
  if (f) { g.fillStyle = f; g.fill(); } if (s) { g.setLineDash(dash || []); g.strokeStyle = s; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
}
const noeud = (id) => cur.noeuds.find((n) => n.id === id);
const parentsDe = (zid) => { const o = []; let z = cur.zones.find((q) => q.id === zid); while (z) { o.push(z.id); z = cur.zones.find((q) => q.id === z.parent); } return o; };
const zoneMorte = (zid) => !!(dead.zone && parentsDe(zid).includes(dead.zone));
const estSlot = (n) => !n.service;
const posé = (n) => (estSlot(n) ? put[n.id] : n.service);

function dessiner() {
  if (!cur) return;
  g.clearRect(0, 0, W, H);
  const rang = { region: 0, externe: 0, compte: 0, vpc: 1, az: 2, subnet: 3 };
  [...cur.zones].sort((a, b) => (rang[a.type] ?? 1) - (rang[b.type] ?? 1)).forEach((z) => {
    const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((a) => P(z.x + a[0] * z.w / 2, 0, z.z + a[1] * z.d / 2));
    const mort = zoneMorte(z.id), col = FOND[z.type] || "#6b7a99";
    poly(p, mort ? "#7a1f1f55" : col + "30", mort ? "#ef5b5b" : col, z.type === "subnet" ? [4, 3] : null);
    g.fillStyle = mort ? "#ff9b9b" : "#c6d3e8"; g.font = Math.max(10, Math.min(13, p[0][3] * 0.28)) + "px system-ui"; g.textAlign = "left"; g.textBaseline = "top";
    const q = p.reduce((m, u) => (u[0] + u[1] < m[0] + m[1] ? u : m), p[0]);
    g.fillText(z.nom + (mort ? " ✕" : ""), q[0] + 4, q[1] + 3);
  });
  const vu = {};
  cur.liens.forEach(([a, b]) => {
    const A = noeud(a), B = noeud(b), s = P(A.x, .25, A.z), e = P(B.x, .25, B.z), mort = dead.nodes && (dead.nodes.includes(a) || dead.nodes.includes(b));
    const vide = (estSlot(A) && !put[a]) || (estSlot(B) && !put[b]);
    g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(e[0], e[1]);
    g.strokeStyle = mort ? "#553" : okFlux ? "#3ee58f" : "#6f85a8"; g.lineWidth = Math.max(2, s[3] * 0.09); g.setLineDash(vide ? [5, 5] : []); g.stroke(); g.setLineDash([]);
  });
  const ordre = [...cur.noeuds].sort((a, b) => P(a.x, 0, a.z)[2] - P(b.x, 0, b.z)[2]);
  ordre.forEach(boite); ordre.forEach(etiquette);
  if (anim) anim.dots.forEach((d) => {
    const p = P(d.x, .75, d.z), r = Math.max(5, p[3] * 0.13);
    g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fillStyle = d.c; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
    if (d.x_) { g.strokeStyle = "#fff"; g.beginPath(); g.moveTo(p[0] - 3, p[1] - 3); g.lineTo(p[0] + 3, p[1] + 3); g.moveTo(p[0] + 3, p[1] - 3); g.lineTo(p[0] - 3, p[1] + 3); g.stroke(); }
  });
}
function boite(n) {
  const v = posé(n), mort = dead.nodes && dead.nodes.includes(n.id);
  const col = mort ? "#555" : bad === n.id ? "#ef5b5b" : !estSlot(n) ? "#5b708f" : v ? "#e08a00" : selSlot === n.id ? "#ff9900" : "#26344d";
  const w = .62, d = .45, h = v ? .5 : .15;
  const c = [[-w, -d], [w, -d], [w, d], [-w, d]], top = c.map((a) => P(n.x + a[0], h, n.z + a[1])), bot = c.map((a) => P(n.x + a[0], 0, n.z + a[1]));
  [0, 1, 2, 3].map((i) => [i, (i + 1) % 4]).sort((a, b) => (top[b[0]][2] + top[b[1]][2]) - (top[a[0]][2] + top[a[1]][2])).forEach(([i, j]) => { poly([top[i], top[j], bot[j], bot[i]], col); poly([top[i], top[j], bot[j], bot[i]], "rgba(0,0,0,.3)"); });
  poly(top, col, v ? "#fff6" : "#ff9900", v ? null : [4, 3]);
}
function etiquette(n) {
  const v = posé(n), p = P(n.x, .5, n.z), k = p[3], r = Math.max(9, Math.min(22, k * 0.42));
  if (v) {
    const gl = SV[v] ? SV[v].glyphe : "box";
    icone(g, gl, p[0], p[1] - r * 0.9, r, bad === n.id ? "#ffb3b3" : "#fff");
  } else { g.font = "bold " + Math.round(r * 1.3) + "px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ff9900"; g.fillText("?", p[0], p[1] - r * 0.7); }
  const t = v ? nomDe(v).replace(/^(Amazon|AWS) /, "") : (n.nom || "emplacement"), fs = Math.max(9, Math.min(12, k * 0.26));
  g.font = "600 " + fs + "px system-ui"; g.textAlign = "center"; g.textBaseline = "top";
  const y = p[1] + 3; g.lineWidth = 3; g.strokeStyle = "#0b111c"; g.strokeText(t, p[0], y); g.fillStyle = v ? "#fff" : "#9fb2cf"; g.fillText(t, p[0], y);
}

/* ---------- animation des paquets ---------- */
function envoyer(chemins, fin, blocage) {
  const t0 = performance.now(); anim = { dots: [] }; const id = anim;
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches, VIT = reduit ? 60 : 650;
  (function pas(now) {
    if (anim !== id) return; const k = Math.max(0, now - t0) / VIT; let vivant = false;
    anim.dots = chemins.map((c, ci) => {
      const stop = blocage && blocage[ci] != null ? blocage[ci] : c.length - 1, i = Math.min(Math.floor(k), c.length - 2), f = Math.min(k - i, 1);
      if (k < stop) vivant = true;
      if (k >= stop) { const n = noeud(c[stop]); return { x: n.x, z: n.z, c: blocage && blocage[ci] != null ? "#ef5b5b" : "#3ee58f", x_: blocage && blocage[ci] != null }; }
      const a = noeud(c[i]), b = noeud(c[i + 1]); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, c: "#3ee58f" };
    });
    dessiner(); if (vivant) requestAnimationFrame(pas); else fin();
  })(t0);
}

/* ---------- chargement et affichage d'un problème ---------- */
const dire = (t, c) => { const m = $("msg"); m.className = c || ""; m.textContent = t; };
function scoreTotal() { return Object.values(ETAT.pb).reduce((s, p) => s + (p.pts || 0), 0); }
function majScore() { const n = Object.values(ETAT.pb).filter((p) => p.ok).length; $("score").textContent = n + "/" + PB.length + " résolus · " + scoreTotal() + " pts"; }
function listeNiveaux() {
  const f = $("filtre").value, el = $("niveaux"); el.innerHTML = "";
  PB.forEach((p, i) => {
    if (f !== "tous" && String(p.domaine) !== f) return;
    const b = document.createElement("button"); b.textContent = (ETAT.pb[p.id]?.ok ? "✓ " : "") + (i + 1); b.title = p.titre; b.className = (cur === p ? "on " : "") + (ETAT.pb[p.id]?.ok ? "ok" : "");
    b.onclick = () => charge(p); el.appendChild(b);
  });
}
function charge(p) {
  ETAT.dernier = Object.assign(ETAT.dernier || {}, { pb: p.id }); sauver();
  cur = p; put = {}; selSvc = selSlot = bad = null; dead = []; okFlux = false; anim = null; yaw = 0.5; pitch = 0.95; zoom = 1; panX = panY = 0;
  $("vue").textContent = "Vue 2D"; $("panne").hidden = true; $("suiv").hidden = true;
  const i = PB.indexOf(p) + 1;
  $("pb").innerHTML = "<b>Problème " + i + " · " + DOMAINES[p.domaine] + " : " + esc(p.titre) + "</b><br>" + esc(p.histoire) + "<ul>" + p.contraintes.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul>";
  $("pal").innerHTML = "";
  p.palette.forEach((id) => { const b = document.createElement("button"); b.dataset.id = id; b.innerHTML = esc(nomDe(id)) + '<span class="cat">' + esc(SV[id]?.categorie || "") + "</span>"; b.onclick = () => choisirService(id); $("pal").appendChild(b); });
  listeEmpl(); listeNiveaux(); dire("Construis l'architecture, puis touche « Tester »."); taille(); cadrer(); dessiner();
}
function listeEmpl() {
  const el = $("empl"); el.innerHTML = "";
  cur.noeuds.filter(estSlot).forEach((n) => { const b = document.createElement("button"); b.dataset.id = n.id; b.className = (put[n.id] ? "rempli " : "") + (selSlot === n.id ? "on" : ""); b.textContent = (n.nom || "Emplacement") + " : " + (put[n.id] ? nomDe(put[n.id]) : "?"); b.onclick = () => choisirSlot(n.id); el.appendChild(b); });
  [...$("pal").children].forEach((b) => (b.className = b.dataset.id === selSvc ? "on" : ""));
}
function choisirService(id) { selSvc = id; if (selSlot) placer(); else { listeEmpl(); dire("« " + nomDe(id) + " » choisi. Touche maintenant un emplacement."); } }
function choisirSlot(id) { selSlot = id; if (selSvc) placer(); else { listeEmpl(); dessiner(); dire("Emplacement choisi. Touche maintenant un service."); } }
function placer() {
  put[selSlot] = selSvc; const s = nomDe(selSvc); selSvc = selSlot = null; bad = null; dead = []; okFlux = false; anim = null; $("panne").hidden = true;
  listeEmpl(); dessiner(); dire("« " + s + " » placé.");
}
function tester() {
  if (!cur || $("test").disabled) return;
  let premier = null, manque = 0, faux = 0; const blocage = [];
  const chemins = cur.flux.map((f, ci) => {
    const c = f.chemin; blocage[ci] = null;
    for (let i = 0; i < c.length; i++) { const n = noeud(c[i]); if (estSlot(n) && !(put[n.id] && n.accepte.includes(put[n.id]))) { blocage[ci] = i; premier = premier || { n, i }; break; } }
    return c;
  });
  cur.noeuds.filter(estSlot).forEach((n) => { const v = put[n.id]; if (!v) manque++; else if (!n.accepte.includes(v)) faux++; });
  // statistiques de maîtrise : un seul comptage par service et par test
  cur.noeuds.filter(estSlot).forEach((n) => { const v = put[n.id]; if (!v) return; if (n.accepte.includes(v)) stat(v).ok++; else stat(v).ko++; });
  const ep = (ETAT.pb[cur.id] = ETAT.pb[cur.id] || { essais: 0, erreurs: 0, ok: false, pts: 0 }); ep.essais++;
  bad = null; dead = []; okFlux = false; $("panne").hidden = true; dire("Les requêtes partent…"); $("test").disabled = true;
  const flux0 = cur.flux.map((f) => f.chemin);
  envoyer(flux0, () => {
    $("test").disabled = false;
    if (premier) {
      bad = premier.n.id; ep.erreurs++; sauver(); dessiner(); listeEmpl();
      const v = put[bad]; let t;
      if (!v) t = "❌ Il manque un service sur l'emplacement « " + (premier.n.nom || "?") + " ». Les paquets s'arrêtent là.";
      else t = "❌ Ça bloque sur « " + nomDe(v) + " » (" + (premier.n.nom || "emplacement") + ").\n" + ((cur.pieges && cur.pieges[v]) || nomDe(v) + " ne répond pas au besoin de cet emplacement : relis les contraintes.");
      if (manque + faux > 1) t += "\n(" + (manque + faux) + " emplacements restent à corriger ou à compléter.)";
      dire(t, "ko");
    } else {
      okFlux = true; const prem = !ep.ok; ep.ok = true; ep.pts = Math.max(ep.pts || 0, Math.max(30, 100 - 20 * ep.erreurs));
      cur.noeuds.filter((n) => !estSlot(n)).forEach((n) => { if (prem && SV[n.service]) stat(n.service).vu = 1; });
      sauver(); dessiner(); listeEmpl(); listeNiveaux(); majScore();
      dire("✅ Résolu ! " + cur.victoire + "\n+" + ep.pts + " pts (erreurs : " + ep.erreurs + ")" + (cur.doc ? "\nDoc : " + cur.doc : ""), "ok");
      $("panne").hidden = !cur.panne; const i = PB.indexOf(cur); $("suiv").hidden = i >= PB.length - 1;
    }
  }, blocage);
}
function panne() {
  const pn = cur.panne; if (!pn) return;
  dead = { zone: pn.zone, nodes: cur.noeuds.filter((n) => zoneMorte2(n, pn.zone)).map((n) => n.id) }; okFlux = false; bad = null; anim = null;
  dire("⚡ " + pn.texte, "ok"); dessiner();
  const ep = ETAT.pb[cur.id]; if (ep && !ep.panne) { ep.panne = 1; ep.pts = (ep.pts || 0) + 20; sauver(); majScore(); }
  if (pn.flux && pn.flux.length) envoyer(pn.flux, () => { okFlux = false; dessiner(); });
}
function zoneMorte2(n, zid) { return parentsDe(n.zone).includes(zid); }

/* ---------- interactions du plan ---------- */
function taille() { const r = devicePixelRatio || 1; W = cv.clientWidth || 300; H = Math.round(Math.min(W * 1.0, 520)); cv.style.height = H + "px"; cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); if (cur) cadrer(); dessiner(); }
const ptrs = new Map(); let geste = null;
cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); geste = { x: e.offsetX, y: e.offsetY, yaw, pitch, bouge: false, d0: null, z0: zoom }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; geste.d0 = Math.hypot(a.x - b.x, a.y - b.y); geste.bouge = true; } };
cv.onpointermove = (e) => {
  if (!ptrs.has(e.pointerId) || !geste) return; ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (ptrs.size === 2 && geste.d0) { const [a, b] = [...ptrs.values()]; zoom = Math.max(.5, Math.min(4, geste.z0 * Math.hypot(a.x - b.x, a.y - b.y) / geste.d0)); dessiner(); return; }
  const dx = e.offsetX - geste.x, dy = e.offsetY - geste.y;
  if (Math.hypot(dx, dy) > 8) geste.bouge = true;
  if (geste.bouge && ptrs.size === 1) { yaw = geste.yaw + dx / 120; pitch = Math.max(.3, Math.min(Math.PI / 2, geste.pitch + dy / 200)); dessiner(); }
};
cv.onpointercancel = (e) => { ptrs.delete(e.pointerId); geste = null; };
cv.onpointerup = (e) => {
  const gg = geste; ptrs.delete(e.pointerId); if (!gg) return; if (ptrs.size) { geste = null; return; } geste = null; if (gg.bouge || !cur) return;
  let best = null, bd = 48; cur.noeuds.forEach((n) => { if (!estSlot(n)) return; const p = P(n.x, .4, n.z), d = Math.hypot(p[0] - e.offsetX, p[1] - e.offsetY); if (d < bd) { bd = d; best = n; } });
  if (best) choisirSlot(best.id);
};
cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom = Math.max(.5, Math.min(4, zoom * (e.deltaY < 0 ? 1.12 : 0.89))); dessiner(); }, { passive: false });
$("zp").onclick = () => { zoom = Math.min(4, zoom * 1.25); dessiner(); };
$("zm").onclick = () => { zoom = Math.max(.5, zoom / 1.25); dessiner(); };
$("rv").onclick = () => { yaw = .5; pitch = .95; zoom = 1; panX = panY = 0; dessiner(); };
$("vue").onclick = () => { const plat = pitch > 1.4; pitch = plat ? .95 : Math.PI / 2; yaw = plat ? .5 : 0; $("vue").textContent = plat ? "Vue 2D" : "Vue 3D"; dessiner(); };
$("test").onclick = tester; $("panne").onclick = panne; $("reset").onclick = () => charge(cur);
$("suiv").onclick = () => charge(PB[PB.indexOf(cur) + 1]);
addEventListener("resize", taille);

/* ---------- onglets ---------- */
function onglet(n) {
  ETAT.dernier = Object.assign(ETAT.dernier || {}, { onglet: n }); sauver(); ["pb", "id", "sv"].forEach((k) => { $("v-" + k).hidden = k !== n; $("t-" + k).className = k === n ? "on" : ""; }); if (n === "sv") pageServices(); if (n === "pb") taille(); }
$("t-pb").onclick = () => onglet("pb"); $("t-id").onclick = () => onglet("id"); $("t-sv").onclick = () => onglet("sv");

/* ---------- « Mes services » ---------- */
function couverture() {
  const rôle = {}; const m = (id, k) => { id = parentDe(id); (rôle[id] = rôle[id] || { bon: 0, piege: 0, fixe: 0, pb: new Set() })[k]++; return rôle[id]; };
  PB.forEach((p) => {
    p.noeuds.forEach((n) => { if (n.service) m(n.service, "fixe"); (n.accepte || []).forEach((s) => m(s, "bon").pb.add(p.id)); });
    Object.keys(p.pieges || {}).forEach((s) => m(s, "piege").pb.add(p.id));
  });
  if (GOUV) (GOUV.scenarios || []).forEach((sc) => (sc.services || []).forEach((s) => m(s, "bon")));
  return rôle;
}
function pageServices() {
  const rôle = couverture(); let maitrise = 0, revoir = 0, nonvu = 0, nonprop = 0; const par = {};
  SVLISTE.forEach((s) => {
    const r = rôle[s.id], st = ETAT.sv[s.id] || { ok: 0, ko: 0 };
    let etat, cl;
    if (!r || (r.bon + r.piege + r.fixe) === 0) { etat = "Pas encore dans un problème"; cl = "p-nc"; nonprop++; }
    else if (st.ok >= 2 && st.ok > st.ko) { etat = "Maîtrisé"; cl = "p-ok"; maitrise++; }
    else if (st.ko > 0 && st.ko >= st.ok) { etat = "À revoir"; cl = "p-ko"; revoir++; }
    else if (st.ok > 0) { etat = "En progrès"; cl = "p-nv"; nonvu++; }
    else { etat = "Pas encore joué"; cl = "p-nv"; nonvu++; }
    (par[s.categorie] = par[s.categorie] || []).push({ s, etat, cl, st, r });
  });
  let h = '<div class="carte"><b>' + maitrise + "</b> maîtrisés · <b>" + revoir + "</b> à revoir · <b>" + nonvu + "</b> à jouer · <b>" + nonprop + "</b> pas encore couverts par un problème sur <b>" + SVLISTE.length + "</b> services du guide d'examen.<br><small>Maîtrisé = placé correctement au moins 2 fois, plus souvent bon que faux. À revoir = confondu avec un autre service.</small></div>";
  const aRevoir = SVLISTE.filter((s) => (ETAT.sv[s.id] || {}).ko > 0 && ETAT.sv[s.id].ko >= ETAT.sv[s.id].ok);
  if (aRevoir.length) h += '<div class="carte"><b>À revoir en priorité :</b> ' + aRevoir.map((s) => esc(s.nom)).join(", ") + "</div>";
  Object.keys(par).forEach((cat) => {
    const l = par[cat], ok = l.filter((x) => x.etat === "Maîtrisé").length;
    h += "<details><summary><b>" + esc(cat) + "</b> <span class='mut'>(" + ok + "/" + l.length + ")</span></summary>";
    l.forEach((x) => { const r = x.r; h += '<div class="svc"><span>' + esc(x.s.nom) + (x.s.retire ? " <small>(" + esc(x.s.retire) + ")</small>" : "") + '<br><small>' + (r ? "bonne réponse ×" + r.bon + " · piège ×" + r.piege + " · fixe ×" + r.fixe : "—") + " · juste " + x.st.ok + " / faux " + x.st.ko + '</small></span><span class="pastille ' + x.cl + '">' + x.etat + "</span></div>"; });
    h += "</details>";
  });
  $("sv").innerHTML = h;
}

/* ---------- démarrage ---------- */
async function demarrer() {
  charger();
  const j = (u) => fetch(u).then((r) => r.json());
  const [cat, idx] = await Promise.all([j("data/architecte/services.json"), j("data/architecte/index.json")]);
  SVLISTE = cat.services; cat.services.forEach((s) => (SV[s.id] = s)); cat.externes.forEach((s) => (SV[s.id] = Object.assign({ categorie: "Externe" }, s)));
  const lots = await Promise.all(idx.problemes.map((f) => j("data/architecte/" + f))); PB = [].concat(...lots);
  PB.forEach((p) => Object.entries(p.variantes || {}).forEach(([id, v]) => { const par = SV[v.parent]; SV[id] = { id, nom: v.nom, parent: v.parent, glyphe: v.glyphe || (par && par.glyphe) || "box", categorie: par ? par.categorie : "Externe" }; }));
  if (idx.gouvernance) { try { GOUV = await j("data/architecte/" + idx.gouvernance); } catch (e) {} }
  const f = $("filtre"); f.innerHTML = '<option value="tous">Tous les domaines</option>' + [1, 2, 3, 4].map((d) => '<option value="' + d + '">Domaine ' + d + " · " + DOMAINES[d] + "</option>").join("");
  f.onchange = listeNiveaux; majScore();
  // reprendre au premier problème non résolu
  const d = ETAT.dernier || {};
  charge(PB.find((p) => p.id === d.pb) || PB.find((p) => !ETAT.pb[p.id]?.ok) || PB[0]);
  if (window.demarrerGouv) window.demarrerGouv();
  if (d.onglet && d.onglet !== "pb") onglet(d.onglet);
}
demarrer();
