"""Vérifie les jeux construits. Sort en erreur (code 1) à la moindre anomalie."""
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
DATA = Path(__file__).resolve().parent.parent / "app" / "data"
MINIMUM = {"A": 40, "B": 15, "C": 5}
PART_MAX = 0.40
FAMILLES = {"calcul", "donnees", "reseau", "securite", "neutre"}


def lire(p):
    return json.loads(p.read_text(encoding="utf-8"))


def main():
    erreurs = []
    err = erreurs.append
    sections = {}
    for nom in lire(DATA / "lecons" / "index.json")["lecons"]:
        lecon = lire(DATA / "lecons" / nom)["lecon"]
        sections[lecon["id"]] = {s["id"] for s in lecon["sections"]}
    ids, besoins = Counter(), Counter()
    fichiers = {f["domaine"]: f for f in (lire(DATA / "jeux" / n) for n in lire(DATA / "jeux" / "index.json")["fichiers"])}
    for d in (1, 2, 3, 4):
        if d not in fichiers:
            err(f"D{d} : fichier absent")
            continue
        f = fichiers[d]
        principes = {p["id"] for p in f["principes"]}
        if not 3 <= len(principes) <= 4:
            err(f"D{d} : 3 ou 4 principes attendus")
        for jeu, mini in MINIMUM.items():
            if len(f[jeu]) < mini:
                err(f"D{d} : {len(f[jeu])} cartes {jeu}, au moins {mini} attendues")
        for jeu in "ABC":
            for c in f[jeu]:
                i = c["id"]
                ids[i] += 1
                if c["lesson_id"] not in sections:
                    err(f"{i} : leçon inconnue {c['lesson_id']}")
                elif c["section_id"] not in sections[c["lesson_id"]]:
                    err(f"{i} : section inconnue {c['section_id']}")
                if not c["principes"] or not set(c["principes"]) <= principes:
                    err(f"{i} : principe inconnu")
        for c in f["A"]:
            i = c["id"]
            besoins[c["besoin"]] += 1
            noms = [s["nom"] for s in c["choix"]]
            if not 2 <= len(noms) <= 4 or len(set(noms)) != len(noms):
                err(f"{i} : 2 à 4 services différents attendus")
            if not c["pourquoi"] or not all(s["neFaitPas"] for s in c["choix"]):
                err(f"{i} : correction incomplète")
        groupes = Counter(c["groupe"] for c in f["A"])
        if len(groupes) < 10 or any(n < 4 for n in groupes.values()):
            err(f"D{d} : 10 groupes de 4 cartes attendus ({dict(groupes)})")
        for c in f["B"]:
            i = c["id"]
            besoins[c["resume"]] += 1
            bons = {k for k, x in enumerate(c["fragments"]) if x["bon"]}
            if len(bons) != 2 or len(c["fragments"]) < 4:
                err(f"{i} : 2 mots-clés justes et au moins 2 leurres attendus")
            for v in ("court", "long"):
                presents = {m["k"] for m in c[v] if isinstance(m, dict)}
                if not bons <= presents or len(presents) < 4:
                    err(f"{i} : version {v}, mots-clés manquants")
            texte = lambda v: "".join(m if isinstance(m, str) else m["t"] for m in c[v])
            if len(texte("long")) < max(260, 1.7 * len(texte("court"))):
                err(f"{i} : version longue trop courte ({len(texte('long'))} caractères)")
            if len(texte("court")) > 200:
                err(f"{i} : version courte trop longue")
            if len(set(c["options"])) != 4:
                err(f"{i} : 4 options différentes attendues")
            if not c["regle"] or not c["pourquoi"]:
                err(f"{i} : correction incomplète")
        for c in f["C"]:
            i = c["id"]
            besoins[c["besoin"]] += 1
            if len(c["briques"]) != 6 or not 3 <= len(c["solution"]) <= 4:
                err(f"{i} : 6 briques dont 3 ou 4 justes attendues")
            if not all(b["texte"] for b in c["briques"]):
                err(f"{i} : brique sans explication")
            if any(b["famille"] not in FAMILLES for b in c["schema"]["boites"]):
                err(f"{i} : famille de brique inconnue")
        for jeu in "AB":
            n = len(f[jeu])
            for pos, nb in Counter(c["bonne"] for c in f[jeu]).items():
                if n and nb / n > PART_MAX:
                    err(f"D{d} jeu {jeu} : bonne réponse en position {pos + 1} pour {nb / n:.0%} des cartes")
        if f["A"]:
            rep = Counter(c["bonne"] + 1 for c in f["A"])
            print(f"D{d} : {len(f['A'])} A, {len(f['B'])} B, {len(f['C'])} C · positions A {dict(sorted(rep.items()))}")
    texte = json.dumps(list(fichiers.values()), ensure_ascii=False)
    for mot in ("QLDB", "Snowmobile"):
        if re.search(mot, texte, re.I):
            err(f"service retiré cité : {mot}")
    erreurs += [f"identifiant en double : {i}" for i, n in ids.items() if n > 1]
    erreurs += [f"besoin en double : {b}" for b, n in besoins.items() if n > 1]
    if erreurs:
        print(f"\n❌ {len(erreurs)} erreur(s) :")
        for e in erreurs:
            print("  -", e)
        sys.exit(1)
    print(f"{sum(ids.values())} cartes et scénarios\n✅ Aucune erreur.")


if __name__ == "__main__":
    main()
