"""Fabrique maquette/site/ (démonstration avec des enfants inventés, non publiée) à partir de web/.

Après chaque changement :      python3 maquette/generer.py
Changer le mot de passe :      python3 maquette/generer.py --mot-de-passe
"""
import getpass, hashlib, json, re, secrets, shutil, sys
from pathlib import Path

R = Path(__file__).resolve().parent.parent
D = R / "maquette/site"
A = R / "maquette/acces.txt"  # nom, sel et empreinte ; jamais le mot de passe
if "--mot-de-passe" in sys.argv:
    nom = input("Nom du compte : ").strip().lower()
    mdp = getpass.getpass("Nouveau mot de passe : ") if sys.stdin.isatty() else input()
    if not nom or len(mdp) < 12:
        raise SystemExit("Il faut un nom et un mot de passe d'au moins 12 caractères.")
    sel = secrets.token_hex(16)
    A.write_text("\n".join([nom, sel, hashlib.pbkdf2_hmac("sha256", mdp.encode(), sel.encode(), 600000).hex()]) + "\n", "utf-8")
nom, sel, empreinte = A.read_text("utf-8").split("\n")[:3]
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
# Sans connexion dans cet onglet, app.html renvoie à la page de connexion
remplace(r'<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex"><script>if(sessionStorage.getItem("maquette")!==' + json.dumps(empreinte) + '){document.documentElement.hidden=true;location.replace("./")}</script>')
(D / "app.html").write_text(h, "utf-8")

h = (R / "web/connexion.html").read_text("utf-8")
remplace(r'<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex"><link rel="icon" href="icone.png">')
remplace(r'<p class="mut" id="eq">.*?</details>', '<p class="mut">Site de démonstration : les enfants sont inventés. Le mot de passe est donné par la direction.</p>')
remplace(r'<script src="pages\.js">', '<script src="connexion.js">')
(D / "index.html").write_text(h, "utf-8")
shutil.copy(R / "web/pages.css", D)
j = (R / "maquette/connexion.js").read_text("utf-8")
(D / "connexion.js").write_text(j.replace("/*ACCES*/null", json.dumps({"nom": nom, "sel": sel, "empreinte": empreinte}, ensure_ascii=False)), "utf-8")
