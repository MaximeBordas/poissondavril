"""Fabrique docs/ (le site en ligne) à partir de web/ et de cloud/. Lancé par « npm run build » dans cloud/."""
import hashlib, json, re, shutil
from pathlib import Path

C = Path(__file__).resolve().parent
W, D = C.parent / "web", C.parent / "docs"
shutil.rmtree(D, ignore_errors=True)
shutil.copytree(W / "lib", D / "lib")
for f in (W / "app.js", W / "icone.png", W / "icone-512.png", W / "manifest.webmanifest", W / "pages.css", C / "base.js", C / "config.js"):
    shutil.copy(f, D)
(D / ".nojekyll").touch()
# Un numéro par version, pour que les navigateurs ne gardent pas d'anciens fichiers
V = hashlib.sha256(b"".join(f.read_bytes() for f in sorted(D.rglob("*")) if f.is_file())).hexdigest()[:10]

CSP = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; "
       "connect-src 'self' https://*.googleapis.com; base-uri 'none'; form-action 'self'; worker-src 'self'; manifest-src 'self'")
TETE = f'<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="{CSP}"><meta name="robots" content="noindex"><meta name="referrer" content="strict-origin"><link rel="icon" href="icone.png"><link rel="apple-touch-icon" href="icone.png"><link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#fafaf6">'
SCRIPTS = f'<script src="config.js?v={V}"></script><script src="base.js?v={V}"></script>'


def page(source, nom, sortie, *changes):
    h = source.read_text("utf-8")
    for motif, par in ((r"<html ", f'<html data-enligne data-page="{nom}" '), (r'<meta charset="utf-8">', TETE), *changes):
        h, n = re.subn(motif, lambda m: par, h, count=1, flags=re.S)
        if n != 1:
            raise SystemExit(f"introuvable dans {source.name} : {motif}")
    h = h.replace('href="pages.css"', f'href="pages.css?v={V}"')
    (D / sortie).write_text(h, "utf-8")


page(W / "index.html", "app", "app.html",
     (r'<meta name="claude:search".*?">\n', ""),
     (r'<script src="lib/jspdf\.js".*<script src="app\.js" defer></script>', SCRIPTS))
page(W / "connexion.html", "connexion", "index.html",
     (r"<h1>Bonjour !</h1><p>", '<h1 id="bonjour">Bonjour !</h1><p id="intro">'),
     (r'<p class="mut" id="eq">.*?</details>', '<p class="mut" id="aide">Mot de passe oublié ? La direction peut vous créer un nouveau compte.</p>'),
     (r'<script src="pages\.js"></script>', SCRIPTS))
page(C / "comptes.html", "comptes", "comptes.html", (r"<!--marque-->", re.search(r'<p class="marque">.*?</p>', (W / "connexion.html").read_text("utf-8"), re.S)[0]),
     (r"<!--scripts-->", SCRIPTS))

# Copie du site sur l'appareil : l'application s'ouvre même quand internet est coupé
libs = sorted(f"lib/{f.name}" for f in (D / "lib").iterdir())
liste = ["./", "app.html", "icone.png", *(f"{f}?v={V}" for f in ("pages.css", "config.js", "base.js", "app.js", *(l for l in libs if l.endswith(".js")))), *(l for l in libs if not l.endswith(".js"))]
(D / "sw.js").write_text((C / "sw.js").read_text("utf-8").replace("__V__", V).replace("__LISTE__", json.dumps(liste)), "utf-8")
