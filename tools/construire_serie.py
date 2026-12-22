"""Construit app/data/questions/mod-X.Y.json (20 questions par module = 2 séries de 10) depuis tools/serie_src/m_X_Y.py.
Mêmes contrôles de structure que les examens blancs ; sortie au format « banque » de l'application.
Usage : python tools/construire_serie.py [--lot] [X.Y ...]   (--lot : contrôle seulement, n'écrit rien)"""
import importlib.util, json, random, sys, zlib
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import construire_blanc as cb
import construire_serie_v1 as v1
sys.stdout.reconfigure(encoding="utf-8")
RACINE = cb.RACINE
SRC = RACINE / "tools" / "serie_src"
MODULES = ["1.1", "1.2", "1.3", "2.1", "2.2", "3.1", "3.2", "3.3", "3.4", "3.5", "4.1", "4.2", "4.3", "4.4"]


def charger(mod):
    f = SRC / f"m_{mod.replace('.', '_')}.py"
    if not f.exists(): return []
    spec = importlib.util.spec_from_file_location(f.stem, f); m = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(SRC)); spec.loader.exec_module(m)
    for q in m.QS: q["lot"] = f.stem
    return m.QS


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    lot_seul = "--lot" in sys.argv
    mods = args or MODULES
    anciens = []
    for n in (1, 2):
        f = RACINE / "app/data" / f"examen_blanc_{n}.json"
        if f.exists(): anciens += [(q["id"], q["enonce"] + " " + " ".join(o["texte"] for o in q["options"])) for q in json.load(open(f, encoding="utf-8"))["questions"]]
    bug = False; tout = []
    for mod in MODULES:
        qs = charger(mod)
        if mod not in mods and not qs: continue
        d = int(mod[0])
        for i, q in enumerate(qs, 1):
            for e in cb.structure(q, i):
                print(f"  ✗ {mod} n°{i} : {e}"); bug = True
            if q["typ"] != "u": print(f"  ✗ {mod} n°{i} : réponses uniques seulement"); bug = True
            if q["dom"] != d or q["tache"] != mod: print(f"  ✗ {mod} n°{i} : mauvais domaine/module ({q['dom']}, {q['tache']})"); bug = True
        print(f"{mod} : {len(qs)} question(s)")
        if not qs: continue  # module pas encore écrit
        if len(qs) != 20: print("  ✗ 20 questions attendues"); bug = True; continue
        res = []
        for s in (1, 2):
            moitie = qs[(s - 1) * 10: s * 10]
            rnd = random.Random(700 + zlib.crc32(mod.encode()) % 1000 + s); rnd.shuffle(moitie)
            im = MODULES.index(mod)
            cb.placer(moitie, 900 + s + im * 10)
            r = cb.fabriquer(moitie, 100 + im * 10 + s)
            dec = (im + s) % 4  # décalage cyclique des options : équilibre les lettres sur l'ensemble des modules
            for x in r:
                x["options"] = x["options"][-dec:] + x["options"][:-dec] if dec else x["options"]
                for j, o in enumerate(x["options"]): o["lettre"] = "ABCD"[j]
            for k, x in enumerate(r, 1):
                x["id"] = f"M{mod}-S{s}-{k:02d}"; x["numero"] = k
            res += r
        rej = cb.unicite(res, anciens + [(x["id"], x["scenario"] + " " + " ".join(x["choix"])) for x in tout])
        for r in rej: print("  ✗ trop proche :", r); bug = True
        b = v1.banque(res)
        for x in b:
            x["genre"] = "module"; x["serie"] = int(x["id"].split("-S")[1][0]); x["module"] = mod
        tout += b
        lettres = {}
        for r in res:
            l = next(o["lettre"] for o in r["options"] if o["correcte"]); lettres[l] = lettres.get(l, 0) + 1
        print("  lettres", dict(sorted(lettres.items())))
        if not bug and not lot_seul:
            json.dump(b, open(RACINE / "app/data/questions" / f"mod-{mod}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if bug: return 1
    if not lot_seul:
        fichiers = [f"questions/mod-{m}.json" for m in MODULES if (RACINE / "app/data/questions" / f"mod-{m}.json").exists()]
        json.dump({"lots": fichiers}, open(RACINE / "app/data/index.json", "w", encoding="utf-8"), indent=1)
        print("OK : index.json mis à jour,", len(fichiers), "modules")
    return 0


if __name__ == "__main__":
    sys.exit(main())
