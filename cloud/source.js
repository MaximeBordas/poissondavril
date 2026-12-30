/* Relie l'application à Firebase (comptes et données en ligne). Même contrat que web/local.js.
   La configuration (docs/config.js) est publique par nature : ce sont les règles cloud/firestore.rules qui protègent les données. */
import './vieux.js';
import {initializeApp,deleteApp} from 'firebase/app';
import {initializeAuth,browserSessionPersistence,inMemoryPersistence,onAuthStateChanged,signInWithEmailAndPassword,signOut,reauthenticateWithCredential,EmailAuthProvider,createUserWithEmailAndPassword,updatePassword,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,terminate,clearIndexedDbPersistence,waitForPendingWrites,getDocFromCache,doc as fdoc,collection as fcol,query,where,orderBy,limit,onSnapshot,getDocFromServer,getDocsFromServer,setDoc,updateDoc,addDoc,writeBatch,FieldPath,Bytes,serverTimestamp,connectFirestoreEmulator} from 'firebase/firestore';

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
/* Sans internet : l'équipe et la cuisine gardent les données du jour et leurs notes sur l'appareil. La direction, jamais : ses pages contiennent les arrêts, les mots de passe et les mails. */
const GARDE=PAGE==='app'&&sessionStorage.getItem('garde')==='1';
const app=initializeApp(CFG),auth=initializeAuth(app,{persistence:browserSessionPersistence}),fs=initializeFirestore(app,{ignoreUndefinedProperties:true,...(GARDE?{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})}:{})});
const emu=a=>connectAuthEmulator(a,'http://127.0.0.1:9099',{disableWarnings:true});
if(CFG.emulateur){emu(auth);connectFirestoreEmulator(fs,'127.0.0.1',8085)}
const delai=(p,ms=10000)=>Promise.race([p,new Promise((_,non)=>setTimeout(()=>non({code:'unavailable'}),ms))]);
const lireG=()=>{try{return JSON.parse(localStorage.getItem('garde'))}catch{return null}},noterG=g=>{try{g?localStorage.setItem('garde',JSON.stringify(g)):localStorage.removeItem('garde')}catch{}};
/* Efface de l'appareil les données gardées. Jamais tant qu'une autre page de l'application est ouverte : elle s'en sert. */
if(GARDE)navigator.locks?.request('garde',{mode:'shared'},()=>new Promise(()=>{}));
const vider=async()=>{const L=(await navigator.locks?.query())?.held;if(!L||L.filter(l=>l.name==='garde').length>(GARDE?1:0))return;await terminate(fs).catch(()=>{});await clearIndexedDbPersistence(fs).then(()=>noterG(null),()=>{})};
const viteVider=()=>Promise.race([vider(),new Promise(f=>setTimeout(f,3000))]).catch(()=>{});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
const profil=async u=>{const r=fdoc(fs,'comptes',u.uid);let s;
 try{if(GARDE&&!navigator.onLine)throw{code:'unavailable'};s=await delai(getDocFromServer(r),GARDE?6000:10000)}catch(e){if(!GARDE||e.code!=='unavailable')throw e;s=await getDocFromCache(r).catch(()=>{throw e})}
 if(!s.exists()&&u.email==='direction'+DOMAINE){await delai(setDoc(r,{nom:'Direction',role:'direction',partage:false,actif:true}));s=await delai(getDocFromServer(r))}
 const d=s.data();if(!d?.actif||d.role==='courrier')throw{dit:'Ce compte n’est pas actif. Demandez à la direction.'};return{...d,uid:u.uid}};
let moi;
const tracer=quoi=>addDoc(fcol(fs,'journal'),{quand:serverTimestamp(),qui:moi.nom,quoi}).catch(()=>{});
const sortir=async()=>{await signOut(auth).catch(()=>{});sessionStorage.removeItem('garde');if(GARDE&&!lireG()?.reste)await viteVider();location.replace('./')};
const verif=async m=>{try{await reauthenticateWithCredential(auth.currentUser,EmailAuthProvider.credential(auth.currentUser.email,m));return true}catch(e){if(/invalid-credential|wrong-password|too-many|missing-password/.test(e.code))return false;throw e}};

if(PAGE==='connexion'){
 afficheur($('mdp'));
 const G0=lireG();if(G0?.reste)montrer('Des notes de '+G0.nom+' attendent encore de partir. Reconnectez « '+G0.nom+' » sur cet appareil, avec internet.');
 const stop=onAuthStateChanged(auth,async u=>{stop();if(u)try{await profil(u);location.replace('app.html')}catch(e){if(!e.dit&&sessionStorage.getItem('garde')==='1')return location.replace('app.html');await signOut(auth)}
  /* Navigateur fermé sans se déconnecter : ce qui restait est effacé dès que la page de connexion s'ouvre */
  else if(G0&&!G0.reste&&!(await navigator.locks?.query())?.held.some(l=>l.name==='garde'))for(const b of await indexedDB.databases?.()||[])if(b.name.startsWith('firestore/'))indexedDB.deleteDatabase(b.name)});
 $('f').addEventListener('submit',async ev=>{ev.preventDefault();const b=$('f').querySelector('button:not(.voir)');if(b.disabled)return;b.disabled=true;montrer('');cacher($('mdp'),true);
  try{const c=await signInWithEmailAndPassword(auth,adresse($('nom').value),$('mdp').value);moi=await profil(c.user);sessionStorage.setItem('arrivee',Date.now());await Promise.race([tracer('connexion'),new Promise(f=>setTimeout(f,2000))]);
   const g=lireG(),eq=moi.role!=='direction';if(g&&!g.reste&&g.uid!==(eq?moi.uid:''))await viteVider();
   if(eq){sessionStorage.setItem('garde','1');if(!g?.reste)noterG({uid:moi.uid,nom:moi.nom})}else sessionStorage.removeItem('garde');
   return location.replace('app.html')}
  catch(e){$('mdp').value='';montrer(dire(e));if(auth.currentUser)await signOut(auth).catch(()=>{})}b.disabled=false});
 return}

let ouvert=false;
onAuthStateChanged(auth,async u=>{if(!u)return location.replace('./');if(ouvert)return;ouvert=true;
 try{moi=await profil(u)}catch(e){if(e.dit)return sortir();ouvert=false;const p=document.querySelector('#vue p')||$('x');p.hidden=false;p.textContent=dire(e)+' Rechargez la page.';return}
 /* Compte désactivé par la direction : l'appareil est déconnecté aussitôt */
 onSnapshot(fdoc(fs,'comptes',u.uid),s=>{if(!s.metadata.fromCache&&!s.data()?.actif)sortir()},()=>sortir());
 PAGE==='comptes'?comptes():application()});

/* ---------- Internet coupé ---------- */
let loin=false,attente=0,ancien=false,dire0=()=>{},minut;
const hors=()=>loin||!navigator.onLine,reste=()=>attente>0||ancien;
const etatR=()=>{if(GARDE){const g=lireG();if(!g?.reste||g.uid===moi.uid)noterG({uid:moi.uid,nom:moi.nom,...(reste()?{reste:1}:{})})}clearTimeout(minut);minut=setTimeout(()=>dire0({hors:hors(),reste:reste(),garde:GARDE}),hors()?2500:200)};
/* Une note faite sans internet est rangée par Firestore et part au retour : on n'attend pas, et on ne dit pas qu'elle est perdue */
const partir=b=>{const p=b.commit();attente++;etatR();let rendu=false,t;
 p.catch(e=>{if(rendu)dire0({refus:true})}).finally(()=>{clearInterval(t);attente--;etatR()});
 return Promise.race([p,new Promise(f=>{const t0=Date.now();t=setInterval(()=>{if(Date.now()-t0>(hors()?300:9000)){clearInterval(t);rendu=true;f()}},150)})])};

/* ---------- Données ---------- */
function application(){
 addEventListener('online',etatR);addEventListener('offline',etatR);
 onSnapshot(fdoc(fs,'comptes',moi.uid),{includeMetadataChanges:true},s=>{if(loin!==s.metadata.fromCache){loin=s.metadata.fromCache;etatR()}},()=>{});
 if(GARDE){ancien=lireG()?.reste===1&&lireG().uid===moi.uid;waitForPendingWrites(fs).then(()=>{ancien=false;etatR()}).catch(()=>{})}
 else addEventListener('beforeunload',e=>{if(attente&&hors())e.preventDefault()});
 const cuisine=moi.role==='cuisine';
 const garder=(s,...k)=>Object.fromEntries(k.filter(x=>x in s).map(x=>[x,s[x]]));
 /* Ce que la cuisine reçoit, et rien d'autre */
 const pourCuisine=(genre,d)=>{if(genre==='enfants'){const r=garder(d,'prenom','nom','sexe','section','semaine','debut','fin','allergies','regime','biberon');if('pai'in d)r.pai=d.pai?'oui':'';return r}
  const r=garder(d,'date','enfant','section','ar','dep','prevu');if('abs'in d)r.abs=d.abs?'Absent':null;
  for(const k of['dej','gou'])if(d.ev&&k in d.ev)(r.ev??={})[k]=d.ev[k]&&garder(d.ev[k],'t','h','pu','en','pl','de','go');return r};
 const double=p=>{const s=p.split('/');return s[0]==='enfants'?['enfants','enfants_cuisine/'+s[1]]:s[0]==='mois'&&s[2]==='jours'?['jours',s[0]+'/'+s[1]+'/cuisine/'+s[3]]:null};
 const chemin=c=>!cuisine?c:c==='enfants'?'enfants_cuisine':c.replace(/^(mois\/[^/]+)\/jours$/,'$1/cuisine');
 const interdit=c=>moi.role!=='direction'&&/^(direction|prives)$/.test(c)||cuisine&&(/^(pieces|reglages)$/.test(c)||c.endsWith('/feuilles'));
 const vide={docs:[],size:0,empty:true,metadata:{fromCache:false,hasPendingWrites:false}};
 const objet=v=>v&&typeof v==='object'&&!Array.isArray(v);
 /* {ev:{a:{h:1}}} devient [chemin ev.a.h, 1] : les autres champs restent en place */
 const aplatir=(v,av=[])=>Object.entries(v).flatMap(([k,x])=>x===undefined?[]:objet(x)?aplatir(x,[...av,k]):[new FieldPath(...av,k),x]);
 const snap=s=>({id:s.id,exists:s.exists(),data:()=>s.data(),metadata:s.metadata});
 const doc=p=>{const i=p.lastIndexOf('/'),r=fdoc(fs,chemin(p.slice(0,i)),p.slice(i+1)),non=interdit(p.slice(0,i)),D=double(p),R=D&&fdoc(fs,D[1]);
  const lire=async()=>non?{...vide,exists:false,data:()=>undefined}:snap(await delai(getDocFromServer(r)));
  const api={id:r.id,path:p,get:lire,
   set:async d=>{const b=writeBatch(fs),m=p.startsWith('mois/')?{merge:true}:{};b.set(r,d,m);if(D)b.set(R,pourCuisine(D[0],d),m);await partir(b)},
   update:async d=>{const b=writeBatch(fs),a=aplatir(d);if(!a.length)return;b.update(r,...a);if(D){const c=pourCuisine(D[0],d);if(Object.keys(c).length)b.set(R,c,{merge:true})}
    try{await partir(b)}catch(e){if(/not-found|permission-denied/.test(e.code)&&!(await lire()).exists)throw{code:'invalid_argument'};throw e}},
   /* Sans internet, on ne peut pas demander si la fiche existe : connue de l'appareil, on la complète ; sinon on la crée en fusionnant, sans rien écraser */
   poser:async(base,d)=>{const c=await getDocFromCache(r).catch(()=>null);
    if(c?.exists())try{return await api.update(d)}catch(e){if(e.code!=='invalid_argument')throw e}
    const v=plein({...base,...d}),b=writeBatch(fs);b.set(r,v,{merge:true});if(D)b.set(R,plein(pourCuisine(D[0],v)),{merge:true});await partir(b)},
   delete:async()=>{const b=writeBatch(fs);b.delete(r);if(D)b.delete(R);await partir(b)},
   onSnapshot:(n,err)=>{if(non){queueMicrotask(()=>n({...vide,exists:false,data:()=>undefined}));return()=>{}}return onSnapshot(r,{includeMetadataChanges:true},s=>n(snap(s)),err)}};return api};
 /* Une liste vide {} dans une fusion effacerait ce qui est déjà noté */
 const plein=o=>Object.fromEntries(Object.entries(o).filter(([,x])=>x!==undefined).map(([k,x])=>[k,objet(x)?plein(x):x]).filter(([,x])=>!(objet(x)&&!Object.keys(x).length)));
 const col=(c,W=[])=>{const q=()=>query(fcol(fs,chemin(c)),...W.map(w=>where(...w)));
  return{where:(...w)=>col(c,[...W,w]),get:async()=>interdit(c)?vide:delai(getDocsFromServer(q()),30000),onSnapshot:(n,err)=>{if(interdit(c)){queueMicrotask(()=>n(vide));return()=>{}}let c0;return onSnapshot(q(),{includeMetadataChanges:true},s=>{const c=s.metadata.fromCache;if(c0===c&&!s.docChanges().length)return;c0=c;n(s)},err)}}};

 /* ---------- Documents joints : découpés, car Firestore limite chaque fiche à 1 Mo ---------- */
 const TAILLE=9e5,TYPES=['application/pdf','image/jpeg','image/png','image/webp'];
 const alleger=async f=>{let i;try{i=await createImageBitmap(f)}catch{throw{code:'unsupported_type',message:'L’image ne peut pas être lue.'}}
  const k=Math.min(1,2000/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);return new Promise((ok,non)=>c.toBlob(b=>b?ok(b):non({code:'unsupported_type'}),'image/jpeg',.82))};
 /* « prives~… » : document que seule la direction peut lire */
 const lieu=id=>id.startsWith('prives~')?['prives',id.slice(7)]:['fichiers',id];
 const assets={upload:async(f,o)=>{if(hors())throw{code:'unavailable'};let type=o?.type||f.type,b=f;if(!TYPES.includes(type))throw{code:'unsupported_type'};if(type!=='application/pdf'){b=await alleger(f);type='image/jpeg'}
   const t=new Uint8Array(await b.arrayBuffer());if(type==='application/pdf'&&String.fromCharCode(...t.slice(0,5))!=='%PDF-')throw{code:'unsupported_type',message:'Ce n’est pas un PDF.'};
   const G=o?.prive?'prives':'fichiers',r=fdoc(fcol(fs,G)),n=Math.ceil(t.length/TAILLE);for(let i=0;i<n;i++)await delai(setDoc(fdoc(fs,G,r.id,'morceaux',String(i)),{o:Bytes.fromUint8Array(t.slice(i*TAILLE,(i+1)*TAILLE))}),60000);
   await delai(setDoc(r,{type,n,par:moi.nom}));return{id:(o?.prive?'prives~':'')+r.id}},
  delete:async id=>{const r=fdoc(fs,...lieu(id)),s=await delai(getDocFromServer(r));if(!s.exists())return;const b=writeBatch(fs);for(let i=0;i<s.data().n;i++)b.delete(fdoc(fs,...lieu(id),'morceaux',String(i)));b.delete(r);await delai(b.commit())}};
 const url=async id=>{const s=await delai(getDocFromServer(fdoc(fs,...lieu(id)))),d=s.data();if(!d||!TYPES.includes(d.type))throw{code:'invalid_argument'};
  const M=await Promise.all(Array.from({length:d.n},(_,i)=>delai(getDocFromServer(fdoc(fs,...lieu(id),'morceaux',String(i))),60000)));return URL.createObjectURL(new Blob(M.map(m=>m.data().o.toUint8Array()),{type:d.type}))};

 /* Une pièce jointe de mail, visible par la direction seulement, devient un document que l'équipe peut ouvrir */
 const partager=async id=>{const s=await delai(getDocFromServer(fdoc(fs,...lieu(id)))),d=s.data(),r=fdoc(fcol(fs,'fichiers'));if(!d||!TYPES.includes(d.type))throw{code:'invalid_argument'};
  for(let i=0;i<d.n;i++){const m=await delai(getDocFromServer(fdoc(fs,...lieu(id),'morceaux',String(i))),60000);await delai(setDoc(fdoc(fs,'fichiers',r.id,'morceaux',String(i)),{o:m.data().o}),60000)}
  await delai(setDoc(r,{type:d.type,n:d.n,par:moi.nom}));return{id:r.id,type:d.type}};
 /* Lien Gmail : donne le rôle « courrier » au compte que le programme s'est créé ; les autres sont coupés */
 const lienGmail=async()=>{const id=CFG.lienGmail,v=await delai(getDocsFromServer(query(fcol(fs,'comptes'),where('role','==','courrier'))));
  await delai(setDoc(fdoc(fs,'comptes',id),{nom:'Lien Gmail',role:'courrier',partage:false,actif:true}));
  for(const d of v.docs)if(d.id!==id&&d.data().actif)await delai(updateDoc(d.ref,{actif:false}));tracer('lien Gmail accepté')};
 window.LOCAL={surReseau:f=>{dire0=f;etatR()},reste,partager,lienGmail:moi.role==='direction'&&CFG.lienGmail?lienGmail:null,nom:moi.nom,role:moi.role,partage:moi.partage,enLigne:true,frais:Date.now()-(+sessionStorage.getItem('arrivee')||0)<20000,verif,sortir,trace:t=>tracer(t||'données exportées'),url,comptes:moi.role==='direction'?panneau:null};
 const ns={db:{doc,collection:col},user:{canEdit:async()=>moi.role==='direction',isOwner:async()=>moi.role==='direction'},assets:cuisine?null:assets,
  downloads:{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}}};
 window.claude={use:async n=>ns[n]||null};
 for(const f of['lib/jspdf.js','lib/autotable.js','lib/icones.js','app.js']){const s=document.createElement('script');s.src=f+VERSION;s.async=false;document.body.append(s)}
}

/* ---------- Comptes : dans Direction, puis Comptes, et à l'adresse comptes.html ---------- */
const PANNEAU=`<style>.cpt h2{margin-top:32px}.cpt h2:first-child{margin-top:0}.cpt p,.cpt form,.cpt ul{margin:12px 0 0}.cpt form{max-width:560px}.cpt label{display:block;margin-top:14px}.cpt label.c{display:flex;gap:10px;align-items:center}.cpt label.c input{width:24px;min-height:24px;flex:none;margin:0}.cpt .act{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.cpt ul{list-style:none;padding:0;border-top:1px solid var(--line)}.cpt li{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding:12px 0}.cpt pre{white-space:pre-wrap;font-size:14px}.cpt .rate{background:var(--redbg);color:var(--red);border-radius:12px;padding:12px 14px;font-weight:700}.cpt .bon{border:2px solid var(--sel);border-radius:12px;padding:12px 14px;font-weight:700}.cpt [hidden]{display:none}</style>
<h2>Ajouter un compte</h2><form id="a"><label>Prénom, ou nom de la tablette<input id="nom" autocomplete="off" maxlength="60" required></label><label>Rôle<select id="role"><option value="equipe">Équipe des sections</option><option value="cuisine">Cuisine : menus et allergies seulement</option><option value="direction">Direction : tout</option></select></label><label class="c"><input id="part" type="checkbox">Compte partagé par plusieurs personnes (une tablette de section, par exemple)</label><label>Mot de passe, 12 caractères au minimum<input id="mdp" type="password" autocomplete="new-password" required></label><div class="act"><button type="button" id="prop">Proposer un mot de passe</button><button class="m main">Créer le compte</button></div></form>
<p id="e" class="rate" role="alert" hidden></p><p id="ok" class="bon" role="status" hidden></p>
<h2>Identifiants et mots de passe</h2><ul id="L"></ul><p class="mut">Un compte désactivé perd aussitôt l’accès. Les mots de passe sont visibles par la direction seulement : ne laissez pas cet écran ouvert.</p>
<h2>Changer mon mot de passe</h2><form id="c"><label>Mot de passe actuel<input id="ancien" type="password" autocomplete="current-password" required></label><label>Nouveau mot de passe, 12 caractères au minimum<input id="neuf" type="password" autocomplete="new-password" required></label><div class="act"><button class="m main">Changer</button></div></form>
<h2>Sauvegarde</h2><p>L’offre gratuite ne fait pas de sauvegarde automatique. Chaque semaine : Direction, Données, « Tout en un fichier (JSON) », puis rangez ce fichier sous clé.</p>
<h2>Journal</h2><p class="mut">Les 60 derniers événements : connexions, comptes et exports.</p><pre id="j"></pre>`;
/* Trois groupes faciles à dicter, sans lettres ni chiffres qui se confondent */
const proposer=()=>{const A='abcdefghjkmnpqrstuvwxyz23456789',o=[];while(o.length<15){const n=crypto.getRandomValues(new Uint8Array(1))[0];if(n<A.length*8)o.push(A[n%A.length])}return[0,5,10].map(i=>o.slice(i,i+5).join('')).join('-')};
let espace=null;
function panneau(neuf){
 if(espace){if(neuf)for(const i of['e','ok'])espace.querySelector('#'+i).hidden=true;return espace}
 const R=espace=document.createElement('div');R.className='cpt';R.innerHTML=PANNEAU;const $=i=>R.querySelector('#'+i);
 const RO={direction:'Direction',equipe:'Équipe',cuisine:'Cuisine',courrier:'Lien Gmail : dépose les mails, ne voit rien'},voir=(t,id)=>{for(const i of['e','ok']){const x=$(i);x.textContent=i===id?t:'';x.hidden=i!==id}if(R.isConnected)$(id).scrollIntoView({block:'center'})},bon=t=>voir(t,'ok'),rate=e=>voir(dire(e),'e');
 const lister=()=>{if($('L').querySelector('form'))return;dessiner()},dessiner=()=>{$('L').replaceChildren(...[...listeC].sort((a,b)=>b.actif-a.actif||a.nom.localeCompare(b.nom,'fr')).map(c=>{
  const l=document.createElement('li'),t=document.createElement('span'),n=document.createElement('b'),i=document.createElement('span');n.textContent=c.nom+(c.id===moi.uid?' (vous)':'');i.className='mut';i.textContent=(c.role==='courrier'?'':'Identifiant : '+c.nom+'. ')+RO[c.role]+(c.partage?', compte partagé':'')+(c.actif?'':', désactivé');t.append(n,document.createElement('br'),i);l.append(t);
  if(c.id!==moi.uid){const b=document.createElement('button');b.className=c.actif?'d':'';b.textContent=c.actif?'Désactiver':'Réactiver';b.setAttribute('aria-label',b.textContent+' : '+c.nom);
   b.onclick=async()=>{if(c.actif&&!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmer';b.removeAttribute('aria-label');return}try{await delai(updateDoc(fdoc(fs,'comptes',c.id),{actif:!c.actif}));tracer((c.actif?'compte désactivé : ':'compte réactivé : ')+c.nom);bon('C’est enregistré.')}catch(e){rate(e)}};l.append(b)}
  if(c.id!==moi.uid&&c.role!=='courrier')ligneMdp(c,l);
  return l}))};
 /* Choix de la direction : les mots de passe créés ici restent lisibles par elle seule (collection « direction »), masqués tant qu'on ne touche pas « Afficher ». Le genre « code » les tient hors des sauvegardes et des exports. */
 let listeC=[],mdps={},vus=new Set();
 const btn=(t,f,x)=>{const b=document.createElement('button');b.type='button';b.textContent=t;if(x)b.setAttribute('aria-label',t+' : '+x);b.onclick=()=>Promise.resolve(f()).catch(rate);return b};
 const garderMdp=(uid,nom,mdp)=>delai(setDoc(fdoc(fs,'direction','acces-'+uid),{genre:'code',acces:true,nom,mdp}));
 /* Une seconde connexion en mémoire agit sur l'autre compte sans déconnecter la direction */
 const autre=async f=>{const x=initializeApp(CFG,'autre'+Date.now());try{const ax=initializeAuth(x,{persistence:inMemoryPersistence});if(CFG.emulateur)emu(ax);const v=await f(ax);await signOut(ax);return v}finally{deleteApp(x).catch(()=>{})}};
 const ligneMdp=(c,l)=>{const m=mdps[c.id],z=document.createElement('div'),p=document.createElement('span'),ligne=document.createElement('div');z.style.flex='1 1 100%';ligne.className='act';ligne.style.marginTop='8px';
  p.textContent=!m?'Mot de passe : pas enregistré ici':'Mot de passe : '+(vus.has(c.id)?m:'••••••••');if(m&&vus.has(c.id))p.style.fontWeight='700';z.append(p,ligne);l.append(z);
  if(m){ligne.append(btn(vus.has(c.id)?'Masquer':'Afficher',()=>{vus.has(c.id)?vus.delete(c.id):(vus.add(c.id),tracer('mot de passe affiché : '+c.nom));lister()},c.nom));if(window.LOCAL?.fiche)ligne.append(btn('🖨️ Fiche',()=>window.LOCAL.fiche(c.nom,m),c.nom))}
  if(!c.actif)return;
  ligne.append(btn(m?'Changer le mot de passe':'Écrire le mot de passe',()=>{const f=document.createElement('form'),e=document.createElement('label'),i=document.createElement('input'),a=document.createElement('div'),ok=document.createElement('button');
   e.textContent=m?'Nouveau mot de passe, 12 caractères au minimum':'Mot de passe actuel de '+c.nom;i.autocomplete='off';i.required=true;if(m)i.value=proposer();e.append(i);a.className='act';ok.className='main';ok.textContent='Enregistrer';a.append(ok,btn('Annuler',dessiner));f.append(e,a);z.replaceChildren(f);i.focus();
   f.onsubmit=async ev=>{ev.preventDefault();if(ok.disabled)return;const v=i.value,w=m&&mdpFaible(v);if(w)return rate({dit:w});ok.disabled=true;
    try{await autre(async ax=>{let u;try{u=(await signInWithEmailAndPassword(ax,adresse(c.nom),m||v)).user}catch(e){throw/credential|password|user-not-found/.test(e?.code)?{dit:m?'Le mot de passe enregistré ici n’est plus le bon.':'Ce n’est pas le mot de passe de '+c.nom+'.'}:e}
      if(u.uid!==c.id)throw{dit:'Ce mot de passe est celui d’un autre compte.'};if(m){await garderMdp(c.id,c.nom,v);try{await updatePassword(u,v)}catch(e){await garderMdp(c.id,c.nom,m).catch(()=>{});throw e}}else await garderMdp(c.id,c.nom,v)});
     mdps[c.id]=v;tracer((m?'mot de passe changé : ':'mot de passe enregistré : ')+c.nom);dessiner();bon(m?'Mot de passe changé pour '+c.nom+'. Donnez-lui le nouveau.':'Mot de passe enregistré pour '+c.nom+'.')}catch(e){ok.disabled=false;rate(e)}}},c.nom))};
 onSnapshot(fcol(fs,'comptes'),s=>{listeC=s.docs.map(d=>({...d.data(),id:d.id}));lister()},rate);
 onSnapshot(query(fcol(fs,'direction'),where('acces','==',true)),s=>{mdps=Object.fromEntries(s.docs.map(d=>[d.id.slice(6),d.data().mdp]));lister()},()=>{});
 const form=(id,f)=>$(id).addEventListener('submit',async ev=>{ev.preventDefault();const b=$(id).querySelector('.m');if(b.disabled)return;b.disabled=true;try{await f();$(id).reset();R.querySelectorAll('#'+id+' .voir').forEach(b=>cacher(b.parentElement.querySelector('input'),true))}catch(e){rate(e)}b.disabled=false});
 for(const i of['mdp','ancien','neuf'])afficheur($(i));
 $('prop').onclick=()=>{cacher($('mdp'),false);$('mdp').value=proposer()};
 form('a',async()=>{const nom=$('nom').value.trim(),m=$('mdp').value,w=mdpFaible(m);if(w)throw{dit:w};if(adresse(nom)===DOMAINE||nom.length>60)throw{dit:'Écrivez un prénom avec des lettres.'};
  /* Une seconde connexion en mémoire crée le compte sans déconnecter la direction */
  const x=initializeApp(CFG,'creation'+Date.now());try{const ax=initializeAuth(x,{persistence:inMemoryPersistence});if(CFG.emulateur)emu(ax);const c=await createUserWithEmailAndPassword(ax,adresse(nom),m);
   try{await delai(setDoc(fdoc(fs,'comptes',c.user.uid),{nom,role:$('role').value,partage:$('part').checked&&$('role').value!=='direction',actif:true}))}catch(e){await c.user.delete().catch(()=>{});throw e}await signOut(ax);await garderMdp(c.user.uid,nom,m).catch(()=>{})}finally{deleteApp(x).catch(()=>{})}
  tracer('compte créé : '+nom);bon('Compte créé. Nom à taper pour se connecter : '+nom+'. Mot de passe : '+m+'. Vous le retrouverez dans la liste ci-dessous.');
  if(window.LOCAL?.fiche&&window.jspdf){const b=document.createElement('button');b.type='button';b.textContent='🖨️ Imprimer la fiche de connexion';b.style.display='block';b.style.marginTop='10px';b.onclick=()=>window.LOCAL.fiche(nom,m).catch(()=>rate({dit:'La fiche n’a pas été enregistrée.'}));$('ok').append(b)}});
 form('c',async()=>{const m=$('neuf').value,w=mdpFaible(m);if(w)throw{dit:w};if(!await verif($('ancien').value))throw{dit:'Votre mot de passe actuel est incorrect.'};await updatePassword(auth.currentUser,m);tracer('mot de passe changé');bon('Votre mot de passe est changé.')});
 onSnapshot(query(fcol(fs,'journal'),orderBy('quand','desc'),limit(60)),s=>{$('j').textContent=s.docs.map(d=>d.data()).map(d=>(d.quand?.toDate().toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})||'…')+'  '+d.qui+'  '+d.quoi).join('\n')},()=>{});
 return R}
function comptes(){
 if(moi.role!=='direction')return location.replace('app.html');
 document.querySelector('main').hidden=false;$('out').onclick=sortir;$('P').append(panneau())}
}
