"""Ajoute des sections à la fin de leçons : le texte arrive sur l'entrée standard, « === 2.1 » puis la section."""
import pathlib
import sys

R = pathlib.Path(__file__).resolve().parent / "lecons_src"
for bloc in sys.stdin.buffer.read().decode("utf-8").split("=== ")[1:]:
    lid, texte = bloc.split("\n", 1)
    p = R / f"{lid.strip()}.txt"
    s = p.read_text(encoding="utf-8")
    assert "\n@schema 1" in s, lid
    p.write_text(s.replace("\n@schema 1", "\n" + texte.strip() + "\n\n@schema 1", 1), encoding="utf-8")
