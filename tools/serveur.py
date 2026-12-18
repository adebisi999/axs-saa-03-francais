"""Serveur local du QCM : sert le dossier app/ sur le réseau, sans cache périmé.

Il garde aussi la progression sur le PC, pour ne jamais la perdre :
  PUT /sauvegarde/<appareil>  enregistre la progression d'un navigateur (sauvegardes/<appareil>.json)
                              et une copie par jour (sauvegardes/historique/, 60 jours gardés) ;
  GET /sauvegarde             renvoie la sauvegarde la plus récente, tous appareils confondus.
Et il relie tes appareils (iPhone, tablette) avec un code secret (en-tête X-Code-Synchro) :
  GET /api/progression        la progression commune à ce code (404 s'il n'y en a pas encore) ;
  PUT /api/progression        l'enregistre (sauvegardes/synchro/), après fusion faite par le navigateur.
Le code n'est jamais écrit en clair : le nom du fichier est son empreinte SHA-256.
Le dossier sauvegardes/ est hors de app/ : il n'est ni servi comme fichier, ni publié.
"""
import hashlib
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
SYNCHRO = SAUVEGARDES / "synchro"
CODE = re.compile(r"^[a-z0-9]{4}(-[a-z0-9]{4}){4}$")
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

    def fichier_synchro(self):
        code = self.headers.get("X-Code-Synchro") or ""
        return SYNCHRO / (hashlib.sha256(code.encode()).hexdigest() + ".json") if CODE.match(code) else None

    def lire_progression(self):
        """Corps de la requête s'il s'agit d'une progression du QCM, sinon None (réponse 400 déjà envoyée)."""
        taille = int(self.headers.get("Content-Length") or 0)
        if not 0 < taille <= TAILLE_MAX:
            self.repondre(400, b'{"erreur":"requete refusee"}')
            return None
        brut = self.rfile.read(taille)
        try:
            donnees = json.loads(brut)
            if donnees.get("application") != "qcm-saa" or not isinstance(donnees.get("etat"), dict):
                raise ValueError
        except ValueError:
            self.repondre(400, b'{"erreur":"progression illisible"}')
            return None
        return brut

    @staticmethod
    def ecrire(cibles, brut):
        with VERROU:
            HISTORIQUE.mkdir(parents=True, exist_ok=True)
            for cible in cibles:
                cible.parent.mkdir(parents=True, exist_ok=True)
                temp = cible.with_suffix(".tmp")
                temp.write_bytes(brut)
                temp.replace(cible)  # écriture complète ou rien : jamais de fichier à moitié écrit
            limite = time.time() - JOURS_GARDES * 86400
            for vieux in HISTORIQUE.glob("*.json"):
                if vieux.stat().st_mtime < limite:
                    vieux.unlink()

    def do_GET(self):
        chemin = self.path.split("?")[0]
        if chemin == "/api/progression":
            fichier = self.fichier_synchro()
            if not fichier:
                return self.repondre(400, b'{"erreur":"code invalide"}')
            with VERROU:
                contenu = fichier.read_bytes() if fichier.exists() else None
            return self.repondre(200, contenu) if contenu else self.repondre(404, b'{"erreur":"aucune progression pour ce code"}')
        if chemin != "/sauvegarde":
            return super().do_GET()
        with VERROU:
            fichiers = sorted(SAUVEGARDES.glob("*.json"), key=lambda f: f.stat().st_mtime, reverse=True)
            contenu = fichiers[0].read_bytes() if fichiers else None
        if contenu is None:
            return self.repondre(404, b'{"erreur":"aucune sauvegarde"}')
        self.repondre(200, contenu)

    def do_PUT(self):
        if self.path.split("?")[0] == "/api/progression":
            fichier = self.fichier_synchro()
            if not fichier:
                return self.repondre(400, b'{"erreur":"code invalide"}')
            brut = self.lire_progression()
            if brut is None:
                return
            self.ecrire((fichier, HISTORIQUE / f"{date.today()}_synchro-{fichier.stem[:12]}.json"), brut)
            return self.repondre(200, b'{"ok":true}')
        trouve = APPAREIL.match(self.path)
        if not trouve:
            return self.repondre(400, b'{"erreur":"requete refusee"}')
        brut = self.lire_progression()
        if brut is None:
            return
        appareil = trouve.group(1)
        self.ecrire((SAUVEGARDES / f"{appareil}.json", HISTORIQUE / f"{date.today()}_{appareil}.json"), brut)
        self.repondre(200, b'{"ok":true}')

    def log_message(self, format, *args):
        if "/sauvegarde" not in self.path and "/api/" not in self.path:  # pas une ligne à chaque carte notée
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
