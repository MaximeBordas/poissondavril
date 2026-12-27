"""Écrit docs/actus.json : titres et liens d'actualités pour Direction. Lancé chaque matin par GitHub avant la publication.

On ne reprend que le titre, le lien et la source. Une source qui ne répond pas garde ses titres de la veille.
caf.fr refuse la lecture automatique : l'application y renvoie par un lien, et marque « CAF » les titres qui en parlent.
"""
import datetime, html, json, re, sys, urllib.request
from email.utils import parsedate_to_datetime
from pathlib import Path

SORTIE = Path(__file__).resolve().parent.parent / "docs/actus.json"
SITE = "https://creche-poissondavril.web.app/actus.json"
PROS = "https://www.lesprosdelapetiteenfance.fr/"
SUJETS = re.compile(r"cr[èe]che|petite enfance|jeunes? enfants?|enfance|parental|famille|\bcaf\b|cnaf|assistante? maternelle|bébé|naissance|\bpmi\b", re.I)


def lire(u):
    r = urllib.request.Request(u, headers={"User-Agent": "poissondavril-actus/1.0"})
    with urllib.request.urlopen(r, timeout=20) as f:
        return f.read(3_000_000).decode("utf-8", "replace")


def propre(t):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", t))).strip()[:200]


def pros(page, genre, n):
    """Chaque article de la page : <a href title class="ghostlink">, l'ordre des attributs peut changer."""
    L = []
    corps = lire(PROS + page).split('id="content"', 1)[-1]
    for a in re.findall(r"<a\b[^>]*ghostlink[^>]*>", corps):
        u, t = re.search(r'href="([^"]+)"', a), re.search(r'title="([^"]+)"', a)
        if u and t and u[1].startswith(PROS) and all(x["u"] != u[1] for x in L):
            L.append({"t": propre(t[1]), "u": u[1], "s": "Les Pros de la Petite Enfance", "g": genre})
    if not L:
        raise ValueError("aucun article trouvé")
    return L[:n]


MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()


def a_venir(L):
    """Le titre commence par la date (« 14 décembre 2026 : … ») : on garde ce qui n'est pas passé."""
    R = []
    for x in L:
        m = re.search(rf"(\d{{1,2}})(?:er)? ({'|'.join(MOIS)}) (20\d\d)", x["t"])
        if m and (d := datetime.date(int(m[3]), MOIS.index(m[2]) + 1, int(m[1]))) >= datetime.date.today():
            R.append({**x, "d": d.isoformat()})
    return sorted(R, key=lambda x: x["d"])[:6]


def ministere():
    x, L = lire("https://solidarites.gouv.fr/rss.xml"), []
    items = re.findall(r"<item>(.*?)</item>", x, re.S)
    if not items:
        raise ValueError("flux vide")
    for i in items:
        c = {k: (re.search(rf"<{k}>(.*?)</{k}>", i, re.S) or ["", ""])[1].replace("<![CDATA[", "").replace("]]>", "") for k in ("title", "link", "pubDate")}
        t, u = propre(html.unescape(c["title"])), c["link"].strip()
        if SUJETS.search(t) and u.startswith("https://solidarites.gouv.fr/"):
            L.append({"t": t, "u": u, "s": "Ministère des Solidarités", "g": "actu", "d": parsedate_to_datetime(c["pubDate"]).date().isoformat()})
    return L[:5]


SOURCES = {"pros": lambda: pros("actualites/", "actu", 10), "ministere": ministere,
           "agenda": lambda: a_venir(pros("cat/lagenda-des-manifestations/", "agenda", 20))}
try:
    avant = json.loads(lire(SITE)).get("sources", {})
except Exception:
    avant = {}
R = {}
for nom, f in SOURCES.items():
    try:
        R[nom] = f()
    except Exception as e:
        print(f"{nom} : {e}", file=sys.stderr)
        R[nom] = avant.get(nom, [])
for L in R.values():
    for x in L:
        if re.search(r"\bcaf\b|cnaf|\bpsu\b|\bcmg\b|allocations familiales", x["t"], re.I):
            x["caf"] = True
SORTIE.write_text(json.dumps({"maj": datetime.date.today().isoformat(), "sources": R}, ensure_ascii=False, indent=1), "utf-8")
print({k: len(v) for k, v in R.items()})
