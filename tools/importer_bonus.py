"""Importe les cartes bonus (bonus/*.txt, format Anki séparé par tabulations) dans app/data/flashcards_bonus.json.

- Les lignes d'en-tête commencent par « # » et sont ignorées.
- Chaque ligne de carte doit avoir exactement 3 colonnes : recto, verso, étiquettes.
- L'identifiant d'une carte = préfixe du paquet + empreinte du recto (SHA-1) : il ne change pas
  quand on relance le script, donc la progression déjà enregistrée n'est jamais réinitialisée.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
RACINE = Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "bonus"
SORTIE = RACINE / "app" / "data" / "flashcards_bonus.json"
PAQUETS = [
    ("b1", "Bonus 1 Sigles", "B1_Sigles.txt"),
    ("b2", "Bonus 2 Scénarios courts", "B2_Scenarios_courts.txt"),
    ("b3", "Bonus 3 Mes erreurs", "B3_Mes_erreurs_modele.txt"),
]
BALISES_OK = {"b", "i", "br"}


def lire(fichier):
    cartes, vus = [], set()
    texte = (DOSSIER / fichier).read_text(encoding="utf-8-sig")
    for n, ligne in enumerate(texte.splitlines(), 1):
        if not ligne.strip() or ligne.startswith("#"):
            continue
        colonnes = ligne.split("\t")
        if len(colonnes) != 3:
            sys.exit(f"{fichier} ligne {n} : {len(colonnes)} colonnes au lieu de 3")
        recto, verso, tag = (c.strip() for c in colonnes)
        if not recto or not verso:
            sys.exit(f"{fichier} ligne {n} : recto ou verso vide")
        for html in (recto, verso):
            for balise in re.findall(r"</?\s*([a-zA-Z0-9]+)[^>]*>", html):
                if balise.lower() not in BALISES_OK:
                    sys.exit(f"{fichier} ligne {n} : balise <{balise}> non autorisée (seulement b, i, br)")
        empreinte = hashlib.sha1(recto.encode("utf-8")).hexdigest()[:8]
        if empreinte in vus:
            sys.exit(f"{fichier} ligne {n} : recto en double")
        vus.add(empreinte)
        cartes.append({"id": empreinte, "q": recto, "b": verso, "tag": tag})
    return cartes


def main():
    paquets = []
    for pid, nom, fichier in PAQUETS:
        cartes = lire(fichier)
        for c in cartes:
            c["id"] = f"{pid}-{c['id']}"
        paquets.append({"id": pid, "nom": nom, "cartes": cartes})
        print(f"{nom} : {len(cartes)} cartes")
    SORTIE.write_text(json.dumps({"paquets": paquets}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Total : {sum(len(p['cartes']) for p in paquets)} cartes -> {SORTIE.relative_to(RACINE)}")


if __name__ == "__main__":
    main()
