"""Valide les problèmes d'Architecte 3D et vérifie que tous les services du guide d'examen sont couverts.
Usage : python tools/verifier_architecte.py [--ecrire]   (--ecrire régénère couverture.md)
Code de sortie : 0 si tout est valide ET couvert, 1 sinon."""
import json, sys
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
R = Path(__file__).resolve().parent.parent
D = R / "app/data/architecte"
cat = json.load(open(D / "services.json", encoding="utf-8"))
SV = {s["id"]: s for s in cat["services"]}
EXT = {e["id"] for e in cat["externes"]}
idx = json.load(open(D / "index.json", encoding="utf-8"))
erreurs, infos = [], []
def err(pid, m): erreurs.append(f"[{pid}] {m}")

role = {s: {"bon": set(), "piege": set(), "fixe": set()} for s in SV}
GLYPHES = set("bucket disk folder server box db lb cloud net key user bell queue wall shield bolt stream chart doc tree gear route lock brain tool move coin".split())
ids_vus = set(); problemes = []
for f in idx["problemes"]:
    for p in json.load(open(D / f, encoding="utf-8")):
        problemes.append((f, p))
for f, p in problemes:
    pid = p.get("id", "?")
    if pid in ids_vus: err(pid, "identifiant en double")
    ids_vus.add(pid)
    for k in ("id","domaine","tache","titre","histoire","contraintes","zones","noeuds","liens","flux","palette","pieges","victoire","doc"):
        if k not in p: err(pid, f"champ manquant : {k}")
    if any(k not in p for k in ("zones","noeuds","liens","flux","palette","pieges")): continue
    if p["domaine"] not in (1,2,3,4): err(pid, "domaine invalide")
    if not str(p["doc"]).startswith("https://docs.aws.amazon.com/"): err(pid, "doc doit être un lien docs.aws.amazon.com")
    if not (2 <= len(p["contraintes"]) <= 5): err(pid, "2 à 5 contraintes attendues")
    var = {}
    for vid, v in p.get("variantes", {}).items():
        if vid in SV or vid in EXT: err(pid, f"variante {vid} masque un service du catalogue")
        if v.get("parent") not in SV: err(pid, f"variante {vid} : parent inconnu {v.get('parent')}")
        if "nom" not in v: err(pid, f"variante {vid} sans nom")
        if v.get("glyphe") and v["glyphe"] not in GLYPHES: err(pid, f"variante {vid} : glyphe inconnu")
        var[vid] = v.get("parent")
    def parent(s):
        if s in var: return var[s]
        if s in SV: return s
        if s in EXT: return None
        err(pid, f"service inconnu : {s}"); return None
    zones = {z["id"]: z for z in p["zones"]}
    for z in p["zones"]:
        if z.get("type") not in ("region","vpc","az","subnet","externe","compte"): err(pid, f"zone {z['id']} : type invalide")
        if z.get("parent") and z["parent"] not in zones: err(pid, f"zone {z['id']} : parent inconnu")
        if not all(k in z for k in ("nom","x","z","w","d")): err(pid, f"zone {z['id']} incomplète")
    noeuds = {n["id"]: n for n in p["noeuds"]}
    if len(noeuds) != len(p["noeuds"]): err(pid, "identifiants de nœuds en double")
    slots = [n for n in p["noeuds"] if "service" not in n]
    if not (2 <= len(slots) <= 7): err(pid, f"{len(slots)} emplacements (2 à 7 attendus)")
    for n in p["noeuds"]:
        if n.get("zone") not in zones: err(pid, f"nœud {n['id']} : zone inconnue")
        if "service" in n:
            parent(n["service"]); pr = parent(n["service"])
            if pr: role[pr]["fixe"].add(pid)
        else:
            if not n.get("accepte"): err(pid, f"emplacement {n['id']} sans 'accepte'")
            for s in n.get("accepte", []):
                if s not in p["palette"]: err(pid, f"{n['id']} : réponse {s} absente de la palette")
                pr = parent(s)
                if pr: role[pr]["bon"].add(pid)
    for n in p["noeuds"]:
        z = zones.get(n.get("zone"))
        if z and not (z["x"] - z["w"]/2 <= n["x"] <= z["x"] + z["w"]/2 and z["z"] - z["d"]/2 <= n["z"] <= z["z"] + z["d"]/2): err(pid, f"nœud {n['id']} hors de sa zone {z['id']}")
    for i, a in enumerate(p["noeuds"]):
        for b in p["noeuds"][i+1:]:
            if ((a["x"]-b["x"])**2 + (a["z"]-b["z"])**2) ** .5 < 1.5: err(pid, f"nœuds {a['id']} et {b['id']} trop proches (< 1,5)")
    liens = {frozenset(l) for l in p["liens"]}
    for l in p["liens"]:
        if len(l) != 2 or any(x not in noeuds for x in l): err(pid, f"lien invalide {l}")
    for fl in p["flux"]:
        c = fl["chemin"]
        for a, b in zip(c, c[1:]):
            if frozenset((a, b)) not in liens: err(pid, f"flux « {fl['nom']} » : pas de câble entre {a} et {b}")
    if any(x not in noeuds for fl in p["flux"] for x in fl["chemin"]): err(pid, "flux : nœud inconnu")
    flux_nodes = {x for fl in p["flux"] for x in fl["chemin"]}
    for n in slots:
        if n["id"] not in flux_nodes: err(pid, f"emplacement {n['id']} traversé par aucun flux (il ne serait jamais testé)")
    rep = {s for n in slots for s in n["accepte"]}
    for s in p["palette"]:
        parent(s)
        if s not in rep and s not in p["pieges"]: err(pid, f"palette : {s} n'est ni une réponse ni un piège expliqué")
    for s, t in p["pieges"].items():
        if s not in p["palette"]: err(pid, f"piège {s} absent de la palette")
        if s in rep: err(pid, f"piège {s} est aussi une bonne réponse")
        if len(t) < 25: err(pid, f"explication du piège {s} trop courte")
        pr = parent(s)
        if pr: role[pr]["piege"].add(pid)
    if len(p["pieges"]) < 2: err(pid, "au moins 2 pièges attendus")
    if len(p["palette"]) > 10: err(pid, "palette trop longue (10 max)")
    if len(p["palette"]) < len(slots) + 1: err(pid, "palette trop courte")
    if p.get("panne"):
        pn = p["panne"]
        if pn.get("zone") not in zones: err(pid, "panne : zone inconnue")
        else:
            def anc(z):
                o = []
                while z: o.append(z); z = zones[z].get("parent")
                return o
            morts = {n["id"] for n in p["noeuds"] if pn["zone"] in anc(n["zone"])}
            for c in pn.get("flux", []):
                for a, b in zip(c, c[1:]):
                    if frozenset((a, b)) not in liens: err(pid, f"panne : pas de câble {a}-{b}")
                if any(x in morts for x in c): err(pid, "panne : un flux survivant traverse un nœud en panne")
        if len(pn.get("texte", "")) < 30: err(pid, "panne : texte trop court")
# gouvernance
GV = {}
if idx.get("gouvernance"):
    GV = json.load(open(D / idx["gouvernance"], encoding="utf-8"))
    for sc in GV.get("scenarios", []):
        sid = sc.get("id", "?")
        pol = {x["id"]: x for x in sc["politiques"]}
        slots = {s["id"]: s for n in sc["noeuds"] for s in n.get("slots", [])}
        for s in sc.get("services", []):
            if s in SV: role[s]["bon"].add("gouv:" + sid)
            else: err(sid, f"service inconnu {s}")
        for sl in slots.values():
            for a in sl["accepte"]:
                if a not in pol: err(sid, f"slot {sl['id']} : politique inconnue {a}")
        sol = sc.get("solution", {})
        for k, v in sol.items():
            if k not in slots: err(sid, f"solution : slot inconnu {k}")
            for a in v:
                if a not in slots.get(k, {"accepte": []})["accepte"]: err(sid, f"solution : {a} non accepté sur {k}")
        for r in sc["requetes"]:
            res = "autorisé"
            for v in sorted(r["verifs"], key=lambda v: 0 if v.get("interdit") else 1):
                l = sol.get(v["slot"], [])
                if v.get("interdit") and any(i in v["interdit"] for i in l): res = "refusé"; break
                if v.get("ids") and not any(i in v["ids"] for i in l): res = "refusé"; break
            if res != r["attendu"]: err(sid, f"la solution donne « {res} » pour : {r['texte'][:50]}")
        if not any(r["attendu"] == "refusé" for r in sc["requetes"]) or not any(r["attendu"] == "autorisé" for r in sc["requetes"]):
            err(sid, "il faut au moins une requête autorisée et une refusée")
# couverture
manque = [s for s in SV.values() if not any(role[s["id"]][k] for k in role[s["id"]])]
sans_reponse = [s for s in SV.values() if role[s["id"]]["piege"] and not role[s["id"]]["bon"] and not role[s["id"]]["fixe"]]
print(f"{len(problemes)} problèmes, {len(GV.get('scenarios', []))} scénarios de gouvernance")
print(f"Services du guide : {len(SV)} · couverts : {len(SV) - len(manque)} · manquants : {len(manque)}")
if manque:
    par = {}
    for s in manque: par.setdefault(s["categorie"], []).append(s["nom"])
    for c, l in par.items(): print(f"  - {c} : {', '.join(l)}")
dom = {d: sum(1 for _, p in problemes if p.get("domaine") == d) for d in (1,2,3,4)}
print("Problèmes par domaine :", dom)
for e in erreurs: print("ERREUR", e)
print("OK" if not erreurs and not manque else f"{len(erreurs)} erreur(s), {len(manque)} service(s) manquant(s)")
if "--ecrire" in sys.argv:
    L = ["# Couverture des services AWS (Architecte 3D)", "",
         "Liste : services « in-scope » du guide d'examen officiel AWS Certified Solutions Architect – Associate (SAA-C03).",
         "Légende : **R** = bonne réponse, **P** = piège expliqué, **F** = service fixe du schéma, « — » = pas encore couvert.",
         "Fichier généré par `python tools/verifier_architecte.py --ecrire`.", "",
         f"**{len(SV) - len(manque)} / {len(SV)} services couverts.**", ""]
    bycat = {}
    for s in SV.values(): bycat.setdefault(s["categorie"], []).append(s)
    for c, l in bycat.items():
        L += [f"## {c}", "", "| Service | R | P | F | Problèmes |", "|---|---|---|---|---|"]
        for s in l:
            r = role[s["id"]]; tous = sorted(r["bon"] | r["piege"] | r["fixe"])
            L.append(f"| {s['nom']}{' (retiré/évolué : ' + s['retire'] + ')' if s.get('retire') else ''} | {len(r['bon']) or '—'} | {len(r['piege']) or '—'} | {len(r['fixe']) or '—'} | {', '.join(tous) or '—'} |")
        L.append("")
    (R / "couverture.md").write_text("\n".join(L), encoding="utf-8")
    print("couverture.md écrit")
sys.exit(1 if erreurs or manque else 0)
