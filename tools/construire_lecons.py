"""Construit app/data/lecons/*.json à partir des textes de tools/lecons_src/*.txt.

    python tools/construire_lecons.py

Format d'un fichier source :
    @lecon 1.1 | Titre | minutes
    @objectifs            puis une liste « - … »
    @section Titre        paragraphes, « - » listes, « !retenir / !piege / !motscles / !exemple »,
                          tableaux « | a | b | » (1re ligne = en-têtes), « [schema 1] »
    @schema 1 | Titre     « regarder: », « legende: »,
                          « boite id colonne rang largeur famille | titre | détail »
                          « cadre colonne rang largeur hauteur | nom »
                          « fleche de vers | texte | pointille »
    @points               « p1 s2 texte » : les points clés à couvrir par les questions
    @q genre s2 p1,p2 d2  « S: » scénario, « Q: » question, « + bonne :: explication »,
                          « - fausse :: explication », « M: » mots-clés (;), « V: » services (,)
La position des réponses est mélangée ici, de façon stable.
"""
import hashlib
import json
import pathlib
import random
import re
import sys
from collections import Counter

sys.stdout.reconfigure(encoding="utf-8")
RACINE = pathlib.Path(__file__).resolve().parent.parent
SOURCES = RACINE / "tools" / "lecons_src"
SORTIE = RACINE / "app" / "data" / "lecons"
NOMS = {1: "Sécurité", 2: "Résilience", 3: "Performance", 4: "Coûts"}
positions = Counter()


def graine(texte):
    return int(hashlib.sha256(texte.encode()).hexdigest()[:12], 16)


def melanger(qid, options, nb_bonnes):
    """Place les bonnes réponses sur les positions les moins utilisées jusqu'ici."""
    alea = random.Random(graine(qid))
    n = len(options)
    places = sorted(range(n), key=lambda k: (positions[(n, k)], alea.random()))[:nb_bonnes]
    bonnes = [o for o in options if o[0]]
    fausses = [o for o in options if not o[0]]
    alea.shuffle(bonnes)
    alea.shuffle(fausses)
    for k in places:
        positions[(n, k)] += 1
    return [bonnes.pop() if k in places else fausses.pop() for k in range(n)]


def lire(chemin):
    blocs, courant = [], None
    for ligne in chemin.read_text(encoding="utf-8").splitlines():
        if ligne.startswith("@"):
            courant = [ligne, []]
            blocs.append(courant)
        elif courant:
            courant[1].append(ligne.rstrip())
    lecon, questions = None, []
    for tete, corps in blocs:
        mot, _, reste = tete[1:].partition(" ")
        if mot == "lecon":
            lid, titre, duree = [x.strip() for x in reste.split("|")]
            dom, ordre = map(int, lid.split("."))
            lecon = {"id": lid, "domaine": dom, "ordre": ordre, "titre": titre, "duree": int(duree),
                     "objectifs": [], "pointsCles": [], "sections": [], "schemas": []}
        elif mot == "objectifs":
            lecon["objectifs"] = [l[2:] for l in corps if l.startswith("- ")]
        elif mot == "section":
            sid = f"{lecon['id']}-s{len(lecon['sections']) + 1}"
            lecon["sections"].append({"id": sid, "titre": reste.strip(), "blocs": section(lecon["id"], corps)})
        elif mot == "schema":
            num, titre = [x.strip() for x in reste.split("|")]
            lecon["schemas"].append(schema(f"{lecon['id']}-sch{num}", titre, corps))
        elif mot == "points":
            for l in filter(None, corps):
                pid, s, texte = l.split(" ", 2)
                lecon["pointsCles"].append({"id": f"{lecon['id']}-{pid}", "section": f"{lecon['id']}-{s}", "texte": texte})
        elif mot == "q":
            questions.append(question(lecon, len(questions) + 1, reste, corps))
        else:
            raise ValueError(f"{chemin.name} : bloc inconnu {tete}")
    return {"lecon": lecon, "questions": questions}


def section(lid, corps):
    blocs = []
    precedent_vide = True
    for l in corps:
        if not l:
            precedent_vide = True
            continue
        dernier = blocs[-1] if blocs else None
        if l.startswith("- "):
            if dernier and dernier["type"] == "liste" and not precedent_vide:
                dernier["elements"].append(l[2:])
            else:
                blocs.append({"type": "liste", "elements": [l[2:]]})
        elif l.startswith("!"):
            genre, _, texte = l[1:].partition(" ")
            if genre not in ("retenir", "piege", "motscles", "exemple"):
                raise ValueError(f"{lid} : encadré inconnu {genre}")
            blocs.append({"type": genre, "texte": texte})
        elif l.startswith("|"):
            cellules = [c.strip() for c in l.strip("|").split("|")]
            if dernier and dernier["type"] == "tableau" and not precedent_vide:
                if len(cellules) != len(dernier["colonnes"]):
                    raise ValueError(f"{lid} : ligne de tableau irrégulière : {l}")
                dernier["lignes"].append(cellules)
            else:
                blocs.append({"type": "tableau", "colonnes": cellules, "lignes": []})
        elif m := re.fullmatch(r"\[schema (\d+)\]", l):
            blocs.append({"type": "schema", "id": f"{lid}-sch{m[1]}"})
        elif dernier and dernier["type"] == "texte" and not precedent_vide:
            dernier["texte"] += " " + l
        else:
            blocs.append({"type": "texte", "texte": l})
        precedent_vide = False
    return blocs


def schema(sid, titre, corps):
    s = {"id": sid, "titre": titre, "aRegarder": "", "legende": "", "cadres": [], "boites": [], "fleches": []}
    for l in filter(None, corps):
        if l.startswith("regarder:"):
            s["aRegarder"] = l[9:].strip()
        elif l.startswith("legende:"):
            s["legende"] = l[8:].strip()
        else:
            parts = [x.strip() for x in l.split("|")]
            mots = parts[0].split()
            if mots[0] == "boite":
                s["boites"].append({"id": mots[1], "c": float(mots[2]), "r": float(mots[3]), "w": float(mots[4]),
                                    "famille": mots[5], "titre": parts[1], "detail": parts[2] if len(parts) > 2 else ""})
            elif mots[0] == "cadre":
                c, r, w, h = map(float, mots[1:5])
                s["cadres"].append({"c": c, "r": r, "w": w, "h": h, "nom": parts[1]})
            elif mots[0] == "fleche":
                s["fleches"].append({"de": mots[1], "vers": mots[2], "nom": parts[1] if len(parts) > 1 else "",
                                     "pointille": "pointille" in parts[2:]})
            else:
                raise ValueError(f"{sid} : ligne inconnue : {l}")
    return s


def question(lecon, num, entete, corps):
    genre, s, pts, diff = entete.split()
    qid = f"L{lecon['id']}-Q{num}"
    scenario = enonce = ""
    options, mots, services = [], [], []
    for l in filter(None, corps):
        if l.startswith("S:"):
            scenario = l[2:].strip()
        elif l.startswith("Q:"):
            enonce = l[2:].strip()
        elif l.startswith("M:"):
            mots = [x.strip() for x in l[2:].split(";")]
        elif l.startswith("V:"):
            services = [x.strip() for x in l[2:].split(",")]
        elif l[:2] in ("+ ", "- "):
            choix, expl = l[2:].split(" :: ")
            options.append((l[0] == "+", choix.strip(), expl.strip()))
        else:
            raise ValueError(f"{qid} : ligne inconnue : {l}")
    nb = sum(o[0] for o in options)
    options = melanger(qid, options, nb)
    if nb > 1 and "Choisissez" not in enonce:
        enonce += " (Choisissez DEUX réponses.)"
    return {"id": qid, "lesson_id": lecon["id"], "section_id": f"{lecon['id']}-{s}",
            "points": [f"{lecon['id']}-{p}" for p in pts.split(",")],
            "domaine": lecon["domaine"], "domain": NOMS[lecon["domaine"]], "genre": genre,
            "type": "multiple" if nb > 1 else "unique", "nbReponses": nb, "difficulte": int(diff[1:]),
            "services": services, "scenario": scenario, "question": enonce,
            "choix": [o[1] for o in options], "bonnes": [k for k, o in enumerate(options) if o[0]],
            "explications": [o[2] for o in options], "motsCles": mots}


def main():
    SORTIE.mkdir(parents=True, exist_ok=True)
    noms = []
    for src in sorted(SOURCES.glob("*.txt"), key=lambda p: tuple(map(int, p.stem.split(".")))):
        data = lire(src)
        nom = f"{data['lecon']['id']}.json"
        (SORTIE / nom).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        noms.append(nom)
    (SORTIE / "index.json").write_text(json.dumps({"lecons": noms}, indent=1), encoding="utf-8")
    print(f"{len(noms)} leçon(s) construite(s).")


if __name__ == "__main__":
    main()
