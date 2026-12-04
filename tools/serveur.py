"""Serveur local du QCM : sert le dossier app/ sur le réseau, sans cache périmé."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
DOSSIER = Path(__file__).resolve().parent.parent / "app"


class SansCachePerime(SimpleHTTPRequestHandler):
    def end_headers(self):
        # Le navigateur doit revérifier chaque fichier avant de réutiliser sa copie.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


class Serveur(ThreadingHTTPServer):
    # Sous Windows, la réutilisation d'adresse laisse démarrer plusieurs serveurs sur le même port.
    allow_reuse_address = sys.platform != "win32"


if __name__ == "__main__":
    try:
        serveur = Serveur(("0.0.0.0", PORT), partial(SansCachePerime, directory=str(DOSSIER)))
    except OSError:
        sys.exit(f"Le port {PORT} est déjà utilisé : un serveur tourne sans doute dans une autre fenêtre.")
    with serveur:
        try:
            serveur.serve_forever()
        except KeyboardInterrupt:
            pass
