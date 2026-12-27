/* Poisson d'Avril : dépose dans l'application les nouveaux mails qui parlent d'une absence ou d'un document.
   À installer une seule fois dans le compte Gmail de la crèche : choisir « installer » en haut, puis « Exécuter ».
   Ce programme lit les mails. Il n'en envoie pas, n'en modifie pas et n'en supprime pas.
   Ne donnez cette page à personne : elle contient le mot de passe du lien. */
const PROJET = '%PROJET%', CLE = '%CLE%', COMPTE = '%COMPTE%', MOT = '%MOT%';
const AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + CLE;
const BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJET + '/databases/(default)/documents';

/* Les mails des 30 derniers jours d'abord, puis les nouveaux toutes les 10 minutes */
function installer() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  const m = PropertiesService.getScriptProperties();
  if (!m.getProperty('depuis')) m.setProperty('depuis', String(Date.now() - 30 * 864e5));
  relever();
  ScriptApp.newTrigger('relever').timeBased().everyMinutes(10).create();
  console.log('C’est installé. Vous pouvez fermer cette page.');
}

function arreter() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  console.log('Le lien est arrêté.');
}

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
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(1000)) return;
  try {
    const m = PropertiesService.getScriptProperties(), debut = Date.now(), moi = Session.getEffectiveUser().getEmail().toLowerCase();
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
  const r = UrlFetchApp.fetch(AUTH, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ email: COMPTE, password: MOT, returnSecureToken: true }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Connexion à l’application refusée. Refaites le lien dans Direction, Réglages, Lien Gmail.');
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
  const r = UrlFetchApp.fetch(BASE + '/' + chemin + (encore ? '' : '?currentDocument.exists=false'), { method: 'patch', contentType: 'application/json', headers: { Authorization: 'Bearer ' + jeton }, payload: JSON.stringify({ fields: champs(o) }), muteHttpExceptions: true }), c = r.getResponseCode();
  if (c === 200 || !encore && c === 409) return;
  throw new Error('écriture refusée (' + c + ')');
}
