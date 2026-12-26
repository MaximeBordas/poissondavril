"""Fabrique docs/ (la maquette pour GitHub Pages) à partir de web/. Lancer après chaque changement : python3 maquette/generer.py"""
import re, shutil
from pathlib import Path

R = Path(__file__).resolve().parent.parent
D = R / "docs"
shutil.rmtree(D, ignore_errors=True)
shutil.copytree(R / "web/lib", D / "lib")
shutil.copy(R / "web/app.js", D)
shutil.copy(R / "web/icone.png", D)
shutil.copy(R / "maquette/demo.js", D)
(D / ".nojekyll").touch()

h = (R / "web/index.html").read_text("utf-8")


def remplace(motif, par):
    global h
    h, n = re.subn(motif, lambda m: par, h, count=1)
    if n != 1:
        raise SystemExit("introuvable dans web/index.html : " + motif)


remplace(r"<title>.*?</title>", '<title>Maquette Poisson d’Avril</title><link rel="icon" href="icone.png">')
remplace(r'<meta name="claude:search".*?>', '<meta name="description" content="Maquette d’une application de transmissions pour une crèche, avec des enfants inventés.">')
remplace(r"#barre\{", "#demo{margin:0;background:#3d6b70;color:#fff;padding:8px max(16px,calc((100vw - 1240px)/2 + 16px));font-size:15px}#barre{")
remplace(r'<script src="app\.js" defer>', '<script src="demo.js" defer></script>\n<script src="app.js" defer>')
(D / "index.html").write_text(h, "utf-8")
