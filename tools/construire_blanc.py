"""Construit app/data/examen_blanc_N.json à partir de tools/blanc_src/bN_*.py, puis contrôle l'examen.
Usage : python tools/construire_blanc.py N            (construit + contrôle complet)
        python tools/construire_blanc.py N --lot      (contrôle de structure des lots présents, sans construire)
        python tools/construire_blanc.py N --aveugle  (affiche les questions SANS la clé, pour la vérification à l'aveugle)
Les bonnes options sont écrites en tête dans les lots ; leur place (A, B, C, D, E) est tirée au sort ici, avec une graine fixe,
de façon équilibrée. Rien n'est modifié dans la banque d'origine."""
import importlib.util, json, random, re, sys, unicodedata
from collections import Counter
from itertools import combinations
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
RACINE = Path(__file__).resolve().parent.parent
SRC = RACINE / "tools" / "blanc_src"
ANCIEN = RACINE / "tools" / "blanc_src_ancien"  # premiers examens (retirés du site) : les nouvelles questions doivent s'en écarter
LETTRES = "ABCDE"
DOMS = {1: "Sécurité", 2: "Résilience", 3: "Performance", 4: "Coûts"}
CIBLE_DOM = {1: 19, 2: 17, 3: 16, 4: 13}
CIBLE_DEUX = {1: 4, 2: 3, 3: 3, 4: 2}
TACHES = ["1.1", "1.2", "1.3", "2.1", "2.2", "3.1", "3.2", "3.3", "3.4", "3.5", "4.1", "4.2", "4.3", "4.4"]
DIFF = {"f": "facile", "m": "moyenne", "d": "difficile"}
OBSOLETES = re.compile(r"\bQLDB\b|Snowmobile|Elastic Transcoder|CodeCommit|Cloud9|Data Pipeline|OpsWorks|Snowball Edge Storage", re.I)


def charger_lots(n):
    qs = []
    for f in sorted(SRC.glob(f"b{n}_*.py")):
        spec = importlib.util.spec_from_file_location(f.stem, f)
        m = importlib.util.module_from_spec(spec)
        sys.path.insert(0, str(SRC))
        spec.loader.exec_module(m)
        for q in m.QS:
            q["lot"] = f.stem
        qs += m.QS
    return qs


def mots(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.findall(r"[a-z0-9]+", t)


def structure(q, i):
    e = []
    nb = 1 if q["typ"] == "u" else 2
    if q["typ"] not in ("u", "d") or q["diff"] not in DIFF or q["dom"] not in DOMS: e.append("type/difficulté/domaine invalide")
    if not q["tache"].startswith(str(q["dom"]) + ".") or q["tache"] not in TACHES: e.append("tâche incohérente")
    ops = q["options"]
    if len(ops) != (4 if nb == 1 else 5): e.append(f"{len(ops)} options")
    for k, o in enumerate(ops):
        if k < nb and len(o) != 2: e.append(f"option {k} (bonne) : (texte, pourquoi) attendu")
        if k >= nb and len(o) != 3: e.append(f"option {k} (fausse) : (texte, pourquoi, serait_bonne_si) attendu")
        if any(not str(x).strip() for x in o): e.append(f"option {k} : champ vide")
    if len({o[0] for o in ops}) != len(ops): e.append("options en double")
    nm = len(mots(q["enonce"]))
    if not 30 <= nm <= 130: e.append(f"énoncé de {nm} mots")
    if "?" not in q["enonce"].split("\n")[-1] and "." not in q["enonce"].split("\n")[-1]: e.append("dernière ligne sans question")
    if nb == 2 and not re.search(r"DEUX", q["enonce"]): e.append("« Choisissez DEUX réponses » absent")
    if nb == 1 and re.search(r"DEUX", q["enonce"]): e.append("« DEUX » dans une question à réponse unique")
    if len(q["mots"]) < 2: e.append("mots-clés < 2")
    if len(q["confondre"]) != 2 or any(len(c) != 2 for c in q["confondre"]): e.append("a_ne_pas_confondre : 2 paires attendues")
    if not re.fullmatch(r"https://docs\.aws\.amazon\.com/\S+", q["doc"].strip()): e.append("doc : lien https://docs.aws.amazon.com/… attendu")
    for ch in ("piege", "retenir", "doc"):
        if not q[ch].strip(): e.append(f"{ch} vide")
    if q["conf"] not in ("h", "v"): e.append("confiance h/v")
    lg = [len(o[0]) for o in ops]
    if max(lg) > 2.2 * min(lg) + 15: e.append(f"options de longueurs très inégales ({min(lg)}–{max(lg)})")
    blob = json.dumps(q, ensure_ascii=False)
    if OBSOLETES.search(blob): e.append("service retiré cité : " + OBSOLETES.search(blob).group(0))
    if re.search(r"\$\s?\d|\d+\s?(€|dollars)", q["enonce"]): e.append("prix précis dans l'énoncé")
    return e


def placer(qs, graine):
    """Tire la place des options : lettres de la réponse unique équilibrées, paires des « DEUX » variées."""
    rnd = random.Random(graine)
    uniques = [q for q in qs if q["typ"] == "u"]
    cibles = list("ABCD") * (len(uniques) // 4 + 1)
    cibles = cibles[:len(uniques)]
    rnd.shuffle(cibles)
    paires = list(combinations(range(5), 2))
    rnd.shuffle(paires)
    deux = [q for q in qs if q["typ"] == "d"]
    pp = (paires * 2)[: len(deux)]
    iu = 0
    for q in qs:
        n = len(q["options"])
        nb = 1 if q["typ"] == "u" else 2
        if q["typ"] == "u":
            pos = [LETTRES.index(cibles[iu])]; iu += 1
        else:
            pos = list(pp[deux.index(q)])
        autres = [k for k in range(n) if k not in pos]
        rnd.shuffle(autres)
        ordre = [None] * n
        for j, p in enumerate(pos): ordre[p] = j
        for j, p in enumerate(autres): ordre[p] = nb + j
        q["ordre"] = ordre  # ordre[position] = indice dans q["options"]


def fabriquer(qs, n):
    rnd = random.Random(1000 + n)
    qs = list(qs)
    rnd.shuffle(qs)
    placer(qs, 77 + n)
    res = []
    for num, q in enumerate(qs, 1):
        nb = 1 if q["typ"] == "u" else 2
        opts = []
        for pos, j in enumerate(q["ordre"]):
            o = q["options"][j]
            bonne = j < nb
            opts.append({"lettre": LETTRES[pos], "texte": o[0], "correcte": bonne,
                         "explication_pourquoi": o[1], "serait_bonne_si": "" if bonne else o[2]})
        res.append({
            "id": f"BL{n}-Q{num:02d}", "exam_id": f"blanc{n}", "numero": num,
            "domaine": q["dom"], "tache": q["tache"], "tag_anki": f"D{q['dom']}::{q['tache']}",
            "type": "unique" if nb == 1 else "deux", "nb_reponses": nb, "difficulte": DIFF[q["diff"]],
            "services": q["services"], "enonce": q["enonce"], "options": opts,
            "mots_cles": q["mots"], "piege": q["piege"], "pour_retenir": q["retenir"],
            "a_ne_pas_confondre": [{"service": c[0], "diff": c[1]} for c in q["confondre"]],
            "doc_ref": q["doc"], "confiance": "haute" if q["conf"] == "h" else "a_verifier",
        })
    return res


def banque():
    textes = []
    for f in (RACINE / "app" / "data" / "lecons").glob("*.json"):
        for q in json.load(open(f, encoding="utf-8")).get("questions", []):
            textes.append((q["id"], q["scenario"] + " " + q["question"] + " " + " ".join(q["choix"])))
    for f in (RACINE / "app" / "data" / "questions").glob("*.json"):
        try:
            for q in json.load(open(f, encoding="utf-8")):
                textes.append((q.get("id", f.name), " ".join(str(x) for x in [q.get("scenario", ""), q.get("question", "")] + list(q.get("choix", [])))))
        except Exception:
            pass
    return textes


def gramme(m, k=4):
    return {tuple(m[i:i + k]) for i in range(len(m) - k + 1)}


def unicite(res, autres, seuil=0.30):
    """Part des suites de 4 mots d'une question déjà présentes dans une autre question ; plus longue suite commune."""
    rejets = []
    corpus = [(i, gramme(mots(t)), mots(t)) for i, t in autres]
    for q in res:
        txt = q["enonce"] + " " + " ".join(o["texte"] for o in q["options"])
        m = mots(txt)
        g = gramme(m)
        best = (0, "")
        for i, gg, mm in corpus:
            if not g or not gg: continue
            part = len(g & gg) / len(g)
            if part > best[0]: best = (part, i)
        if best[0] > seuil: rejets.append((q["id"], best[1], round(best[0], 2)))
    return rejets


def controle(res, n, complet=True):
    err = []
    c_dom = Counter(q["domaine"] for q in res)
    c_deux = Counter(q["domaine"] for q in res if q["type"] == "deux")
    if len(res) != 65: err.append(f"{len(res)} questions au lieu de 65")
    if dict(c_dom) != CIBLE_DOM: err.append(f"domaines {dict(sorted(c_dom.items()))} au lieu de {CIBLE_DOM}")
    if dict(c_deux) != CIBLE_DEUX: err.append(f"« DEUX » par domaine {dict(sorted(c_deux.items()))} au lieu de {CIBLE_DEUX}")
    manque = [t for t in TACHES if t not in {q["tache"] for q in res}]
    if manque: err.append(f"tâches absentes : {manque}")
    uniques = [q for q in res if q["type"] == "unique"]
    lettres = Counter(next(o["lettre"] for o in q["options"] if o["correcte"]) for q in uniques)
    if len(uniques) != 53: err.append(f"{len(uniques)} réponses uniques au lieu de 53")
    if lettres and max(lettres.values()) > 0.35 * len(uniques): err.append(f"lettre trop fréquente {dict(lettres)}")
    paires = Counter("".join(o["lettre"] for o in q["options"] if o["correcte"]) for q in res if q["type"] == "deux")
    if paires and max(paires.values()) > 2: err.append(f"paire répétée {dict(paires)}")
    diff = Counter(q["difficulte"] for q in res)
    long = sum(1 for q in res if len(mots(q["enonce"])) >= 55)
    ids = [q["id"] for q in res]
    if len(set(ids)) != len(ids): err.append("identifiants en double")
    enonces = [" ".join(mots(q["enonce"])) for q in res]
    if len(set(enonces)) != len(enonces): err.append("énoncés en double")
    return err, dict(dom=dict(sorted(c_dom.items())), deux=dict(sorted(c_deux.items())), lettres=dict(sorted(lettres.items())),
                     paires=dict(paires), difficulte=dict(diff), longs=f"{long}/65", taches=dict(sorted(Counter(q['tache'] for q in res).items())))


def main():
    n = int(sys.argv[1])
    opt = sys.argv[2] if len(sys.argv) > 2 else ""
    qs = charger_lots(n)
    bug = False
    for i, q in enumerate(qs, 1):
        for e in structure(q, i):
            print(f"  ✗ {q['lot']} n°{i} ({q['tache']}) : {e}"); bug = True
    print(f"{len(qs)} questions écrites dans {len({q['lot'] for q in qs})} lot(s)")
    if opt == "--lot":
        c = Counter((q["dom"], q["tache"], q["typ"]) for q in qs)
        print("Lots : domaines", dict(sorted(Counter(q["dom"] for q in qs).items())), "· DEUX", sum(1 for q in qs if q["typ"] == "d"),
              "· difficulté", dict(Counter(q["diff"] for q in qs)))
        return 1 if bug else 0
    if bug:
        print("Structure invalide : rien n'est construit."); return 1
    res = fabriquer(qs, n)
    if opt == "--aveugle":
        for q in res:
            print(f"\n[{q['numero']}] {q['enonce']}")
            for o in q["options"]: print(f"  {o['lettre']}. {o['texte']}")
        return 0
    err, stats = controle(res, n)
    autres = banque()
    for f in sorted(ANCIEN.glob("b*_*.py")):
        spec = importlib.util.spec_from_file_location("anc_" + f.stem, f); m = importlib.util.module_from_spec(spec)
        sys.path.insert(0, str(ANCIEN)); spec.loader.exec_module(m)
        autres += [(f"ancien:{f.stem}", q["enonce"] + " " + " ".join(o[0] for o in q["options"])) for q in m.QS]
    if n == 2 and (RACINE / "app/data/examen_blanc_1.json").exists():
        autres += [(q["id"], q["enonce"] + " " + " ".join(o["texte"] for o in q["options"])) for q in json.load(open(RACINE / "app/data/examen_blanc_1.json", encoding="utf-8"))["questions"]]
    if n == 1 and (RACINE / "app/data/examen_blanc_2.json").exists():
        autres += [(q["id"], q["enonce"] + " " + " ".join(o["texte"] for o in q["options"])) for q in json.load(open(RACINE / "app/data/examen_blanc_2.json", encoding="utf-8"))["questions"]]
    rej = unicite(res, autres)
    for r in rej: err.append(f"trop proche d'une question existante : {r}")
    print(json.dumps(stats, ensure_ascii=False))
    print(f"Comparées à {len(autres)} questions existantes ; {len(rej)} trop proche(s).")
    if err:
        for e in err: print("  ✗", e)
        return 1
    sortie = RACINE / "app" / "data" / f"examen_blanc_{n}.json"
    json.dump({"exam_id": f"blanc{n}", "titre": f"Examen blanc {n}", "minutes": 130, "questions": res}, open(sortie, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("OK ->", sortie.relative_to(RACINE), "·", sum(1 for q in res if q["confiance"] == "a_verifier"), "question(s) a_verifier")
    return 0


if __name__ == "__main__":
    sys.exit(main())
