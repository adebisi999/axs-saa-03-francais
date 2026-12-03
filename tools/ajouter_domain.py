"""Ajoute le champ « domain » (nom du domaine SAA-C03) aux questions : python tools/ajouter_domain.py

Le nom est déduit du champ numérique « domaine » (1 à 4). Les questions qui ont déjà
« domain » ne sont pas modifiées. Insertion en texte, juste après « domaine », pour garder la mise en forme.
"""
import json
import pathlib
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")
DOSSIER = pathlib.Path(__file__).resolve().parent.parent / "app" / "data" / "questions"
NOMS = {1: "Sécurité", 2: "Résilience", 3: "Performance", 4: "Coûts"}

total = ajoutes = 0
for chemin in sorted(DOSSIER.glob("lot-*.json")):
    texte = chemin.read_text(encoding="utf-8")
    questions = json.loads(texte)
    marques = list(re.finditer(r'"domaine": ([1-4]),(\n| )', texte))
    if len(marques) != len(questions):
        print(f"⚠ {chemin.name} : format inattendu, ignoré")
        continue
    morceaux, pos = [], 0
    for q, m in zip(questions, marques):
        total += 1
        if "domain" in q:
            continue
        ajoutes += 1
        morceaux.append(texte[pos:m.end()])
        pos = m.end()
        nom = json.dumps(NOMS[q["domaine"]], ensure_ascii=False)
        if m.group(2) == " ":
            morceaux.append(f'"domain": {nom}, ')
        else:
            retrait = re.search(r'([ \t]*)"domaine"', texte[texte.rfind("\n", 0, m.start()) + 1:m.end()]).group(1)
            morceaux.append(f'{retrait}"domain": {nom},\n')
    morceaux.append(texte[pos:])
    nouveau = "".join(morceaux)
    if nouveau != texte:
        json.loads(nouveau)
        chemin.write_text(nouveau, encoding="utf-8")
print(f"{ajoutes} question(s) complétée(s) sur {total}.")
