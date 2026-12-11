"""Serveur local du QCM : sert le dossier app/ sur le réseau, sans cache périmé.

Il garde aussi la progression sur le PC, pour ne jamais la perdre :
  PUT /sauvegarde/<appareil>  enregistre la progression d'un navigateur (sauvegardes/<appareil>.json)
                              et une copie par jour (sauvegardes/historique/, 60 jours gardés) ;
  GET /sauvegarde             renvoie la sauvegarde la plus récente, tous appareils confondus.
Le dossier sauvegardes/ est hors de app/ : il n'est ni servi comme fichier, ni publié.
"""
import json
import re
import sys
import threading
import time
from datetime import date
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8081
RACINE = Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "app"
SAUVEGARDES = RACINE / "sauvegardes"
HISTORIQUE = SAUVEGARDES / "historique"
JOURS_GARDES = 60
TAILLE_MAX = 10 * 1024 * 1024
APPAREIL = re.compile(r"^/sauvegarde/([a-z0-9-]{8,40})$")
VERROU = threading.Lock()


class SansCachePerime(SimpleHTTPRequestHandler):
    def end_headers(self):
        # Le navigateur doit revérifier chaque fichier avant de réutiliser sa copie.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def repondre(self, code, contenu=b"", type_="application/json"):
        self.send_response(code)
        self.send_header("Content-Type", type_)
        self.send_header("Content-Length", str(len(contenu)))
        self.end_headers()
        self.wfile.write(contenu)

    def do_GET(self):
        if self.path.split("?")[0] != "/sauvegarde":
            return super().do_GET()
        with VERROU:
            fichiers = sorted(SAUVEGARDES.glob("*.json"), key=lambda f: f.stat().st_mtime, reverse=True)
            contenu = fichiers[0].read_bytes() if fichiers else None
        if contenu is None:
            return self.repondre(404, b'{"erreur":"aucune sauvegarde"}')
        self.repondre(200, contenu)

    def do_PUT(self):
        trouve = APPAREIL.match(self.path)
        taille = int(self.headers.get("Content-Length") or 0)
        if not trouve or not 0 < taille <= TAILLE_MAX:
            return self.repondre(400, b'{"erreur":"requete refusee"}')
        brut = self.rfile.read(taille)
        try:
            donnees = json.loads(brut)
            if donnees.get("application") != "qcm-saa" or not isinstance(donnees.get("etat"), dict):
                raise ValueError
        except ValueError:
            return self.repondre(400, b'{"erreur":"progression illisible"}')
        appareil = trouve.group(1)
        with VERROU:
            HISTORIQUE.mkdir(parents=True, exist_ok=True)
            for cible in (SAUVEGARDES / f"{appareil}.json", HISTORIQUE / f"{date.today()}_{appareil}.json"):
                temp = cible.with_suffix(".tmp")
                temp.write_bytes(brut)
                temp.replace(cible)  # écriture complète ou rien : jamais de fichier à moitié écrit
            limite = time.time() - JOURS_GARDES * 86400
            for vieux in HISTORIQUE.glob("*.json"):
                if vieux.stat().st_mtime < limite:
                    vieux.unlink()
        self.repondre(200, b'{"ok":true}')

    def log_message(self, format, *args):
        if "/sauvegarde" not in self.path:  # pas une ligne à chaque carte notée
            super().log_message(format, *args)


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
