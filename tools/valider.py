"""Valide la banque de questions : python tools/valider.py

Vérifie la structure de chaque question, l'unicité des id et des scénarios,
l'existence des sujets dans cours.json, et que index.json liste tous les lots.
Affiche ensuite les répartitions. Code de sortie 1 s'il y a des erreurs.
"""
import json
import pathlib
import re
import sys
import unicodedata
from collections import Counter

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from taguer_services import SERVICES as _SERVICES  # noqa: E402

SERVICES_CONNUS = set(_SERVICES)
NOMS_DOMAINES = {1: "Sécurité", 2: "Résilience", 3: "Performance", 4: "Coûts"}

sys.stdout.reconfigure(encoding="utf-8")

RACINE = pathlib.Path(__file__).resolve().parent.parent
DATA = RACINE / "app" / "data"
CHAMPS = ["id", "domaine", "domain", "sujet", "services", "difficulte", "type", "nbReponses",
          "scenario", "question", "choix", "bonnes", "explications", "astuce"]
CIBLE_DOMAINES = {1: 30, 2: 26, 3: 24, 4: 20}
CIBLE_DIFFICULTE = {1: 20, 2: 50, 3: 30}
RATIO_MAX = 1.5          # longueur de la plus longue réponse / la plus courte
PART_PLUS_LONGUE = 0.35  # part max des questions où la bonne réponse est la plus longue

erreurs = []
bonne_plus_longue = []


def err(msg):
    erreurs.append(msg)


def charger(chemin):
    try:
        return json.loads(chemin.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        err(f"{chemin.relative_to(RACINE)} : JSON invalide ({e})")
        return None


def normaliser(texte):
    return re.sub(r"\W+", " ", texte.lower()).strip()


cours = charger(DATA / "cours.json") or {}
for cle, c in cours.items():
    if not isinstance(c, dict) or not c.get("titre"):
        err(f"cours.json : « {cle} » sans titre")
        continue
    if not 5 <= len(c.get("points", [])) <= 8:
        err(f"cours.json : « {cle} » doit avoir 5 à 8 points (a {len(c.get('points', []))})")
    if not 2 <= len(c.get("pieges", [])) <= 4:
        err(f"cours.json : « {cle} » doit avoir 2 à 4 pièges (a {len(c.get('pieges', []))})")

index = charger(DATA / "index.json") or {"lots": []}
listes = set(index.get("lots", []))
sur_disque = {f"questions/{p.name}" for p in (DATA / "questions").glob("lot-*.json")}
for manquant in sorted(sur_disque - listes):
    err(f"index.json : {manquant} existe mais n'est pas listé")
for absent in sorted(listes - sur_disque):
    err(f"index.json : {absent} est listé mais n'existe pas")

questions = []
for lot in sorted(sur_disque):
    contenu = charger(DATA / lot)
    if contenu is None:
        continue
    if not isinstance(contenu, list):
        err(f"{lot} : doit contenir un tableau JSON")
        continue
    for q in contenu:
        q["_lot"] = lot
        questions.append(q)

ids = Counter()
scenarios = {}
for q in questions:
    qid = q.get("id", "?")
    ou = f"{q['_lot']} {qid}"
    manquants = [c for c in CHAMPS if c not in q]
    if manquants:
        err(f"{ou} : champs manquants {manquants}")
        continue
    ids[qid] += 1
    if q["domaine"] not in (1, 2, 3, 4):
        err(f"{ou} : domaine invalide {q['domaine']}")
    elif not re.fullmatch(rf"D{q['domaine']}-\d{{4}}", qid):
        err(f"{ou} : l'id doit être de la forme D{q['domaine']}-0000")
    if q["difficulte"] not in (1, 2, 3):
        err(f"{ou} : difficulté invalide {q['difficulte']}")
    if q["domain"] != NOMS_DOMAINES.get(q["domaine"]):
        err(f"{ou} : « domain » vaut « {q['domain']} » mais domaine {q['domaine']} = « {NOMS_DOMAINES.get(q['domaine'])} »")
    sv = q["services"]
    if not isinstance(sv, list) or not sv or len(set(sv)) != len(sv):
        err(f"{ou} : « services » doit être une liste non vide sans doublon")
    elif any(s not in SERVICES_CONNUS for s in sv):
        err(f"{ou} : service(s) inconnu(s) {[s for s in sv if s not in SERVICES_CONNUS]} (voir tools/taguer_services.py)")
    if q["sujet"] not in cours:
        err(f"{ou} : sujet « {q['sujet']} » absent de cours.json")

    n_choix = {"unique": 4, "multiple": 5}.get(q["type"])
    if n_choix is None:
        err(f"{ou} : type invalide « {q['type']} »")
        continue
    if len(q["choix"]) != n_choix:
        err(f"{ou} : {q['type']} doit avoir {n_choix} choix (a {len(q['choix'])})")
    if len(q["explications"]) != n_choix:
        err(f"{ou} : {q['type']} doit avoir {n_choix} explications (a {len(q['explications'])})")
    attendu = 1 if q["type"] == "unique" else q["nbReponses"]
    if q["type"] == "unique" and q["nbReponses"] != 1:
        err(f"{ou} : nbReponses doit valoir 1 pour une question unique")
    if q["type"] == "multiple":
        if q["nbReponses"] not in (2, 3):
            err(f"{ou} : nbReponses doit valoir 2 ou 3")
        mot = {2: "DEUX", 3: "TROIS"}.get(q["nbReponses"], "?")
        if f"Choisissez {mot} réponses" not in q["question"]:
            err(f"{ou} : la question doit contenir « (Choisissez {mot} réponses.) »")
    bonnes = q["bonnes"]
    if len(bonnes) != attendu or len(set(bonnes)) != len(bonnes):
        err(f"{ou} : {attendu} bonne(s) réponse(s) distincte(s) attendue(s), trouvé {bonnes}")
    if any(not isinstance(b, int) or not 0 <= b < n_choix for b in bonnes):
        err(f"{ou} : index de bonne réponse hors limites {bonnes}")
    if any(not str(t).strip() for t in q["choix"] + q["explications"] + [q["astuce"], q["scenario"], q["question"]]):
        err(f"{ou} : texte vide")
    if len(set(map(normaliser, q["choix"]))) != len(q["choix"]):
        err(f"{ou} : deux choix identiques")

    # --- Calibrage « niveau examen réel » ---
    if re.search(r"\bquel(le)? service\b", q["question"], re.I):
        err(f"{ou} : question de définition interdite (« Quel service… »)")
    if len(re.findall(r"[.!?](\s|$)", q["scenario"])) < 3:
        err(f"{ou} : scénario trop court (3 à 6 phrases attendues)")
    longueurs = [len(c) for c in q["choix"]]
    if min(longueurs) and max(longueurs) / min(longueurs) > RATIO_MAX:
        err(f"{ou} : longueurs de réponses trop inégales ({min(longueurs)} à {max(longueurs)} caractères, ratio max {RATIO_MAX})")
    plus_longue = max(range(n_choix), key=lambda k: longueurs[k]) if len(longueurs) == n_choix else -1
    if plus_longue in bonnes:
        bonne_plus_longue.append(qid)

    cle = normaliser(q["scenario"])
    if cle in scenarios:
        err(f"{ou} : scénario identique à {scenarios[cle]}")
    else:
        scenarios[cle] = ou

for qid, n in ids.items():
    if n > 1:
        err(f"id en double : {qid} ({n} fois)")

sujets_utilises = {q.get("sujet") for q in questions}


def tableau(titre, compteur, total, ordre=None, cible=None):
    print(f"\n{titre}")
    for cle in ordre or sorted(compteur):
        n = compteur.get(cle, 0)
        pct = 100 * n / total if total else 0
        extra = f"  (cible {cible[cle]} %)" if cible else ""
        print(f"  {str(cle):<18} {n:>5}  {pct:5.1f} %{extra}")


total = len(questions)
print(f"Questions : {total}  |  Lots : {len(sur_disque)}  |  Sujets de cours : {len(cours)} (dont {len(sujets_utilises)} utilisés)")
tableau("Par domaine", Counter(q.get("domaine") for q in questions), total, [1, 2, 3, 4], CIBLE_DOMAINES)
tableau("Par type", Counter(q.get("type") for q in questions), total, ["unique", "multiple"])
tableau("Par difficulté", Counter(q.get("difficulte") for q in questions), total, [1, 2, 3], CIBLE_DIFFICULTE)
part = len(bonne_plus_longue) / total if total else 0
print(f"\nBonne réponse = la plus longue : {len(bonne_plus_longue)} / {total} ({100 * part:.0f} %, max {100 * PART_PLUS_LONGUE:.0f} %)")
if total >= 10 and part > PART_PLUS_LONGUE:
    err(f"la bonne réponse est trop souvent la plus longue ({100 * part:.0f} %) : {', '.join(bonne_plus_longue)}")
positions = Counter("ABCDE"[b] for q in questions for b in q.get("bonnes", []) if isinstance(b, int) and 0 <= b < 5)
tableau("Position des bonnes réponses", positions, sum(positions.values()), list("ABCDE"))
tableau("Par sujet", Counter(q.get("sujet") for q in questions), total)
tableau("Par service (questions qui le citent)", Counter(s for q in questions for s in q.get("services", [])), total)

# --- Cours (app/data/cours/*.json) ---
DOSSIER_COURS = DATA / "cours"
SOURCES = {unicodedata.normalize("NFC", f.name) for f in (RACINE / "sources").glob("*.pdf")}
CHAMPS_SECTION = ["id", "titre", "intro", "notions", "pieges", "sources", "quiz"]
index_cours = charger(DOSSIER_COURS / "index.json") if (DOSSIER_COURS / "index.json").exists() else None
ids_sections = Counter()
if index_cours:
    print("\nCours")
    for nom in index_cours.get("domaines", []):
        dom = charger(DOSSIER_COURS / nom)
        if dom is None:
            continue
        if dom.get("domaine") not in (1, 2, 3, 4):
            err(f"cours/{nom} : « domaine » doit valoir 1 à 4")
        for sec in dom.get("sections", []):
            ou = f"cours/{nom} {sec.get('id', '?')}"
            manquants = [c for c in CHAMPS_SECTION if c not in sec]
            if manquants:
                err(f"{ou} : champs manquants {manquants}")
                continue
            ids_sections[sec["id"]] += 1
            for n in sec["notions"]:
                if not n.get("titre") or not n.get("points"):
                    err(f"{ou} : chaque notion doit avoir un titre et des points")
            for src in sec["sources"]:
                fichier = unicodedata.normalize("NFC", src.split(" — ")[0].strip())
                if fichier not in SOURCES:
                    err(f"{ou} : source « {fichier} » absente du dossier sources")
            sch = sec.get("schema")
            if sch and (not sch.get("titre") or not sch.get("etapes")):
                err(f"{ou} : le schéma doit avoir un titre et des étapes")
            qz = sec["quiz"]
            ids_quiz = set(qz.get("ids", []))
            pool = [q for q in questions if q.get("id") in ids_quiz
                    or (q.get("sujet") in qz.get("sujets", []) and (not qz.get("domaines") or q.get("domaine") in qz["domaines"]))]
            if len(pool) < 10:
                err(f"{ou} : seulement {len(pool)} question(s) pour le quiz (10 attendues)")
            print(f"  {sec['id']:<16} {len(pool):>4} questions · {sec['titre']}")
for sid, n in ids_sections.items():
    if n > 1:
        err(f"cours : id de section en double « {sid} »")

if erreurs:
    print(f"\n❌ {len(erreurs)} erreur(s) :")
    for e in erreurs:
        print("  -", e)
    sys.exit(1)
print("\n✅ Aucune erreur.")
