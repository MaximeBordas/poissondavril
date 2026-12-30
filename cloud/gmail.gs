/* Poisson d'Avril : dépose dans l'application les nouveaux mails qui parlent d'une absence ou d'un document.
   Programme Google Apps Script, installé dans le compte Gmail de la crèche : lancer « installer » une seule fois.
   Ce programme lit les mails. Il n'en envoie pas, n'en modifie pas et n'en supprime pas.
   Il prépare aussi, en brouillon, le mail des heures de l'équipe que la direction a validées. C'est la direction qui l'envoie.
   Il fabrique lui-même son mot de passe et le garde dans les réglages privés de ce compte Google.
   Tant que la direction n'a pas touché « Accepter le lien » dans l'application, il ne peut rien y déposer. */
const SITE = 'https://creche-poissondavril.web.app/config.js', PROJET = 'poissonavril';
const AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts:';

/* Les mails des 30 derniers jours d'abord, puis les nouveaux toutes les 10 minutes */
function installer() {
  const m = PropertiesService.getUserProperties();
  if (!m.getProperty('acces')) {
    const c = 'lien-gmail-' + Utilities.getUuid().slice(0, 5) + '@creche.invalid', p = Utilities.getUuid() + Utilities.getUuid();
    const r = auth('signUp', c, p);
    m.setProperties({ acces: JSON.stringify({ c, p }), numero: r.localId });
  }
  if (!m.getProperty('depuis')) m.setProperty('depuis', String(Date.now() - 30 * 864e5));
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('relever').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('brouillons').timeBased().everyMinutes(5).create();
  console.log('Installé. Numéro à accepter dans l’application : ' + m.getProperty('numero'));
  relever();
  brouillons();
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
    try {
      ecrire('courrier/etat', { quand: new Date().toISOString(), reste: true }, jeton, true);
    } catch (e) {
      /* Aucun mail n'est essayé avant l'accord de la direction */
      if (!/\(403\)/.test(e.message)) throw e;
      return console.log('En attente de « Accepter le lien » dans l’application : Direction, Réglages, Lien Gmail.');
    }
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

/* Heures de l'équipe : un brouillon par semaine validée, avec le document. Aucun envoi ici. */
function brouillons() {
  const t = Utilities.formatDate(new Date(), 'Europe/Paris', 'HH');
  if (t < '07' || t > '21') return;
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(1000)) return;
  try {
    const jeton = connexion(), base = 'https://firestore.googleapis.com/v1/projects/' + PROJET + '/databases/(default)/documents/envois', H = { Authorization: 'Bearer ' + jeton };
    const r = UrlFetchApp.fetch(base + '?pageSize=100', { headers: H, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return console.log('Heures : lecture refusée (' + r.getResponseCode() + ').');
    for (const d of JSON.parse(r.getContentText()).documents || []) {
      const x = Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, v.stringValue || ''])), id = d.name.split('/').pop();
      let n = null;
      try {
        if (x.etat === 'a-preparer' && x.pdf) n = preparer(x);
        else if (x.etat === 'pret' && parti(x.fil)) n = { etat: 'envoye', pdf: '' };
      } catch (e) { console.log('Heures, ' + id + ' : ' + e.message) }
      if (!n) continue;
      /* Si la direction a modifié la fiche entre-temps, on recommence au prochain passage */
      const q = Object.keys(n).map(k => 'updateMask.fieldPaths=' + k).join('&') + '&currentDocument.updateTime=' + encodeURIComponent(d.updateTime);
      const e = UrlFetchApp.fetch(base + '/' + encodeURIComponent(id) + '?' + q, { method: 'patch', contentType: 'application/json', headers: H, payload: JSON.stringify({ fields: champs(n) }), muteHttpExceptions: true }).getResponseCode();
      console.log('Heures, ' + id + ' : ' + n.etat + ' (' + e + ').');
    }
  } finally {
    verrou.releaseLock();
  }
}
function preparer(x) {
  const ligne = s => String(s).replace(/[\r\n]+/g, ' ').trim(), b64 = s => Utilities.base64Encode(s, Utilities.Charset.UTF_8), plis = s => s.replace(/.{76}/g, '$&\r\n'), sep = 'sep' + Utilities.getUuid();
  const titre = ligne(x.objet).split(/(?<=\s)/).reduce((L, m) => { (L[L.length - 1] + m).length > 30 ? L.push(m) : L[L.length - 1] += m; return L }, ['']).filter(Boolean).map(m => '=?UTF-8?B?' + b64(m) + '?=').join('\r\n ');
  const nom = ligne(x.nom).replace(/["\\]/g, '');
  const mail = ['To: ' + ligne(x.a), 'Subject: ' + titre, 'MIME-Version: 1.0', 'Content-Type: multipart/mixed; boundary="' + sep + '"', '',
    '--' + sep, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', plis(b64(x.texte)),
    '--' + sep, 'Content-Type: application/pdf; name="' + nom + '"', 'Content-Disposition: attachment; filename="' + nom + '"', 'Content-Transfer-Encoding: base64', '', plis(x.pdf),
    '--' + sep + '--', ''].join('\r\n');
  const corps = { message: { raw: Utilities.base64EncodeWebSafe(mail) } };
  let b = null;
  /* Heures corrigées : le même brouillon est remplacé, s'il existe encore */
  if (x.brouillon) try { b = Gmail.Users.Drafts.update(corps, 'me', x.brouillon) } catch (e) { b = null }
  b = b || Gmail.Users.Drafts.create(corps, 'me');
  return { etat: 'pret', brouillon: b.id, fil: b.message.threadId, lien: 'https://mail.google.com/mail/?authuser=' + Session.getEffectiveUser().getEmail() + '#drafts?compose=' + b.message.id };
}
function parti(fil) {
  if (!fil) return false;
  try { return (Gmail.Users.Threads.get('me', fil, { format: 'minimal' }).messages || []).some(m => (m.labelIds || []).includes('SENT')) } catch (e) { return false }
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

function auth(quoi, email, password) {
  const cle = (UrlFetchApp.fetch(SITE, { method: 'get' }).getContentText().match(/apiKey:\s*"([^"]+)"/) || [])[1];
  const r = UrlFetchApp.fetch(AUTH + quoi + '?key=' + cle, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ email, password, returnSecureToken: true }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Connexion à l’application refusée (' + r.getResponseCode() + ').');
  return JSON.parse(r.getContentText());
}
function connexion() {
  const a = JSON.parse(PropertiesService.getUserProperties().getProperty('acces'));
  return auth('signInWithPassword', a.c, a.p).idToken;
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
