"""Fusionne les explications enrichies (tools/enrichi_src/<leçon>.json) dans app/data/lecons/<leçon>.json.

Pour chaque question, on AJOUTE un champ « enrichi » ; énoncé, options, bonnes réponses, explications courtes,
mots-clés, lesson_id et section_id ne sont jamais modifiés (le script le vérifie avec un instantané
tools/enrichi_src/_originaux.json, créé au premier lancement).

Format d'un fichier source :
{ "L2.9-Q1": {
    "pourquoi_bonne": "…",                                   # 2 à 4 phrases
    "options": { "0": {"pourquoi_fausse": "…", "serait_bonne_si": "…"},     # chaque mauvaise option
                 "4": {"pourquoi_vraie": "…"} },                            # bonnes options des « Choisis 2 »
    "piege": "…", "pour_retenir": "…",
    "a_ne_pas_confondre": [ {"service": "…", "diff": "…"}, {"service": "…", "diff": "…"} ] } }

Usage : python tools/enrichir.py            (fusionne, valide, affiche le bilan)
        python tools/enrichir.py --verifier (valide seulement, ne modifie rien)
"""
import hashlib
import json
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
RACINE = Path(__file__).resolve().parent.parent
LECONS = RACINE / "app" / "data" / "lecons"
SRC = RACINE / "tools" / "enrichi_src"
ORIGINAUX = SRC / "_originaux.json"
MOTS_MIN, MOTS_CIBLE, MOTS_MAX = 90, 230, 260  # au-delà de la cible : signalé ; au-delà du max : refusé
MOTS_CIBLE_2, MOTS_MAX_2 = 300, 340              # questions « Choisis 2 »


def ecrire(chemin, objet):
    chemin.write_text(json.dumps(objet, ensure_ascii=False, indent=1), encoding="utf-8")


def mots(t):
    return len(re.findall(r"\S+", t))


def phrases(t):
    return len([p for p in re.split(r"(?<=[.!?…])\s+", t.strip()) if p])


def empreinte(q):
    return hashlib.sha1(json.dumps([q["scenario"], q["question"], q["choix"], q["bonnes"], q["explications"], q.get("motsCles")], ensure_ascii=False).encode()).hexdigest()


def charger_lecons():
    out = {}
    for f in sorted(LECONS.glob("*.json")):
        if f.name != "index.json":
            out[f.stem] = (f, json.loads(f.read_text(encoding="utf-8")))
    return out


def instantane(lecons):
    if ORIGINAUX.exists():
        return json.loads(ORIGINAUX.read_text(encoding="utf-8"))
    snap = {q["id"]: {"e": empreinte(q), "bonnes": q["bonnes"], "n": len(q["choix"])} for _, d in lecons.values() for q in d["questions"]}
    ecrire(ORIGINAUX, snap)
    return snap


def texte_total(e):
    t = [e["pourquoi_bonne"], e["piege"], e["pour_retenir"]]
    for o in e["options"].values():
        t += [o.get("pourquoi_fausse", ""), o.get("serait_bonne_si", ""), o.get("pourquoi_vraie", "")]
    for c in e["a_ne_pas_confondre"]:
        t += [c["service"], c["diff"]]
    return " ".join(t)


def valider(q, e):
    """Liste des erreurs (bloquantes) et des avertissements pour une question."""
    err, avis = [], []
    for k in ("pourquoi_bonne", "piege", "pour_retenir"):
        if not isinstance(e.get(k), str) or not e[k].strip():
            err.append(f"champ « {k} » manquant")
    if err:
        return err, avis
    n = len(q["choix"])
    options = e.get("options")
    if not isinstance(options, dict):
        return ["« options » manquant"], avis
    multiple = q["type"] == "multiple"
    for k in range(n):
        o = options.get(str(k))
        if k in q["bonnes"]:
            # une seule bonne réponse : « pourquoi_bonne » suffit ; « Choisis 2 » : chaque bonne option est expliquée
            if multiple and not (isinstance(o, dict) and o.get("pourquoi_vraie", "").strip()):
                err.append(f"bonne option {k} sans « pourquoi_vraie »")
        elif not isinstance(o, dict):
            err.append(f"option {k} sans explication")
        else:
            if not o.get("pourquoi_fausse", "").strip():
                err.append(f"option {k} sans « pourquoi_fausse »")
            if not o.get("serait_bonne_si", "").strip():
                err.append(f"option {k} sans « serait_bonne_si »")
            elif phrases(o["serait_bonne_si"]) != 1:
                avis.append(f"option {k} : « serait_bonne_si » devrait tenir en 1 phrase")
            if o.get("pourquoi_fausse") and not 1 <= phrases(o["pourquoi_fausse"]) <= 3:
                avis.append(f"option {k} : « pourquoi_fausse » hors de 1 à 3 phrases")
    if set(options) - {str(k) for k in range(n)}:
        err.append("option inconnue dans « options »")
    c = e.get("a_ne_pas_confondre")
    if not (isinstance(c, list) and len(c) == 2 and all(isinstance(x, dict) and x.get("service") and x.get("diff") for x in c)):
        err.append("« a_ne_pas_confondre » doit contenir 2 services avec leur différence")
    if not 2 <= phrases(e["pourquoi_bonne"]) <= 4:
        avis.append(f"« pourquoi_bonne » : {phrases(e['pourquoi_bonne'])} phrases (2 à 4 attendues)")
    if phrases(e["piege"]) != 1:
        avis.append("« piege » devrait tenir en 1 phrase")
    if phrases(e["pour_retenir"]) != 1:
        avis.append("« pour_retenir » devrait tenir en 1 phrase")
    if not err:
        m = mots(texte_total(e))
        cible, maxi = (MOTS_CIBLE_2, MOTS_MAX_2) if multiple else (MOTS_CIBLE, MOTS_MAX)  # « Choisis 2 » : 5 options à expliquer
        if m < MOTS_MIN:
            err.append(f"{m} mots (minimum {MOTS_MIN})")
        elif m > maxi:
            err.append(f"{m} mots (maximum {maxi})")
        elif m > cible:
            avis.append(f"{m} mots (cible {MOTS_MIN}-{cible})")
    return err, avis


def main():
    seulement_verifier = "--verifier" in sys.argv
    lecons = charger_lecons()
    snap = instantane(lecons)
    par_id = {q["id"]: (cle, q) for cle, (_, d) in lecons.items() for q in d["questions"]}
    if len(par_id) != len(snap):
        sys.exit(f"Le nombre de questions a changé : {len(snap)} à l'origine, {len(par_id)} maintenant")
    erreurs, avertissements, enrichies = [], [], {}
    for f in sorted(SRC.glob("*.json")):
        if f.name.startswith("_"):
            continue
        for qid, e in json.loads(f.read_text(encoding="utf-8")).items():
            if qid not in par_id:
                erreurs.append(f"{f.name} : question inconnue {qid}")
                continue
            e.pop("tag_anki", None)
            err, avis = valider(par_id[qid][1], e)
            erreurs += [f"{qid} : {x}" for x in err]
            avertissements += [f"{qid} : {x}" for x in avis]
            if not err:
                enrichies[qid] = e
    for qid, (cle, q) in par_id.items():
        o = snap[qid]
        base = {k: v for k, v in q.items() if k != "enrichi"}
        if empreinte(base) != o["e"] or q["bonnes"] != o["bonnes"]:
            erreurs.append(f"{qid} : énoncé, options, bonne réponse ou explication d'origine modifié")
    if erreurs:
        sys.exit("REFUSÉ :\n  - " + "\n  - ".join(erreurs))
    if not seulement_verifier:
        for cle, (f, d) in lecons.items():
            change = False
            for q in d["questions"]:
                e = enrichies.get(q["id"])
                if e is None:
                    continue
                nouveau = {**e, "mots_cles": q.get("motsCles", []), "lesson_id": q["lesson_id"], "section_id": q["section_id"],
                           "tag_anki": f"D{q['domaine']}::{q['lesson_id']}"}
                if q.get("enrichi") != nouveau:
                    q["enrichi"] = nouveau
                    change = True
            if change:
                ecrire(f, d)
    total = {d: 0 for d in (1, 2, 3, 4)}
    enr = {d: 0 for d in (1, 2, 3, 4)}
    for qid, (_, q) in par_id.items():
        total[q["domaine"]] += 1
        enr[q["domaine"]] += qid in enrichies
    print("Questions enrichies par domaine : " + " · ".join(f"D{d} {enr[d]}/{total[d]}" for d in total))
    for a in avertissements:
        print("  avis :", a)
    print(f"{sum(enr.values())}/{sum(total.values())} enrichies, {len(avertissements)} avis, aucune bonne réponse modifiée.")
    for qid in sorted(enrichies):
        print(f"  {qid} : {mots(texte_total(enrichies[qid]))} mots")


if __name__ == "__main__":
    main()
