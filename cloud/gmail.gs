/* Poisson d'Avril : dépose dans l'application les nouveaux mails qui parlent d'une absence ou d'un document.
   Programme Google Apps Script, publié en application web « exécutée en tant qu'utilisateur qui y accède ».
   Le bouton « Connecter Gmail » de l'application ouvre cette page : chaque personne donne accès à son propre Gmail.
   Ce programme lit les mails. Il n'en envoie pas, n'en modifie pas et n'en supprime pas.
   Il ne contient aucun mot de passe : l'accès à l'application arrive dans l'adresse, après le #, et reste
   dans les réglages privés de la personne qui a donné son accord. */
/* Seule destination possible : même avec une fausse adresse, les mails ne peuvent pas partir ailleurs */
const PROJET = 'poissonavril';
let ACCES;
function acces() { return ACCES || (ACCES = JSON.parse(PropertiesService.getUserProperties().getProperty('acces') || 'null') || {}); }

function doGet() {
  /* Redemande l'accord si une case n'a pas été cochée chez Google */
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  return HtmlService.createHtmlOutput(PAGE).setTitle('Connecter Gmail').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function quiSuisJe() { return Session.getEffectiveUser().getEmail(); }

/* Appelé par la page, après « Oui, relier ». Les mails des 30 derniers jours d'abord, puis les nouveaux toutes les 10 minutes */
function relier(a) {
  if (!a || !a.k || !a.c || !a.m) throw new Error('Adresse incomplète. Recommencez depuis l’application.');
  const m = PropertiesService.getUserProperties();
  ACCES = { k: a.k, c: a.c, m: a.m };
  connexion();
  m.setProperty('acces', JSON.stringify(ACCES));
  if (!m.getProperty('depuis')) m.setProperty('depuis', String(Date.now() - 30 * 864e5));
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('relever').timeBased().everyMinutes(10).create();
  relever();
  return true;
}

function arreter() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  PropertiesService.getUserProperties().deleteProperty('acces');
}

const PAGE = `<!doctype html><html lang="fr"><style>body{font:18px/1.5 system-ui,sans-serif;color:#22343c;background:#fbfbf8;max-width:520px;margin:0 auto;padding:32px 20px}h1{font-size:26px}button{font:inherit;font-weight:700;min-height:52px;padding:10px 22px;border:0;border-radius:14px;background:#3c6a70;color:#fff;cursor:pointer}b{overflow-wrap:anywhere}.p{font-size:16px;color:#51646c}</style>
<h1>Poisson d’Avril et Gmail</h1><div id="z" role="status">Un instant…</div>
<script>
const z = document.getElementById('z'), dire = (...L) => z.replaceChildren(...L.map(([t, x, c]) => { const e = document.createElement(t); e.textContent = x; if (c) e.className = c; return e }));
let a = null;
const rate = e => dire(['p', '🚨 ' + (e && e.message || 'Google n’a pas répondu.')], ['p', 'Revenez dans l’application et recommencez.']);
google.script.url.getLocation(l => {
  try { a = JSON.parse(atob(decodeURIComponent(l.hash))) } catch (e) {}
  if (!a) return dire(['p', '✓ Google a bien votre accord.'], ['p', 'Dernière étape : revenez dans l’application et touchez « Terminer ».']);
  google.script.run.withFailureHandler(rate).withSuccessHandler(mail => {
    dire(['p', 'Relier ce Gmail à l’application ?'], ['p', ''], ['button', 'Oui, relier'], ['p', 'Ce n’est pas le Gmail de la crèche ? Fermez cette page. Ouvrez l’application dans une fenêtre privée (Ctrl + Maj + N), puis touchez de nouveau « Connecter Gmail ».', 'p']);
    const b = document.createElement('b'); b.textContent = mail; z.children[1].append(b);
    z.querySelector('button').onclick = () => {
      dire(['p', 'Je cherche les mails des 30 derniers jours… Cela peut prendre quelques minutes. Laissez cette page ouverte.']);
      google.script.run.withFailureHandler(rate).withSuccessHandler(() => dire(['p', '✓ C’est relié.'], ['p', 'Vous pouvez fermer cette page. Les mails sont dans l’application : Direction, Enfants, Messages.'])).relier(a);
    };
  }).quiSuisJe();
});
</script></html>`;

const MOTS = /absen|malad|fievre|gastro|varicelle|bronchi|otite|vomi|contagi|hopital|urgences|conges?\b|vacances|ordonnance|doliprane|medicament|certificat|justificatif|vaccin|rendez-vous|\brdv\b|(sera|viendra|vient|pourra) pas|n'ira pas|reste(ra)? a la maison/;
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const simple = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase();

/* Le message seul, sans les anciens mails recopiés en dessous */
function sansCitation(t) {
  t = '\n' + String(t || '').replace(/\r/g, '');
  for (const r of [/\n[> ]*Le [^\n]{5,200}(\n[^\n]{0,200})?a écrit\s*:/, /\n[> ]*On [^\n]{5,200}(\n[^\n]{0,200})?wrote:/, /\n\s*-{2,} ?(Message|Mail|Original|Forwarded)/i, /\n\s*_{10,}/, /\n\s*\*?(De|From)\s*:\*? /, /\n>/]) {
    const i = t.search(r);
    if (i >= 0) t = t.slice(0, i);
  }
  return t.replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000);
}

function relever() {
  const verrou = LockService.getUserLock();
  if (!verrou.tryLock(1000)) return;
  try {
    const m = PropertiesService.getUserProperties(), debut = Date.now(), moi = Session.getEffectiveUser().getEmail().toLowerCase();
    let depuis = +m.getProperty('depuis'), faits = JSON.parse(m.getProperty('faits') || '[]'), essais = JSON.parse(m.getProperty('essais') || '{}'), n = 0;
    /* Une heure de marge ; « faits » évite les doublons */
    const q = '-in:sent -in:spam -in:trash -category:promotions -category:social after:' + Math.floor((depuis - 36e5) / 1000);
    const T = [];
    for (let i = 0; i < 500; i += 50) {
      const L = GmailApp.search(q, i, 50);
      T.push(...L);
      if (L.length < 50) break;
    }
    const M = T.flatMap(t => t.getMessages()).map(x => ({ x, d: x.getDate().getTime(), id: x.getId() })).filter(o => o.d > depuis - 36e5 && !faits.includes(o.id)).sort((a, b) => a.d - b.d);
    const jeton = connexion();
    let coupe = false;
    for (const o of M) {
      if (Date.now() - debut > 24e4) { coupe = true; break }
      try {
        if (deposer(o.x, o.id, moi, jeton)) n++;
      } catch (e) {
        /* Trois essais, puis on passe au suivant pour ne pas bloquer les autres mails */
        essais[o.id] = (essais[o.id] || 0) + 1;
        console.log('Mail non déposé, essai ' + essais[o.id] + ' : ' + e.message);
        if (essais[o.id] < 3) { coupe = true; break }
      }
      delete essais[o.id];
      depuis = Math.max(depuis, o.d);
      faits = [...faits, o.id].slice(-300);
      m.setProperties({ depuis: String(depuis), faits: JSON.stringify(faits), essais: JSON.stringify(essais) });
    }
    m.setProperty('essais', JSON.stringify(essais));
    ecrire('courrier/etat', { quand: new Date().toISOString(), reste: coupe }, jeton, true);
    console.log(n + ' mail(s) déposé(s).');
  } finally {
    verrou.releaseLock();
  }
}

function deposer(x, id, moi, jeton) {
  const f = x.getFrom(), de = ((f.match(/<([^>]+)>/) || [])[1] || f).trim().toLowerCase();
  if (de === moi) return false;
  const objet = x.getSubject() || '(sans objet)', texte = sansCitation(x.getPlainBody()), P = x.getAttachments({ includeInlineImages: false, includeAttachments: true });
  if (!MOTS.test(simple(objet + ' ' + texte + ' ' + P.map(p => p.getName()).join(' ')))) return false;
  const pj = P.slice(0, 8).map((p, i) => {
    const nom = p.getName().slice(0, 120), type = TYPES.find(t => t === p.getContentType()) || (/\.pdf$/i.test(nom) ? 'application/pdf' : '');
    if (!type || p.getSize() > 8e6) return { nom };
    const lieu = 'mail-' + id + '-' + i, B = p.getBytes(), n = Math.ceil(B.length / 9e5);
    for (let k = 0; k < n; k++) ecrire('prives/' + lieu + '/morceaux/' + k, { o: { octets: Utilities.base64Encode(B.slice(k * 9e5, (k + 1) * 9e5)) } }, jeton, true);
    ecrire('prives/' + lieu, { type, n }, jeton, true);
    return { nom, fichier: { id: 'prives~' + lieu, type } };
  });
  ecrire('messages/g-' + id, {
    qui: f.replace(/<[^>]*>/, '').replace(/"/g, '').trim() || de, de, objet: objet.slice(0, 200), texte,
    recu: Utilities.formatDate(x.getDate(), 'Europe/Paris', "yyyy-MM-dd'T'HH:mm"),
    lien: 'https://mail.google.com/mail/?authuser=' + moi + '#all/' + id, pj, etat: 'nouveau'
  }, jeton);
  return true;
}

function connexion() {
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(acces().k), { method: 'post', contentType: 'application/json', payload: JSON.stringify({ email: acces().c, password: acces().m, returnSecureToken: true }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Connexion à l’application refusée. Refaites le lien : Direction, Réglages, Lien Gmail.');
  return JSON.parse(r.getContentText()).idToken;
}

function valeur(v) {
  if (v && v.octets) return { bytesValue: v.octets };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(valeur) } };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return { integerValue: String(v) };
  if (v && typeof v === 'object') return { mapValue: { fields: champs(v) } };
  return { stringValue: String(v) };
}
function champs(o) { return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valeur(v)])) }

/* « encore » : peut remplacer ce que ce programme a déjà écrit. Sinon, un mail déjà déposé n'est jamais touché. */
function ecrire(chemin, o, jeton, encore) {
  const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJET + '/databases/(default)/documents/' + chemin + (encore ? '' : '?currentDocument.exists=false'), { method: 'patch', contentType: 'application/json', headers: { Authorization: 'Bearer ' + jeton }, payload: JSON.stringify({ fields: champs(o) }), muteHttpExceptions: true }), c = r.getResponseCode();
  if (c === 200 || !encore && c === 409) return;
  throw new Error('écriture refusée (' + c + ')');
}
