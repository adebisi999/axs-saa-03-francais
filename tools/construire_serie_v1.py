"""Construit app/data/questions/serie-dN.json (10 questions par domaine) depuis tools/serie_src/sN_*.py.
Même format de source et mêmes contrôles de structure que les examens blancs ; sortie au format « banque » de l'application
(mode Étude : séries par domaine, refaire mes erreurs). Usage : python tools/construire_serie.py [--lot]"""
import importlib.util, json, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import construire_blanc as cb
sys.stdout.reconfigure(encoding="utf-8")
RACINE = cb.RACINE
SRC = RACINE / "tools" / "serie_src"
DOMS = cb.DOMS


def charger(d):
    qs = []
    for f in sorted(SRC.glob(f"s{d}_*.py")):
        spec = importlib.util.spec_from_file_location(f.stem, f); m = importlib.util.module_from_spec(spec)
        sys.path.insert(0, str(SRC)); spec.loader.exec_module(m)
        for q in m.QS: q["lot"] = f.stem
        qs += m.QS
    return qs


def banque(res):
    out = []
    for q in res:
        lignes = [l for l in q["enonce"].split("\n") if l.strip()]
        question = lignes.pop()
        bonnes = [k for k, o in enumerate(q["options"]) if o["correcte"]]
        opts = {}
        for k, o in enumerate(q["options"]):
            opts[str(k)] = {"pourquoi_vraie": o["explication_pourquoi"]} if o["correcte"] else {"pourquoi_fausse": o["explication_pourquoi"], "serait_bonne_si": o["serait_bonne_si"]}
        out.append({"id": q["id"], "lesson_id": q["tache"], "section_id": None, "points": [], "domaine": q["domaine"], "domain": DOMS[q["domaine"]],
                    "genre": "serie", "type": "unique", "nbReponses": 1, "difficulte": {"facile": 1, "moyenne": 2, "difficile": 3}[q["difficulte"]],
                    "services": q["services"], "scenario": "\n\n".join(lignes), "question": question, "choix": [o["texte"] for o in q["options"]],
                    "bonnes": bonnes, "explications": [o["explication_pourquoi"] for o in q["options"]], "motsCles": q["mots_cles"],
                    "enrichi": {"pourquoi_bonne": " ".join(q["options"][k]["explication_pourquoi"] for k in bonnes), "options": opts, "piege": q["piege"],
                                "pour_retenir": q["pour_retenir"], "a_ne_pas_confondre": q["a_ne_pas_confondre"], "mots_cles": q["mots_cles"],
                                "lesson_id": q["tache"], "doc": q["doc_ref"]}})
    return out


def main_v1():
    lot_seul = "--lot" in sys.argv
    anciens = []
    for n in (1, 2):
        f = RACINE / "app/data" / f"examen_blanc_{n}.json"
        if f.exists(): anciens += [(q["id"], q["enonce"] + " " + " ".join(o["texte"] for o in q["options"])) for q in json.load(open(f, encoding="utf-8"))["questions"]]
    bug = False
    tout = []
    for d in (1, 2, 3, 4):
        qs = charger(d)
        for i, q in enumerate(qs, 1):
            for e in cb.structure(q, i):
                print(f"  ✗ D{d} n°{i} ({q['tache']}) : {e}"); bug = True
            if q["typ"] != "u": print(f"  ✗ D{d} n°{i} : les séries n'ont que des réponses uniques"); bug = True
            if q["dom"] != d: print(f"  ✗ D{d} n°{i} : mauvais domaine"); bug = True
        print(f"D{d} : {len(qs)} question(s)")
        if len(qs) != 10 and not lot_seul: print("  ✗ 10 questions attendues"); bug = True
        if bug or lot_seul or not qs: continue
        rnd = random.Random(500 + d); rnd.shuffle(qs)
        cb.placer(qs, 900 + d)
        res = cb.fabriquer(qs, d)
        for k, r in enumerate(res, 1):
            r["id"] = f"SD{d}-{k:02d}"; r["numero"] = k
        rej = cb.unicite(res, anciens + [(x["id"], x["scenario"] + " " + " ".join(x["choix"])) for x in tout])
        for r in rej: print("  ✗ trop proche :", r); bug = True
        tout += banque(res)
        lettres = {}
        for r in res:
            l = next(o["lettre"] for o in r["options"] if o["correcte"]); lettres[l] = lettres.get(l, 0) + 1
        print("  lettres", dict(sorted(lettres.items())))
        json.dump(banque(res), open(RACINE / "app/data/questions" / f"serie-d{d}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if bug: return 1
    if not lot_seul:
        idx = RACINE / "app/data/index.json"
        json.dump({"lots": [f"questions/serie-d{d}.json" for d in (1, 2, 3, 4)]}, open(idx, "w", encoding="utf-8"), indent=1)
        print("OK : index.json mis à jour")
    return 0


if False:
    sys.exit(main())
