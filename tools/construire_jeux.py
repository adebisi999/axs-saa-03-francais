"""Construit app/data/jeux/ à partir de tools/jeux_src/d1.txt … d4.txt.

Format (champs séparés par « | ») :
  @principes
  id | Nom du principe
  @groupe Titre du groupe                       (jeu A)
  s id | Nom du service | ce qu'il ne fait PAS
  c principe | 2.3-s2 | bonne | piège | besoin | pourquoi
  @B principe | 2.5-s3                          (jeu B)
  C: demande courte avec [[mot-clé qui compte]] et {{leurre}}
  L: version longue avec les mêmes passages marqués
  S: bon service | option | option | option
  R: règle en une phrase
  E: pourquoi, et pourquoi pas le piège
  @C principe,principe | 2.6-s3                 (jeu C)
  T: titre
  N: besoin
  D: point de départ
  + famille | brique | rôle de la flèche qui y arrive        (dans l'ordre)
  - famille | brique piège | raison du refus

La position des réponses est répartie avec un tirage à graine fixe : relancer ne la change pas.
"""
import json
import random
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
RACINE = Path(__file__).resolve().parent.parent
SOURCES = Path(__file__).resolve().parent / "jeux_src"
SORTIE = RACINE / "app" / "data" / "jeux"
GRAINE = "qcm-saa-jeux"
MARQUE = re.compile(r"\[\[(.+?)\]\]|\{\{(.+?)\}\}")


def champs(ligne, n=None):
    c = [x.strip() for x in ligne.split("|")]
    if n and len(c) != n:
        sys.exit(f"{n} champs attendus : {ligne}")
    return c


def place(compte, n, alea):
    """Position la moins utilisée jusqu'ici parmi les n possibles."""
    mini = min(compte[:n])
    k = alea.choice([i for i in range(n) if compte[i] == mini])
    compte[k] += 1
    return k


def lecon_de(section):
    return section.split("-s")[0]


def carte_a(d, numero, ligne, groupe, services, compte):
    principe, section, bonne, piege, besoin, pourquoi = champs(ligne, 6)
    ident = f"J{d}-A{numero:02d}"
    alea = random.Random(f"{GRAINE}-{ident}")
    if bonne not in services or piege not in services or bonne == piege:
        sys.exit(f"{ident} : services inconnus ou identiques ({bonne}, {piege})")
    autres = [s for s in services if s not in (bonne, piege)]
    alea.shuffle(autres)
    ids = [piege] + autres[:2]
    alea.shuffle(ids)
    k = place(compte, len(ids) + 1, alea)
    ids.insert(k, bonne)
    return {"id": ident, "groupe": groupe, "principes": [principe], "lesson_id": lecon_de(section), "section_id": section,
            "besoin": besoin, "pourquoi": pourquoi, "choix": [services[i] for i in ids], "bonne": k, "piege": ids.index(piege)}


def carte_b(d, numero, tete, lignes, compte):
    principe, section = champs(tete, 2)
    ident = f"J{d}-B{numero:02d}"
    alea = random.Random(f"{GRAINE}-{ident}")
    v = {l[0]: l[2:].strip() for l in lignes}
    fragments, rang = [], {}

    def decouper(texte):
        morceaux, fin = [], 0
        for m in MARQUE.finditer(texte):
            if texte[fin:m.start()]:
                morceaux.append(texte[fin:m.start()])
            mot, bon = (m.group(1), True) if m.group(1) else (m.group(2), False)
            cle = mot.lower()
            if cle not in rang:
                rang[cle] = len(fragments)
                fragments.append({"texte": cle, "bon": bon})
            elif fragments[rang[cle]]["bon"] != bon:
                sys.exit(f"{ident} : « {mot} » marqué différemment entre les versions")
            morceaux.append({"k": rang[cle], "t": mot})
            fin = m.end()
        if texte[fin:]:
            morceaux.append(texte[fin:])
        return morceaux

    court, long = decouper(v["C"]), decouper(v["L"])
    options = champs(v["S"], 4)
    bonne, reste = options[0], options[1:]
    alea.shuffle(reste)
    k = place(compte, 4, alea)
    reste.insert(k, bonne)
    return {"id": ident, "principes": [principe], "lesson_id": lecon_de(section), "section_id": section,
            "resume": MARQUE.sub(lambda m: m.group(1) or m.group(2), v["C"]),
            "court": court, "long": long, "fragments": fragments, "options": reste, "bonne": k, "regle": v["R"], "pourquoi": v["E"]}


def carte_c(d, numero, tete, lignes):
    principes, section = champs(tete, 2)
    ident = f"J{d}-C{numero:02d}"
    alea = random.Random(f"{GRAINE}-{ident}")
    v, briques = {}, []
    for l in lignes:
        if l[0] in "+-":
            famille, nom, texte = champs(l[1:], 3)
            briques.append({"famille": famille, "nom": nom, "texte": texte, "ok": l[0] == "+"})
        else:
            v[l[0]] = l[2:].strip()
    bonnes = [b for b in briques if b["ok"]]
    melange = briques[:]
    while True:
        alea.shuffle(melange)
        if [b for b in melange if b["ok"]] != bonnes:  # l'ordre affiché ne doit pas donner la réponse
            break
    solution = [melange.index(b) for b in bonnes]
    boites = [{"id": "d", "c": 1.5, "r": 0, "w": 3, "famille": "neutre", "titre": v["D"], "detail": "départ"}]
    fleches = []
    for k, b in enumerate(bonnes, 1):
        boites.append({"id": f"b{k}", "c": 1.5, "r": k, "w": 3, "famille": b["famille"], "titre": b["nom"], "detail": ""})
        fleches.append({"de": boites[k - 1]["id"], "vers": f"b{k}", "nom": str(k), "pointille": False})
    schema = {"id": f"jeu-{ident}", "titre": v["T"], "aRegarder": "Suis les flèches numérotées de haut en bas.",
              "legende": "Chaque numéro est expliqué sous le schéma.", "boites": boites, "cadres": [], "fleches": fleches}
    return {"id": ident, "principes": [p.strip() for p in principes.split(",")], "lesson_id": lecon_de(section), "section_id": section,
            "titre": v["T"], "besoin": v["N"], "depart": v["D"],
            "briques": [{"nom": b["nom"], "texte": b["texte"]} for b in melange], "solution": solution, "schema": schema}


def construire(fichier):
    d = int(fichier.stem[1:])
    lignes = [l.strip() for l in fichier.read_text(encoding="utf-8").splitlines() if l.strip()]
    data = {"domaine": d, "principes": [], "A": [], "B": [], "C": []}
    compte_a, compte_b = [0] * 4, [0] * 4
    blocs = []
    for l in lignes:
        if l.startswith("@"):
            blocs.append((l, []))
        else:
            blocs[-1][1].append(l)
    for tete, corps in blocs:
        if tete == "@principes":
            data["principes"] = [dict(zip(("id", "nom"), champs(l, 2))) for l in corps]
        elif tete.startswith("@groupe "):
            groupe, services = tete[8:].strip(), {}
            for l in corps:
                if l.startswith("s "):
                    ident, nom, nfp = champs(l[2:], 3)
                    services[ident] = {"nom": nom, "neFaitPas": nfp}
                elif l.startswith("c "):
                    data["A"].append(carte_a(d, len(data["A"]) + 1, l[2:], groupe, services, compte_a))
                else:
                    sys.exit(f"Ligne inconnue dans le groupe {groupe} : {l}")
        elif tete.startswith("@B "):
            data["B"].append(carte_b(d, len(data["B"]) + 1, tete[3:], corps, compte_b))
        elif tete.startswith("@C "):
            data["C"].append(carte_c(d, len(data["C"]) + 1, tete[3:], corps))
        else:
            sys.exit(f"Bloc inconnu : {tete}")
    return data


def main():
    SORTIE.mkdir(parents=True, exist_ok=True)
    noms = []
    for fichier in sorted(SOURCES.glob("d*.txt")):
        data = construire(fichier)
        nom = f"d{data['domaine']}.json"
        (SORTIE / nom).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        noms.append(nom)
        print(f"D{data['domaine']} : {len(data['A'])} cartes A, {len(data['B'])} cartes B, {len(data['C'])} scénarios C")
    (SORTIE / "index.json").write_text(json.dumps({"fichiers": noms}), encoding="utf-8")


if __name__ == "__main__":
    main()
