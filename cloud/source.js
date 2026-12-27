/* Relie l'application à Firebase (comptes et données en ligne). Même contrat que web/local.js.
   La configuration (docs/config.js) est publique par nature : ce sont les règles cloud/firestore.rules qui protègent les données. */
import '../web/lib/badges.js';
import {initializeApp,deleteApp} from 'firebase/app';
import {initializeAuth,setPersistence,browserSessionPersistence,browserLocalPersistence,inMemoryPersistence,onAuthStateChanged,signInWithEmailAndPassword,signOut,reauthenticateWithCredential,EmailAuthProvider,createUserWithEmailAndPassword,updatePassword,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,doc as fdoc,collection as fcol,query,where,orderBy,limit,onSnapshot,getDocFromServer,getDocsFromServer,setDoc,updateDoc,addDoc,writeBatch,runTransaction,FieldPath,Bytes,serverTimestamp,connectFirestoreEmulator} from 'firebase/firestore';

const $=i=>document.getElementById(i),CFG=window.FIREBASE,PAGE=document.documentElement.dataset.page;
const VERSION=new URL(document.currentScript.src).search;
const DOMAINE='@creche.invalid';
/* « Léa B. » devient lea-b@creche.invalid : une étiquette de connexion, jamais une vraie adresse */
const adresse=n=>n.trim().replace(/@creche\.invalid$/i,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+DOMAINE;
const montrer=(t,id='e')=>{const e=$(id);e.textContent=t;e.hidden=!t;if(t)e.scrollIntoView({block:'center'})};
/* Bouton « Afficher » posé dans la case, hors du <label> pour que le nom du champ reste « Mot de passe » */
const cacher=(i,c)=>{i.type=c?'password':'text';const b=i.voir;if(b){b.textContent=c?'Afficher':'Masquer';b.setAttribute('aria-label',(c?'Afficher':'Masquer')+' le mot de passe')}};
const afficheur=i=>{const l=i.closest('label'),w=document.createElement('div'),b=document.createElement('button');w.style.cssText='position:relative';l.before(w);w.append(l,b);b.type='button';b.className='voir';b.style.cssText='position:absolute;right:4px;bottom:4px;min-height:38px;padding:4px 12px;border:0;background:none;text-decoration:underline';i.style.paddingRight='104px';i.voir=b;cacher(i,true);b.onclick=()=>{cacher(i,i.type==='text');i.focus()}};
const mdpFaible=m=>[...m].length<12?'Le mot de passe doit avoir au moins 12 caractères.':new Set(m.toLowerCase()).size<4||/^(motdepasse|password|poisson)/i.test(m)?'Ce mot de passe est trop facile à deviner.':'';
const DITS={'auth/invalid-credential':'Le prénom ou le mot de passe est incorrect.','auth/invalid-email':'Le prénom ou le mot de passe est incorrect.','auth/user-not-found':'Le prénom ou le mot de passe est incorrect.','auth/wrong-password':'Le prénom ou le mot de passe est incorrect.','auth/user-disabled':'Ce compte n’est plus actif.','auth/too-many-requests':'Trop d’essais. Attendez quelques minutes.','auth/network-request-failed':'Pas de connexion à Internet.','auth/email-already-in-use':'Ce nom a déjà servi. Ajoutez l’initiale du nom de famille, ou réactivez l’ancien compte.','permission-denied':'Vous n’avez pas ce droit.','resource-exhausted':'La limite gratuite du jour est atteinte. L’application remarchera demain.','unavailable':'Le serveur ne répond pas. Vérifiez la connexion à Internet.'};
const dire=e=>DITS[e?.code]||e?.dit||'Une erreur est survenue. Recommencez.';

/* L'ancienne adresse renvoie vers la nouvelle */
if(location.hostname==='maximebordas.github.io')location.replace('https://creche-poissondavril.web.app/'+location.pathname.split('/').pop());
else if(!CFG){if(PAGE==='connexion'){$('f').hidden=true;$('aide').hidden=true;$('bonjour').textContent='Bientôt en ligne';$('intro').textContent='L’application n’est pas encore ouverte à cette adresse.'}else location.replace('./')}
else demarrer();

function demarrer(){
const app=initializeApp(CFG),auth=initializeAuth(app,{persistence:[browserSessionPersistence,browserLocalPersistence]}),fs=initializeFirestore(app,{ignoreUndefinedProperties:true});
const emu=a=>connectAuthEmulator(a,'http://127.0.0.1:9099',{disableWarnings:true});
if(CFG.emulateur){emu(auth);connectFirestoreEmulator(fs,'127.0.0.1',8085)}
const delai=(p,ms=10000)=>Promise.race([p,new Promise((_,non)=>setTimeout(()=>non({code:'unavailable'}),ms))]);
const profil=async u=>{const r=fdoc(fs,'comptes',u.uid);let s=await delai(getDocFromServer(r));
 if(!s.exists()&&u.email==='direction'+DOMAINE){await delai(setDoc(r,{nom:'Direction',role:'direction',partage:false,actif:true}));s=await delai(getDocFromServer(r))}
 const d=s.data();if(!d?.actif)throw{dit:'Ce compte n’est pas actif. Demandez à la direction.'};return{...d,uid:u.uid}};
let moi;
const tracer=quoi=>addDoc(fcol(fs,'journal'),{quand:serverTimestamp(),qui:moi.nom,quoi}).catch(()=>{});
const sortir=async()=>{await signOut(auth).catch(()=>{});location.replace('./')};
const verif=async m=>{try{await reauthenticateWithCredential(auth.currentUser,EmailAuthProvider.credential(auth.currentUser.email,m));return true}catch(e){if(/invalid-credential|wrong-password|too-many|missing-password/.test(e.code))return false;throw e}};

if(PAGE==='connexion'){
 afficheur($('mdp'));
 const stop=onAuthStateChanged(auth,async u=>{stop();if(u)try{await profil(u);location.replace('app.html')}catch{await signOut(auth)}});
 $('f').addEventListener('submit',async ev=>{ev.preventDefault();const b=$('f').querySelector('button:not(.voir)');if(b.disabled)return;b.disabled=true;montrer('');cacher($('mdp'),true);
  try{await setPersistence(auth,browserSessionPersistence);const c=await signInWithEmailAndPassword(auth,adresse($('nom').value),$('mdp').value);moi=await profil(c.user);sessionStorage.setItem('arrivee',Date.now());await Promise.race([tracer('connexion'),new Promise(f=>setTimeout(f,2000))]);return location.replace(moi.role==='badgeuse'?'badgeuse.html':'app.html')}
  catch(e){$('mdp').value='';montrer(dire(e));if(auth.currentUser)await signOut(auth).catch(()=>{})}b.disabled=false});
 return}

let ouvert=false;
onAuthStateChanged(auth,async u=>{if(!u)return location.replace('./');if(ouvert)return;ouvert=true;
 try{moi=await profil(u)}catch(e){if(e.dit)return sortir();ouvert=false;const p=document.querySelector('#vue p')||$('x');p.hidden=false;p.textContent=dire(e)+' Rechargez la page.';return}
 /* Compte désactivé par la direction : l'appareil est déconnecté aussitôt */
 onSnapshot(fdoc(fs,'comptes',u.uid),s=>{if(!s.metadata.fromCache&&!s.data()?.actif)sortir()},()=>sortir());
 if(moi.role==='badgeuse'!==(PAGE==='badgeuse'))return location.replace(moi.role==='badgeuse'?'badgeuse.html':'app.html');
 PAGE==='comptes'?comptes():PAGE==='badgeuse'?badgeuse():application()});

/* ---------- Badgeuse : la tablette de l'entrée ----------
   Elle ne lit que les prénoms et les badges. Le code part avec le badge dans la même transaction : ce sont les règles
   qui le comparent, la tablette ne connaît aucun code. Une transaction n'attend pas le retour d'Internet : pas de badge en retard. */
async function badgeuse(){
 /* La tablette reste connectée après un redémarrage */
 setPersistence(auth,browserLocalPersistence).catch(()=>{});
 const paris=o=>new Date().toLocaleString('sv-SE',{timeZone:'Europe/Paris',...o}),jour=()=>paris({dateStyle:'short'}),J=jour(),m=J.slice(0,7);
 const LIEUX=['Moussaillons','Matelots','Pirates','Volante','Cuisine','Direction'],MOT={in:'Arrivée',pause:'Pause',rep:'Fin de pause',out:'Départ',sec:'Changer de section'},FAIT={in:'Bonjour',pause:'Bonne pause',rep:'Bon retour',out:'Bonne soirée',sec:'C’est noté'};
 const SUITE={'':['in'],in:['pause','out','sec'],rep:['pause','out','sec'],pause:['rep','out'],out:['in']},hh=t=>+t.slice(0,2)+'h'+(t.slice(3)==='00'?'':t.slice(3));
 let L=[],B={},P=null,k='',sec='',code='',envoi=false,repos;const faux={},bloque={},elt=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e},bouton=(x,c,f)=>{const b=elt('button',c,x);b.type='button';b.onclick=f;return b};
 const der=c=>B[c]?.t.at(-1),dit=t=>{$('dit').textContent=t;$('dit').hidden=!t};
 const liste=()=>{P=null;clearTimeout(repos);$('perso').hidden=true;$('noms').hidden=$('invite').hidden=false;dit(L.length?'':'Aucun prénom. La direction doit d’abord créer les codes : Direction, Équipe, Badges.');
  $('noms').replaceChildren(...L.map(p=>{const d=der(p.c),b=bouton('','nom '+(d?.k||''),()=>ouvrir(p));b.append(elt('b','',p.n),elt('small','',!d?'':d.k==='out'?'Fini à '+hh(d.h):d.k==='pause'?'En pause depuis '+hh(d.h):'✓ Là'));return b}))};
 const attendre=()=>{clearTimeout(repos);repos=setTimeout(()=>{if(!envoi)liste()},30000)};
 const ouvrir=p=>{P=p;const S=SUITE[der(p.c)?.k||''];k=S.length===1||S[0]==='rep'?S[0]:'';sec=B[p.c]?.s||p.s||LIEUX[0];code='';dit('');$('noms').hidden=$('invite').hidden=true;$('perso').hidden=false;$('qui').textContent=p.n;personne();$('qui').focus()};
 const choix=(id,O,v,f)=>$(id).replaceChildren(...O.map(([x,t])=>{const b=bouton(t,'',()=>{f(x);personne()});b.setAttribute('aria-pressed',x===v);return b}));
 const personne=()=>{attendre();choix('actions',SUITE[der(P.c)?.k||''].map(x=>[x,MOT[x]]),k,x=>{k=x});$('ou').hidden=!['in','sec'].includes(k);choix('secs',LIEUX.map(x=>[x,x]),sec,x=>{sec=x});$('clavier').hidden=!k;points()};
 const points=()=>{$('points').textContent='●'.repeat(code.length)+'○'.repeat(4-code.length);$('points').setAttribute('aria-label',code.length+' chiffre'+(code.length>1?'s':'')+' sur 4')};
 const chiffre=x=>{if(envoi||!P||!k)return;attendre();dit('');code=x==='⌫'?code.slice(0,-1):(code+x).slice(0,4);points();if(code.length===4)envoyer()};
 const envoyer=async()=>{const p=P,r=Math.ceil(((bloque[p.c]||0)-Date.now())/1000);if(r>0){code='';points();return dit(`Trop de codes faux. Attendez ${r} secondes.`)}
  envoi=true;dit('Un instant…');const id=J+'~'+p.c+'~'+fdoc(fcol(fs,'x')).id,s=['in','sec'].includes(k)?sec:B[p.c]?.s||sec,c=code,q=k;code='';points();
  try{if(!navigator.onLine)throw{code:'unavailable'};await delai(runTransaction(fs,async t=>{t.set(fdoc(fs,'essais',id),{code:c});t.set(fdoc(fs,'mois',m,'badges',id),{date:J,c:p.c,n:p.n,s,k:q,quand:serverTimestamp()})},{maxAttempts:1}),15000);
   faux[p.c]=0;liste();dit(`${FAIT[q]} ${p.n} ! ${q==='sec'?'Vous êtes maintenant : '+s:MOT[q]+' à '+hh(paris({timeStyle:'short'}))}.`);$('dit').dataset.bon=1;clearTimeout(repos);repos=setTimeout(()=>{delete $('dit').dataset.bon;if(!P)dit('')},6000)}
  catch(e){delete $('dit').dataset.bon;if(e.code==='permission-denied'){if((faux[p.c]=(faux[p.c]||0)+1)>=3){faux[p.c]=0;bloque[p.c]=Date.now()+60000;tracer('badgeuse, 3 codes faux : '+p.n);dit('3 codes faux. Attendez 1 minute, ou demandez à la direction.')}else dit('Code faux. Recommencez.')}
   else dit('Badge non enregistré : pas de connexion à Internet. Recommencez, ou prévenez la direction.')}
  envoi=false};
 $('clavier').querySelectorAll('button').forEach(b=>b.onclick=()=>chiffre(b.textContent));$('annuler').onclick=liste;
 document.addEventListener('keydown',e=>{if(/^[0-9]$/.test(e.key))chiffre(e.key);else if(e.key==='Backspace')chiffre('⌫');else if(e.key==='Escape'&&P)liste()});
 /* Sortir demande le mot de passe du compte : personne ne ferme la badgeuse par erreur */
 $('out').onclick=()=>{$('fs').hidden=!$('fs').hidden;if(!$('fs').hidden)$('mdp').focus()};
 $('fs').addEventListener('submit',async ev=>{ev.preventDefault();try{if(await verif($('mdp').value))return sortir();montrer('Mot de passe incorrect.')}catch(e){montrer(dire(e))}$('mdp').value=''});
 const heure=()=>{$('heure').textContent=paris({timeStyle:'short'});$('jour').textContent=new Date().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'long',day:'numeric',month:'long'});
  /* Nouveau jour : la page se recharge, avec la dernière version */
  if(jour()!==J&&!P&&!envoi&&navigator.onLine)location.reload()};heure();setInterval(heure,10000);
 const net=()=>{$('coupe').hidden=navigator.onLine};addEventListener('online',net);addEventListener('offline',net);net();
 const perdu=()=>dit('La connexion est interrompue. Rechargez la page.'),maj=()=>{if(!P&&!$('dit').dataset.bon)liste();else if(!P){const t=$('dit').textContent;liste();dit(t);repos=setTimeout(()=>{delete $('dit').dataset.bon;if(!P)dit('')},6000)}};
 document.querySelector('main').hidden=false;
 onSnapshot(fdoc(fs,'badgeuse','liste'),s=>{L=s.data()?.L||[];maj()},perdu);
 onSnapshot(query(fcol(fs,'mois',m,'badges'),where('date','==',J)),s=>{B=PLIER(s.docs.map(d=>d.data({serverTimestamps:'estimate'})))[J]||{};maj()},perdu)}


/* ---------- Données ---------- */
function application(){
 const cuisine=moi.role==='cuisine';
 const garder=(s,...k)=>Object.fromEntries(k.filter(x=>x in s).map(x=>[x,s[x]]));
 /* Ce que la cuisine reçoit, et rien d'autre */
 const pourCuisine=(genre,d)=>{if(genre==='enfants'){const r=garder(d,'prenom','nom','sexe','section','semaine','debut','fin','allergies','regime','biberon');if('pai'in d)r.pai=d.pai?'oui':'';return r}
  const r=garder(d,'date','enfant','section','ar','dep','prevu');if('abs'in d)r.abs=d.abs?'Absent':null;
  for(const k of['dej','gou'])if(d.ev&&k in d.ev)(r.ev??={})[k]=d.ev[k]&&garder(d.ev[k],'t','h','pu','en','pl','de','go');return r};
 const double=p=>{const s=p.split('/');return s[0]==='enfants'?['enfants','enfants_cuisine/'+s[1]]:s[0]==='mois'&&s[2]==='jours'?['jours',s[0]+'/'+s[1]+'/cuisine/'+s[3]]:null};
 const chemin=c=>!cuisine?c:c==='enfants'?'enfants_cuisine':c.replace(/^(mois\/[^/]+)\/jours$/,'$1/cuisine');
 const interdit=c=>moi.role!=='direction'&&/^(direction|prives|codes|badgeuse)$/.test(c)||cuisine&&(/^(pieces|reglages)$/.test(c)||/\/(feuilles|badges)$/.test(c));
 const vide={docs:[],size:0,empty:true,metadata:{fromCache:false,hasPendingWrites:false}};
 const objet=v=>v&&typeof v==='object'&&!Array.isArray(v);
 /* {ev:{a:{h:1}}} devient [chemin ev.a.h, 1] : les autres champs restent en place */
 const aplatir=(v,av=[])=>Object.entries(v).flatMap(([k,x])=>x===undefined?[]:objet(x)?aplatir(x,[...av,k]):[new FieldPath(...av,k),x]);
 const snap=s=>({id:s.id,exists:s.exists(),data:()=>s.data(),metadata:s.metadata});
 const doc=p=>{const i=p.lastIndexOf('/'),r=fdoc(fs,chemin(p.slice(0,i)),p.slice(i+1)),non=interdit(p.slice(0,i)),D=double(p),R=D&&fdoc(fs,D[1]);
  const lire=async()=>non?{...vide,exists:false,data:()=>undefined}:snap(await delai(getDocFromServer(r)));
  return{id:r.id,path:p,get:lire,
   /* quand:'serveur' : l'heure est mise par le serveur */
   set:async d=>{if(d.quand==='serveur')d={...d,quand:serverTimestamp()};const b=writeBatch(fs),m=p.startsWith('mois/')?{merge:true}:{};b.set(r,d,m);if(D)b.set(R,pourCuisine(D[0],d),m);await delai(b.commit())},
   update:async d=>{const b=writeBatch(fs),a=aplatir(d);if(!a.length)return;b.update(r,...a);if(D){const c=pourCuisine(D[0],d);if(Object.keys(c).length)b.set(R,c,{merge:true})}
    try{await delai(b.commit())}catch(e){if(/not-found|permission-denied/.test(e.code)&&!(await lire()).exists)throw{code:'invalid_argument'};throw e}},
   delete:async()=>{const b=writeBatch(fs);b.delete(r);if(D)b.delete(R);await delai(b.commit())},
   onSnapshot:(n,err)=>{if(non){queueMicrotask(()=>n({...vide,exists:false,data:()=>undefined}));return()=>{}}return onSnapshot(r,s=>n(snap(s)),err)}}};
 const col=(c,W=[])=>{const q=()=>query(fcol(fs,chemin(c)),...W.map(w=>where(...w)));
  return{where:(...w)=>col(c,[...W,w]),get:async()=>interdit(c)?vide:delai(getDocsFromServer(q()),30000),onSnapshot:(n,err)=>{if(interdit(c)){queueMicrotask(()=>n(vide));return()=>{}}return onSnapshot(q(),n,err)}}};

 /* ---------- Documents joints : découpés, car Firestore limite chaque fiche à 1 Mo ---------- */
 const TAILLE=9e5,TYPES=['application/pdf','image/jpeg','image/png','image/webp'];
 const alleger=async f=>{let i;try{i=await createImageBitmap(f)}catch{throw{code:'unsupported_type',message:'L’image ne peut pas être lue.'}}
  const k=Math.min(1,2000/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);return new Promise((ok,non)=>c.toBlob(b=>b?ok(b):non({code:'unsupported_type'}),'image/jpeg',.82))};
 /* « prives~… » : document que seule la direction peut lire */
 const lieu=id=>id.startsWith('prives~')?['prives',id.slice(7)]:['fichiers',id];
 const assets={upload:async(f,o)=>{let type=o?.type||f.type,b=f;if(!TYPES.includes(type))throw{code:'unsupported_type'};if(type!=='application/pdf'){b=await alleger(f);type='image/jpeg'}
   const t=new Uint8Array(await b.arrayBuffer());if(type==='application/pdf'&&String.fromCharCode(...t.slice(0,5))!=='%PDF-')throw{code:'unsupported_type',message:'Ce n’est pas un PDF.'};
   const G=o?.prive?'prives':'fichiers',r=fdoc(fcol(fs,G)),n=Math.ceil(t.length/TAILLE);for(let i=0;i<n;i++)await delai(setDoc(fdoc(fs,G,r.id,'morceaux',String(i)),{o:Bytes.fromUint8Array(t.slice(i*TAILLE,(i+1)*TAILLE))}),60000);
   await delai(setDoc(r,{type,n,par:moi.nom}));return{id:(o?.prive?'prives~':'')+r.id}},
  delete:async id=>{const r=fdoc(fs,...lieu(id)),s=await delai(getDocFromServer(r));if(!s.exists())return;const b=writeBatch(fs);for(let i=0;i<s.data().n;i++)b.delete(fdoc(fs,...lieu(id),'morceaux',String(i)));b.delete(r);await delai(b.commit())}};
 const url=async id=>{const s=await delai(getDocFromServer(fdoc(fs,...lieu(id)))),d=s.data();if(!d||!TYPES.includes(d.type))throw{code:'invalid_argument'};
  const M=await Promise.all(Array.from({length:d.n},(_,i)=>delai(getDocFromServer(fdoc(fs,...lieu(id),'morceaux',String(i))),60000)));return URL.createObjectURL(new Blob(M.map(m=>m.data().o.toUint8Array()),{type:d.type}))};

 window.LOCAL={nom:moi.nom,role:moi.role,partage:moi.partage,enLigne:true,frais:Date.now()-(+sessionStorage.getItem('arrivee')||0)<20000,verif,sortir,trace:t=>tracer(t||'données exportées'),url,comptes:moi.role==='direction'?panneau:null};
 const ns={db:{doc,collection:col},user:{canEdit:async()=>moi.role==='direction',isOwner:async()=>moi.role==='direction'},assets:cuisine?null:assets,
  downloads:{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}}};
 window.claude={use:async n=>ns[n]||null};
 for(const f of['lib/jspdf.js','lib/autotable.js','lib/icones.js','app.js']){const s=document.createElement('script');s.src=f+VERSION;s.async=false;document.body.append(s)}
}

/* ---------- Comptes : dans Direction, puis Comptes, et à l'adresse comptes.html ---------- */
const PANNEAU=`<style>.cpt h2{margin-top:32px}.cpt h2:first-child{margin-top:0}.cpt p,.cpt form,.cpt ul{margin:12px 0 0}.cpt form{max-width:560px}.cpt label{display:block;margin-top:14px}.cpt label.c{display:flex;gap:10px;align-items:center}.cpt label.c input{width:24px;min-height:24px;flex:none;margin:0}.cpt .act{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.cpt ul{list-style:none;padding:0;border-top:1px solid var(--line)}.cpt li{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding:12px 0}.cpt pre{white-space:pre-wrap;font-size:14px}.cpt .rate{background:var(--redbg);color:var(--red);border-radius:12px;padding:12px 14px;font-weight:700}.cpt .bon{border:2px solid var(--sel);border-radius:12px;padding:12px 14px;font-weight:700}.cpt [hidden]{display:none}</style>
<h2>Ajouter un compte</h2><form id="a"><label>Prénom, ou nom de la tablette<input id="nom" autocomplete="off" maxlength="60" required></label><label>Rôle<select id="role"><option value="equipe">Équipe des sections</option><option value="cuisine">Cuisine : menus et allergies seulement</option><option value="badgeuse">Badgeuse : la tablette de l’entrée</option><option value="direction">Direction : tout</option></select></label><label class="c"><input id="part" type="checkbox">Compte partagé par plusieurs personnes (une tablette de section, par exemple)</label><label>Mot de passe, 12 caractères au minimum<input id="mdp" type="password" autocomplete="new-password" required></label><div class="act"><button type="button" id="prop">Proposer un mot de passe</button><button class="m main">Créer le compte</button></div></form>
<p id="e" class="rate" role="alert" hidden></p><p id="ok" class="bon" role="status" hidden></p>
<h2>Comptes existants</h2><ul id="L"></ul><p class="mut">Un compte désactivé perd aussitôt l’accès. Mot de passe oublié : désactivez le compte et créez-en un autre, avec l’initiale du nom.</p>
<h2>Changer mon mot de passe</h2><form id="c"><label>Mot de passe actuel<input id="ancien" type="password" autocomplete="current-password" required></label><label>Nouveau mot de passe, 12 caractères au minimum<input id="neuf" type="password" autocomplete="new-password" required></label><div class="act"><button class="m main">Changer</button></div></form>
<h2>Sauvegarde</h2><p>L’offre gratuite ne fait pas de sauvegarde automatique. Chaque semaine : Direction, Données, « Tout en un fichier (JSON) », puis rangez ce fichier sous clé.</p>
<h2>Journal</h2><p class="mut">Les 60 derniers événements : connexions, comptes et exports.</p><pre id="j"></pre>`;
/* Trois groupes faciles à dicter, sans lettres ni chiffres qui se confondent */
const proposer=()=>{const A='abcdefghjkmnpqrstuvwxyz23456789',o=[];while(o.length<15){const n=crypto.getRandomValues(new Uint8Array(1))[0];if(n<A.length*8)o.push(A[n%A.length])}return[0,5,10].map(i=>o.slice(i,i+5).join('')).join('-')};
let espace=null;
function panneau(neuf){
 if(espace){if(neuf)for(const i of['e','ok'])espace.querySelector('#'+i).hidden=true;return espace}
 const R=espace=document.createElement('div');R.className='cpt';R.innerHTML=PANNEAU;const $=i=>R.querySelector('#'+i);
 const RO={direction:'Direction',equipe:'Équipe',cuisine:'Cuisine',badgeuse:'Badgeuse'},voir=(t,id)=>{for(const i of['e','ok']){const x=$(i);x.textContent=i===id?t:'';x.hidden=i!==id}if(R.isConnected)$(id).scrollIntoView({block:'center'})},bon=t=>voir(t,'ok'),rate=e=>voir(dire(e),'e');
 onSnapshot(fcol(fs,'comptes'),s=>$('L').replaceChildren(...s.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>b.actif-a.actif||a.nom.localeCompare(b.nom,'fr')).map(c=>{
  const l=document.createElement('li'),t=document.createElement('span'),n=document.createElement('b'),i=document.createElement('span');n.textContent=c.nom+(c.id===moi.uid?' (vous)':'');i.className='mut';i.textContent=RO[c.role]+(c.partage?', compte partagé':'')+(c.actif?'':', désactivé');t.append(n,document.createElement('br'),i);l.append(t);
  if(c.id!==moi.uid){const b=document.createElement('button');b.className=c.actif?'d':'';b.textContent=c.actif?'Désactiver':'Réactiver';b.setAttribute('aria-label',b.textContent+' : '+c.nom);
   b.onclick=async()=>{if(c.actif&&!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmer';b.removeAttribute('aria-label');return}try{await delai(updateDoc(fdoc(fs,'comptes',c.id),{actif:!c.actif}));tracer((c.actif?'compte désactivé : ':'compte réactivé : ')+c.nom);bon('C’est enregistré.')}catch(e){rate(e)}};l.append(b)}
  return l})),rate);
 const form=(id,f)=>$(id).addEventListener('submit',async ev=>{ev.preventDefault();const b=$(id).querySelector('.m');if(b.disabled)return;b.disabled=true;try{await f();$(id).reset();R.querySelectorAll('#'+id+' .voir').forEach(b=>cacher(b.parentElement.querySelector('input'),true))}catch(e){rate(e)}b.disabled=false});
 for(const i of['mdp','ancien','neuf'])afficheur($(i));
 $('prop').onclick=()=>{cacher($('mdp'),false);$('mdp').value=proposer()};
 form('a',async()=>{const nom=$('nom').value.trim(),m=$('mdp').value,w=mdpFaible(m);if(w)throw{dit:w};if(adresse(nom)===DOMAINE||nom.length>60)throw{dit:'Écrivez un prénom avec des lettres.'};
  /* Une seconde connexion en mémoire crée le compte sans déconnecter la direction */
  const x=initializeApp(CFG,'creation'+Date.now());try{const ax=initializeAuth(x,{persistence:inMemoryPersistence});if(CFG.emulateur)emu(ax);const c=await createUserWithEmailAndPassword(ax,adresse(nom),m);
   try{await delai(setDoc(fdoc(fs,'comptes',c.user.uid),{nom,role:$('role').value,partage:$('part').checked&&$('role').value!=='direction',actif:true}))}catch(e){await c.user.delete().catch(()=>{});throw e}await signOut(ax)}finally{deleteApp(x).catch(()=>{})}
  tracer('compte créé : '+nom);bon('Compte créé. Nom à taper pour se connecter : '+nom+($('mdp').type==='text'?'. Mot de passe à noter maintenant, il ne sera plus affiché : '+m:''))});
 form('c',async()=>{const m=$('neuf').value,w=mdpFaible(m);if(w)throw{dit:w};if(!await verif($('ancien').value))throw{dit:'Votre mot de passe actuel est incorrect.'};await updatePassword(auth.currentUser,m);tracer('mot de passe changé');bon('Votre mot de passe est changé.')});
 onSnapshot(query(fcol(fs,'journal'),orderBy('quand','desc'),limit(60)),s=>{$('j').textContent=s.docs.map(d=>d.data()).map(d=>(d.quand?.toDate().toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})||'…')+'  '+d.qui+'  '+d.quoi).join('\n')},()=>{});
 return R}
function comptes(){
 if(moi.role!=='direction')return location.replace('app.html');
 document.querySelector('main').hidden=false;$('out').onclick=sortir;$('P').append(panneau())}
}
