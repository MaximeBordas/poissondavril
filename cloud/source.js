/* Relie l'application à Firebase (comptes et données en ligne). Même contrat que web/local.js.
   La configuration (docs/config.js) est publique par nature : ce sont les règles cloud/firestore.rules qui protègent les données. */
import {initializeApp,deleteApp} from 'firebase/app';
import {initializeAuth,browserSessionPersistence,inMemoryPersistence,onAuthStateChanged,signInWithEmailAndPassword,signOut,reauthenticateWithCredential,EmailAuthProvider,createUserWithEmailAndPassword,updatePassword,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,doc as fdoc,collection as fcol,query,where,orderBy,limit,onSnapshot,getDocFromServer,getDocsFromServer,setDoc,updateDoc,addDoc,writeBatch,FieldPath,Bytes,serverTimestamp,connectFirestoreEmulator} from 'firebase/firestore';

const $=i=>document.getElementById(i),CFG=window.FIREBASE,PAGE=document.documentElement.dataset.page;
const VERSION=new URL(document.currentScript.src).search;
const DOMAINE='@creche.invalid';
/* « Léa B. » devient lea-b@creche.invalid : une étiquette de connexion, jamais une vraie adresse */
const adresse=n=>n.trim().replace(/@creche\.invalid$/i,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+DOMAINE;
const montrer=(t,id='e')=>{const e=$(id);e.textContent=t;e.hidden=!t;if(t)e.scrollIntoView({block:'center'})};
const mdpFaible=m=>[...m].length<12?'Le mot de passe doit avoir au moins 12 caractères.':new Set(m.toLowerCase()).size<4||/^(motdepasse|password|poisson)/i.test(m)?'Ce mot de passe est trop facile à deviner.':'';
const DITS={'auth/invalid-credential':'Le prénom ou le mot de passe est incorrect.','auth/invalid-email':'Le prénom ou le mot de passe est incorrect.','auth/user-not-found':'Le prénom ou le mot de passe est incorrect.','auth/wrong-password':'Le prénom ou le mot de passe est incorrect.','auth/user-disabled':'Ce compte n’est plus actif.','auth/too-many-requests':'Trop d’essais. Attendez quelques minutes.','auth/network-request-failed':'Pas de connexion à Internet.','auth/email-already-in-use':'Ce nom a déjà servi. Ajoutez l’initiale du nom de famille, ou réactivez l’ancien compte.','permission-denied':'Vous n’avez pas ce droit.','resource-exhausted':'La limite gratuite du jour est atteinte. L’application remarchera demain.','unavailable':'Le serveur ne répond pas. Vérifiez la connexion à Internet.'};
const dire=e=>DITS[e?.code]||e?.dit||'Une erreur est survenue. Recommencez.';

if(!CFG){if(PAGE==='connexion'){$('f').hidden=true;$('aide').hidden=true;$('bonjour').textContent='Bientôt en ligne';$('intro').textContent='L’application n’est pas encore ouverte à cette adresse.'}else location.replace('./')}
else demarrer();

function demarrer(){
const app=initializeApp(CFG),auth=initializeAuth(app,{persistence:browserSessionPersistence}),fs=initializeFirestore(app,{ignoreUndefinedProperties:true});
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
 const stop=onAuthStateChanged(auth,async u=>{stop();if(u)try{await profil(u);location.replace('app.html')}catch{await signOut(auth)}});
 $('f').addEventListener('submit',async ev=>{ev.preventDefault();const b=$('f').querySelector('button');if(b.disabled)return;b.disabled=true;montrer('');
  try{const c=await signInWithEmailAndPassword(auth,adresse($('nom').value),$('mdp').value);moi=await profil(c.user);sessionStorage.setItem('arrivee',Date.now());await Promise.race([tracer('connexion'),new Promise(f=>setTimeout(f,2000))]);return location.replace('app.html')}
  catch(e){$('mdp').value='';montrer(dire(e));if(auth.currentUser)await signOut(auth).catch(()=>{})}b.disabled=false});
 return}

let ouvert=false;
onAuthStateChanged(auth,async u=>{if(!u)return location.replace('./');if(ouvert)return;ouvert=true;
 try{moi=await profil(u)}catch(e){if(e.dit)return sortir();ouvert=false;const p=document.querySelector('#vue p')||$('e');p.hidden=false;p.textContent=dire(e)+' Rechargez la page.';return}
 /* Compte désactivé par la direction : l'appareil est déconnecté aussitôt */
 onSnapshot(fdoc(fs,'comptes',u.uid),s=>{if(!s.metadata.fromCache&&!s.data()?.actif)sortir()},()=>sortir());
 PAGE==='comptes'?comptes():application()});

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
 const interdit=c=>cuisine&&(/^(pieces|reglages)$/.test(c)||c.endsWith('/feuilles'));
 const vide={docs:[],size:0,empty:true,metadata:{fromCache:false,hasPendingWrites:false}};
 const objet=v=>v&&typeof v==='object'&&!Array.isArray(v);
 /* {ev:{a:{h:1}}} devient [chemin ev.a.h, 1] : les autres champs restent en place */
 const aplatir=(v,av=[])=>Object.entries(v).flatMap(([k,x])=>x===undefined?[]:objet(x)?aplatir(x,[...av,k]):[new FieldPath(...av,k),x]);
 const snap=s=>({id:s.id,exists:s.exists(),data:()=>s.data(),metadata:s.metadata});
 const doc=p=>{const i=p.lastIndexOf('/'),r=fdoc(fs,chemin(p.slice(0,i)),p.slice(i+1)),non=interdit(p.slice(0,i)),D=double(p),R=D&&fdoc(fs,D[1]);
  const lire=async()=>non?{...vide,exists:false,data:()=>undefined}:snap(await delai(getDocFromServer(r)));
  return{id:r.id,path:p,get:lire,
   set:async d=>{const b=writeBatch(fs),m=p.startsWith('mois/')?{merge:true}:{};b.set(r,d,m);if(D)b.set(R,pourCuisine(D[0],d),m);await delai(b.commit())},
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
 const assets={upload:async(f,o)=>{let type=o?.type||f.type,b=f;if(!TYPES.includes(type))throw{code:'unsupported_type'};if(type!=='application/pdf'){b=await alleger(f);type='image/jpeg'}
   const t=new Uint8Array(await b.arrayBuffer());if(type==='application/pdf'&&String.fromCharCode(...t.slice(0,5))!=='%PDF-')throw{code:'unsupported_type',message:'Ce n’est pas un PDF.'};
   const r=fdoc(fcol(fs,'fichiers')),n=Math.ceil(t.length/TAILLE);for(let i=0;i<n;i++)await delai(setDoc(fdoc(fs,'fichiers',r.id,'morceaux',String(i)),{o:Bytes.fromUint8Array(t.slice(i*TAILLE,(i+1)*TAILLE))}),60000);
   await delai(setDoc(r,{type,n,par:moi.nom}));return{id:r.id}},
  delete:async id=>{const r=fdoc(fs,'fichiers',id),s=await delai(getDocFromServer(r));if(!s.exists())return;const b=writeBatch(fs);for(let i=0;i<s.data().n;i++)b.delete(fdoc(fs,'fichiers',id,'morceaux',String(i)));b.delete(r);await delai(b.commit())}};
 const url=async id=>{const s=await delai(getDocFromServer(fdoc(fs,'fichiers',id))),d=s.data();if(!d||!TYPES.includes(d.type))throw{code:'invalid_argument'};
  const M=await Promise.all(Array.from({length:d.n},(_,i)=>delai(getDocFromServer(fdoc(fs,'fichiers',id,'morceaux',String(i))),60000)));return URL.createObjectURL(new Blob(M.map(m=>m.data().o.toUint8Array()),{type:d.type}))};

 window.LOCAL={nom:moi.nom,role:moi.role,partage:moi.partage,enLigne:true,frais:Date.now()-(+sessionStorage.getItem('arrivee')||0)<20000,verif,sortir,trace:()=>tracer('données exportées'),url,comptes:'comptes.html'};
 const ns={db:{doc,collection:col},user:{canEdit:async()=>moi.role==='direction',isOwner:async()=>moi.role==='direction'},assets:cuisine?null:assets,
  downloads:{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}}};
 window.claude={use:async n=>ns[n]||null};
 for(const f of['lib/jspdf.js','lib/autotable.js','lib/icones.js','app.js']){const s=document.createElement('script');s.src=f+VERSION;s.async=false;document.body.append(s)}
}

/* ---------- Page des comptes ---------- */
function comptes(){
 if(moi.role!=='direction')return location.replace('app.html');
 const RO={direction:'Direction',equipe:'Équipe',cuisine:'Cuisine'},bon=t=>{montrer('');montrer(t,'ok')},rate=e=>{$('ok').hidden=true;montrer(dire(e))};
 document.querySelector('main').hidden=false;$('out').onclick=sortir;
 onSnapshot(fcol(fs,'comptes'),s=>$('L').replaceChildren(...s.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>b.actif-a.actif||a.nom.localeCompare(b.nom,'fr')).map(c=>{
  const l=document.createElement('li'),t=document.createElement('span'),n=document.createElement('b'),i=document.createElement('span');n.textContent=c.nom+(c.id===moi.uid?' (vous)':'');i.className='mut';i.textContent=RO[c.role]+(c.partage?', compte partagé':'')+(c.actif?'':', désactivé');t.append(n,document.createElement('br'),i);l.append(t);
  if(c.id!==moi.uid){const b=document.createElement('button');b.className=c.actif?'d':'';b.textContent=c.actif?'Désactiver':'Réactiver';b.setAttribute('aria-label',b.textContent+' : '+c.nom);
   b.onclick=async()=>{if(c.actif&&!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmer';b.removeAttribute('aria-label');return}try{await delai(updateDoc(fdoc(fs,'comptes',c.id),{actif:!c.actif}));tracer((c.actif?'compte désactivé : ':'compte réactivé : ')+c.nom);bon('C’est enregistré.')}catch(e){rate(e)}};l.append(b)}
  return l})),rate);
 const form=(id,f)=>$(id).addEventListener('submit',async ev=>{ev.preventDefault();const b=$(id).querySelector('.m');if(b.disabled)return;b.disabled=true;try{await f();$(id).reset()}catch(e){rate(e)}b.disabled=false});
 form('a',async()=>{const nom=$('nom').value.trim(),m=$('mdp').value,w=mdpFaible(m);if(w)throw{dit:w};if(adresse(nom)===DOMAINE||nom.length>60)throw{dit:'Écrivez un prénom avec des lettres.'};
  /* Une seconde connexion en mémoire crée le compte sans déconnecter la direction */
  const x=initializeApp(CFG,'creation'+Date.now());try{const ax=initializeAuth(x,{persistence:inMemoryPersistence});if(CFG.emulateur)emu(ax);const c=await createUserWithEmailAndPassword(ax,adresse(nom),m);
   try{await delai(setDoc(fdoc(fs,'comptes',c.user.uid),{nom,role:$('role').value,partage:$('part').checked&&$('role').value!=='direction',actif:true}))}catch(e){await c.user.delete().catch(()=>{});throw e}await signOut(ax)}finally{deleteApp(x).catch(()=>{})}
  tracer('compte créé : '+nom);bon('Compte créé pour '+nom+'.')});
 form('c',async()=>{const m=$('neuf').value,w=mdpFaible(m);if(w)throw{dit:w};if(!await verif($('ancien').value))throw{dit:'Votre mot de passe actuel est incorrect.'};await updatePassword(auth.currentUser,m);tracer('mot de passe changé');bon('Votre mot de passe est changé.')});
 onSnapshot(query(fcol(fs,'journal'),orderBy('quand','desc'),limit(60)),s=>{$('j').textContent=s.docs.map(d=>d.data()).map(d=>(d.quand?.toDate().toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})||'…')+'  '+d.qui+'  '+d.quoi).join('\n')},()=>{});
}
}
