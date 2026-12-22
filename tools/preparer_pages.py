"""Fabrique le dossier publication/ : une copie du site partageable, sans contenu tiers.

Seuls l'application, les nouvelles leçons (avec leurs questions) et les jeux sont copiés, d'après
une liste fermée. L'ancienne banque de questions, les anciens cours et les fiches, qui ont
été vérifiés ou rédigés à partir de documents tiers, restent sur le PC.
Le script contrôle ensuite la copie et s'arrête à la moindre trace de ces documents.
Un éventuel dépôt git dans publication/ est conservé d'une fois sur l'autre.
"""
import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path


sys.stdout.reconfigure(encoding="utf-8")
RACINE = Path(__file__).resolve().parent.parent
SOURCE = RACINE / "app"
SORTIE = RACINE / "publication"
DOCUMENTS = RACINE / "sources"

COPIES = ["index.html", "planning.html", "credits.html", "guides.html", "architecte.html", "architecte.js", "architecte_gouv.js", "data/architecte", "cours", "examen_blanc.html", "examen_blanc.js", "style.css", "app.js", "lecons.js", "schemas.js", "jeux.js", "flashcards.js", "synchro.js", "plan.js", "enrichi.js", "manifest.json", "sw.js", "icons", "data/lecons", "data/questions", "data/index.json", "data/jeux", "data/flashcards.json", "data/flashcards_bonus.json", "data/examen_blanc_1.json", "data/examen_blanc_2.json"]
# Fichiers attendus par l'application, publiés vides.
VIDES = {"data/cours.json": {}, "data/cours/index.json": {"domaines": []}}

INTERDITS = {
    "nom de fichier PDF": r"[\w)]\.pdf\b",
    "éditeur ou auteur tiers": r"tutorials[ _-]?dojo|whizlabs|maarek|datacumulus|jon bonso|mohammed abdullah|exam[ _-]?prepare",
    "titre de document tiers": r"cheat[ _-]?sheet|aide-m[ée]moire|complete[ _-]notes|study[ _-]guide|cloudops engineer",
    "identifiant d'une ancienne question": r"\bD[1-4]-\d{4}\b",
    "adresse e-mail": r"[\w.+-]+@[\w-]+\.(com|fr|net|org)\b",
    "adresse du réseau local": r"\b192\.168\.\d+\.\d+",
}
SUITE = 8  # nombre de mots consécutifs identiques à un PDF qui est signalé


def fichiers():
    return sorted(f for f in SORTIE.rglob("*") if f.is_file() and ".git" not in f.relative_to(SORTIE).parts)


def mots(texte):
    plat = unicodedata.normalize("NFD", texte.lower()).encode("ascii", "ignore").decode()
    return re.findall(r"[a-z0-9]+", plat)


def chaines(objet):
    if isinstance(objet, str):
        yield objet
    elif isinstance(objet, dict):
        for v in objet.values():
            yield from chaines(v)
    elif isinstance(objet, list):
        for v in objet:
            yield from chaines(v)


def construire():
    SORTIE.mkdir(exist_ok=True)
    for element in SORTIE.iterdir():
        if element.name == ".git":
            continue
        shutil.rmtree(element) if element.is_dir() else element.unlink()
    for nom in COPIES:
        origine, cible = SOURCE / nom, SORTIE / nom
        if not origine.exists() and nom.startswith("data/examen_blanc_"):
            continue  # examen blanc pas encore écrit : il n'est pas publié
        cible.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(origine, cible) if origine.is_dir() else shutil.copy2(origine, cible)
    for nom, contenu in VIDES.items():
        cible = SORTIE / nom
        cible.parent.mkdir(parents=True, exist_ok=True)
        cible.write_text(json.dumps(contenu), encoding="utf-8")
    page = SORTIE / "index.html"
    html = page.read_text(encoding="utf-8")
    # Demande aux moteurs de recherche de ne pas référencer le site.
    page.write_text(html.replace("<title>", '<meta name="robots" content="noindex">\n  <title>', 1), encoding="utf-8")
    (SORTIE / ".nojekyll").write_text("", encoding="utf-8")


def controler():
    erreurs = []
    for f in fichiers():
        if f.suffix.lower() == ".pdf":
            erreurs.append(f"fichier PDF présent : {f.name}")
            continue
        if f.suffix.lower() == ".png":
            continue
        texte = f.read_text(encoding="utf-8")
        for nature, motif in INTERDITS.items():
            if f.name == "credits.html" and nature == "titre de document tiers":
                continue  # la page Crédits cite, comme l'exigent les licences, les titres des dépôts d'origine
            trouve = re.search(motif, texte, re.IGNORECASE)
            if trouve:
                erreurs.append(f"{f.relative_to(SORTIE)} : {nature} (« {trouve.group(0)} »)")
    return erreurs


def comparer_aux_documents():
    """Suites de mots communes avec le texte des PDF, quand il est disponible sur ce PC."""
    textes = list(DOCUMENTS.glob("txt/*.txt"))
    if not textes:
        return None
    connues = set()
    for f in textes:
        m = mots(f.read_text(encoding="utf-8", errors="ignore"))
        connues.update(tuple(m[i:i + SUITE]) for i in range(len(m) - SUITE + 1))
    communes = []
    for f in sorted([*(SORTIE / "data" / "lecons").glob("*.json"), *(SORTIE / "data" / "jeux").glob("*.json"),
                     SORTIE / "data" / "flashcards.json", SORTIE / "data" / "flashcards_bonus.json"]):
        for chaine in chaines(json.loads(f.read_text(encoding="utf-8"))):
            m = mots(chaine)
            trouve = next((m[i:i + SUITE] for i in range(len(m) - SUITE + 1) if tuple(m[i:i + SUITE]) in connues), None)
            if trouve:
                communes.append(f"{f.name} : {' '.join(trouve)}")
    return len(textes), communes


def main():
    construire()
    erreurs = controler()
    if erreurs:
        sys.exit("PUBLICATION REFUSÉE :\n  - " + "\n  - ".join(erreurs))
    lecons = [json.loads((SORTIE / "data/lecons" / n).read_text(encoding="utf-8"))
              for n in json.loads((SORTIE / "data/lecons/index.json").read_text(encoding="utf-8"))["lecons"]]
    print(f"{len(fichiers())} fichiers prêts dans {SORTIE}")
    print(f"{len(lecons)} leçons, {sum(len(l['questions']) for l in lecons)} questions publiées")
    jeux = [json.loads((SORTIE / "data/jeux" / n).read_text(encoding="utf-8"))
            for n in json.loads((SORTIE / "data/jeux/index.json").read_text(encoding="utf-8"))["fichiers"]]
    print(f"Jeux : {sum(len(j['A']) + len(j['B']) for j in jeux)} cartes et {sum(len(j['C']) for j in jeux)} scénarios")
    print("Contrôle : aucun nom de PDF, auteur tiers, ancienne question, e-mail ou adresse locale.")
    comparaison = comparer_aux_documents()
    if comparaison is None:
        print("Texte des PDF absent : comparaison phrase à phrase non faite.")
    else:
        nombre, communes = comparaison
        print(f"Comparaison avec {nombre} documents : {len(communes)} passage(s) de {SUITE} mots identiques.")
        for c in communes:
            print("  -", c)


if __name__ == "__main__":
    main()
