"""Contrôle des leçons et de leurs questions : python tools/verifier_lecons.py (code 1 si erreur)."""
import json
import pathlib
import re
import sys
from collections import Counter

sys.stdout.reconfigure(encoding="utf-8")
RACINE = pathlib.Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "app" / "data" / "lecons"
GENRES = {"comprehension": 3, "scenario": 3, "choix2": 1, "difficile": 1}
MOTS_MIN, MOTS_MAX = 1000, 1600

erreurs, avis = [], []
plus_longue = total = 0
positions = Counter()


def mots(lecon):
    textes = list(lecon["objectifs"])
    for s in lecon["sections"]:
        textes.append(s["titre"])
        for b in s["blocs"]:
            textes += [b.get("texte", "")] + b.get("elements", []) + b.get("colonnes", [])
            textes += [c for l in b.get("lignes", []) for c in l]
    for sch in lecon["schemas"]:
        textes += [sch["aRegarder"], sch["legende"]]
    return len(re.findall(r"[\wÀ-ÿ]+(?:['’-][\wÀ-ÿ]+)*", " ".join(textes)))


index = json.loads((DOSSIER / "index.json").read_text(encoding="utf-8"))
ids = Counter()
for nom in index["lecons"]:
    data = json.loads((DOSSIER / nom).read_text(encoding="utf-8"))
    l, qs = data["lecon"], data["questions"]
    lid = l["id"]
    err = lambda m, lid=lid: erreurs.append(f"{lid} : {m}")
    sections = {s["id"] for s in l["sections"]}
    points = {p["id"]: p for p in l["pointsCles"]}
    schemas = {s["id"] for s in l["schemas"]}
    affiches = {b["id"] for s in l["sections"] for b in s["blocs"] if b["type"] == "schema"}

    if not 3 <= len(l["objectifs"]) <= 5:
        err("il faut 3 à 5 objectifs")
    if not schemas:
        err("aucun schéma")
    if schemas != affiches:
        err(f"schémas non affichés ou inconnus : {schemas ^ affiches}")
    for s in l["schemas"]:
        boites = {b["id"] for b in s["boites"]}
        if not s["aRegarder"] or not s["legende"]:
            err(f"{s['id']} : « regarder » et « legende » obligatoires")
        for f in s["fleches"]:
            if f["de"] not in boites or f["vers"] not in boites:
                err(f"{s['id']} : flèche vers une boîte inconnue {f['de']} → {f['vers']}")
                continue
            a, b = (next(x for x in s["boites"] if x["id"] == f[k]) for k in ("de", "vers"))
            if a["r"] == b["r"] and max(a["c"], b["c"]) - min(a["c"] + a["w"], b["c"] + b["w"]) < 0.15:
                err(f"{s['id']} : flèche invisible entre les boîtes collées {a['id']} et {b['id']}")
        for b in s["boites"]:
            if b["c"] + b["w"] > 6:
                err(f"{s['id']} : la boîte {b['id']} dépasse la largeur")
            if b["famille"] not in ("calcul", "donnees", "reseau", "securite", "neutre"):
                err(f"{s['id']} : famille inconnue {b['famille']}")
        for i, a in enumerate(s["boites"]):
            for b in s["boites"][i + 1:]:
                if a["r"] == b["r"] and a["c"] < b["c"] + b["w"] and b["c"] < a["c"] + a["w"]:
                    err(f"{s['id']} : les boîtes {a['id']} et {b['id']} se chevauchent")
    types = {b["type"] for s in l["sections"] for b in s["blocs"]}
    for t in ("retenir", "piege", "motscles", "exemple", "tableau"):
        if t not in types:
            err(f"bloc « {t} » absent")
    n = mots(l)
    if not MOTS_MIN <= n <= MOTS_MAX:
        err(f"{n} mots (attendu {MOTS_MIN} à {MOTS_MAX})")

    if len(qs) < 8:
        err(f"seulement {len(qs)} questions (8 minimum)")
    genres = Counter(q["genre"] for q in qs)
    if genres != Counter(GENRES):
        err(f"répartition des genres {dict(genres)} au lieu de {GENRES}")
    couverts = set()
    for q in qs:
        qid = q["id"]
        total += 1
        ids[qid] += 1
        if q.get("lesson_id") != lid:
            err(f"{qid} : lesson_id invalide")
        if q.get("section_id") not in sections:
            err(f"{qid} : section_id invalide {q.get('section_id')}")
        for p in q["points"]:
            if p not in points:
                err(f"{qid} : point clé inconnu {p}")
            couverts.add(p)
        n_choix = 5 if q["type"] == "multiple" else 4
        if len(q["choix"]) != n_choix or len(q["explications"]) != n_choix:
            err(f"{qid} : {n_choix} choix et {n_choix} explications attendus")
        if len(q["bonnes"]) != q["nbReponses"] or q["nbReponses"] != (2 if n_choix == 5 else 1):
            err(f"{qid} : nombre de bonnes réponses incorrect")
        if (q["genre"] == "choix2") != (q["type"] == "multiple"):
            err(f"{qid} : le genre « choix2 » est la seule question à deux réponses")
        if not q["motsCles"] or not q["services"] or not q["question"] or not all(q["choix"] + q["explications"]):
            err(f"{qid} : texte, mots-clés ou services manquants")
        longueurs = [len(c) for c in q["choix"]]
        if max(range(n_choix), key=longueurs.__getitem__) in q["bonnes"]:
            plus_longue += 1
        positions.update("ABCDE"[b] for b in q["bonnes"])
    for pid, p in points.items():
        if p["section"] not in sections:
            err(f"point {pid} : section inconnue")
        if pid not in couverts:
            err(f"point clé non couvert : {p['texte']}")
    print(f"  {lid:<5} {n:>5} mots · {len(l['schemas'])} schéma(s) · {len(points):>2} points clés · {len(qs)} questions · {l['titre']}")

erreurs += [f"id en double : {i}" for i, n in ids.items() if n > 1]
print(f"\n{len(index['lecons'])} leçons, {total} questions")
print("Position des bonnes réponses :", dict(sorted(positions.items())))
if total:
    print(f"Bonne réponse = la plus longue : {100 * plus_longue / total:.0f} % des questions")
    if plus_longue / total > 0.35:
        erreurs.append("la bonne réponse est trop souvent la plus longue (35 % maximum)")
if erreurs:
    print(f"\n❌ {len(erreurs)} erreur(s) :")
    for e in erreurs:
        print("  -", e)
    sys.exit(1)
print("\n✅ Aucune erreur.")
