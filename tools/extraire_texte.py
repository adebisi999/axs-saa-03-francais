"""Extrait le texte de chaque PDF de ./sources vers ./sources/txt/<nom>.txt (pour grep)."""
import pathlib
import pymupdf

racine = pathlib.Path(__file__).resolve().parent.parent
src = racine / "sources"
out = src / "txt"
out.mkdir(exist_ok=True)

for pdf in sorted(src.glob("*.pdf")):
    cible = out / (pdf.stem + ".txt")
    with pymupdf.open(pdf) as doc:
        texte = "\n".join(f"\n=== page {i + 1} ===\n" + page.get_text() for i, page in enumerate(doc))
        cible.write_text(texte, encoding="utf-8")
        print(f"{pdf.name}: {doc.page_count} pages, {len(texte):,} caracteres")
