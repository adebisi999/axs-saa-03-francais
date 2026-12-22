"""Aide d'écriture des questions d'examen blanc.
Q(domaine, tache, type, difficulte, services, enonce, options, mots, piege, retenir, confondre, doc, confiance)
 type : "u" (une réponse : la 1re option est la bonne) ou "d" (deux réponses : les 2 premières sont les bonnes)
 difficulte : "f", "m" ou "d" (facile, moyenne, difficile)
 options : bonnes options (texte, pourquoi) puis mauvaises (texte, pourquoi, serait_bonne_si)
 L'ordre réel des lettres est tiré au sort par tools/construire_blanc.py (équilibré)."""

def Q(dom, tache, typ, diff, services, enonce, options, mots, piege, retenir, confondre, doc, conf="h"):
    return dict(dom=dom, tache=tache, typ=typ, diff=diff, services=services, enonce=enonce.strip(), options=options,
                mots=mots, piege=piege, retenir=retenir, confondre=confondre, doc=doc, conf=conf)
