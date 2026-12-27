{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
/* window.DEMO : maquette avec enfants inventés, données en mémoire et heure fixe ; absent sinon */
const DEMO=window.DEMO||null,CL=DEMO||window.claude;
const auj=()=>DEMO?.jour||iso(new Date()), now=()=>DEMO?.heure||new Date().toTimeString().slice(0,5);
const D=s=>new Date(s+'T12:00:00');
const plus=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)};
const h=s=>s?String(+s.slice(0,2))+'h'+(s.slice(3)==='00'?'':s.slice(3)):'';
const long=s=>{const t=D(s).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});return t[0].toUpperCase()+t.slice(1)};
const mins=(a,b)=>(+b.slice(0,2)*60+ +b.slice(3))-(+a.slice(0,2)*60+ +a.slice(3));
const dur=m=>m<60?m+' min':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const SEC=[['Moussaillons','🐳','#f1e0ad'],['Matelots','⚓','#c3ddcb'],['Pirates','🏴‍☠','#c0d6e6']];
const JOURS=['','Lundi','Mardi','Mercredi','Jeudi','Vendredi'];

const PARENTS=['Maman','Papa'];
/* Pièces jointes : ord = ordonnance, pers = personne autorisée */
let pieces=[],as=null,peut=!window.LOCAL||LOCAL.role==='direction';
const pcs=(id,t)=>pieces.filter(p=>p.enfant===id&&p.type===t);
const valide=(p,d)=>p.fichier&&(!p.fin||p.fin>=(d||S.date))&&(p.type!=='ord'||p.aut);
/* ---------- Ce que l'on peut noter : modifier ici pour ajouter un choix ---------- */
const Q=[[3,'😋','Tout'],[2,'🙂','Moitié'],[1,'😕','Peu'],[0,'🚫','Rien']];
const HUM=[['joyeux','😀','Joyeux'],['calme','😌','Calme'],['fatigué','🥱','Fatigué'],['triste','😢','Triste'],['grognon','😠','Grognon']];
const CONS=[['normales','👍','Normales'],['molles','🍦','Molles'],['liquides','💧','Liquides'],['dures','🪨','Dures']];
const HE={k:'h',l:'Heure',t:'time'},NO={k:'n',l:'Précisions',t:'txt'};
const T={
 matin:{e:'🌅',l:'Matin (parents)',id:'matin',f:[{k:'hum',l:'Humeur à l’arrivée',t:'one',o:HUM},{k:'nuit',l:'Nuit',t:'one',o:[['bien','😴','Bonne nuit'],['agitée','😣','Agitée']]},{k:'hb',l:'Dernier repas ou biberon à',t:'time'},{k:'ml',l:'Biberon (ml)',t:'num',s:30},{k:'v',l:'Température à la maison',t:'num',s:.1,d:37},{k:'med',l:'Médicament donné à la maison (nom, dose)',t:'txt'},{k:'hm',l:'Donné à',t:'time'},{k:'n',l:'Ce que dit le parent',t:'txt'}]},
 bib:{e:'🍼',l:'Biberon',f:[HE,{k:'ml',l:'Quantité bue (ml)',t:'num',s:30,q:[90,120,150,180,210,240]},NO]},
 dej:{e:'🍽️',l:'Déjeuner',id:'dej',f:[HE,{k:'pu',l:'Purée',t:'one',o:Q,s0:1},{k:'en',l:'Entrée',t:'one',o:Q,s1:1},{k:'pl',l:'Plat',t:'one',o:Q,s1:1},{k:'de',l:'Dessert',t:'one',o:Q},NO]},
 gou:{e:'🍓',l:'Goûter',id:'gou',f:[HE,{k:'go',l:'Goûter',t:'one',o:Q},NO]},
 sieste:{e:'😴',l:'Sieste',f:[{k:'h',l:'Couché à',t:'time'},{k:'f',l:'Levé à (vide s’il dort encore)',t:'time'},{k:'q',l:'Sommeil',t:'one',o:[['calme','😌','Calme'],['agitée','😣','Agitée'],['pas dormi','🙅','Pas dormi']]},NO]},
 change:{e:'🧷',l:'Change',f:[HE,{k:'pi',l:'Pipi',t:'tog',e:'💦'},{k:'c',l:'Selles',t:'one',o:CONS},{k:'as',l:'Aspect inhabituel',t:'many',o:[['vertes','🟢','Vertes'],['claires','⚪','Très claires'],['noires','⚫','Noires'],['glaires','🫧','Glaires'],['sang','🩸','Sang']]},{k:'er',l:'Érythème',t:'one',o:[['rougeur','🌸','Rougeur'],['irrité','🔥','Très irrité']]},{k:'cr',l:'Crème appliquée',t:'tog',e:'🧴'},NO]},
 temp:{e:'🌡️',l:'Température',f:[HE,{k:'v',l:'Température (°C)',t:'num',s:.1,d:37,q:[36.5,37,37.5,38,38.5,39]},NO]},
 soin:{e:'👃',l:'Lavage de nez, soins',f:[HE,{k:'s',l:'Soin fait',t:'many',o:[['lavage de nez','👃','Lavage de nez'],['soin des yeux','👁️','Yeux'],['crème','🧴','Crème'],['soin de plaie','🩹','Plaie']]},NO]},
 symp:{e:'🤧',l:'Symptômes',f:[HE,{k:'s',l:'Ce que l’on observe',t:'many',o:[['nez qui coule','🤧','Nez qui coule'],['toux','😷','Toux'],['gêne pour respirer','😮‍💨','Gêne pour respirer'],['vomissement','🤮','Vomissement'],['boutons','🔴','Boutons'],['pleurs','😭','Pleurs'],['fatigue','🥱','Fatigue'],['dents','🦷','Dents']]},NO]},
 medic:{e:'💊',l:'Médicament',f:[HE,{k:'ord',l:'Ordonnance',t:'one',re:1,o:k=>pcs(k.id,'ord').filter(p=>valide(p)).map(p=>[p.id,'📄',p.nom]),vide:'Aucune ordonnance en cours de validité n’est jointe pour cet enfant.',aj:'ord'},{k:'sans',l:'Pourquoi sans ordonnance jointe ?',t:'inp',si:v=>!v.ord},{k:'nom',l:'Nom du médicament',t:'inp',r:1},{k:'dose',l:'Dose donnée',t:'inp',r:1},{k:'par',l:'Donné par',t:'inp',r:1,li:1},NO]},
 chute:{e:'🩹',l:'Chute, bobo',f:[HE,{k:'n',l:'Que s’est-il passé ?',t:'txt'},{k:'ou',l:'Où sur le corps ?',t:'inp'},{k:'so',l:'Soin apporté',t:'one',o:[['froid','🧊','Froid'],['nettoyage','🧼','Nettoyage'],['pansement','🩹','Pansement'],['câlin','🤗','Câlin']]},{k:'pv',l:'Parents prévenus',t:'tog',e:'📞'}]},
 acti:{e:'🎨',l:'Activité',f:[HE,{k:'s',l:'Activité',t:'many',o:[['peinture','🎨','Peinture'],['lecture','📚','Lecture'],['musique','🎵','Musique'],['motricité','🤸','Motricité'],['jeux','🧱','Jeux'],['extérieur','🌳','Extérieur'],['eau','🌊','Jeux d’eau']]},NO]},
 hum:{e:'😀',l:'Humeur',f:[HE,{k:'v',l:'Humeur',t:'one',o:HUM},NO]},
 note:{e:'📝',l:'À noter',f:[HE,{k:'n',l:'Note',t:'txt',r:1},{k:'int',l:'Garder pour l’équipe',t:'tog',e:'🔒'}]},
 refus:{e:'🚨',l:'Personne non autorisée',f:[HE,{k:'n',l:'Qui s’est présenté ? (nom, lien annoncé, ce qui a été dit)',t:'txt',r:1}]},
 soir:{e:'⛵',l:'Départ',id:'soir',f:[{k:'h',l:'Heure de départ',t:'time'},{k:'qui',l:'Qui vient chercher l’enfant ?',t:'one',re:1,r:1,o:[['Maman','👩','Maman'],['Papa','👨','Papa'],['Autre personne','🧑','Autre personne autorisée']]},{k:'pid',l:'Personne autorisée',t:'one',si:v=>v.qui&&!PARENTS.includes(v.qui),o:k=>pcs(k.id,'pers').filter(p=>valide(p)).map(p=>[p.id,'🧑',p.nom+' ('+p.lien+')']),vide:'Aucune personne autorisée n’est enregistrée avec sa fiche. L’enfant ne peut pas partir avec quelqu’un d’autre que ses parents : prévenez la direction.',aj:'pers',al:1,re:1},{k:'ci',l:'Pièce d’identité vérifiée',t:'tog',e:'🪪',si:v=>v.qui&&!PARENTS.includes(v.qui)},{k:'n',l:'Ce que dit le parent',t:'txt'}]}
};
const qte=v=>['rien','peu','la moitié','tout'][v], deg=v=>String(v).replace('.',',')+' °C';
const dit=(t,v)=>{const a=[],p=x=>x&&a.push(x);
 if(t==='matin'){p(v.hum&&'Arrivé '+v.hum);p(v.nuit&&(v.nuit==='bien'?'bonne nuit':'nuit agitée'));p((v.hb||v.ml)&&(v.ml?'biberon ':'repas ')+(v.ml?v.ml+' ml ':'')+(v.hb?'à '+h(v.hb):''));p(v.v!=null&&'température à la maison '+deg(v.v));p(v.med&&'médicament à la maison : '+v.med+(v.hm?' à '+h(v.hm):''))}
 if(t==='bib')p('Biberon'+(v.ml!=null?' : '+v.ml+' ml':''));
 if(t==='dej'){a.push(...[['pu','purée'],['en','entrée'],['pl','plat'],['de','dessert']].filter(x=>v[x[0]]!=null).map(x=>x[1]+(v.mn?.[x[0]]?' ('+v.mn[x[0]]+')':'')+' : '+qte(v[x[0]])));a[0]=(a[0]?'Déjeuner, ':'Déjeuner')+(a[0]||'')}
 if(t==='gou')p('Goûter'+(v.mn?.go?' ('+v.mn.go+')':'')+(v.go!=null?' : '+qte(v.go):''));
 if(t==='sieste')p(v.q==='pas dormi'?'N’a pas dormi':v.f?'A dormi de '+h(v.h)+' à '+h(v.f)+' ('+dur(mins(v.h,v.f))+')'+(v.q?', sommeil '+v.q.replace('calme','calme'):''):'Dort depuis '+h(v.h));
 if(t==='change'){p(v.pi&&'pipi');p(v.c&&'selles '+v.c);p(v.as?.length&&'aspect : '+v.as.join(', '));p(v.er&&'érythème : '+v.er);p(v.cr&&'crème appliquée');a[0]='Change'+(a[0]?' : '+a[0]:'')}
 if(t==='temp')p('Température : '+(v.v!=null?deg(v.v):'?'));
 if(t==='soin'||t==='symp'||t==='acti'){const s=(v.s||[]).join(', ');p(s?s[0].toUpperCase()+s.slice(1):T[t].l)}
 if(t==='medic'){p('Médicament : '+[v.nom,v.dose].filter(Boolean).join(' '));p(v.par&&'donné par '+v.par);p(v.ord?(v.on?'ordonnance : '+v.on:'ordonnance vérifiée'):'sans ordonnance jointe'+(v.sans?' : '+v.sans:''))}
 if(t==='chute'){p('Chute ou bobo'+(v.ou?' ('+v.ou+')':''));p(v.so);p(v.pv?'parents prévenus':'parents à prévenir')}
 if(t==='hum')p('Humeur : '+v.v);
 if(t==='refus')p('Personne non autorisée venue chercher l’enfant');
 if(t==='soir')p('Parti'+(v.qui||v.nq?' avec '+(v.nq||v.qui):'')+(v.ci?', pièce d’identité vérifiée':''));
 if(v.n)p(t==='matin'||t==='soir'?'le parent dit : '+v.n:v.n);
 return a.join(', ')};
const emo=(t,v)=>t==='change'&&v.c?(CONS.find(x=>x[0]===v.c)||[,'💩'])[1]:t==='hum'?(HUM.find(x=>x[0]===v.v)||[,'😀'])[1]:t==='soin'&&v.s?.length?T.soin.f[1].o.find(x=>x[0]===v.s[0])[1]:t==='symp'&&v.s?.length?T.symp.f[1].o.find(x=>x[0]===v.s[0])[1]:t==='acti'&&v.s?.length?T.acti.f[1].o.find(x=>x[0]===v.s[0])[1]:T[t].e;

/* ---------- Données ---------- */
let db=null,dl=null,S={sec:'Moussaillons',date:auj(),kid:null,dir:'jour',hist:null,q:''},F=null;
let kids=[],jours={},feuilles={},reg={},pret=false,histo=null,off=[];
try{const s=localStorage.getItem('section');if(s)S.sec=s}catch{}if(DEMO?.dir){S.sec='Direction';S.dir=DEMO.dir}
const mois=d=>'mois/'+d.slice(0,7);
const jp=(d,id)=>mois(d)+'/jours/'+d+'~'+id;
const info=t=>$('info').textContent=t||'';
const file={};
/* Une écriture à la fois par document */
const ecrire=(path,base,patch)=>file[path]=(file[path]||Promise.resolve()).then(async()=>{
 if(!db)throw{code:'unavailable'};
 const r=db.doc(path);
 const go=async()=>{try{await r.update(patch)}catch(e){if(e.code!=='invalid_argument')throw e;const s=await r.get();if(s.exists)throw e;await r.set({...base,...patch})}};
 try{await go()}catch(e){if(e.code!=='unavailable')throw e;await new Promise(f=>setTimeout(f,900));await go()}
}).catch(e=>{info(e.code==='quota_exceeded'?'L’espace de stockage est plein : la dernière note n’est pas enregistrée.':'La dernière note n’a pas été enregistrée. Vérifiez la connexion et vos droits, puis recommencez.');throw e});
const kid=id=>kids.find(k=>k.id===id);
const patchJ=(id,patch,d=S.date)=>ecrire(jp(d,id),{date:d,enfant:id,section:kid(id).section},patch);
const patchF=(p,s=S.sec)=>ecrire(mois(S.date)+'/feuilles/'+S.date+'~'+s,{date:S.date,section:s},p);
const abonner=()=>{off.forEach(f=>f());jours={};joursA={};feuilles={};feuillesA={};let ok=0;
 const t=setTimeout(()=>info('Les données ne répondent pas encore. Vérifiez que la tablette est bien connectée.'),10000);
 const fini=s=>{if(!s.metadata.fromCache){clearTimeout(t);if(!ok++)info('')}};
 const err=()=>{clearTimeout(t);info('La connexion aux données est interrompue. Fermez puis rouvrez l’application.')};
 off=[db.collection(mois(S.date)+'/jours').where('date','==',S.date).onSnapshot(s=>{fini(s);jours=Object.fromEntries(s.docs.map(d=>[d.data().enfant,d.data()]));rendre()},err),
 db.collection(mois(S.date)+'/feuilles').where('date','==',S.date).onSnapshot(s=>{feuilles=Object.fromEntries(s.docs.map(d=>[d.data().section,d.data()]));rendre()},err)];
 const a=auj();if(S.date!==a)off.push(db.collection(mois(a)+'/jours').where('date','==',a).onSnapshot(s=>{joursA=Object.fromEntries(s.docs.map(d=>[d.data().enfant,d.data()]));rendre()},()=>{}),db.collection(mois(a)+'/feuilles').where('date','==',a).onSnapshot(s=>{feuillesA=Object.fromEntries(s.docs.map(d=>[d.data().section,d.data()]));rendre()},()=>{}));
 if(PLAN&&LOC?.role!=='cuisine')off.push(abonnerPlan())};
const demarrer=async()=>{
 const [a,b,c,u]=await Promise.all(['db','downloads','assets','user'].map(n=>CL?.use?.(n)));db=a||null;dl=b||null;as=c||null;try{peut=(await u?.canEdit?.())!==false;proprio=u?await u.isOwner():null}catch{}
 if(!peut&&S.sec==='Direction')S.sec='Moussaillons';if(LOC?.role==='cuisine')S.sec='Cuisine';if(LOC?.role==='equipe'&&S.sec==='Cuisine')S.sec='Moussaillons';
 if(!db){info('Connectez-vous à Claude pour ouvrir les transmissions.');$('vue').innerHTML='';return}
 const err=()=>info('Impossible de lire la liste des enfants.');
 db.collection('enfants').onSnapshot(s=>{kids=s.docs.map(d=>({...d.data(),id:d.id})).sort((x,y)=>x.prenom.localeCompare(y.prenom,'fr'));pret=pret||!s.metadata.fromCache||s.size>0;rendre()},err);
 db.collection('pieces').onSnapshot(s=>{pieces=s.docs.map(d=>({...d.data(),id:d.id})).sort((x,y)=>x.nom.localeCompare(y.nom,'fr'));rendre()},()=>info('Impossible de lire les ordonnances et les autorisations.'));
 if(LOC)acces={h:1};else db.doc('reglages/acces').onSnapshot(s=>{if(s.exists)acces=s.data();else if(!s.metadata.fromCache)acces=null},()=>{});
 db.collection('menus').onSnapshot(s=>{const {fermetures,...m}=Object.fromEntries(s.docs.map(d=>[d.id,d.data()]));fermD=fermetures?.L||null;menus=m;rendre();majVues()},()=>info('Impossible de lire les menus.'));
 db.doc('reglages/general').onSnapshot(s=>{reg=s.data()||{};rendre()},err);
 if(PLAN&&LOC?.role!=='cuisine')abonnerEquipe();
 if(DIRP){db.collection('direction').onSnapshot(s=>{dirD=s.docs.map(d=>({...d.data(),id:d.id}));rendre()},()=>{});chargerActus()}
 if(MSGS)db.collection('messages').onSnapshot(s=>{msgs=s.docs.map(d=>({...d.data(),id:d.id}));rendre()},()=>{});
 abonner()};

/* ---------- Cuisine : un menu par jour ; m_ = plats des Moussaillons ---------- */
let menus={};
const HS=s=>s==='Cuisine'||s==='Direction';
const MENU=[['Moussaillons',[['m_pu','Purée'],['m_de','Dessert'],['m_go','Goûter']]],['Matelots et Pirates',[['en','Entrée'],['pl','Plat'],['de','Dessert'],['go','Goûter']]]];
const ALG=['gluten','lait','œuf','arachide','fruits à coque','poisson','crustacés','mollusques','soja','sésame','céleri','moutarde','lupin','sulfites'];
/* Aliments à toucher : [nom, image, allergènes habituels]. Ajouter une ligne ici pour un nouvel aliment. */
const FOOD=[['Légumes',[['Carottes','🥕'],['Courgettes','courgette'],['Haricots verts','haricots'],['Petits pois','🫛'],['Brocoli','🥦'],['Chou-fleur','choufleur'],['Potiron','potiron'],['Butternut','butternut'],['Épinards','🥬'],['Poireaux','poireau'],['Navets','navet'],['Panais','panais'],['Betteraves','betterave'],['Tomates','🍅'],['Concombre','🥒'],['Salade','🥗'],['Carottes râpées','rapees'],['Radis','radis'],['Avocat','🥑'],['Maïs','🌽'],['Aubergine','🍆'],['Poivron','🫑'],['Fenouil','fenouil'],['Céleri','celeri',['céleri']],['Endives','endive'],['Blettes','blette'],['Chou vert','chouvert'],['Chou rouge','chourouge'],['Artichaut','artichaut'],['Asperges','asperge'],['Champignons','champignon'],['Oignons','🧅'],['Ratatouille','ratatouille'],['Macédoine','macedoine'],['Soupe','🍲']]],
['Féculents',[['Pommes de terre','🥔'],['Purée','puree'],['Pâtes','🍝',['gluten']],['Coquillettes','coquillettes',['gluten']],['Vermicelles','vermicelles',['gluten']],['Riz','🍚'],['Semoule','semoule',['gluten']],['Boulgour','boulgour',['gluten']],['Blé','ble',['gluten']],['Quinoa','quinoa'],['Polenta','polenta'],['Patate douce','🍠'],['Lentilles','🫘'],['Pois chiches','poischiches'],['Pois cassés','poiscasses'],['Haricots blancs','hblancs'],['Haricots rouges','hrouges'],['Flageolets','flageolets'],['Gnocchis','gnocchis',['gluten']],['Raviolis','🥟',['gluten','œuf']],['Taboulé','taboule',['gluten']],['Frites','🍟'],['Banane plantain','plantain'],['Manioc','manioc']]],
['Viandes et œufs',[['Poulet','🍗'],['Dinde','🦃'],['Bœuf','🥩'],['Agneau','🐑'],['Steak haché','steakhache'],['Veau','veau'],['Jambon de dinde','jambondinde'],['Boulettes','🧆'],['Œuf','🥚',['œuf']],['Omelette','🍳',['œuf']]]],
['Fruits',[['Pomme','🍎'],['Banane','🍌'],['Poire','🍐'],['Clémentine','🍊'],['Compote','compote'],['Fraises','🍓'],['Raisin','🍇'],['Pêche','🍑'],['Kiwi','🥝'],['Melon','🍈'],['Pastèque','🍉'],['Ananas','🍍'],['Mangue','🥭'],['Cerises','🍒']]],
['Laitages',[['Yaourt','yaourt',['lait']],['Fromage blanc','fromageblanc',['lait']],['Crème dessert','🍮',['lait','œuf']],['Fromage','🧀',['lait']],['Lait','🥛',['lait']]]],
['Gâteaux et douceurs',[['Gâteau','🍰',['gluten','lait','œuf']],['Biscuit','🍪',['gluten','lait','œuf']],['Crêpe','🥞',['gluten','lait','œuf']],['Chocolat','🍫',['lait']]]],
['Pain et céréales',[['Pain','🥖',['gluten']],['Brioche','🥐',['gluten','lait','œuf']],['Céréales','🌾',['gluten']]]],
['Plats complets',[['Gratin','🥘',['lait']],['Hachis parmentier','hachis',['lait']],['Lasagnes','lasagnes',['gluten','lait']],['Quiche','🥧',['gluten','lait','œuf']],['Pizza','🍕',['gluten','lait']]]],
['Poissons',[['Saumon','saumon',['poisson']],['Colin','colin',['poisson']],['Cabillaud','cabillaud',['poisson']],['Merlu','merlu',['poisson']],['Lieu','lieu',['poisson']],['Thon','thon',['poisson']],['Truite','truite',['poisson']],['Sole','sole',['poisson']],['Limande','limande',['poisson']],['Dorade','dorade',['poisson']],['Sardines','sardines',['poisson']],['Maquereau','maquereau',['poisson']],['Poisson pané','pane',['gluten','poisson']],['Brandade','brandade',['poisson','lait']]]]];
/* Familles montrées pour chaque case du menu, dans l'ordre */
const FAM={m_pu:[0,1,8,2],en:[0,1,8,2],pl:[8,2,1,0,7],m_de:[3,4,5],de:[3,4,5],m_go:[3,4,6,5],go:[6,3,4,5]};
const ALIM=Object.fromEntries(FOOD.flatMap(g=>g[1]).map(a=>[a[0],a]));
const ALI={gluten:'🌾',lait:'🥛','œuf':'🥚',arachide:'🥜','fruits à coque':'🌰',poisson:'🐟','crustacés':'🦐',mollusques:'🦪',soja:'🫘','sésame':'sesame','céleri':'🥬',moutarde:'moutarde',lupin:'🪻',sulfites:'🍇'};
const img=c=>window.ICONES?.[c]?`<span class="em" aria-hidden="true"><svg viewBox="0 0 32 32" focusable="false">${ICONES[c]}</svg></span>`:'';
const mots=t=>String(t||'').split(', ').filter(Boolean);
const pics=t=>mots(t).map(x=>ALIM[x]?img(ALIM[x][1]):'').join('');
const platI=t=>mots(t).map(x=>(ALIM[x]?img(ALIM[x][1])+' ':'')+esc(x)).join(', ');
const mk=(sec,k)=>sec==='Moussaillons'?'m_'+k:k;
const plats=(sec,d=S.date,Ks=['pu','en','pl','de','go'])=>Ks.map(k=>[k,menus[d]?.[mk(sec,k)]]).filter(x=>x[1]);
const NP={pu:'Purée',en:'Entrée',pl:'Plat',de:'Dessert',go:'Goûter'};
const auMenu=(sec,Ks)=>{const P=plats(sec,S.date,Ks),al=menus[S.date]?.alg||[];const tous=Ks||(sec==='Moussaillons'?['pu','de','go']:['en','pl','de','go']),mn=Object.fromEntries(P),remplir=!Ks&&LOC?.role!=='equipe'?`<button data-a="sec" data-v="Cuisine" style="margin-top:10px">🧑‍🍳 Remplir le menu</button>`:'';
 if(!P.length)return Ks?'':`<div class="menu"><h2>🧑‍🍳 Menu du jour</h2><p style="margin-top:8px">La cuisine n’a pas encore rempli le menu de ce jour.</p>${remplir}</div>`;
 return P.length?`<div class="menu"><${Ks?'h3':'h2'}>🧑‍🍳 Menu du jour</${Ks?'h3':'h2'}><dl>${tous.filter(k=>!Ks||mn[k]).map(k=>`<dt>${NP[k]}</dt><dd>${mn[k]?platI(mn[k]):'<span class="mut">pas encore rempli</span>'}</dd>`).join('')}</dl>${al.length?`<p style="margin-top:8px"><b>Allergènes du jour :</b> ${al.map(a=>img(ALI[a])+' '+esc(a)).join(', ')}</p>`:''}</div>`:''};
const semaine=d=>{const j=(D(d).getDay()+6)%7,l=plus(d,-j);return[0,1,2,3,4].map(i=>plus(l,i))};

/* ---------- Fermetures de la crèche ----------
   Dans menus/fermetures : c'est le seul endroit que lisent à la fois l'équipe, la cuisine et la direction.
   Tant que la direction n'a rien changé, la liste ci-dessous sert. */
const FERM0=[{id:'noel-2026',du:'2026-12-25',au:'2027-01-03',n:'Vacances de Noël'}];let fermD=null;
const ferms=()=>fermD||FERM0,fermeLe=d=>ferms().find(f=>d>=f.du&&d<=f.au);
const rouvre=f=>{let d=plus(f.au,1);for(let i=0;i<60&&([0,6].includes(D(d).getDay())||fermeLe(d));i++)d=plus(d,1);return d};
const vueFerme=()=>{const f=fermeLe(S.date);return f?`<section class="enc"><h2>🏖️ Crèche fermée</h2><p>${f.n?esc(f.n)+'. ':''}Réouverture le ${long(rouvre(f)).toLowerCase()}.</p></section>`:''};

/* ---------- Règles ---------- */
const prevu=(k,d=S.date,j=jours[k.id])=>{if(j?.prevu)return j.prevu;if(k.debut&&d<k.debut||k.fin&&d>k.fin||fermeLe(d))return null;return k.semaine?.[D(d).getDay()]||null};
const evs=j=>Object.entries(j?.ev||{}).filter(x=>x[1]).map(([id,v])=>({id,...v,...((v.t==='dej'||v.t==='gou')&&menus[j.date]?{mn:Object.fromEntries(plats(j.section,j.date))}:{})})).sort((a,b)=>rang(a)-rang(b)||(a.h||'').localeCompare(b.h||''));
const rang=v=>v.t==='matin'?0:v.t==='soir'?2:1;
const etat=(k,j=jours[k.id])=>j?.abs?'abs':j?.dep?'parti':j?.ar?'pres':'att';
const liste=(s=S.sec)=>kids.filter(k=>k.section===s&&prevu(k));
const horaire=p=>p&&(p[0]||p[1])?'Prévu '+(h(p[0])||'?')+' à '+(h(p[1])||'?'):'Horaires à préciser';
const badges=k=>[k.pai&&'📋 PAI : '+k.pai,k.allergies&&'⚠️ Allergie : '+k.allergies,k.regime&&'🍽️ Régime : '+k.regime].filter(Boolean);
const alertes=(j,k,d=S.date)=>{const a=[],E=evs(j),fi=+reg.fievre||38,ns=+reg.selles||2;
 for(const v of E){const x=(e,s,g)=>a.push({e,s,g,h:v.h,c:cleA(v.id+'-'+s)});
  if(v.t==='refus')x('🚨','Personne non autorisée : '+v.n,1);
  if(v.t==='soir'&&v.qui&&!PARENTS.includes(v.qui))x('🧑','Récupéré par '+(v.nq||'une autre personne')+(v.ci?', pièce d’identité vérifiée':', pièce d’identité non cochée'),1);
  if((v.t==='temp'||v.t==='matin')&&v.v>=fi)x('🌡️',deg(v.v)+(v.t==='matin'?' à la maison':''),1);
  if(v.t==='symp'&&v.s?.includes('gêne pour respirer'))x('😮‍💨','Gêne pour respirer',1);
  if(v.t==='symp'&&v.s?.includes('vomissement'))x('🤮','Vomissement');
  if(v.t==='change'&&v.as?.includes('sang'))x('🩸','Sang dans les selles',1);
  if(v.t==='chute')x('🩹','Chute ou bobo'+(v.pv?'':', parents à prévenir'));
  if(v.t==='medic')x('💊',[v.nom,v.dose].join(' ')+(v.ord?'':', sans ordonnance jointe'),!v.ord);
  if(v.t==='matin'&&v.med)x('💊','À la maison : '+v.med+(v.hm?' à '+h(v.hm):''))}
 const l=E.filter(v=>v.t==='change'&&v.c==='liquides').length;if(l>=ns)a.push({e:'💧',s:l+' selles liquides',g:1,c:'liq'+l});
 /* Toujours là 15 minutes après l'heure prévue */
 if(k&&d===auj()&&j?.ar&&!j.dep&&!j.abs){const p=prevu(k,d,j)?.[1];if(p&&mins(p,now())>=15)a.push({e:'⏰',s:'Toujours présent, départ prévu à '+h(p),g:1,h:p,c:'retard'})}
 /* Pas arrivé 15 minutes après l'heure prévue ; rien si aucun enfant n'est encore arrivé (crèche fermée) ni après l'heure de départ prévue */
 if(k&&d===auj()&&!j?.ar&&!j?.dep&&!j?.abs){const p=prevu(k,d,j||null),J=S.date===d?jours:joursA;if(p?.[0]&&mins(p[0],now())>=15&&mins(now(),p[1]||'18:30')>0&&Object.values(J).some(x=>x.ar))a.push({e:'⏰',s:'Pas encore arrivé, prévu à '+h(p[0]),g:1,h:p[0],c:'arrivee'})}
 return a};
const cleA=s=>s.replace(/[^\p{L}\p{N}]+/gu,'_').slice(0,120);
let joursA={},feuillesA={};
/* Alertes d'aujourd'hui que la direction n'a pas encore marquées « Vu » */
const nonVues=()=>{const d=auj(),J=S.date===d?jours:joursA;return kids.filter(k=>prevu(k,d,J[k.id]||null)).flatMap(k=>alertes(J[k.id],k,d).filter(a=>!J[k.id]?.vu?.[a.c]))};


/* ---------- Encadrement (code de la santé publique, R. 2324-27, R. 2324-43-1, R. 2324-43-2 et R. 2324-46-4) ----------
   Ratio choisi par la crèche dans son règlement : '58' = 1 adulte pour 5 enfants qui ne marchent pas et 1 pour 8 qui marchent ; '6' = 1 pour 6.
   Un enfant dont la marche n'est pas précisée est compté comme ne marchant pas. */
const r58=()=>reg.ratio!=='6',places=()=>+reg.places||0,surn=()=>Math.round(places()*115/100);
const pl=(n,m)=>n+' '+m+(n>1?'s':'');
/* On additionne puis on arrondit à l'entier supérieur ; calcul en entiers pour éviter 1/5+1/8 à virgule */
const taux=L=>{const m=L.filter(k=>k.marche===true).length;return r58()?Math.ceil(((L.length-m)*8+m*5)/40):Math.ceil(L.length/6)};
/* Toute la crèche : jamais moins de 2, sauf micro-crèche (12 places au plus) jusqu'à 3 enfants */
const besoin=L=>!L.length?0:Math.max(taux(L),places()&&places()<=12&&L.length<=3?1:2);
const presA=J=>kids.filter(k=>etat(k,J[k.id])==='pres');
const encadrement=()=>{const a=S.date===auj(),P=presA(a?jours:joursA),f=a?feuilles:feuillesA,vide=SEC.map(s=>s[0]).filter(s=>f[s]?.enc==null&&P.some(k=>k.section===s)),il=SEC.reduce((n,s)=>n+(+f[s[0]]?.enc||0),0),faut=besoin(P);
 return{P,vide,il,faut,manque:!vide.length&&il<faut?faut-il:0,trop:places()&&P.length>surn()?P.length-surn():0}};
const nbAl=()=>{const e=encadrement();return nonVues().length+aTrier().length+(e.manque?1:0)+(e.trop?1:0)};
/* Prévision : on découpe la journée à chaque arrivée ou départ prévu, puis on regroupe quand le nombre d'adultes ne change pas */
const prevision=()=>{const L=SEC.flatMap(s=>liste(s[0])).filter(k=>etat(k)!=='abs').map(k=>{const p=prevu(k);return{k,a:p[0]||'07:30',b:p[1]||'18:30',flou:!p[0]||!p[1]}}),H=[...new Set(L.flatMap(x=>[x.a,x.b]))].sort(),R=[];
 for(let i=0;i<H.length-1;i++){const l=L.filter(x=>x.a<=H[i]&&x.b>H[i]).map(x=>x.k),n=besoin(l),d=R.at(-1);if(d&&d.n===n){d.b=H[i+1];d.max=Math.max(d.max,l.length)}else R.push({a:H[i],b:H[i+1],n,max:l.length})}
 return{R:R.filter(x=>x.max),flou:L.filter(x=>x.flou).length}};
const pasEnc=s=>{const n=feuilles[s]?.enc;return`<div class="num" role="group" aria-label="Adultes présents, ${s}"><button data-a="enc" data-v="${s}~-1" aria-label="Un adulte de moins, ${s}">−</button><output>${n??'?'}</output><button data-a="enc" data-v="${s}~1" aria-label="Un adulte de plus, ${s}">+</button></div>`};
const etatEnc=()=>{const e=encadrement();
 return(e.trop?`<p class="warn" role="status">🚨 ${pl(e.P.length,'enfant')} présents : c’est ${e.trop} de plus que le maximum de ${surn()} (115 % de ${places()} places).</p>`:'')+(!e.P.length?'':e.vide.length?`<p class="mut">Toute la crèche : il faut ${pl(e.faut,'adulte')} pour ${pl(e.P.length,'enfant')}. Notez les adultes présents chez les ${e.vide.join(' et les ')} pour vérifier.</p>`:e.manque?`<p class="warn" role="status">🚨 Il manque ${pl(e.manque,'adulte')} dans la crèche : il en faut ${e.faut} pour ${pl(e.P.length,'enfant')}, ${e.il} noté${e.il>1?'s':''}.</p>`:`<p><b>✓ Toute la crèche :</b> ${pl(e.il,'adulte')} pour ${pl(e.P.length,'enfant')}, il en faut ${e.faut}.</p>`)};
const flouM=L=>r58()?L.filter(k=>k.marche==null).length:0;
const ligneEnc=s=>{const L=liste(s).filter(k=>etat(k)==='pres'),m=L.filter(k=>k.marche===true).length;return`${pl(L.length,'enfant')} présent${L.length>1?'s':''}${r58()&&L.length?`, dont ${m} qui marche${m>1?'nt':''}`:''} : ${L.length?`il faut <b>${pl(taux(L),'adulte')}</b>`:'personne à encadrer'}`};
const notePas=()=>{const L=gens().filter(([c])=>horsTaux(c)&&fiche(c).sec!=='Cuisine').map(g=>g[1]);return L.length?`<p class="mut">À ne pas compter : ${esc(L.join(', '))}.</p>`:''};
const vueEnc=()=>S.date!==auj()?'':`<section class="enc"><h2>👥 Adultes présents</h2><div class="row"><p>${ligneEnc(S.sec)}</p>${pasEnc(S.sec)}</div>${notePas()}${etatEnc()}<button data-a="regles">📋 Règles de la crèche</button></section>`;
const vueDirEnc=()=>{const {R,flou}=prevision(),mx=Math.max(0,...R.map(x=>x.max)),nf=flouM(SEC.flatMap(s=>liste(s[0])));
 return`${reg.ratio?'':'<p class="warn">Le mode de calcul n’est pas encore choisi. En attendant : 1 adulte pour 5 enfants qui ne marchent pas et 1 pour 8 qui marchent. Vérifiez votre règlement de fonctionnement, puis choisissez dans Réglages.</p>'}${nf?`<p class="warn">Pour ${pl(nf,'enfant')} de ce jour, on ne sait pas s’il${nf>1?'s':''} marche${nf>1?'nt':''}. ${nf>1?'Ils sont comptés':'Il est compté'} comme ne marchant pas, donc le nombre d’adultes demandé peut être trop haut. Précisez-le dans Enfants.</p>`:''}
 ${S.date===auj()?`<h2>En ce moment</h2>${etatEnc()}<ul class="lst">${SEC.map(s=>`<li style="flex-wrap:wrap"><span>${secP(s[0])}<br>${ligneEnc(s[0])}</span>${pasEnc(s[0])}</li>`).join('')}</ul>`:''}
 <h2>Adultes à prévoir</h2><p class="mut">${long(S.date)}, toute la crèche, d’après les horaires prévus et les absences notées. Changez la date en haut pour préparer un autre jour.</p>${R.length?`<table class="mx prev"><thead><tr><th scope="col">Heures</th><th scope="col">Enfants au plus</th><th scope="col">Adultes au moins</th></tr></thead><tbody>${R.map(x=>`<tr><th scope="row">${h(x.a)} à ${h(x.b)}</th><td>${x.max}</td><td><b>${x.n}</b></td></tr>`).join('')}</tbody></table>${flou?`<p class="mut">${pl(flou,'enfant')} sans horaire complet : heure manquante comptée de 7h30 à 18h30.</p>`:''}`:'<p>Aucun enfant prévu.</p>'}${places()&&mx>surn()?`<p class="warn">Jusqu’à ${mx} enfants prévus en même temps : c’est plus que le maximum de ${surn()} (115 % de ${places()} places).</p>`:''}
 <div class="row"><button data-a="regles">📋 Règles de la crèche</button></div>`};
const REGLES=()=>{const p=places();return[
 ['👥','Taux d’encadrement',(r58()?'1 adulte pour 5 enfants qui ne marchent pas, et 1 adulte pour 8 enfants qui marchent.':'1 adulte pour 6 enfants, quel que soit leur âge.')+' Le résultat est arrondi au nombre supérieur, pour toute la crèche et à tout moment.'+(reg.ratio?'':' À confirmer par la direction.')],
 ['🤗','Toujours à deux','Au moins 2 professionnels auprès des enfants'+(p&&p<=12?', sauf en micro-crèche jusqu’à 3 enfants présents, où une seule personne ayant la qualification demandée suffit.':'.')+(!p||p>24?' Au-delà de 24 places, l’un des deux est un professionnel diplômé de catégorie 1.':'')],
 ['🌳','Sorties','1 professionnel pour 5 enfants, et au moins 2 professionnels. Exemples : 10 enfants, 2 adultes ; 11 enfants, 3 adultes.'],
 ['🧑','Qui compte ?','Les professionnels qui sont auprès des enfants. Un apprenti compte seulement s’il a déjà une des qualifications demandées.'],
 ['🧱','Nombre d’enfants',p?`${p} places. Jusqu’à ${surn()} enfants en même temps (115 %), si l’encadrement suit et si la semaine ne dépasse pas 100 % de la capacité.`:'Jusqu’à 115 % des places autorisées en même temps, si l’encadrement suit et si la semaine ne dépasse pas 100 % de la capacité. Nombre de places à écrire dans Réglages.'],
 ['📜','Diplômes','À partir du 1er janvier 2027 : au moins 1 professionnel de catégorie 1, en équivalent temps plein, pour 10 places.'+(p?` Pour ${p} places : ${String(Math.round(p/5)/2).replace('.',',')} temps plein.`:'')]]};
/* ---------- Écrans ---------- */
const nom=(k,court)=>`<span class="nm ${k.sexe==='F'||k.sexe==='G'?k.sexe:''}">${k.sexe==='F'||k.sexe==='G'?`<b role="img" aria-label="${k.sexe==='F'?'Fille':'Garçon'}">${k.sexe}</b>`:''}<span>${esc(k.prenom)} <small>${esc(court?k.nom[0]+'.':k.nom)}</small></span></span>`;
const secC=s=>'style="--c:'+SEC.find(x=>x[0]===s)[2]+'"',secP=s=>`<span class="sc" ${secC(s)}>${SEC.find(x=>x[0]===s)[1]} ${s}</span>`;
const carte=k=>{const j=jours[k.id],e=etat(k),E=evs(j),n=t=>E.filter(v=>v.t===t);
 const dodo=n('sieste').find(v=>!v.f&&v.q!=='pas dormi'),ds=n('sieste').filter(v=>v.f).reduce((s,v)=>s+mins(v.h,v.f),0),ch=n('change'),lc=ch.at(-1),dj=n('dej').length,go=n('gou').length;
 const ic=[n('bib').length&&'🍼 '+n('bib').reduce((s,v)=>s+(+v.ml||0),0)+' ml',(dj||go)&&'🍽️ '+[dj&&'déj.',go&&'goûter'].filter(Boolean).join(', '),dodo?'😴 dort depuis '+h(dodo.h):ds&&'😴 '+dur(ds),lc&&'🧷 '+ch.length+' (dernier '+h(lc.h)+')',ch.some(v=>v.c)&&'💩 '+ch.filter(v=>v.c).length].filter(Boolean);
 return `<article class="kid ${e==='pres'?'pres':e==='att'?'':'off'}"><button class="op" data-a="kid" data-v="${esc(k.id)}"><div class="bande" ${secC(k.section)}><h3>${nom(k)}</h3><span>${SEC.find(x=>x[0]===k.section)[1]}</span></div><span class="st">${e==='abs'?esc(j.abs):e==='parti'?'Parti à '+h(j.dep):e==='pres'?'Présent depuis '+h(j.ar):horaire(prevu(k))}</span>${e==='abs'?'':`<div>${badges(k).map(b=>`<span class="tag">${esc(b)}</span>`).join('')}${alertes(j,k).map(a=>`<span class="tag">${a.e} ${esc(a.s)}</span>`).join('')}</div><div class="ico">${ic.map(i=>`<span>${esc(i)}</span>`).join('')}</div>`}</button>${e==='att'?`<div class="row"><button class="main" data-a="arrive" data-v="${esc(k.id)}" aria-label="Arrivé : ${esc(k.prenom+' '+k.nom)}">👋 Arrivé</button><button data-a="absent" data-v="${esc(k.id)}" aria-label="Absent : ${esc(k.prenom+' '+k.nom)}">Absent</button></div>`:e==='abs'?`<div class="row"><button data-a="present" data-v="${esc(k.id)}" aria-label="Finalement présent : ${esc(k.prenom+' '+k.nom)}">Finalement présent</button></div>`:''}</article>`};
const noms=()=>`<datalist id="noms">${(reg.noms||[]).map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`;
/* ---------- Qui note ? Le prénom reste sur cet appareil jusqu'au masquage de l'écran ---------- */
/* Version installée à la crèche : window.LOCAL = {nom, role, partage, frais, verif} ; absent dans la version Claude */
const LOC=window.LOCAL||null,quiDef=()=>LOC&&!LOC.partage&&LOC.role!=='cuisine'?LOC.nom:'';
let qui=quiDef(),relacher=false;
const signe=f=>[...new Set([f?.par,...Object.values(f?.eq||{})].filter(Boolean))].join(', ');
const equipe=()=>[...new Set([...(reg.noms||[]).filter(n=>!eqp[cleA(n)]?.off),...Object.values(eqp).filter(f=>!f.off).map(f=>f.nom),...Object.values(feuilles).flatMap(f=>Object.values(f.eq||{})),qui].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
const optsQui=()=>`<option value="">Choisir…</option>${equipe().map(n=>`<option value="${esc(n)}" ${n===qui?'selected':''}>${esc(n)}</option>`).join('')}`;
/* Barre du haut : qui note, et déconnexion à droite */
let outilsHTML='';
const outils=()=>{const x=(LOC?.role==='cuisine'?'':`<label>Qui note ?<select id="quiSel">${optsQui()}<option value="+">Autre prénom…</option></select></label>`)+(LOC||DEMO?.sortir?`<button data-a="sortir">🚪 Se déconnecter</button>`:'');if(x!==outilsHTML){outilsHTML=x;$('outils').innerHTML=x;deco($('outils'))}else if($('quiSel'))$('quiSel').value=qui};
const quiForm=cb=>{F={m:'qui',cb};ouvrir('Qui note ?',`<p>Choisissez votre prénom. Il sera gardé avec chaque note.</p>${equipe().length?`<label>Prénom<select id="q_s">${optsQui()}</select></label>`:''}<label>${equipe().length?'Ou un autre prénom':'Votre prénom'}<input id="q_n" maxlength="40" autocomplete="off"></label>`,'<button data-a="fermer">Annuler</button><button class="main" data-a="okQui">Continuer</button>')};
const avecQui=cb=>qui?cb():quiForm(cb);
const choisirQui=n=>{qui=n;if(!HS(S.sec)&&!Object.values(feuilles[S.sec]?.eq||{}).includes(n))patchF({eq:{[cleA(n)]:n}}).catch(()=>{});const f=F;if(f?.m==='qui'){f.cb?.();if(F===f)fermer()}else rendre(true)};
const auteur=v=>v.qp?`<br><span class="par">par ${esc(v.qp)}${v.mp?', modifié par '+esc(v.mp):''}</span>`:'';
const vueSection=()=>{const L=liste(),o={pres:0,att:1,parti:2,abs:3},f=feuilles[S.sec]||{};L.sort((a,b)=>o[etat(a)]-o[etat(b)]);
 return `${noms()}<label>Infos pour l’équipe<textarea id="infos" rows="1" style="min-height:44px">${esc(f.infos)}</textarea></label>${signe(f)?`<p class="par">Ont rempli aujourd’hui : ${esc(signe(f))}</p>`:''}${equipeJour()}${vueEnc()}${auMenu(S.sec)}
 <h2>Noter pour le groupe</h2><div class="grp">${[['dej','🍽️','Déjeuner'],['gou','🍓','Goûter'],['sieste','😴','Sieste'],['change','🧷','Changes'],['acti','🎨','Activité']].map(x=>`<button class="big" data-a="groupe" data-v="${x[0]}"><span>${x[1]}</span>${x[2]}</button>`).join('')}</div>
 <div class="cle"><h2>Les enfants du jour</h2><span class="nm F"><b>F</b>Fille</span><span class="nm G"><b>G</b>Garçon</span></div>${L.length?`<div class="kids">${L.map(carte).join('')}</div>`:`<p class="mut">Aucun enfant prévu ce jour dans cette section.</p>`}
 <div class="row"><button data-a="nonprevu">➕ Enfant non prévu</button><button data-a="pdf" data-v="remplie">🖨️ Feuille remplie</button><button data-a="pdf" data-v="vierge">🖨️ Feuille vierge</button></div>`};
const ligne=(v,edit)=>`<li><span class="h">${h(v.h)||(v.t==='matin'?'Matin':'')}</span><span class="e">${emo(v.t,v)}</span><p>${esc(dit(v.t,v))}${v.int?' <b>🔒 équipe seulement</b>':''}${auteur(v)}</p>${edit?`<button data-a="modif" data-v="${esc(v.id)}" aria-label="Modifier ${esc(T[v.t].l)} ${h(v.h)}">Modifier</button>`:'<span></span>'}</li>`;
const resume=(j)=>{const E=evs(j).filter(v=>!v.int&&T[v.t]),r=[],g=t=>E.filter(v=>v.t===t);
 if(j?.ar)r.push(['👋','Arrivé à '+h(j.ar)+(j.dep?', parti à '+h(j.dep):'')]);
 const b=g('bib');if(b.length)r.push(['🍼',b.map(v=>(v.ml??'?')+' ml à '+h(v.h)).join(', ')]);
 for(const t of['dej','gou'])for(const v of g(t))r.push([T[t].e,dit(t,v)]);
 for(const v of g('sieste'))r.push(['😴',dit('sieste',v)]);
 const c=g('change');if(c.length){const s=c.filter(v=>v.c);r.push(['🧷',c.length+' change'+(c.length>1?'s':'')+(s.length?', selles '+s.map(v=>v.c+' à '+h(v.h)+(v.as?.length?' ('+v.as.join(', ')+')':'')).join(', '):', pas de selles')+(c.some(v=>v.er)?', érythème : '+c.filter(v=>v.er).at(-1).er:'')+(c.some(v=>v.cr)?', crème appliquée':'')]);for(const v of c)if(v.n)r.push(['🧷',v.n])}
 for(const t of['acti','hum','note',...SANTE])for(const v of g(t))r.push([emo(t,v),dit(t,v)+(v.h&&t!=='acti'&&t!=='note'?' ('+h(v.h)+')':''),SANTE.includes(t)]);
 return r};
const SANTE=['temp','soin','symp','medic','chute'];
const puces=L=>`<ul>${L.map(r=>`<li><span>${r[0]}</span><span>${esc(r[1])}</span></li>`).join('')}</ul>`;
const vueKid=()=>{const k=kid(S.kid);if(!k)return'';const j=jours[k.id],E=evs(j).filter(v=>T[v.t]),L=liste(k.section),i=L.findIndex(x=>x.id===k.id),bb=k.section==='Moussaillons';
 const ty=['matin','bib','dej','gou','sieste','change','acti','hum','note','soir'].filter(t=>t!=='bib'||bb||k.biberon),R=resume(j),bt=t=>`<button class="big" data-a="noter" data-v="${t}"><span>${T[t].e}</span>${T[t].l}</button>`;
 return `<div class="row"><button data-a="retour">‹ Tous les enfants</button>${i>0?`<button data-a="kid" data-v="${esc(L[i-1].id)}">‹ ${esc(L[i-1].prenom)}</button>`:''}${i>=0&&i<L.length-1?`<button data-a="kid" data-v="${esc(L[i+1].id)}">${esc(L[i+1].prenom)} ›</button>`:''}</div>
 ${noms()}
 <div><h2 style="font-size:32px" id="hk0" tabindex="-1">${nom(k)}</h2><p style="margin-top:8px">${secP(k.section)} ${j?.abs?esc(j.abs):horaire(prevu(k))}</p>${badges(k).map(b=>`<span class="tag">${esc(b)}</span>`).join('')}${alertes(j,k).map(a=>`<span class="tag">${a.e} ${esc(a.s)}</span>`).join('')}</div>
 <div class="team" style="grid-template-columns:repeat(2,minmax(0,220px))"><label>Arrivée<input type="time" id="ar" value="${esc(j?.ar)}">${j?.ar&&j.arq?`<span class="par">notée par ${esc(j.arq)}</span>`:''}</label><div><b>Départ</b><p style="padding-top:10px">${j?.dep?h(j.dep):'Pas encore parti'}</p></div></div>
 <div class="row"><button data-a="docs" data-v="${esc(k.id)}">📜 Ordonnances (${pcs(k.id,'ord').length}) et personnes autorisées (${pcs(k.id,'pers').length})</button></div>
 <div class="grp">${ty.map(bt).join('')}</div>
 <section class="sante"><h3>🛟 Santé</h3><div class="grp">${SANTE.map(bt).join('')}</div></section>
 <div class="two"><section><h2 style="margin-bottom:10px">La journée</h2>${E.length?`<ul class="tl">${E.map(v=>ligne(v,1)).join('')}</ul>`:'<p class="mut">Rien de noté pour l’instant.</p>'}</section>
 <section class="sum"><h2>À dire aux parents</h2>${R.length?puces(R.filter(r=>!r[2])):'<p>La journée se remplit au fil des notes.</p>'}${R.some(r=>r[2])?'<h3>Santé</h3>'+puces(R.filter(r=>r[2])):''}<button data-a="pdf" data-v="fiche">🖨️ Fiche pour les parents</button></section></div>`};
/* ---------- Planning de l'équipe : un document par semaine, reglages/planning-<lundi> ; les personnes sont dans reglages/equipe ---------- */
/* Rangé dans « reglages » : l'équipe le lit, seule la direction l'écrit, et la cuisine n'y a pas accès. Comme l'équipe le lit, on n'y met jamais de motif médical. */
let plan=null,planSem='',eqp={};const PLAN=!!(DEMO||window.LOCAL?.enLigne);
const SEM5=[1,2,3,4,5],lundi=d=>semaine(d)[0],planP=l=>'reglages/planning-'+l,HORS=['Repos','Congé','Récupération','Formation','Absence'],AUTRE=['Volante','Cuisine','Direction'],LIEUX=[...SEC.map(s=>s[0]),...AUTRE],AVEC=s=>s==='Volante'||SEC.some(x=>x[0]===s);
const abonnerPlan=()=>{const l=lundi(S.date);if(planSem!==l){planSem=l;plan=null}return db.doc(planP(l)).onSnapshot(s=>{if(planSem!==l)return;plan=s.exists?s.data():{};rendre();majVues()},()=>{})};
const abonnerEquipe=()=>db.doc('reglages/equipe').onSnapshot(s=>{eqp=s.exists?s.data().p||{}:{};rendre();majVues()},()=>{});
const majVues=()=>{if(F?.m==='voirPlan')montrerSemaine();if(F?.m==='monPlan')montrerMoi()};
const fiche=c=>eqp[c]||{},absente=(c,d)=>{const f=fiche(c);return!!f.abs&&(!f.du||d>=f.du)&&(!f.au||d<=f.au)};
/* La direction ne compte jamais dans le taux, même si elle aide dans une section */
const horsTaux=c=>fiche(c).st==='non'||fiche(c).sec==='Direction',compte1=(c,x)=>!!x?.s&&AVEC(x.s)&&!horsTaux(c);
/* Une case vide est { s:null, o:null… } : la fusion garde les champs, on les remet donc tous à null.
   Une absence longue cache les horaires sans les effacer : ils reviennent au retour de la personne. */
const caseP=(c,i)=>{if(planSem&&absente(c,plus(planSem,i-1)))return{o:'Absence',auto:true};const x=plan?.p?.[c]?.j?.[i];return x&&(x.o||x.s)?x:null};
/* Heures de la crèche : 8h à 18h30, sauf jour exceptionnel. Toujours 2 adultes comptés à l'ouverture et 2 à la fermeture. */
/* « ouvert » : jour ouvert par la direction au milieu d'une fermeture */
const OUV='08:00',FER='18:30',ferme=i=>{const f=plan?.f?.[i];return f===true||f!=='ouvert'&&!!(planSem&&fermeLe(plus(planSem,i-1)))},heuresC=i=>[plan?.t?.[i]?.a||OUV,plan?.t?.[i]?.b||FER],ouvC=i=>{const [a,b]=heuresC(i);return a===OUV&&b===FER?'':h(a)+' à '+h(b)};
const bouts=(A,i)=>{const [a,b]=heuresC(i);return[A.filter(x=>x.a<=a&&x.b>a).length,A.filter(x=>x.a<b&&x.b>=b).length]};
const rangP=c=>{const i=LIEUX.indexOf(fiche(c).sec);return i<0?99:i};
/* Un poste de renfort peut être tenu par quelqu'un d'autre : toute la semaine (plan.n) ou un seul jour (case.q). La semaine d'avant garde son nom. */
const renfort=c=>fiche(c).st==='renfort',nomBase=c=>fiche(c).nom||(reg.noms||[]).find(n=>cleA(n)===c)||plan?.p?.[c]?.nom||c;
const gens=()=>{const M=new Map((reg.noms||[]).map(n=>[cleA(n),n]));for(const [c,f] of Object.entries(eqp))if(f.off)M.delete(c);else M.set(c,f.nom);for(const [c,p] of Object.entries(plan?.p||{}))if(!M.has(c)&&SEM5.some(i=>caseP(c,i)))M.set(c,p.nom);return[...M].map(([c,n])=>[c,renfort(c)&&plan?.n?.[c]||n]).sort((a,b)=>rangP(a[0])-rangP(b[0])||a[1].localeCompare(b[1],'fr'))};
const duree=x=>x?.s?Math.max(0,mins(x.a,x.b)-(+x.m||0)):0,totalP=c=>SEM5.reduce((n,i)=>n+(ferme(i)?0:duree(caseP(c,i))),0),heures=m=>m?dur(m):'0h';
const hm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'),finPause=x=>hm(Math.min(1439,mins('00:00',x.p)+(+x.m||0)));
/* Présente auprès des enfants à l'heure t : la pause est retirée quand son heure est connue */
const la1=(x,t)=>x.a<=t&&x.b>t&&!(x.p&&x.m&&x.p<=t&&finPause(x)>t);
/* Un jour exceptionnel, les enfants ne viennent pas avant l'ouverture ni après la fermeture */
const enfantsPrevus=d=>{const ab=d===S.date?new Set():absPrevues(d),i=D(d).getDay(),[HA,HB]=heuresC(i),ex=!!ouvC(i);return kids.filter(k=>!ab.has(k.id)&&!(d===S.date&&jours[k.id]?.abs)).map(k=>[k,prevu(k,d,d===S.date?jours[k.id]:null)]).filter(x=>x[1]).map(([k,p])=>({k,a:p[0]||HA,b:p[1]||HB})).map(x=>ex?{k:x.k,a:x.a<HA?HA:x.a,b:x.b>HB?HB:x.b}:x).filter(x=>x.a<x.b)};
/* Heures où les adultes prévus ne suffisent pas pour les enfants prévus */
const trous=d=>{const i=D(d).getDay(),A=gens().map(([c])=>[c,caseP(c,i)]).filter(x=>compte1(...x)).map(x=>x[1]),L=ferme(i)?[]:enfantsPrevus(d),H=[...new Set([...L.flatMap(x=>[x.a,x.b]),...A.flatMap(x=>[x.a,x.b,...(x.p&&x.m?[x.p,finPause(x)]:[])])])].sort(),R=[];
 for(let n=0;n<H.length-1;n++){const l=L.filter(x=>x.a<=H[n]&&x.b>H[n]).map(x=>x.k),q=besoin(l)-A.filter(x=>la1(x,H[n])).length,z=R.at(-1);if(q<=0)continue;if(z&&z.b===H[n]&&z.q===q)z.b=H[n+1];else R.push({a:H[n],b:H[n+1],q})}
 return{R,bouts:bouts(A,i),n:A.length,enf:L.length,sansPause:A.filter(x=>x.m&&!x.p).length}};
const coul=s=>SEC.find(x=>x[0]===s)?.[2]||{Volante:'#efcfc1',Cuisine:'#d9d2e6',Direction:'#ecd9b8'}[s]||'transparent';
const txtP=x=>!x?'':x.o?(x.o==='Absence'?'Pas là':x.o):h(x.a)+' à '+h(x.b),txtPause=x=>!x?.s||!x.m?'':x.p?'Pause '+h(x.p)+' à '+h(finPause(x)):'Pause '+dur(+x.m);
const jourC=d=>D(d).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric'}).replace(/^./,c=>c.toUpperCase());
/* L'équipe rangée par lieu habituel, comme sur le planning papier */
const groupes=G=>[...LIEUX,''].map(l=>[l||'Sans section',G.filter(([c])=>(LIEUX.includes(fiche(c).sec)?fiche(c).sec:'')===l)]).filter(g=>g[1].length);
const tablePlan=dir=>{const J=semaine(S.date),G=gens().filter(([c])=>dir||SEM5.some(i=>caseP(c,i)));if(!plan)return'<p>Chargement du planning…</p>';
 if(!G.length)return dir?'<p class="mut">Ajoutez d’abord les personnes de l’équipe avec le bouton « Ajouter une personne ».</p>':'<p>Le planning de cette semaine n’est pas encore rempli.</p>';
 const entete=(d,i)=>`<span>${jourC(d)}</span>${ferme(i)?'<small>Fermé</small>':ouvC(i)?`<small>${esc(ouvC(i))}</small>`:''}`;
 const cell=(c,n,i)=>{if(ferme(i))return'<td class="ferme">Fermé</td>';const x=caseP(c,i),t=x?`${x.q?`<b>${esc(x.q)}</b><br>`:''}${esc(txtP(x))}${x.s?`${x.s!==fiche(c).sec?`<small>${esc(x.s)}</small>`:''}<small class="pau">${txtPause(x)}</small>`:''}`:dir?'<span class="mut">+</span>':'';
  return`<td>${dir?`<button data-a="planCase" data-v="${esc(c)}~${i}" ${x?.s?`class="pose${depl===c+'~'+i?' vise':''}" style="--c:${coul(x.s)}"`:''} aria-label="${esc(n)}, ${JOURS[i]} : ${x?esc([x.q,txtP(x),x.s,txtPause(x)].filter(Boolean).join(', ')):'vide'}">${t}</button>`:x?.s?`<div class="pose" style="--c:${coul(x.s)}">${t}</div>`:t}</td>`};
 const nom=(c,n)=>{const f=fiche(c),b=`<small>${dir?heures(totalP(c)):''}${horsTaux(c)?(dir?', ':'')+'hors taux':f.st==='renfort'?(dir?', ':'')+'renfort':''}</small>`;return dir?`<button data-a="persForm" data-v="${esc(c)}">${esc(n)}${b}</button>`:esc(n)+b};
 return`<div class="defile" tabindex="0" role="group" aria-label="Planning de la semaine"><table class="mx plan"><thead><tr><th scope="col">Prénom</th>${J.map((d,i)=>`<th scope="col" ${d===auj()?'aria-current="date"':''}>${dir?`<button data-a="jourForm" data-v="${i+1}" aria-label="${long(d)}, ouverture">${entete(d,i+1)}</button>`:entete(d,i+1)}</th>`).join('')}</tr></thead>${groupes(G).map(([l,P])=>`<tbody><tr class="grp" style="--c:${coul(l)}"><th scope="rowgroup" colspan="6">${esc(l)}</th></tr>${P.map(([c,n])=>`<tr><th scope="row">${nom(c,n)}</th>${SEM5.map(i=>cell(c,n,i)).join('')}</tr>`).join('')}</tbody>`).join('')}</table></div>`};
const titreSem=()=>{const J=semaine(S.date),f=d=>D(d).toLocaleDateString('fr-FR',{day:'numeric',month:'long'}).replace(/^1 /,'1er ');return'du '+f(J[0])+' au '+f(J[4])};
const manques=(t,i)=>[...[0,1].filter(z=>t.bouts[z]<2).map(z=>`${z?'Fermeture':'Ouverture'} à ${h(heuresC(i)[z])} : ${t.bouts[z]} sur 2`),...t.R.map(r=>`${h(r.a)} à ${h(r.b)} : il manque ${pl(r.q,'adulte')}`)];
/* Direction, Aujourd'hui : le taux en un coup d'œil, puis ce que dit le planning du jour */
const tauxJour=()=>{if(fermeLe(S.date))return vueFerme();const i=D(S.date).getDay(),a=S.date===auj(),e=a?encadrement():null,note=a&&e.P.length&&!e.vide.length;
 const t=PLAN&&plan&&!ferme(i)&&i>0&&i<6?trous(S.date):null,M=t?.n?manques(t,i):[],ici=t?gens().filter(([c])=>{const x=caseP(c,i);return compte1(c,x)&&la1(x,now())}).length:0;
 const juste=note&&!e.manque&&!e.trop;
 return`<section class="enc tj ${a&&(e.manque||e.trop)?'ko':juste?'bon':''}"><h2>Taux d’encadrement</h2>${a?!e.P.length?'<p class="mut">Aucun enfant présent pour l’instant.</p>':`<p class="tx"><b>${e.vide.length&&!e.il?'?':e.il}</b> adulte${e.il>1?'s':''} pour <b>${e.P.length}</b> enfant${e.P.length>1?'s':''}</p><p><b>${e.manque?`🚨 Il manque ${pl(e.manque,'adulte')}`:juste?'✓ C’est bon':e.trop?'🚨 Trop d’enfants':'À compléter'}</b> : il en faut ${e.faut}.${e.vide.length?` Adultes pas encore notés chez les ${e.vide.join(' et les ')}.`:''}${e.trop?` ${e.trop} enfant${e.trop>1?'s':''} de plus que le maximum de ${surn()}.`:''}</p>`:''}
 ${t?.n?`<p><b>Au planning${a?'':' ce jour-là'} :</b> ${a?`${pl(ici,'adulte')} avec les enfants en ce moment.`:''}${M.length?`</p><p class="manque">🚨 ${M.join('<br>')}</p>`:'<br>✓ Assez d’adultes toute la journée.</p>'}`:PLAN&&ferme(i)?'<p class="mut">Crèche fermée ce jour-là.</p>':PLAN&&plan?'<p class="mut">Le planning de ce jour n’est pas encore rempli.</p>':''}
 <details><summary>La règle et les détails</summary><p class="mut">Règle : ${r58()?'1 adulte pour 5 enfants qui ne marchent pas, 1 pour 8 qui marchent':'1 adulte pour 6 enfants'}.${places()&&places()<=12?'':' Toujours 2 adultes au moins.'}</p>${notePas()}
 <div class="row"><button data-a="dir" data-v="enc">Voir l’encadrement</button>${PLAN?'<button data-a="dir" data-v="plan">Voir le planning</button>':''}</div></details></section>`};
const aFaire=()=>{const n=aTrier().length,i=D(S.date).getDay(),t=PLAN&&plan&&!ferme(i)&&i>0&&i<6?trous(S.date):null,M=t?.n?manques(t,i).length:0,J=S.date===auj()?absL([mois(S.date)])&&suivi().filter(aDemander).length:0,
  L=[n&&['msg','📩',pl(n,'message')+' de parents','À lire et valider'],M&&['plan','👥','Pas assez d’adultes au planning','À corriger dans le planning'],J&&['abs','📄',pl(J,'justificatif')+' à demander','Enfants malades']].filter(Boolean);
 return`<h2>À faire</h2>${L.length?`<div class="faire">${L.map(x=>`<button data-a="dir" data-v="${x[0]}"><span class="ic">${x[1]}</span><span><b>${x[2]}</b><small>${x[3]}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>`:'<p>✓ Rien en attente.</p>'}`};
/* Sur téléphone : un seul jour à la fois */
const planJour1=T0=>{const i=S.pj||Math.min(5,Math.max(1,D(S.date).getDay()||1)),t=T0[i-1][1],M=t.n?manques(t,i):[];if(!plan||!gens().length)return'';
 return`<div class="planJ"><div class="jrs">${T0.map(([d,t,n])=>`<button data-a="planVoirJ" data-v="${n}" aria-pressed="${n===i}">${jourC(d)}<small>${ferme(n)?'Fermé':!t.n?'Vide':manques(t,n).length?'🚨':'✓'}</small></button>`).join('')}</div>
 ${ferme(i)?'<p>Crèche fermée ce jour-là.</p>':`${M.length?`<p class="manque">🚨 ${M.join('<br>')}</p>`:t.n?'<p>✓ Assez d’adultes toute la journée.</p>':''}${groupes(gens()).map(([l,P])=>`<h3 class="gj" style="--c:${coul(l)}">${esc(l)}</h3><ul class="lj">${P.map(([c,n])=>{const x=caseP(c,i);return`<li><button data-a="persForm" data-v="${esc(c)}">${esc(n)}</button><button data-a="planCase" data-v="${esc(c)}~${i}" ${x?.s?`class="pose${depl===c+'~'+i?' vise':''}" style="--c:${coul(x.s)}"`:''} aria-label="${esc(n)}, ${JOURS[i]} : ${x?esc([x.q,txtP(x),x.s,txtPause(x)].filter(Boolean).join(', ')):'vide'}">${x?`${x.q?esc(x.q)+' ':''}<b>${esc(txtP(x))}</b>${x.s?`<small>${x.s!==fiche(c).sec?esc(x.s)+', ':''}${txtPause(x)}</small>`:''}`:'+ Ajouter des horaires'}</button></li>`}).join('')}</ul>`).join('')}`}
 <button data-a="jourForm" data-v="${i}">Changer l’ouverture de ce jour</button></div>`};
const vuePlan=()=>{const J=semaine(S.date),T0=J.map((d,i)=>[d,trous(d),i+1]),HT=gens().filter(([c])=>horsTaux(c)).map(g=>g[1]),AB=gens().filter(([c])=>SEM5.some(i=>absente(c,J[i-1]))),P=T0.filter(([d,t,i])=>!ferme(i)&&t.n&&manques(t,i).length),vides=T0.filter(([d,t,i])=>!ferme(i)&&!t.n).length;
 return`<div class="navs"><button data-a="jsem" data-v="-7" aria-label="Semaine d’avant">‹</button><h2>Semaine ${titreSem()}</h2><button data-a="jsem" data-v="7" aria-label="Semaine d’après">›</button></div>
 <div class="row"><button class="main" data-a="planGen">✨ Générer le planning</button><button data-a="pdfPlan">🖨️ Imprimer</button><button data-a="planPlus">⋯ Plus</button></div>
 ${depl?`<div class="warn row" role="status"><span>Touchez la case où mettre celle de <b>${esc(gens().find(g=>g[0]===depl.split('~')[0])?.[1])}, ${JOURS[depl.split('~')[1]].toLowerCase()}</b>.</span><button data-a="planReste">Ne rien déplacer</button></div>`:''}
 <div class="planT">${tablePlan(true)}</div>${planJour1(T0)}
 ${AB.length?`<div class="row abl"><b>Pas là :</b>${AB.map(([c,n])=>`<button data-a="persForm" data-v="${esc(c)}">${esc(n)}, ${fiche(c).au?'jusqu’au '+jcm(fiche(c).au):'retour inconnu'}${arretsDe(c).length?' 📎':''} ✏️</button>`).join('')}</div>`:''}
 ${plan&&gens().length?`<section class="planT"><h2>Assez d’adultes ?</h2>${P.length?`<ul class="lst">${P.map(([d,t,i])=>`<li><span><b>${long(d).replace(/ \d{4}$/,'')}</b><br><span class="manque">🚨 ${manques(t,i).join('<br>')}</span></span></li>`).join('')}</ul>`:vides===5-SEM5.filter(ferme).length?'<p class="mut">Le planning est vide.</p>':'<p>✓ Assez d’adultes toute la semaine, 2 à l’ouverture et 2 à la fermeture.</p>'}</section>`:''}
 <details><summary>Comment ça marche ?</summary><p class="mut">Touchez une case pour changer les horaires, un prénom pour la personne, un jour pour l’ouverture ou la fermeture. Sur ordinateur, une case peut aussi être glissée.</p><p class="mut">Le contrôle suit les horaires et les absences prévues des enfants, sans les pauses de l’équipe. Il faut toujours 2 adultes à l’ouverture et 2 à la fermeture.${HT.length?' Pas dans le taux : '+esc(HT.join(', '))+'.':''}${T0.some(x=>x[1].sansPause)?' Les pauses sans heure ne sont pas retirées.':''}</p></details>`};
/* Le prénom de la session, ou celui choisi dans « Qui note ? » sur une tablette partagée */
const moiP=()=>{const f=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),m=f(LOC&&!LOC.partage?LOC.nom:qui||'');if(!m)return null;const G=gens(),L=G.filter(g=>f(g[1])===m);if(L.length===1)return L[0];const P=G.filter(g=>f(g[1]).split(' ')[0]===m.split(' ')[0]);return P.length===1?P[0]:null};
/* Dans chaque section : qui travaille ce jour-là */
const equipeJour=()=>{if(!PLAN||!plan)return'';const i=D(S.date).getDay(),moi=moiP(),L=ferme(i)?[]:gens().map(([c,n])=>[n,caseP(c,i),c]).filter(x=>x[1]?.s&&(x[1].s===S.sec||x[1].s==='Volante')).sort((a,b)=>a[1].a.localeCompare(b[1].a));
 if(!moi&&!L.length&&!gens().some(([c])=>SEM5.some(i=>caseP(c,i))))return'';
 return`<section class="enc"><h2>📅 L’équipe du jour</h2>${L.length?`<ul class="eqj">${L.map(([n,x,c])=>`<li><b>${esc(x.q||n)}</b> ${h(x.a)} à ${h(x.b)}${x.s==='Volante'?' (volante)':''}${horsTaux(c)?' (hors taux)':''}</li>`).join('')}</ul>`:`<p class="mut">${ferme(i)?'Crèche fermée ce jour-là.':'Personne de prévu dans cette section ce jour-là.'}</p>`}<div class="row">${moi?'<button class="main" data-a="planMoi">Mon planning</button>':''}<button data-a="planVoir">Voir la semaine</button></div></section>`};
const NAV='<button data-a="planNav" data-v="-7">‹ Avant</button><button data-a="planNav" data-v="7">Après ›</button>';
const montrerSemaine=()=>{F={m:'voirPlan'};ouvrir('📅 Planning '+titreSem(),tablePlan(false),NAV+'<button data-a="pdfPlan">🖨️ Imprimer</button><button data-a="fermer">Fermer</button>')};
const montrerMoi=()=>{const m=moiP();if(!m)return;const J=semaine(S.date);F={m:'monPlan'};ouvrir('📅 '+m[1]+', semaine '+titreSem(),!plan?'<p>Chargement du planning…</p>':`<ul class="lst">${J.map((d,n)=>{const x=caseP(m[0],n+1);return`<li><span><b>${long(d).replace(/ \d{4}$/,'')}</b><br>${ferme(n+1)?'Crèche fermée':!x?'<span class="mut">Rien de prévu</span>':x.s?`${x.q?esc(x.q)+' : ':''}${txtP(x)}, ${esc(x.s)}${txtPause(x)?`<br><span class="mut">${txtPause(x)}</span>`:''}`:esc(txtP(x))}</span></li>`}).join('')}</ul><p><b>Total : ${heures(totalP(m[0]))}</b></p>`,NAV+'<button data-a="pdfPlan" data-v="moi">🖨️ Imprimer</button><button data-a="fermer">Fermer</button>')};
const optsP=(L,v)=>L.map(s=>`<option ${v===s?'selected':''}>${s}</option>`).join('');
const caseForm=v=>{const [c,i]=v.split('~'),n=gens().find(g=>g[0]===c)?.[1],x=caseP(c,i),t=x?.o||x?.s||fiche(c).sec||'';if(!n)return;if(x?.auto)return persForm(c);F={m:'plan',c,n,i:+i};
 ouvrir('📅 '+n+', '+JOURS[i].toLowerCase(),`<label>Où, ou pourquoi pas là<select id="p_s"><optgroup label="Avec les enfants">${optsP([...SEC.map(s=>s[0]),'Volante'],t)}</optgroup><optgroup label="Autre">${optsP(['Cuisine','Direction'],t)}</optgroup><optgroup label="Pas là">${optsP(HORS,t)}</optgroup></select></label><p class="mut">${horsTaux(c)?esc(n)+' n’est jamais dans le taux d’encadrement.':'« Volante » : avec les enfants, dans toutes les sections. « Cuisine » et « Direction » ne comptent pas dans le taux.'}</p>
 <div id="p_h">${renfort(c)?`<label>Qui fait le renfort ?<input id="p_q" maxlength="40" autocomplete="off" value="${esc(x?.q||n)}"></label>`:''}<div class="two"><label>Début<input type="time" id="p_a" value="${esc(x?.a||'08:00')}"></label><label>Fin<input type="time" id="p_b" value="${esc(x?.b||'16:00')}"></label></div><div class="two"><label>Début de la pause<input type="time" id="p_p" value="${esc(x?.s?x.p||'':'12:30')}"></label><label>Pause (min)<input type="number" id="p_m" min="0" max="180" step="5" value="${esc(x?.s?x.m||0:60)}"></label></div></div>
 <fieldset><legend>Mettre pareil pour</legend><div class="chips">${SEM5.map(j=>`<button data-a="planJour" data-v="${j}" aria-pressed="${j===+i}">${JOURS[j]}</button>`).join('')}</div></fieldset>`,
 `${x?'<button class="danger" data-a="planVide">Vider la case</button><button data-a="planDepl">↔️ Déplacer</button>':''}<button data-a="fermer">Annuler</button><button class="main" data-a="planOk">Enregistrer</button>`);majPlan()};
const majPlan=()=>{$('p_h').hidden=HORS.includes($('p_s').value)};
const VIDE={s:null,a:null,b:null,m:null,p:null,o:null,q:null};
const poserPlan=(P,l=planSem)=>ecrire(planP(l),{lundi:l},{lundi:l,p:P});
const savePlan=async()=>{const s=$('p_s').value,a=$('p_a').value,b=$('p_b').value,p=$('p_p').value,non=HORS.includes(s),J=[...$('db').querySelectorAll('[data-a=planJour][aria-pressed=true]')].map(e=>e.dataset.v),{c,n}=F;
 if(!J.length)return bloc('Choisissez au moins un jour.');if(!non&&(!a||!b))return bloc('Mettez les deux heures.',a?'p_b':'p_a');if(!non&&mins(a,b)<=0)return bloc('L’heure de fin doit être après l’heure de début.','p_b');
 const qn=$('p_q')?.value.trim().replace(/\s+/g,' ')||'',m=Math.min(180,Math.max(0,Math.round(+$('p_m').value||0)));if(!non&&m>=mins(a,b))return bloc('La pause est plus longue que la journée.','p_m');
 if(!non&&m&&p&&(p<a||mins(p,b)<m))return bloc('La pause doit être pendant les heures de travail. Pour une journée sans pause, mettez 0 minute.','p_p');
 const x=non?{...VIDE,o:s}:{s,a,b,m,p:m&&p?p:null,o:null,q:qn&&qn!==n?qn:null};fermer();await poserPlan({[c]:{nom:nomBase(c),j:Object.fromEntries(J.map(j=>[j,x]))}});toast('Planning enregistré')};
/* Déplacer une case : à la souris en la faisant glisser, ou avec « Déplacer » puis un toucher. Deux cases remplies s'échangent.
   En changeant de personne, une journée faite dans sa section habituelle passe dans celle de l'autre. */
let depl=null;
const bouger=async(de,vers)=>{depl=null;const [c1,i1]=de.split('~'),[c2,i2]=vers.split('~'),x=caseP(c1,i1),y=caseP(c2,i2);if(de===vers||!x)return rendre(true);
 if(x.auto||y?.auto||ferme(i1)||ferme(i2)){rendre(true);return toast('Cette case ne peut pas changer : absence longue ou crèche fermée')}
 const l=planSem,va=(z,a,b)=>!z?VIDE:{...VIDE,...z,...(a===b?{}:{q:null,s:z.s&&z.s===fiche(a).sec&&fiche(b).sec?fiche(b).sec:z.s||null})};
 const pose=(u,v)=>poserPlan(c1===c2?{[c1]:{nom:nomBase(c1),j:{[i1]:u,[i2]:v}}}:{[c1]:{nom:nomBase(c1),j:{[i1]:u}},[c2]:{nom:nomBase(c2),j:{[i2]:v}}},l);
 rendre(true);await pose(va(y,c2,c1),va(x,c1,c2));toast(y?'Cases échangées':'Case déplacée',()=>pose({...VIDE,...x},{...VIDE,...y}).catch(()=>{}))};
{let g=null;const cible=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-a=planCase]'),fin=()=>{g?.o?.remove();document.querySelectorAll('.vise').forEach(e=>e.classList.remove('vise'));g=null};
 document.addEventListener('pointerdown',e=>{const b=e.target.closest?.('[data-a=planCase]');if(e.pointerType!=='mouse'||e.button||!b||depl)return;const [c,i]=b.dataset.v.split('~'),x=caseP(c,i);if(x&&!x.auto)g={v:b.dataset.v,b,x:e.clientX,y:e.clientY}});
 document.addEventListener('pointermove',e=>{if(!g)return;if(!e.buttons)return fin();if(!g.o){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<8)return;g.o=g.b.cloneNode(true);g.o.removeAttribute('data-a');g.o.className+=' vole';g.o.setAttribute('aria-hidden','true');g.o.style.width=g.b.offsetWidth+'px';document.body.append(g.o)}
  g.o.style.left=e.clientX+'px';g.o.style.top=e.clientY+'px';document.querySelectorAll('.vise').forEach(e=>e.classList.remove('vise'));cible(e)?.classList.add('vise');e.preventDefault()});
 document.addEventListener('pointerup',e=>{if(!g)return;const {v,o}=g,z=o&&cible(e);fin();if(!o)return;const stop=k=>{k.stopPropagation();k.preventDefault()};addEventListener('click',stop,{capture:true,once:true});setTimeout(()=>removeEventListener('click',stop,true),0);if(z)bouger(v,z.dataset.v).catch(()=>{})});
 document.addEventListener('pointercancel',fin)}
/* Remplit des cases vides en une fois, avec retour en arrière */
const remplir=async(N,l,mot)=>{const P={},U={};for(const [c,nom,i,x] of N){(P[c]??={nom,j:{}}).j[i]={...VIDE,...x};(U[c]??={nom,j:{}}).j[i]={...VIDE,...caseP(c,i)}}await poserPlan(P,l);toast(mot,()=>poserPlan(U,l).catch(()=>{}))};
/* Ne remplit que les cases vides ; congés, formations et absences ne sont pas repris */
const copiePlan=async()=>{if(F?.m==='plus')fermer();const l=planSem,s=await db.doc(planP(plus(l,-7))).get(),av=s.exists?s.data().p||{}:{},N=[];if(planSem!==l||!plan)return;
 for(const [c,p] of Object.entries(av))for(const i of SEM5){const x=p.j?.[i];if(!fiche(c).off&&x&&(x.s||x.o==='Repos')&&!caseP(c,i)&&!ferme(i))N.push([c,p.nom,i,{...x,q:null}])}
 if(!N.length)return toast('Rien à reprendre');await remplir(N,l,pl(N.length,'case')+' reprise'+(N.length>1?'s':''))};
/* Propose des journées de 8 h avec 1 h de pause, dans les cases vides, là où il manque le plus d'adultes.
   On essaie pour chaque personne tous les débuts et toutes les pauses, et on recommence tant que cela s'améliore. */
const E0=97,PAUSES=['11:30','12:00','12:30','13:00','13:30','14:00','14:30'],PAS=Array.from({length:48},(_,n)=>hm(420+n*15));
const proposer=tout=>{const g=tout?Math.floor(Math.random()*E0):0,libre=(c,i)=>{const x=caseP(c,i);return!x||tout&&!!x.s};const N=[],hier={},ouvre={};semaine(S.date).forEach((d,n)=>{const i=n+1;if(ferme(i))return;const L=enfantsPrevus(d),[HA,HB]=heuresC(i),fin=mins('00:00',HB),deb=mins('00:00',HA),DEBUTS=[];for(let m=deb;m<=fin-480;m+=30)DEBUTS.push(hm(m));if(!DEBUTS.length)return;const DER=DEBUTS.at(-1);
  const G=gens(),aFaire=c=>!horsTaux(c)&&AVEC(fiche(c).sec)&&libre(c,i),fixe=G.map(([c])=>[c,caseP(c,i)]).filter(x=>compte1(...x)&&!aFaire(x[0])).map(x=>x[1]),Q=G.filter(([c])=>aFaire(c));if(!Q.length)return;
  const faut=PAS.map(t=>besoin(L.filter(x=>x.a<=t&&x.b>t).map(x=>x.k))-fixe.filter(x=>la1(x,t)).length),E=DEBUTS.flatMap(a=>PAUSES.map(p=>({a,b:hm(mins('00:00',a)+480),m:60,p}))).filter(x=>mins(x.a,x.p)>=120&&mins(x.p,x.b)>=180).map(x=>({x,v:PAS.map(t=>+la1(x,t))}));
  const cout=A=>{let k=0;faut.forEach((f,t)=>{const q=f-A.reduce((n,e)=>n+e.v[t],0);if(q>0)k+=q*q*10});bouts([...fixe,...A.map(e=>e.x)],i).forEach(n=>{if(n<2)k+=(2-n)*1e5});A.forEach((e,j)=>{const c=Q[j][0];if(hier[c]===e.x.a)k+=1;if(e.x.a===HA||e.x.a===DER)k+=(ouvre[c+e.x.a]||0)*2;if(e.x.p<'12:30'||e.x.p>'13:30')k+=1});return k};
  let best=null,bc=1/0;for(let o=0;o<8;o++){let A=Q.map((_,j)=>E[(j*11+o*7+n*5+g)%E.length]),k=cout(A),mieux=true;while(mieux){mieux=false;for(let j=0;j<A.length;j++)for(const e of E){const B=[...A];B[j]=e;const z=cout(B);if(z<k){A=B;k=z;mieux=true}}}if(k<bc){bc=k;best=A}}
  best.forEach((e,j)=>{const [c,nom]=Q[j];hier[c]=e.x.a;ouvre[c+e.x.a]=(ouvre[c+e.x.a]||0)+1;N.push([c,nomBase(c),i,{s:fiche(c).sec,...e.x,q:caseP(c,i)?.q||null}])})});return N};
const planGen=()=>{if(!plan||!pret)return;const G=gens().filter(([c])=>!horsTaux(c)&&AVEC(fiche(c).sec));if(!G.length)return info('Pour générer le planning, touchez d’abord chaque prénom et choisissez sa section habituelle.');
 if(!G.some(([c])=>SEM5.some(i=>!ferme(i)&&caseP(c,i)?.s)))return planPropose();
 F={m:'gen'};ouvrir('✨ Générer le planning','<p>Il y a déjà des horaires cette semaine. Les congés, repos et absences ne changent pas.</p>','<button data-a="fermer">Annuler</button><button data-a="planPropose" data-v="tout">Tout refaire</button><button class="main" data-a="planPropose">Remplir les cases vides</button>')};
const planPropose=async v=>{if(F?.m==='gen')fermer();const l=planSem,N=proposer(v==='tout');if(!N.length)return toast('Aucune case vide à remplir');await remplir(N,l,'Planning généré. Touchez une case pour la modifier.')};
const poserPers=(c,f)=>ecrire('reglages/equipe',{p:{}},{p:{[c]:f}});
const persForm=c=>{if(!gens().some(g=>g[0]===c))return;const n=nomBase(c),f=fiche(c);F={m:'pers1',c,n};
 ouvrir('👤 '+n,`<label>Section habituelle<select id="e_s"><option value="">À choisir</option>${optsP(LIEUX,f.sec)}</select></label><label>Taux d’encadrement<select id="e_t">${[['oui','Compte dans le taux'],['renfort','Renfort, compte dans le taux'],['non','Ne compte jamais dans le taux']].map(o=>`<option value="${o[0]}" ${(horsTaux(c)?'non':f.st||'oui')===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select></label>
 <label id="e_r">Qui fait ce renfort, semaine ${titreSem()} ?<input id="e_q" maxlength="40" autocomplete="off" value="${esc(plan?.n?.[c]||n)}"></label>
 <label class="coche"><input type="checkbox" id="e_x" ${f.abs?'checked':''}> Absence longue</label><div id="e_h"><div class="two"><label>Depuis le<input type="date" id="e_d" value="${esc(f.du||'')}"></label><label>Jusqu’au (compris)<input type="date" id="e_f" value="${esc(f.au||'')}"></label></div><p class="mut">Laissez « Jusqu’au » vide si la date n’est pas connue. Les horaires déjà notés reviennent à son retour. L’équipe voit seulement « Pas là » : n’écrivez pas de motif médical.</p>${DIRP?`<h3>📎 Arrêts de travail</h3>${arretsDe(c).length?`<ul class="lst">${arretsDe(c).map(a=>`<li><span>${a.du?periode(a.du,a.au)+(a.au?'':', fin inconnue'):'Sans date'}<br><span class="mut">${esc(a.nomF)}</span></span><span class="row"><button data-a="arretVoir" data-v="${esc(a.id)}">Ouvrir</button><button class="danger" data-a="arretSup" data-v="${esc(a.id)}">Supprimer</button></span></li>`).join('')}</ul>`:''}<label>Ajouter un arrêt ou une prolongation<input type="file" id="e_p" accept=".pdf,.jpg,.jpeg,.png,.webp"></label><p class="mut">PDF ou photo, 10 Mo au maximum. Seule la direction peut l’ouvrir. Prenez le volet pour l’employeur, sans motif médical.</p>`:''}</div>`,
 '<button class="danger" data-a="persOff">Retirer</button><button data-a="fermer">Annuler</button><button class="main" data-a="persSave">Enregistrer</button>');majPers()};
const majPers=()=>{$('e_h').hidden=!$('e_x').checked;if($('e_s').value==='Direction')$('e_t').value='non';$('e_r').hidden=$('e_t').value!=='renfort'};
const persSave=async()=>{const {c,n}=F,abs=$('e_x').checked,du=$('e_d').value,au=$('e_f').value;if(abs&&du&&au&&au<du)return bloc('La fin doit être après le début.','e_f');
 const f={nom:n,sec:$('e_s').value,st:$('e_t').value,abs,du:abs?du:'',au:abs?au:'',off:false},l=planSem,q=$('e_q').value.trim().replace(/\s+/g,' '),qn=q===n?'':q,doc=abs?$('e_p')?.files[0]:null;let t='';if(doc){t=typeF(doc);if(!t)return bloc('Ce format n’est pas accepté : choisissez un PDF, un JPG ou un PNG.','e_p');if(doc.size>10485760)return bloc('Le fichier dépasse 10 Mo.','e_p');
  const moi=F,pied=$('df').innerHTML;$('df').innerHTML='<p role="status">Envoi du document…</p>';let u;try{u=await as.upload(doc,{type:t,prive:true});await db.doc('direction/arret-'+uid()).set({genre:'arret',c,nom:n,du:f.du,au:f.au,nomF:doc.name.slice(0,120),ajoute:auj(),fichier:{id:u.id,type:t}})}catch(e){if(u)as.delete(u.id).catch(()=>{});if(F===moi){$('df').innerHTML=pied;bloc('L’arrêt n’a pas été enregistré. Vérifiez le fichier et la connexion, puis recommencez.','e_p')}return}}
 fermer();await poserPers(c,f);if(f.st==='renfort'&&qn!==(plan?.n?.[c]||''))await ecrire(planP(l),{lundi:l,p:{}},{lundi:l,n:{[c]:qn}});toast(n+(doc?' : arrêt enregistré':' : enregistré'))};
const persOff=async()=>{const {c,n}=F,L=reg.noms||[];fermer();await poserPers(c,{nom:n,off:true});if(L.includes(n))await ecrire('reglages/general',{},{noms:L.filter(x=>x!==n)});
 toast(n+' : retiré de l’équipe',()=>{poserPers(c,{off:false}).catch(()=>{});if(L.includes(n))ecrire('reglages/general',{},{noms:L}).catch(()=>{})})};
const jourForm=i=>{F={m:'jourP',i:+i};ouvrir('📅 '+long(plus(planSem,i-1)).replace(/ \d{4}$/,''),`<label class="coche"><input type="checkbox" id="o_f" ${ferme(i)?'checked':''}> Crèche fermée ce jour-là</label><div class="two"><label>Ouverture<input type="time" id="o_a" value="${heuresC(i)[0]}"></label><label>Fermeture<input type="time" id="o_b" value="${heuresC(i)[1]}"></label></div><p class="mut">D’habitude : ${h(OUV)} à ${h(FER)}. Changez-les seulement pour un jour exceptionnel.</p>`,'<button data-a="fermer">Annuler</button><button class="main" data-a="jourOk">Enregistrer</button>')};
const jourOk=async()=>{const i=F.i,l=planSem,f=$('o_f').checked,a=$('o_a').value||OUV,b=$('o_b').value||FER;if(mins(a,b)<=0)return bloc('La fermeture doit être après l’ouverture.','o_b');fermer();await ecrire(planP(l),{lundi:l,p:{}},{lundi:l,f:{[i]:f||(fermeLe(plus(l,i-1))?'ouvert':false)},t:{[i]:{a,b}}});toast('Jour enregistré')};
const persOk=async()=>{const n=$('p_n').value.trim().replace(/\s+/g,' '),s=$('n_s').value;if(!n)return bloc('Écrivez un prénom.','p_n');if(gens().some(x=>x[0].toLowerCase()===cleA(n).toLowerCase()))return bloc('Ce prénom est déjà dans l’équipe. Ajoutez l’initiale du nom.','p_n');
 const L=reg.noms||[];fermer();await poserPers(cleA(n),{nom:n,sec:s,st:s==='Direction'?'non':'oui',abs:false,du:'',au:'',off:false});if(!L.includes(n))await ecrire('reglages/general',{},{noms:[...L,n]});toast(n+' : ajouté à l’équipe')};
/* A4 : même présentation que le planning papier de la crèche */
const pdfPlan=async v=>{if(!dl||!window.jspdf)return toast('L’impression n’est pas disponible ici.');if(!plan)return;const m=v==='moi'?moiP():null,J=semaine(S.date),G=m?[m]:gens().filter(([c])=>SEM5.some(i=>caseP(c,i))),P=new window.jspdf.jsPDF(),rgb=c=>c.match(/\w\w/g).map(x=>parseInt(x,16)),gris=[230,230,230];if(!G.length)return toast('Le planning de cette semaine est vide');
 P.setFont('helvetica','bold');P.setFontSize(17);P.text(net((m?m[1]+', semaine ':'Planning semaine ')+titreSem()+' '+J[4].slice(0,4)),105,16,{align:'center'});
 const serre=G.length>11,body=groupes(G).flatMap(([l,Q])=>[[{content:net(l.toUpperCase()),colSpan:6,styles:{fillColor:coul(l)==='transparent'?gris:rgb(coul(l)),fontStyle:'bold',halign:'left',fontSize:9.5,cellPadding:1.6}}],...Q.map(([c,n])=>[{content:net(n)+(fiche(c).st==='renfort'?'\n(renfort)':''),styles:{fontStyle:'bold',fontSize:11}},...SEM5.map(i=>{if(ferme(i))return{content:'FERMÉ',styles:{fillColor:gris,fontStyle:'bold'}};const x=caseP(c,i);return{content:net(!x?'':x.s?[x.q,txtP(x),x.s!==fiche(c).sec?x.s:'',txtPause(x)].filter(Boolean).join('\n'):txtP(x)),styles:x?.s?{fillColor:rgb(coul(x.s))}:{}}})])]);
 P.autoTable({startY:22,margin:{left:10,right:10,bottom:10},rowPageBreak:'avoid',head:[['',...J.map((d,i)=>net(long(d).split(' ')[0].toUpperCase()+'\n'+dfr(d).slice(0,5)+(ouvC(i+1)&&!ferme(i+1)?'\n('+ouvC(i+1)+')':'')))]],body,theme:'grid',styles:{fontSize:serre?8.5:9.5,cellPadding:serre?1.8:2.8,textColor:20,lineColor:60,lineWidth:.25,halign:'center',valign:'middle'},headStyles:{fillColor:[243,243,243],textColor:20},columnStyles:{0:{cellWidth:32}}});
 try{await dl.save({filename:'Planning '+(m?m[1]+' ':'')+'semaine du '+J[0]+'.pdf',data:P.output('blob')});toast('PDF prêt à imprimer')}catch{toast('Le PDF n’a pas été enregistré')}};
/* ---------- Réservé à la direction : arrêts de travail et événements (collection « direction ») ---------- */
const DIRP=!!(DEMO||LOC?.enLigne&&LOC.role==='direction');let dirD=[];
const typeF=f=>({pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'})[f.name.split('.').pop().toLowerCase()];
const arretsDe=c=>dirD.filter(x=>x.genre==='arret'&&x.c===c).sort((a,b)=>(b.du||'').localeCompare(a.du||''));
/* Supprimer demande un second toucher : le document ne se récupère pas */
const arretSup=async(v,b)=>{if(!b.dataset.sur){b.dataset.sur=1;b.textContent='Supprimer pour toujours ?';return}const a=dirD.find(x=>x.id===v);if(!a)return;b.disabled=true;try{await as.delete(a.fichier.id);await db.doc('direction/'+v).delete();b.closest('li')?.remove();toast('Arrêt supprimé')}catch{b.disabled=false;bloc('L’arrêt n’a pas été supprimé. Recommencez.')}};
/* ---------- Événements ---------- */
const TYPE={'Réunion':'🤝','Rendez-vous':'📅','Fermeture':'🏖️','Fête':'🎉','Sortie':'🌳','Visite':'🏛️','Formation':'🎓','Autre':'📌'};
const paques=a=>{const g=a%19,c=a/100|0,i=(c-(c/4|0)-((8*c+13)/25|0)+19*g+15)%30,h=i-(i/28|0)*(1-(29/(i+1)|0)*((21-g)/11|0)),j=(a+(a/4|0)+h+2-c+(c/4|0))%7,l=h-j,m=3+((l+40)/44|0);return a+'-0'+m+'-'+String(l+28-31*(m/4|0)).padStart(2,'0')};
const feries=a=>{const p=paques(a);return[[a+'-01-01','Jour de l’an'],[plus(p,1),'Lundi de Pâques'],[a+'-05-01','Fête du Travail'],[a+'-05-08','8 mai 1945'],[plus(p,39),'Ascension'],[plus(p,50),'Lundi de Pentecôte'],[a+'-07-14','Fête nationale'],[a+'-08-15','Assomption'],[a+'-11-01','Toussaint'],[a+'-11-11','Armistice'],[a+'-12-25','Noël']]};
const GRANDS=[['2027-03-13','2027-03-20','Semaine nationale de la petite enfance : « De fil en fil… les liens font grandir »']];
/* Une fermeture est rangée à part (voir plus haut), mais s'affiche et se modifie comme un événement */
const evFerm=f=>({id:'ferm~'+f.id,type:'Fermeture',titre:f.n||'Crèche fermée',date:f.du,fin:f.au}),evDe=v=>dirD.find(e=>e.id===v)||ferms().map(evFerm).find(e=>e.id===v);
const poserFerm=L=>db.doc('menus/fermetures').set({L});
/* Vos événements, plus ce que l'application sait déjà : arrivées, départs, fins d'arrêt, jours fériés */
const evenements=()=>{const a=auj(),lim=plus(a,370),y=+a.slice(0,4),L=[...dirD.filter(x=>x.genre==='ev').map(x=>({...x,mien:1})),...ferms().map(f=>({...evFerm(f),mien:1,sous:'Réouverture le '+long(rouvre(f)).toLowerCase()})),
  ...[y,y+1].flatMap(feries).filter(f=>![0,6].includes(D(f[0]).getDay())).map(f=>({date:f[0],titre:f[1],e:'🏛️',sous:'Jour férié'})),...GRANDS.map(g=>({date:g[0],fin:g[1],titre:g[2],e:'👶',sous:'National'})),
  ...kids.filter(k=>k.debut).map(k=>({date:k.debut,titre:'Premier jour de '+k.prenom,e:'👶',sous:k.section})),...kids.filter(k=>k.fin).map(k=>({date:k.fin,titre:'Dernier jour de '+k.prenom,e:'👋',sous:k.section})),
  ...gens().filter(([c])=>fiche(c).abs&&fiche(c).au).map(([c,n])=>({date:fiche(c).au,titre:'Fin d’absence de '+n,e:'👥',sous:'À confirmer : prolongation ou retour'}))];
 return L.filter(x=>(x.fin||x.date)>=a&&x.date<=lim).sort((x,z)=>x.date.localeCompare(z.date)||(x.h||'').localeCompare(z.h||''))};
const dansJ=d=>{const n=Math.round((D(d)-D(auj()))/864e5);return n<0?'En cours':n===0?'Aujourd’hui':n===1?'Demain':n<14?`Dans ${n} jours`:''};
const ligneEv=x=>{const c=`<span class="dt"><b>${+x.date.slice(8)}</b>${D(x.date).toLocaleDateString('fr-FR',{month:'short'})}</span><span><b>${x.e||TYPE[x.type]||'📌'} ${esc(x.titre)}</b><small>${[dansJ(x.date),D(x.date).toLocaleDateString('fr-FR',{weekday:'long'})+(x.h?' à '+h(x.h):''),x.fin&&x.fin!==x.date&&'jusqu’au '+jcm(x.fin),x.sous,x.note].filter(Boolean).map(esc).join(' · ')}</small></span>`;return x.mien?`<button data-a="evForm" data-v="${esc(x.id)}">${c}<span aria-hidden="true">✏️</span></button>`:`<div>${c}</div>`};
const vueEv=()=>{const L=evenements(),M=[...new Set(L.map(x=>x.date.slice(0,7)))],A=(actus?.sources?.agenda||[]).filter(okLien);
 return`<div class="row"><button class="main" data-a="evForm" data-v="">➕ Ajouter un événement</button></div>${M.map(m=>`<h2>${D(m+'-15').toLocaleDateString('fr-FR',{month:'long',year:'numeric'}).replace(/^./,c=>c.toUpperCase())}</h2><div class="evs">${L.filter(x=>x.date.startsWith(m)).map(ligneEv).join('')}</div>`).join('')}${A.length?`<h2>Rencontres de la petite enfance</h2><div class="faire">${A.map(ligneActu).join('')}</div>`:''}`};
const evForm=v=>{const x=evDe(v)||{};F={m:'ev',id:v};ouvrir(v?'📅 Modifier l’événement':'📅 Nouvel événement',`<label>Quoi ?<input id="v_t" maxlength="80" autocomplete="off" placeholder="Exemple : réunion d’équipe" value="${esc(x.titre)}"></label><label>Type<select id="v_y">${optsP(Object.keys(TYPE),x.type)}</select></label><div class="two"><label>Date<input type="date" id="v_d" value="${esc(x.date||'')}"></label><label>Heure<input type="time" id="v_h" value="${esc(x.h||'')}"></label></div><label>Dernier jour, si ça dure plusieurs jours<input type="date" id="v_f" value="${esc(x.fin||'')}"></label><label>Note<input id="v_n" maxlength="200" autocomplete="off" value="${esc(x.note)}"></label><p class="mut">« Fermeture » ferme la crèche dans le planning, les sections et la cuisine, du premier au dernier jour compris.</p>`,(v?'<button class="danger" data-a="evSup">Supprimer</button>':'')+'<button data-a="fermer">Annuler</button><button class="main" data-a="evOk">Enregistrer</button>')};
const evOk=async()=>{const g=n=>$('v_'+n).value.trim(),id=F.id||'ev-'+uid(),x={genre:'ev',titre:g('t'),type:g('y'),date:g('d'),h:g('h'),fin:g('f'),note:g('n')};if(!x.titre)return bloc('Écrivez de quoi il s’agit.','v_t');if(!x.date)return bloc('Choisissez la date.','v_d');if(x.fin&&x.fin<x.date)return bloc('Le dernier jour est avant le premier.','v_f');
 const av=ferms().filter(f=>'ferm~'+f.id!==id),etait=id.startsWith('ferm~');
 try{if(x.type==='Fermeture')await poserFerm([...av,{id:etait?id.slice(5):uid(),du:x.date,au:x.fin||x.date,n:x.titre}]);else await db.doc('direction/'+(etait?'ev-'+uid():id)).set(x);
  if(etait&&x.type!=='Fermeture')await poserFerm(av);if(!etait&&F.id&&x.type==='Fermeture')await db.doc('direction/'+id).delete()}catch{return bloc('L’événement n’a pas été enregistré. Vérifiez la connexion et recommencez.')}fermer();toast('Événement enregistré')};
const evSup=async()=>{const id=F.id;if(id.startsWith('ferm~')){const L=ferms();fermer();await poserFerm(L.filter(f=>'ferm~'+f.id!==id));return toast('Fermeture supprimée',()=>poserFerm(L).catch(()=>{}))}
 const {id:_,...x}=dirD.find(e=>e.id===id);fermer();await db.doc('direction/'+id).delete();toast('Événement supprimé',()=>db.doc('direction/'+id).set(x).catch(()=>{}))};
/* ---------- Actualités : titres et liens préparés chaque matin par cloud/actus.py ---------- */
let actus=null;const chargerActus=()=>fetch('actus.json').then(r=>r.ok?r.json():null).then(x=>{if(x?.sources){actus=x;rendre()}}).catch(()=>{});
const okLien=x=>x&&typeof x.t==='string'&&/^https:\/\/(www\.lesprosdelapetiteenfance\.fr|solidarites\.gouv\.fr)\//.test(x.u);
const ligneActu=x=>`<a class="btn" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer"><span><b>${x.caf?'<span class="tag">CAF</span> ':''}${esc(x.t)}</b><small>${esc(x.s)}</small></span><span aria-hidden="true">›</span></a>`;
/* CAF d'abord, puis une source après l'autre, dans l'ordre du site */
const listeActus=()=>{const s=actus?.sources||{},L=[...(s.pros||[]),...(s.ministere||[])].filter(okLien);return[...L.filter(x=>x.caf),...L.filter(x=>!x.caf)]};
const vueNews=()=>{const L=listeActus();return`<h2>À la une</h2>${L.length?`<div class="faire">${L.map(ligneActu).join('')}</div><p class="mut">Mis à jour le ${dfr(actus.maj)}. Chaque titre ouvre l’article sur son site.</p>`:'<p class="mut">Les actualités ne sont pas disponibles pour le moment.</p>'}
 <h2>Sites utiles</h2><div class="faire">${[['https://caf.fr/professionnels/actualites','🏛️ CAF, actualités pour les professionnels'],['https://solidarites.gouv.fr/petite-enfance','🏛️ Ministère, petite enfance'],['https://semainepetiteenfance.fr/','👶 Semaine nationale de la petite enfance']].map(x=>`<a class="btn" href="${x[0]}" target="_blank" rel="noopener noreferrer"><span><b>${x[1]}</b></span><span aria-hidden="true">›</span></a>`).join('')}</div>`};
/* ---------- Messages des parents : mails de la crèche à valider par la direction ----------
   Un petit programme copie les nouveaux mails dans « messages ». Ici on lit le mail et on propose ; rien n'est noté sans validation. */
const MSGS=!!DEMO?.mails;let msgs=[];
const sansA=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").toLowerCase();
const MOISF=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'],JSEM=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
/* Toutes les dates citées dans un texte sans accents, d'après le jour où le mail est arrivé */
const datesDe=(t,recu)=>{const R=[],m2=MOISF.join('|'),an=(j,m)=>{const y=+recu.slice(0,4),f=y=>y+'-'+String(m).padStart(2,'0')+'-'+String(j).padStart(2,'0');if(m<1||m>12||j<1||j>31)return null;let d=f(y);if(d<plus(recu,-120))d=f(y+1);else if(d>plus(recu,240))d=f(y-1);return iso(D(d))===d?d:null},prend=(re,f)=>{t=t.replace(re,(...a)=>{const L=[].concat(f(...a)).filter(Boolean);R.push(...L);return L.length?' '.repeat(a[0].length):a[0]})};
 t=t.replace(new RegExp(`\\b(?:${JSEM.join('|')}) (?=\\d)`,'g'),'');
 prend(new RegExp(`\\b(\\d{1,2})(?:er)? (?:au|et|jusqu'au) (?:(?:${JSEM.join('|')}) )?(\\d{1,2})(?:er)? (${m2})\\b`,'g'),(_,a,b,m)=>{const n=MOISF.indexOf(m)+1;return+a<=+b?[an(+a,n),an(+b,n)]:[an(+a,n>1?n-1:12),an(+b,n)]});
 prend(new RegExp(`\\b(\\d{1,2})(?:er)? (${m2})\\b`,'g'),(_,a,m)=>an(+a,MOISF.indexOf(m)+1));
 prend(/\b(\d{1,2})[\/.](\d{1,2})(?:[\/.]\d{2,4})?\b/g,(_,a,b)=>an(+a,+b));
 prend(/\bapres[- ]demain\b/g,()=>plus(recu,2));prend(/\bdemain\b/g,()=>plus(recu,1));prend(/\b(aujourd'hui|ce matin)\b/g,()=>recu);
 prend(new RegExp(`\\b(${JSEM.slice(1,6).join('|')})\\b(?! dernier)`,'g'),(_,j)=>plus(recu,(JSEM.indexOf(j)-D(recu).getDay()+7)%7));
 return R.sort()};
const lireMail=m=>{const brut=sansA(m.objet+'. '+m.texte),recu=m.recu.slice(0,10),de=sansA(m.de),pj=(m.pj||[]).map(p=>sansA(p.nom)).join(' ');
 const parMail=kids.filter(k=>sansA(k.mails).split(/[\s,;]+/).includes(de)),cite=(parMail.length?parMail:kids).filter(k=>new RegExp('\\b'+sansA(k.prenom).replace(/[^a-z0-9]+/g,'.')+'\\b').test(brut)),L=cite.length?cite:parMail,k=L.length===1?L[0]:null;
 const doc=(m.pj||[]).length?/ordonnance/.test(brut+' '+pj)?'ord':/certificat|justificatif|attestation|arret/.test(brut+' '+pj)?'just':'':'';
 const nie=/ne (sera|viendra|vient|pourra) pas|n'ira pas|absen(t|ce)|pas (la|present)\b|reste a la maison/.test(brut),motif=/\bconges?\b|vacances/.test(brut)?'Congés':/malade|fievre|gastro|varicelle|bronchi|otite|vomi|contagieu|hopital/.test(brut)&&(nie||doc==='just')?'Maladie':nie?'Absence':'';
 /* « Elle revient lundi » donne le dernier jour d'absence, pas un jour d'absence */
 let retour='',t=brut.replace(/(?:revien\w*|retour|reprend\w*|de nouveau la)[^.!?\n]*/g,x=>{retour=datesDe(x,recu)[0]||retour;return' '});
 const ds=motif?datesDe(t,recu):[],seule=ds.length===1&&/jusqu'(a|au)\b/.test(t);let du=seule&&ds[0]>recu?recu:ds[0]||(motif&&retour?recu:'');if(retour&&du&&retour<=du)retour=plus(retour,7);let au=retour&&motif?plus(retour,-1):ds.at(-1)||'';while(retour&&au>du&&[0,6].includes(D(au).getDay()))au=plus(au,-1);if(au&&au<du)au=du;
 const n=+(brut.match(/pendant (\d{1,2}) jours?/)||[])[1]||0;
 return{k,sur:!!(k&&parMail.length),connu:!!parMail.length,motif,doc,du,au,fin:doc==='ord'&&n?plus(recu,n-1):''}};
/* Un mail d'une adresse inconnue qui ne parle ni d'absence ni de document (publicité, fournisseur) n'est pas montré */
const utile=m=>{const x=lireMail(m);return x.connu||!!(x.motif||x.doc)};
const aTrier=()=>MSGS?msgs.filter(m=>m.etat==='nouveau'&&utile(m)):[];
const quand=m=>(m.recu.slice(0,10)===auj()?'aujourd’hui':dfr(m.recu.slice(0,10)))+' à '+h(m.recu.slice(11,16)),jcm=(d,m=1)=>D(d).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',...(m?{month:'short'}:{})}),periode=(a,b)=>!a?'dates à préciser':a===b||!b?jcm(a):'du '+jcm(a,a.slice(0,7)!==b.slice(0,7))+' au '+jcm(b);
const DOCS={ord:'💊 Ordonnance',just:'📄 Justificatif'},MOTIF={'Congés':'🏖️ Congé',Maladie:'🤒 Malade',Absence:'📅 Absence',Absent:'📅 Absence'};
/* Absences notées, mois par mois ; lues à la demande et relues après chaque changement */
let absC={};const absL=ms=>{for(const m of ms)if(!absC[m]&&db){const c=absC,p=c[m]=[];Promise.all(['Congés','Maladie','Absence','Absent'].map(a=>db.collection(m+'/jours').where('abs','==',a).get())).then(R=>{p.push(...R.flatMap(s=>s.docs.map(d=>d.data())));if(c===absC)rendre()}).catch(()=>{})}return ms.flatMap(m=>absC[m]||[])};
const absPrevues=d=>new Set(dirOK&&S.sec==='Direction'?absL([mois(d)]).filter(j=>j.date===d).map(j=>j.enfant):[]);
const suivi=()=>{const s1=D(S.date.slice(0,7)+'-15');s1.setMonth(s1.getMonth()+1);const L=absL(S.date.slice(0,7)===auj().slice(0,7)?[mois(S.date),mois(iso(s1))]:[mois(S.date)]).filter(j=>kid(j.enfant)).sort((a,b)=>a.enfant.localeCompare(b.enfant)||a.date.localeCompare(b.date)),R=[];
 for(const j of L){const z=R.at(-1),k=kid(j.enfant),vide=(a,b)=>{for(let d=plus(a,1);d<b;d=plus(d,1))if(k.semaine?.[D(d).getDay()]&&!fermeLe(d))return false;return true};if(z&&z.k===k&&z.abs===j.abs&&vide(z.au,j.date)){z.au=j.date;z.n++}else R.push({k,abs:j.abs,du:j.date,au:j.date,n:1})}
 return R.map(r=>({...r,j:msgs.find(m=>m.etat==='fait'&&m.enfant===r.k.id&&m.just&&m.du<=r.au&&m.au>=r.du)})).sort((a,b)=>b.du.localeCompare(a.du))};
const pretMsg=x=>!!(x.k&&x.sur&&x.doc!=='ord'&&(x.motif?x.du&&x.au:x.doc));
const carteMsg=m=>{const x=lireMail(m),p=pretMsg(x),q=[!x.k&&'l’enfant',x.k&&!x.sur&&'si c’est bien un parent',x.motif&&!x.du&&'les dates',x.doc==='ord'&&'le médicament et la dose',!x.motif&&!x.doc&&'de quoi il s’agit'].filter(Boolean);
 return`<li><span>${x.k?nom(x.k):'<b>Enfant à choisir</b>'}<b class="gros">${[x.motif&&MOTIF[x.motif]+' '+periode(x.du,x.au),x.doc&&DOCS[x.doc]+(x.doc==='just'?' joint':'')].filter(Boolean).join('<br>')||'💬 '+esc(m.objet)}</b><span class="cit">« ${esc(m.texte.replace(/^bonjour\s*[,!.]?\s*/i,'').slice(0,110))}${m.texte.length>120?'…':''} »</span><span class="mut">${esc(m.qui)}, ${quand(m)}</span>${p?'':`<span class="averif">À préciser : ${q.join(', ')}</span>`}</span>
 <span class="row">${p?`<button class="main" data-a="msgVite" data-v="${esc(m.id)}">✓ Valider</button><button data-a="msgVoir" data-v="${esc(m.id)}">Modifier</button>`:`<button class="main" data-a="msgVoir" data-v="${esc(m.id)}">${x.motif||x.doc?'Compléter':'Ouvrir'}</button><button data-a="msgNon" data-v="${esc(m.id)}">Rien à noter</button>`}</span></li>`};
const vueMsg=()=>{const N=aTrier().sort((a,b)=>b.recu.localeCompare(a.recu)),P=N.filter(m=>pretMsg(lireMail(m))),C=N.filter(m=>!P.includes(m)),I=msgs.filter(m=>m.etat==='nouveau'&&!utile(m)).length,g=(t,L)=>L.length?`<h2>${t} (${L.length})</h2><ul class="al msg">${L.map(carteMsg).join('')}</ul>`:'';
 return`${g('✓ Prêts à valider',P)}${g('✏️ À compléter',C)}${N.length?'':'<h2>📩 Messages des parents</h2><p>✓ Tout est traité.</p>'}${I?`<p class="mut">${pl(I,'autre mail')} sans rapport avec un enfant : à voir dans Gmail.</p>`:''}`};
/* ---------- Absences : ce mois et le suivant ---------- */
const aDemander=r=>r.abs==='Maladie'&&!r.j&&r.du<=auj();
const vueAbs=()=>{const a=auj(),A=suivi(),D1=A.filter(aDemander),R=A.filter(r=>!D1.includes(r)),li=r=>`<li style="flex-wrap:wrap"><span>${nom(r.k)} ${secP(r.k.section)}<br><b>${MOTIF[r.abs]}</b> ${periode(r.du,r.au)} <span class="mut">(${pl(r.n,'jour')})</span></span>${r.j?`<span class="row"><span>✓ Justificatif</span>${r.j.pj?.[0]?`<button data-a="msgPj" data-v="${esc(r.j.id)}~0">Ouvrir</button>`:''}</span>`:aDemander(r)&&MSGS?`<button data-a="msgJust" data-v="${esc(r.k.id)}~${r.du}~${r.au}">Je l’ai reçu</button>`:''}</li>`,g=(t,L)=>L.length?`<h2>${t} (${L.length})</h2><ul class="lst">${L.map(li).join('')}</ul>`:'',m=S.date.slice(0,7)===a.slice(0,7);
 return`<div class="row"><button class="main" data-a="absence" data-v="">➕ Noter une absence</button></div>${g('📄 Justificatifs à demander',D1)}${m?g('Aujourd’hui',R.filter(r=>r.du<=a&&r.au>=a))+g('À venir',R.filter(r=>r.du>a).reverse())+g('Terminées',R.filter(r=>r.au<a)):g('Absences',R)}${A.length?'':'<p class="mut">Aucune absence notée.</p>'}
 <div class="navs"><button data-a="msgMois" data-v="-1" aria-label="Mois d’avant">‹</button><b>${D(S.date).toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}${m?' et mois suivant':''}</b><button data-a="msgMois" data-v="1" aria-label="Mois d’après">›</button></div>`};
const msgForm=id=>{const m=msgs.find(m=>m.id===id);if(!m)return;const x=lireMail(m);F={m:'msg',id};
 ouvrir('📩 '+m.objet,`<div class="mail"><p class="mut">${esc(m.qui)}, ${esc(m.de)}, ${quand(m)}</p><p style="white-space:pre-line;overflow-wrap:anywhere">${esc(m.texte)}</p>${(m.pj||[]).map((p,i)=>`<button data-a="msgPj" data-v="${esc(id)}~${i}">📎 ${esc(p.nom)}</button>`).join('')}</div>
 <label>Enfant<select id="g_k"><option value="">À choisir</option>${kids.filter(k=>!k.fin||k.fin>=auj()).map(k=>`<option value="${esc(k.id)}" ${x.k===k?'selected':''}>${esc(k.prenom+' '+k.nom)}</option>`).join('')}</select></label>${x.k&&!x.sur?`<p class="averif">L’adresse mail n’est pas dans la fiche : vérifiez que c’est bien un parent.</p>`:''}
 <label>Absence à noter<select id="g_t">${[['','Aucune'],['Congés','Congé'],['Maladie','Malade'],['Absence','Autre absence']].map(o=>`<option value="${o[0]}" ${x.motif===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select></label><div class="two" id="g_h"><label>Du<input type="date" id="g_d" value="${x.du}"></label><label>Au (inclus)<input type="date" id="g_f" value="${x.au}"></label></div>
 ${m.pj?.length?`<label>Pièce jointe<select id="g_p">${[['','Ne pas la ranger'],['ord','Ordonnance : la mettre dans la fiche'],['just','Justificatif d’absence']].map(o=>`<option value="${o[0]}" ${x.doc===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select></label><div id="g_o"><label>Médicament<input id="g_n" maxlength="80" autocomplete="off" placeholder="À recopier de l’ordonnance"></label><label>Dose et moments<input id="g_q" maxlength="120" autocomplete="off"></label><label>Dernier jour du traitement<input type="date" id="g_e" value="${x.fin}"></label><label class="coche"><input type="checkbox" id="g_a"> Les parents autorisent la crèche à donner ce médicament</label></div>`:''}`,
 '<button data-a="msgNon">Rien à noter</button><button data-a="fermer">Plus tard</button><button class="main" data-a="msgOk">Valider</button>');majMsg()};
const majMsg=()=>{$('g_h').hidden=!$('g_t').value;if($('g_o'))$('g_o').hidden=$('g_p').value!=='ord'};
/* Les jours où l'enfant devait venir, ou le texte de l'erreur */
const joursAbs=(id,du,au)=>{const J=[];if(!du||!au||au<du)return'Vérifiez les dates.';for(let d=du;d<=au;d=plus(d,1)){if(kid(id).semaine?.[D(d).getDay()]&&!fermeLe(d))J.push(d);if(J.length>60)return'60 jours au maximum à la fois.'}return J.length?J:'L’enfant n’est pas prévu sur cette période.'};
const msgOk=async()=>{const m=msgs.find(m=>m.id===F.id),g=n=>$('g_'+n)?.value.trim()||'',id=g('k'),t=g('t'),du=g('d'),au=g('f'),p=g('p');
 if(!id)return bloc('Choisissez l’enfant.','g_k');if(!t&&!p)return bloc('Choisissez une absence ou un document. Sinon, touchez « Rien à noter ».','g_t');
 const J=t?joursAbs(id,du,au):[];if(typeof J==='string')return bloc(J,'g_d');
 if(p==='ord'){if(!g('n'))return bloc('Recopiez le nom du médicament.','g_n');if(!g('q'))return bloc('Recopiez la dose.','g_q');if(!g('e'))return bloc('Mettez le dernier jour du traitement.','g_e');if(!$('g_a').checked)return bloc('Il faut l’autorisation des parents pour ranger l’ordonnance comme utilisable.','g_a')}
 const o=p==='ord'?{type:'ord',enfant:id,nom:g('n'),dose:g('q'),lien:'',tel:'',fin:g('e'),aut:true,ajoute:auj(),fichier:m.pj[0].fichier}:null;fermer();await noterMsg(m,{id,t,du,au,J,o,just:p==='just'})};
const msgVite=async v=>{const m=msgs.find(m=>m.id===v),x=lireMail(m),J=x.motif?joursAbs(x.k.id,x.du,x.au):[];if(typeof J==='string'){msgForm(v);return bloc(J,'g_d')}await noterMsg(m,{id:x.k.id,t:x.motif,du:x.du,au:x.au,J,o:null,just:x.doc==='just'})};
const noterMsg=async(m,{id,t,du,au,J,o,just})=>{const pid=uid(),avant=[];
 try{for(const d of J){const s=await db.doc(jp(d,id)).get();avant.push([d,s.exists?s.data().abs||null:null]);await patchJ(id,{abs:t},d)}if(o)await db.doc('pieces/'+pid).set(o);await db.doc('messages/'+m.id).update({etat:'fait',enfant:id,motif:t||null,du:t?du:null,au:t?au:null,just})}
 catch{absC={};return info('Le message n’a pas été traité en entier. Rouvrez-le et recommencez.')}
 absC={};rendre(true);toast(kid(id).prenom+' : '+[J.length&&pl(J.length,'jour')+' d’absence noté'+(J.length>1?'s':''),o&&'ordonnance rangée',just&&'justificatif rangé'].filter(Boolean).join(', '),
  async()=>{try{for(const [d,a] of avant)await patchJ(id,{abs:a},d);if(o)await db.doc('pieces/'+pid).delete();await db.doc('messages/'+m.id).update({etat:'nouveau',just:false})}catch{info('L’annulation n’a pas été faite en entier.')}absC={};rendre(true)})};
const msgNon=async v=>{const id=v||F.id;if(F)fermer();await db.doc('messages/'+id).update({etat:'rien'});toast('Message classé, rien de noté',()=>db.doc('messages/'+id).update({etat:'nouveau'}).catch(()=>{}))};
const msgJust=async v=>{const [enfant,du,au]=v.split('~');await db.doc('messages/'+uid()).set({etat:'fait',main:true,enfant,du,au,just:true,recu:auj()+'T'+now()});toast('Justificatif noté comme reçu')};
const msgPj=v=>{const [id,i]=v.split('~'),p=msgs.find(m=>m.id===id)?.pj?.[i];return p&&voirDoc(p.nom,p.fichier)};
const vueDir=()=>{const m=[['🏠','Aujourd’hui',[['jour','Aujourd’hui'],...(DIRP?[['ev','Événements'],['news','Actualités']]:[])]],...(MSGS?[['📩','Messages',[['msg','Messages']],aTrier().length]]:[]),['👶','Enfants',[['enfants','Fiches'],['abs','Absences'],['histo','Historique']]],['👥','Équipe',[...(PLAN?[['plan','Planning']]:[]),['enc','Encadrement'],...(LOC?.enLigne&&LOC.comptes?[['cpt','Comptes']]:[])]],['⚙️','Réglages',[['reg','Règles et alertes'],['rgpd','Données']]]],ici=m.find(g=>g[2].some(x=>x[0]===S.dir))||m[0];let c='';
 if(S.dir==='jour'){const A=SEC.flatMap(s=>liste(s[0])).flatMap(k=>alertes(jours[k.id],k).map(a=>({...a,k,vu:jours[k.id]?.vu?.[a.c]}))).sort((a,b)=>(b.g?1:0)-(a.g?1:0)||(a.c==='arrivee')-(b.c==='arrivee')||(b.h||'').localeCompare(a.h||'')),N=A.filter(a=>!a.vu),V=A.filter(a=>a.vu);
  /* Une alerte par ligne : on touche la ligne pour la fiche, la coche pour « Vu » */
  const la=a=>`<li class="${a.g&&!a.vu?'g':''}"><button data-a="voir" data-v="${esc(a.k.id)}" aria-label="Voir la fiche : ${esc(a.k.prenom+' '+a.k.nom)}, ${esc(a.s)}"><b>${a.e} ${esc(a.k.prenom)} ${esc(a.k.nom[0]||'')}.</b><span>${esc(a.s)}${a.h&&!a.s.includes(h(a.h))?', '+h(a.h):''}</span></button>${a.vu?`<span class="mut">Vu à ${h(a.vu)}</span>`:`<button class="main" data-a="vu" data-v="${esc(a.k.id)}" data-i="${esc(a.c)}" aria-label="Vu : ${esc(a.s)}, ${esc(a.k.prenom+' '+a.k.nom)}">✓ Vu</button>`}</li>`,MAX=5,NV=S.al?N:N.slice(0,MAX);
  const ev=DIRP?evenements().slice(0,3):[],nw=DIRP?listeActus().slice(0,3):[],inf=SEC.filter(s=>feuilles[s[0]]?.infos);
  c=`<div class="accueil"><div>${aFaire()}
  <h2>🔔 Alertes (${N.length})</h2>${N.length?`<ul class="alr">${NV.map(la).join('')}</ul>${N.length>MAX?`<button data-a="alPlus">${S.al?'Voir moins':`Voir les ${N.length} alertes`}</button>`:''}`:'<p>✓ Aucune nouvelle alerte.</p>'}${V.length?`<details><summary>Déjà vues (${V.length})</summary><ul class="alr">${V.map(la).join('')}</ul></details>`:''}</div>
  <div>${tauxJour()}
  <h2>Les sections</h2><div class="secs">${SEC.map(s=>{const L=liste(s[0]),n=e=>L.filter(k=>etat(k)===e).length,f=feuilles[s[0]];return`<button data-a="sec" data-v="${s[0]}" style="--c:${s[2]}"><span><b>${s[1]} ${s[0]}</b><small>${[n('att')&&n('att')+' attendu'+(n('att')>1?'s':''),n('parti')&&n('parti')+' parti'+(n('parti')>1?'s':''),n('abs')&&n('abs')+' absent'+(n('abs')>1?'s':'')].filter(Boolean).join(', ')||(L.length?'Tout le monde est là':fermeLe(S.date)?'Crèche fermée':'Aucun enfant prévu')}</small></span><span class="nbp"><b>${n('pres')}</b> présent${n('pres')>1?'s':''}</span></button>`}).join('')}</div>
  ${inf.length?`<h2>Infos des équipes</h2>${inf.map(s=>`<p><b>${s[0]} :</b> ${esc(feuilles[s[0]].infos)}</p>`).join('')}`:''}</div>
  ${DIRP?`<div><div class="tete"><h2>📅 À venir</h2><button data-a="dir" data-v="ev">Tout voir</button></div>${ev.length?`<div class="evs">${ev.map(ligneEv).join('')}</div>`:'<p class="mut">Rien de prévu.</p>'}</div>
  <div><div class="tete"><h2>📰 Actualités</h2><button data-a="dir" data-v="news">Tout voir</button></div>${nw.length?`<div class="faire">${nw.map(ligneActu).join('')}</div>`:'<p class="mut">Pas encore d’actualités.</p>'}</div>`:''}</div>
  <details><summary>Imprimer les feuilles</summary><div class="row"><button data-a="pdf" data-v="toutes">🖨️ Les 3 feuilles remplies</button><button data-a="pdf" data-v="vierges">🖨️ Les 3 feuilles vierges</button></div></details>`}
 if(S.dir==='enc')c=vueDirEnc();
 if(S.dir==='plan')c=vuePlan();if(S.dir==='msg')c=vueMsg();if(S.dir==='abs')c=vueAbs();if(S.dir==='ev')c=vueEv();if(S.dir==='news')c=vueNews();
 if(S.dir==='enfants')c=`<div class="row"><button class="main" data-a="fiche" data-v="">➕ Ajouter un enfant</button><button data-a="absence" data-v="">📅 Prévoir une absence</button></div>${SEC.map(s=>`<h2 class="sc" ${secC(s[0])}>${s[1]} ${s[0]}</h2>${(n=>n?`<div class="row" style="margin-top:8px"><span>${n} enfant${n>1?'s':''} : marche à préciser.</span><button data-a="marcheTous" data-v="${s[0]}~1" aria-label="${s[0]} : ils marchent tous">Ils marchent tous</button><button data-a="marcheTous" data-v="${s[0]}~0" aria-label="${s[0]} : aucun ne marche">Aucun ne marche</button></div>`:'')(flouM(kids.filter(k=>k.section===s[0]&&!(k.fin&&k.fin<auj()))))}<ul class="lst">${kids.filter(k=>k.section===s[0]).map(k=>`<li><span>${nom(k)}${k.fin?`<br><span class="mut">${k.fin<auj()?'Parti depuis le ':'Jusqu’au '}${D(k.fin).toLocaleDateString('fr-FR')}</span>`:''}${badges(k).length?'<br>':''}${badges(k).map(b=>`<span class="tag">${esc(b)}</span>`).join('')}</span><span class="row" style="justify-content:flex-end">${k.sexe?'':`<button data-a="sexe" data-v="${esc(k.id)}" data-i="F" aria-label="Fille : ${esc(k.prenom+' '+k.nom)}">Fille</button><button data-a="sexe" data-v="${esc(k.id)}" data-i="G" aria-label="Garçon : ${esc(k.prenom+' '+k.nom)}">Garçon</button>`}${r58()&&k.marche!==true&&!(k.fin&&k.fin<auj())?`${k.marche==null?`<button data-a="marche" data-v="${esc(k.id)}" data-i="0" aria-label="Ne marche pas encore : ${esc(k.prenom+' '+k.nom)}">Ne marche pas</button>`:''}<button data-a="marche" data-v="${esc(k.id)}" data-i="1" aria-label="Marche : ${esc(k.prenom+' '+k.nom)}">${k.marche==null?'Marche':'Marche maintenant'}</button>`:''}<button data-a="docs" data-v="${esc(k.id)}" aria-label="Documents de ${esc(k.prenom+' '+k.nom)}">📜 Documents</button><button data-a="fiche" data-v="${esc(k.id)}" aria-label="Modifier ${esc(k.prenom+' '+k.nom)}">Modifier</button></span></li>`).join('')}</ul>`).join('')}`;
 if(S.dir==='histo')c=`<label>Enfant<select id="hk"><option value="">Choisir un enfant</option>${kids.map(k=>`<option value="${esc(k.id)}" ${S.hist===k.id?'selected':''}>${esc(k.prenom+' '+k.nom)}</option>`).join('')}</select></label>${S.hist?histo?histo.length?histo.map(j=>`<section><h2>${long(j.date)}</h2><p class="mut">${j.abs?esc(j.abs):[j.ar&&'Arrivé à '+h(j.ar),j.dep&&'parti à '+h(j.dep)].filter(Boolean).join(', ')}</p><ul class="tl">${evs(j).filter(v=>T[v.t]).map(v=>ligne(v)).join('')}</ul></section>`).join('<br>'):'<p class="mut">Aucune transmission pour cet enfant ce mois-ci ni les deux mois d’avant.</p>':'<p>Recherche…</p>':'<p class="mut">Les transmissions du mois affiché et des deux mois précédents apparaîtront ici.</p>'}`;
 if(S.dir==='reg')c=`<h2>Règles de la crèche</h2><div class="two"><div><label>Taux d’encadrement écrit dans votre règlement de fonctionnement<select id="rt">${[['','À choisir'],['58','1 pour 5 qui ne marchent pas, 1 pour 8 qui marchent'],['6','1 pour 6 enfants']].map(x=>`<option value="${x[0]}" ${(reg.ratio||'')===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select></label><br><label>Nombre de places autorisées<input id="rp" type="number" min="1" max="200" value="${esc(reg.places||'')}"></label></div><label>Vos règles à vous, une par ligne<textarea id="rg" rows="5" placeholder="Exemple : ouverture de 7h30 à 18h30">${esc(reg.regles)}</textarea></label></div><h2>Équipe et alertes</h2><div class="two"><label>Prénoms de l’équipe, un par ligne<textarea id="rn" rows="6">${esc((reg.noms||[]).join('\n'))}</textarea></label><div><label>Alerte fièvre à partir de (°C)<input id="rf" type="number" step="0.1" value="${esc(reg.fievre||38)}"></label><br><label>Alerte à partir de ce nombre de selles liquides<input id="rs" type="number" min="1" value="${esc(reg.selles||2)}"></label><br><label>Responsable des données (gestionnaire)<input id="rr" value="${esc(reg.resp)}"></label><br><label>Contact pour exercer ses droits<input id="rd" value="${esc(reg.dpo)}"></label><br><label>Effacer les dossiers après le départ (années, 3 au maximum)<input id="ra" type="number" min="0" max="3" value="${esc(reg.ans??3)}"></label></div></div><div class="row"><button class="main" data-a="saveReg">Enregistrer</button>${LOC?.enLigne?'<button data-a="dir" data-v="cpt">🔑 Comptes</button>':LOC?`<a class="btn" href="/comptes">🔑 Comptes, tablettes et sauvegardes</a>`:'<button data-a="changeCode">🔑 Changer le code de la direction</button>'}</div>`;
 if(S.dir==='rgpd'){const lim=k=>{const d=D(k.fin);d.setFullYear(d.getFullYear()+(reg.ans??3));return iso(d)},E=kids.filter(k=>k.fin&&lim(k)<auj());
  c=`<h2>Exporter les données</h2><p>Tout ce qui est noté depuis le début, à garder ou à reprendre dans un autre logiciel.</p><div class="row"><button data-a="exporter" data-v="notes">📤 Transmissions (CSV, pour Excel)</button><button data-a="exporter" data-v="enfants">📤 Enfants (CSV)</button><button data-a="exporter" data-v="menus">📤 Menus (CSV)</button><button data-a="exporter" data-v="json">📤 Tout en un fichier (JSON)</button></div><p class="warn">Ces fichiers ne sont pas protégés : toute personne qui les ouvre lit les noms et la santé des enfants. Gardez-les sous clé, ne les envoyez pas par mail et effacez-les dès qu’ils ne servent plus. Les documents joints (ordonnances, autorisations) n’y sont pas.</p>${LOC?.enLigne?`<h2>Reprendre des données</h2><p>Choisissez un fichier « Tout en un fichier (JSON) » fait par une autre version de l’application. Rien de ce qui est déjà ici n’est remplacé.</p><div class="row"><button data-a="reprendreF">📥 Choisir le fichier</button><input type="file" id="imp" accept=".json,application/json" hidden></div>`:''}<h2>Dossiers à effacer</h2>${E.length?`<ul class="lst">${E.map(k=>`<li><span>${nom(k)}</span><button class="danger" data-a="effacer" data-v="${esc(k.id)}">Effacer le dossier de ${esc(k.prenom)}</button></li>`).join('')}</ul>`:`<p>Aucun dossier n’a dépassé ${esc(reg.ans??3)} an(s) après le départ de l’enfant.</p>`}<h2>Demande d’un parent</h2><label>Enfant<select id="gk">${kids.map(k=>`<option value="${esc(k.id)}">${esc(k.prenom+' '+k.nom)}</option>`).join('')}</select></label><div class="row"><button data-a="copie">📤 Copie du dossier (PDF)</button><button class="danger" data-a="effacer" data-v="">Effacer tout le dossier</button></div><p class="mut">La copie contient la fiche, les transmissions et la liste des pièces jointes. Les notes réservées à l’équipe y sont aussi : relisez-les avant de la remettre.</p>`}
 return `<nav class="mdir" aria-label="Direction">${m.map(g=>`<button data-a="dir" data-v="${g[2][0][0]}" ${g===ici?'aria-current="true"':''}><span>${g[0]}</span>${g[1]}${g[3]?`<b class="pastille" role="img" aria-label="${g[3]} à traiter">${g[3]}</b>`:''}</button>`).join('')}</nav>${ici[2].length>1?`<div class="row sous">${ici[2].map(x=>`<button data-a="dir" data-v="${x[0]}" aria-pressed="${S.dir===x[0]}">${x[1]}</button>`).join('')}</div>`:''}${c}<div class="row"><button data-a="verrou">🔒 Verrouiller Direction</button></div>`};
const vueCuisine=()=>{const J=semaine(S.date),L=SEC.map(s=>[s,liste(s[0]).filter(k=>etat(k)!=='abs')]),tous=L.flatMap(x=>x[1]),R=tous.filter(k=>k.allergies||k.regime||k.pai);
 const ret=(titre,secs,Ks)=>Ks.map(k=>{const V=secs.flatMap(s=>liste(s)).map(x=>jours[x.id]?.ev?.[k==='go'?'gou':'dej']?.[k]).filter(v=>v!=null);if(!V.length)return'';const n=q=>V.filter(v=>v===q).length,m=menus[S.date]?.[mk(secs[0],k)];
  return`<div class="ret"><b>${NP[k]}${m?' : '+platI(m):''}</b> <span class="mut">${titre}</span><div class="bar" aria-hidden="true">${[[3,'#5f9a7c'],[2,'#d9b65f'],[1,'#d08c6b'],[0,'#a13a3f']].map(([q,c])=>n(q)?`<i style="width:${n(q)/V.length*100}%;background:${c}"></i>`:'').join('')}</div><p>${Q.map(q=>n(q[0])?`${q[1]} ${q[2]} : ${n(q[0])}`:'').filter(Boolean).join(', ')}</p></div>`}).join('');
 const rt=ret('Moussaillons',['Moussaillons'],['pu','de','go'])+ret('Matelots et Pirates',['Matelots','Pirates'],['en','pl','de','go']);
 return `<h2>Repas à prévoir</h2><div class="nb">${L.map(([s,l])=>`<div style="--c:${s[2]}">${s[1]} ${s[0]}<b>${l.length}</b>dont ${l.filter(k=>etat(k)!=='att').length} arrivés</div>`).join('')}<div style="--c:#d9d2e6">🧑‍🍳 Total<b>${tous.length}</b>enfants attendus</div></div>
 <section><h2>Allergies et régimes du jour</h2>${R.length?`<ul class="lst">${R.map(k=>`<li><span>${nom(k)} ${secP(k.section)}<br>${[k.allergies&&'⚠️ Allergie : '+k.allergies,k.regime&&'🍽️ Régime : '+k.regime,k.pai&&'📋 PAI : à voir avec la direction'].filter(Boolean).map(b=>`<span class="tag">${esc(b)}</span>`).join('')}</span></li>`).join('')}</ul>`:'<p class="warn" style="margin-top:8px">Aucune allergie ni régime saisi pour les enfants attendus. Vérifiez avec la direction que les fiches sont à jour.</p>'}</section>
 <h2>Menus de la semaine</h2><p class="mut">Du ${D(J[0]).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})} au ${D(J[4]).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}. Touchez une case, puis les images des aliments.</p>
 <div class="row"><button data-a="jsem" data-v="-7">‹ Semaine d’avant</button><button data-a="jsem" data-v="7">Semaine d’après ›</button><button data-a="copieMenu">Reprendre les menus de la semaine d’avant</button><button data-a="pdfMenu">🖨️ Menu à afficher</button></div>
 <div class="sem">${J.map(d=>{const m=menus[d]||{},n=(m.alg||[]).length;return`<section class="${d===S.date?'ce':''}"><h3>${long(d).replace(/ \d{4}$/,'')}</h3>${MENU.map((g,i)=>`<fieldset><legend>${esc(g[0])}</legend>${g[1].map(c=>`<button class="plat" data-a="plat" data-v="${d}~${c[0]}"><span class="n">${c[1]}</span>${m[c[0]]?`<span class="v"><span class="pic">${pics(m[c[0]])}</span>${esc(m[c[0]])}</span>`:'<span class="v">➕ Choisir</span>'}</button>`).join('')}</fieldset>`).join('')}<details data-det="${d}" ${detOuv.has(d)?'open':''}><summary><span>Allergènes${n?' : '+m.alg.map(a=>img(ALI[a])+' '+esc(a)).join(', '):' à cocher'}</span></summary><div class="chips">${ALG.map((a,i)=>`<button data-a="alg" data-v="${d}~${i}" aria-pressed="${!!m.alg?.includes(a)}">${m.alg?.includes(a)?'✓ ':''}${img(ALI[a])}${a}</button>`).join('')}</div></details></section>`}).join('')}</div>
 <section><h2>Ce qui a été mangé</h2><p class="mut">${long(S.date)}</p>${rt||'<p>Rien de noté pour ce jour. Les résultats arrivent quand les sections notent le repas.</p>'}</section>`};
const SUITE=MENU.flatMap(g=>g[1].map(c=>c[0]));
const choix=()=>F.sel.length?platI(F.sel.join(', ')):'<span class="mut">Rien de choisi</span>';
const platForm=(d,c)=>{const g=MENU.find(g=>g[1].some(x=>x[0]===c)),W=mots(menus[d]?.[c]),fin=SUITE.indexOf(c)===SUITE.length-1;F={m:'menu',d,c,sel:W.filter(x=>ALIM[x]),v:{txt:W.filter(x=>!ALIM[x]).join(', ')}};
 const G=[...FAM[c],...FOOD.map((_,i)=>i).filter(i=>!FAM[c].includes(i)&&FOOD[i][1].some(a=>F.sel.includes(a[0])))];
 ouvrir('🧑‍🍳 '+g[1].find(x=>x[0]===c)[1]+' · '+long(d).replace(/ \d{4}$/,''),`<p class="mut">${esc(g[0])}</p><div id="choix" class="choix" role="status">${choix()}</div>${G.map(i=>`<fieldset><legend>${esc(FOOD[i][0])}</legend><div class="food">${FOOD[i][1].map(a=>`<button data-a="alim" data-v="${esc(a[0])}" aria-pressed="${F.sel.includes(a[0])}">${img(a[1])}${esc(a[0])}</button>`).join('')}</div></fieldset>`).join('')}<label>Autre chose à préciser<input id="f_txt" data-k="txt" maxlength="80" value="${esc(F.v.txt)}"></label>`,
 `<button data-a="platVide">Tout effacer</button><button ${fin?'class="main"':''} data-a="platOk">Terminé</button>${fin?'':'<button class="main" data-a="platSuite">Case suivante ›</button>'}`)};
const savePlat=async suite=>{const {d,c,sel,v}=F,m=menus[d]||{},av=mots(m[c]),t=[...sel,...mots(v.txt)].join(', '),p={[c]:t},al=new Set(m.alg||[]),n=[];
 for(const x of sel)if(!av.includes(x))for(const a of ALIM[x][2]||[])if(!al.has(a)){al.add(a);n.push(a)}
 if(n.length)p.alg=ALG.filter(a=>al.has(a));
 const w=t!==(m[c]||'')?ecrire('menus/'+d,{date:d},p):null;
 if(suite)platForm(d,SUITE[SUITE.indexOf(c)+1]);else fermer();
 if(suite&&n.length){const e=document.createElement('p');e.className='warn';e.setAttribute('role','status');e.textContent='Allergènes cochés : '+n.join(', ')+'. Vérifiez les étiquettes.';$('db').prepend(e)}
 await w;if(!suite)toast(n.length?'Enregistré. Allergènes cochés : '+n.join(', ')+'. Vérifiez les étiquettes.':'Menu enregistré')};
/* Images des aliments pour le PDF */
const png=c=>new Promise(ok=>{const i=new Image();i.onload=()=>{try{const k=document.createElement('canvas');k.width=k.height=96;k.getContext('2d').drawImage(i,0,0,96,96);ok(k.toDataURL('image/png'))}catch{ok(null)}};i.onerror=()=>ok(null);i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="96" height="96" viewBox="0 0 32 32">'+ICONES[c]+'</svg>')});
const detOuv=new Set();document.addEventListener('toggle',e=>{const d=e.target.dataset?.det;if(d&&e.target.isConnected)e.target.open?detOuv.add(d):detOuv.delete(d)},true);
const pdfMenu=async()=>{if(!dl||!window.jspdf)return toast('L’impression n’est pas disponible ici.');const J=semaine(S.date),P=new window.jspdf.jsPDF({orientation:'landscape'});
 P.setFillColor(217,210,230);P.rect(0,0,297,26,'F');P.setFont('helvetica','bold');P.setFontSize(20);P.text(net('Poisson d’Avril, menus de la semaine du '+dfr(J[0])+' au '+dfr(J[4])),14,17);
 const c=(d,k)=>net(menus[d]?.[k]||''),b=[];const IM={};for(const d of J)for(const k of SUITE)for(const x of mots(menus[d]?.[k]))if(ALIM[x]&&!IM[x])IM[x]=await png(ALIM[x][1]);
 for(const g of MENU){b.push([{content:g[0],colSpan:6,styles:{fontStyle:'bold',fillColor:[240,237,245]}}]);for(const x of g[1])b.push([x[1],...J.map(d=>({content:c(d,x[0]),pic:mots(menus[d]?.[x[0]]).map(y=>IM[y]).filter(Boolean).slice(0,5)}))])}b.push([net('Allergènes'),...J.map(d=>net((menus[d]?.alg||[]).join(', ')))]);
 P.autoTable({startY:32,head:[['',...J.map(d=>net(long(d).replace(/ \d{4}$/,'')))]],body:b,theme:'grid',styles:{fontSize:10,cellPadding:2,textColor:20,lineColor:120},headStyles:{fillColor:[217,210,230],textColor:20},columnStyles:{0:{cellWidth:28,fontStyle:'bold'}},didParseCell:q=>{if(q.cell.raw?.pic?.length)q.cell.styles.cellPadding={top:10,bottom:2,left:2.6,right:2}},didDrawCell:q=>q.cell.raw?.pic?.forEach((u,i)=>P.addImage(u,'PNG',q.cell.x+2+i*8.6,q.cell.y+1.5,8,8,u.length+'-'+u.slice(-60)))});
 try{await dl.save({filename:'Menus semaine du '+J[0]+'.pdf',data:P.output('blob')});toast('PDF prêt à imprimer')}catch{toast('Le PDF n’a pas été enregistré')}};
let attente=false;
/* Les émoticônes doublent toujours un texte : elles sont ignorées par les lecteurs d'écran */
const deco=r=>{const w=document.createTreeWalker(r,4),L=[];while(w.nextNode())if(!w.currentNode.parentElement.closest('textarea,option,.em')&&/\p{Extended_Pictographic}/u.test(w.currentNode.data))L.push(w.currentNode);
 for(const n of L){const f=document.createDocumentFragment();n.data.split(/((?:\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]*)+)/u).forEach((s,i)=>{if(i%2){const e=document.createElement('span');e.ariaHidden='true';e.className='em';const g=s.match(/\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]*(?:\u200D\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]*)*/gu)||[];/* dessins de lib/icones.js ; à défaut, l'émoticône du système */if(g.every(x=>window.ICONES?.[x.replace(/\uFE0F/g,'')]))e.innerHTML=g.map(x=>'<svg viewBox="0 0 32 32" focusable="false">'+ICONES[x.replace(/\uFE0F/g,'')]+'</svg>').join('');else e.textContent=s;f.append(e)}else f.append(s)});n.replaceWith(f)}};
const cle=e=>!e||e===document.body?null:e.id?'#'+CSS.escape(e.id):e.dataset?.a?`[data-a="${e.dataset.a}"]`+(e.dataset.v!=null?`[data-v="${CSS.escape(e.dataset.v)}"]`:''):null;
let ouvreur=null;
const titre=()=>{const e=$('hk0')||$('vue').querySelector('h2')||$('contenu');e.tabIndex=-1;e.focus({preventScroll:true})};
let nbA=null;
const rendre=(force)=>{if(S.sec==='Direction'&&!dirOK){S.sec='Moussaillons';S.kid=null}
 const na=pret?nbAl():0;if(dirOK&&S.sec!=='Direction'&&nbA!=null&&na>nbA)toast('🔔 Nouvelle alerte dans Direction');nbA=pret?na:null;$('va').textContent=na?na+' alerte'+(na>1?'s':'')+' à voir par la direction':'';
 const foc=$('dlg').open?null:cle(document.activeElement);
 if(!force&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)&&$('vue').contains(document.activeElement)){attente=true;return}attente=false;
 document.body.dataset.s=S.sec;$('date').value=S.date;
 $('tabs').innerHTML=[...SEC,['Cuisine','🧑‍🍳','#d9d2e6'],...(peut?[['Direction','🧭']]:[])].filter(s=>LOC?.role==='cuisine'?s[0]==='Cuisine':LOC?.role==='equipe'?s[0]!=='Cuisine':true).map(s=>`<button data-a="sec" data-v="${s[0]}" style="--c:${s[2]||'#efcfc1'}" ${S.sec===s[0]?'aria-current="page"':''}><span>${s[1]}</span>${s[0]}${s[0]==='Direction'&&na?`<b class="pastille" role="img" aria-label="${na} alertes à voir">${na}</b>`:''}</button>`).join('');
 outils();$('titre').textContent=S.sec;$('mascotte').textContent=S.sec==='Direction'?'🧭':S.sec==='Cuisine'?'🧑‍🍳':SEC.find(s=>s[0]===S.sec)[1];const p=HS(S.sec)?null:liste();$('sous').textContent=long(S.date)+(p&&pret?', '+p.filter(k=>etat(k)==='pres').length+' présents sur '+p.filter(k=>etat(k)!=='abs').length:'');
 if(!pret)return;
 const v=$('vue');v.innerHTML=!kids.length&&!HS(S.sec)?'<h2>Aucun enfant enregistré</h2><p>Ajoutez les enfants dans Direction, puis Enfants.</p>':S.sec==='Direction'?vueDir():S.sec==='Cuisine'?vueFerme()+vueCuisine():S.kid?vueKid():vueFerme()+vueSection();
 /* L'espace des comptes garde ce qui est en cours de saisie quand le reste de l'écran se met à jour */
 if(S.sec==='Direction'&&S.dir==='cpt'&&LOC?.enLigne)v.append(LOC.comptes());
 for(const c of v.children)if(c!==v.firstElementChild)c.style.marginTop='18px';
 deco($('top'));deco(v);document.title=(na&&dirOK?'('+na+') ':'')+(S.kid&&!HS(S.sec)?'Fiche enfant, ':'')+S.sec+' | Transmissions de la crèche';
 if(foc&&document.activeElement===document.body)document.querySelector(foc)?.focus({preventScroll:true})};
addEventListener('focusout',()=>setTimeout(()=>{if(attente)rendre()},150));

/* ---------- Formulaires ---------- */
const opt=f=>typeof f.o==='function'?f.o(kid(F.kid)):f.o;
const champ=(f,v)=>{if(f.si&&!f.si(F.v))return'';const id='f_'+f.k,R=f.r?' <span class="mut">(obligatoire)</span>':'',O=f.o&&opt(f),L=`<legend>${esc(f.l)}${R}</legend>`;
 if(f.t==='time')return`<label>${esc(f.l)}<input type="time" id="${id}" data-k="${f.k}" value="${esc(v)}" style="max-width:180px;display:block"></label>`;
 if(f.t==='txt')return`<label>${esc(f.l)}${R}<textarea id="${id}" data-k="${f.k}">${esc(v)}</textarea></label>`;
 if(f.t==='inp')return`<label>${esc(f.l)}${R}<input id="${id}" data-k="${f.k}" ${f.li?'list="noms"':''} value="${esc(v)}"></label>`;
 if(f.t==='num')return`<fieldset>${L}<div class="num"><button data-a="pas" data-k="${f.k}" data-v="-1" aria-label="Diminuer : ${esc(f.l)}">−</button><input id="${id}" data-k="${f.k}" data-n="1" inputmode="decimal" aria-label="${esc(f.l)}" value="${esc(v??'')}"><button data-a="pas" data-k="${f.k}" data-v="1" aria-label="Augmenter : ${esc(f.l)}">+</button></div>${f.q?`<div class="chips" style="margin-top:8px">${f.q.map(q=>`<button data-a="val" data-k="${f.k}" data-v="${q}">${String(q).replace('.',',')}</button>`).join('')}</div>`:''}</fieldset>`;
 if(f.t==='tog')return`<div class="chips"><button data-a="tog" data-k="${f.k}" aria-pressed="${!!v}"><i>${f.e}</i>${esc(f.l)}</button></div>`;
 const pl=F.m==='un'&&['dej','gou'].includes(F.t)&&menus[S.date]?.[mk(kid(F.kid).section,f.k)];
 return`<fieldset>${pl?L.replace('</legend>',' : '+platI(pl)+'</legend>'):L}<div class="chips">${O.map((o,i)=>`<button data-a="${f.t}" data-k="${f.k}" data-i="${i}" aria-pressed="${f.t==='one'?v===o[0]:!!v?.includes(o[0])}"><i>${o[1]}</i>${esc(o[2])}</button>`).join('')}</div>${f.vide&&!O.length?`<p class="warn">${f.vide}</p>`:''}${f.aj?`<div class="row" style="margin-top:8px">${v&&pieces.some(p=>p.id===v)?`<button data-a="ouvrirP" data-v="${esc(v)}">👁️ Voir le document</button>`:''}${as&&(peut||f.aj==='ord')?`<button data-a="ajP" data-v="${f.aj}">📜 ${f.aj==='ord'?'Joindre une ordonnance':'Ajouter une personne autorisée'}</button>`:''}${f.al?`<button class="danger" data-a="refus">🚨 La personne n’est pas dans la liste : prévenir la direction</button>`:''}</div>`:''}</fieldset>`};
const champs=(t,s)=>T[t].f.filter(f=>s==='Moussaillons'?!f.s1:!f.s0);
const ouvrir=(titre,corps,pied)=>{if(!$('dlg').open)ouvreur=cle(document.activeElement)||ouvreur;$('dt').textContent=titre;$('db').innerHTML=corps;$('df').innerHTML=pied;deco($('dlg'));const deja=$('dlg').open;if(!$('dlg').open)$('dlg').showModal();$('db').scrollTop=0;$('db').tabIndex=0;$('db').setAttribute('role','group');$('db').setAttribute('aria-labelledby','dt');if(deja)$('db').focus({preventScroll:true})};
const montrer=()=>{const {m,t,v}=F;
 if(m==='un'){const k=kid(F.kid),med=t==='medic'?evs(jours[F.kid]).filter(x=>x.id!==F.id&&(x.t==='medic'||x.t==='matin'&&x.med)):[],w=['bib','dej','gou','medic','soin'].includes(t)?badges(k):[];
  ouvrir(T[t].e+' '+T[t].l+' · '+k.prenom,(w.length?`<div class="warn">${w.map(esc).join('<br>')}</div>`:'')+(med.length?`<div class="warn">Déjà donné aujourd’hui :<br>${med.map(x=>esc(x.t==='matin'?'à la maison, '+x.med+(x.hm?' à '+h(x.hm):''):x.nom+' '+x.dose+' à '+h(x.h))).join('<br>')}</div>`:'')+(['dej','gou'].includes(t)&&menus[S.date]?.alg?.length?`<p><b>Allergènes du jour :</b> ${menus[S.date].alg.map(a=>img(ALI[a])+' '+esc(a)).join(', ')}</p>`:'')+champs(t,k.section).map(f=>champ(f,v[f.k])).join(''),
  (F.neuf?'':'<button class="danger" data-a="suppr">Supprimer</button>')+'<button data-a="fermer">Annuler</button><button class="main" data-a="ok">Enregistrer</button>')}
 if(m==='groupe'){const L=F.l.map(kid);
  if(t==='acti')ouvrir('🎨 Activité du groupe',champs(t).map(f=>champ(f,v[f.k])).join('')+`<fieldset><legend>Enfants</legend><div class="chips">${L.map(k=>`<button data-a="coche" data-v="${esc(k.id)}" aria-pressed="${!!F.g[k.id]}">${F.g[k.id]?'✓ ':''}${nom(k,1)}</button>`).join('')}</div></fieldset>`,'<button data-a="fermer">Annuler</button><button class="main" data-a="ok">Enregistrer</button>');
  else if(t==='sieste'){const s=k=>evs(jours[k.id]).filter(x=>x.t==='sieste');ouvrir('😴 Sieste du groupe',`<p class="mut">L’heure se note au moment où vous touchez le bouton.</p><table class="mx"><caption class="mut" style="text-align:start">Enfants présents</caption><tbody>${L.map(k=>{const d=s(k).find(x=>!x.f&&x.q!=='pas dormi'),x=s(k).at(-1);return`<tr><th scope="row">${nom(k)}${x&&!d?`<br><span class="mut">${esc(dit('sieste',x))}</span>`:''}</th><td style="width:42%"><button data-a="${d?'lever':'coucher'}" data-v="${esc(k.id)}" data-i="${d?esc(d.id):''}" aria-label="${d?'Levé':'Couché'} : ${esc(k.prenom+' '+k.nom)}"><i>${d?'☀️':'🛏️'}</i>${d?'Levé (dort depuis '+h(d.h)+')':'Couché'}</button></td></tr>`}).join('')}</tbody></table>`,'<button data-a="coucherTous">🛏️ Coucher tous</button><button data-a="leverTous">☀️ Lever tous</button><button class="main" data-a="fermer">Terminé</button>')}
  else{const C=colonnes(t);ouvrir(T[t].e+' '+T[t].l+' du groupe',(t==='change'?'':auMenu(S.sec,t==='gou'?['go']:['pu','en','pl','de']))+champ(HE,v.h)+`<p class="mut">Touchez une case plusieurs fois pour changer la réponse.</p>${t==='change'?'':'<div class="chips"><button data-a="tout"><i>😋</i>Tout le monde a tout mangé</button></div>'}<table class="mx"><thead><tr><th scope="col">Enfant</th>${C.map(c=>`<th scope="col">${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${L.map(k=>`<tr><th scope="row">${nom(k,1)}${t!=='change'&&badges(k).length?'<br><span class="tag">'+badges(k).map(esc).join('<br>')+'</span>':''}</th>${C.map((c,i)=>`<td><button data-a="cel" data-v="${esc(k.id)}" data-i="${i}" aria-label="${esc(nomCel(k,c,F.g[k.id]?.[c.k]))}">${cel(c,F.g[k.id]?.[c.k])}</button></td>`).join('')}</tr>`).join('')}</tbody></table>`,'<button data-a="fermer">Annuler</button><button class="main" data-a="ok">Enregistrer</button>')}}
};
const colonnes=t=>champs(t,S.sec).filter(f=>t==='change'?['pi','c','er','cr'].includes(f.k):f.t==='one').map(f=>f.k==='cr'?{...f,l:'Crème'}:f);
const nomCel=(k,c,v)=>k.prenom+' '+k.nom+', '+c.l+' : '+(v==null||v===false?'non noté':v===true?'oui':c.o.find(o=>o[0]===v)?.[2]);
const maj=(b,c,v)=>{b.innerHTML=cel(c,v);deco(b);b.setAttribute('aria-label',nomCel(kid(b.dataset.v),c,v))};
const cel=(c,v)=>{if(c.t==='tog')return v?`<i>${c.e}</i>Oui`:'–';const o=c.o.find(o=>o[0]===v);return o?`<i>${o[1]}</i>${esc(o[2])}`:'–'};
const form=(t,id)=>{const k=kid(S.kid),j=jours[S.kid],fx=id||T[t].id,old=fx&&j?.ev?.[fx];F={m:'un',t,kid:k.id,id:fx||uid(),neuf:!old,v:old?structuredClone(old):{h:t==='matin'?undefined:now()},auto:!old&&t!=='matin'};if(t==='medic'&&!old)F.v.par=qui;if(t==='soir'&&!old&&j?.dep){F.v.h=j.dep;F.auto=false}montrer()};
const toast=(t,undo)=>{const e=$('toast');e.hidden=false;e.innerHTML=`<span>${esc(t)}</span>${undo?'<button>Annuler</button>':''}`;if(undo)e.querySelector('button').onclick=()=>{undo();e.hidden=true};clearTimeout(toast.t);const fin=()=>toast.t=setTimeout(()=>e.matches(':hover,:focus-within')?fin():e.hidden=true,12000);fin()};
const propre=v=>Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined&&x!==''&&x!==null&&x!==false&&!(Array.isArray(x)&&!x.length)));
/* La fusion garde les anciens champs : on remet à null ceux qui ont été vidés */
const remplace=(old,v)=>{const r={...v};for(const k in old||{})if(!(k in v))r[k]=null;return r};
const poser=(id,eid,v,extra)=>{const old=jours[id]?.ev?.[eid]||null,av={};for(const k in extra||{})av[k]=jours[id]?.[k]??null;if(v){v={...v};if(!old){if(qui)v.qp=qui}else{if(old.qp)v.qp=old.qp;if(qui&&qui!==old.qp)v.mp=qui}}return patchJ(id,{ev:{[eid]:v&&remplace(old,v)},...extra}).then(()=>()=>patchJ(id,{ev:{[eid]:old&&remplace(v,old)},...av}))};
const bloc=(t,k)=>{$('db').querySelectorAll('[aria-invalid]').forEach(e=>{e.removeAttribute('aria-invalid');e.removeAttribute('aria-describedby')});let w=$('db').querySelector('.warn[data-m]');if(!w){w=document.createElement('div');w.className='warn';w.dataset.m=1;w.id='err';w.setAttribute('role','alert');$('db').prepend(w)}w.textContent=t;$('db').scrollTop=0;const c=k&&($('f_'+k)||$('db').querySelector(`[data-k="${k}"]`)||$(k));if(c){c.setAttribute('aria-describedby','err');if(/INPUT|TEXTAREA|SELECT/.test(c.tagName))c.setAttribute('aria-invalid','true');c.focus({preventScroll:true})}};
const enregistrer=async()=>{const {t,v}=F;if(F.auto)v.h=now();
 if(F.m==='un'){const c=propre(v);if(t==='refus')c.int=true;
  const m=T[t].f.find(f=>f.r&&!c[f.k]);if(m)return bloc('À remplir : '+m.l.toLowerCase(),m.k);
  if(t==='medic'){if(!c.ord&&!c.sans)return bloc('Choisissez l’ordonnance, ou expliquez pourquoi elle n’est pas jointe.',pcs(F.kid,'ord').some(p=>valide(p))?'ord':'sans');if(c.ord){delete c.sans;c.on=pieces.find(p=>p.id===c.ord)?.nom||c.on}}
  if(t==='soir'){if(!c.h)return bloc('Indiquez l’heure de départ.','h');if(PARENTS.includes(c.qui)){delete c.pid;delete c.ci;delete c.nq}else{const p=pieces.find(p=>p.id===c.pid);if(!p||!valide(p))return bloc('Départ impossible : cette personne doit être enregistrée comme autorisée, avec sa fiche signée.','qui');if(!c.ci)return bloc('Vérifiez la pièce d’identité avant de confier l’enfant.','ci');c.nq=p.nom+' ('+p.lien+')'}}
  if(['temp','matin'].includes(t)&&c.v!=null&&(c.v<33||c.v>43))return bloc('Vérifiez la température : '+deg(c.v),'v');
  if(t==='temp'&&c.v==null)return bloc('Indiquez la température.','v');
  if(t==='hum'&&!c.v)return bloc('Choisissez une humeur.','v');
  if(t==='sieste'&&!c.h)return bloc('Indiquez l’heure du coucher.','h');if(t==='sieste'&&c.f&&mins(c.h,c.f)<0)return bloc('L’heure du lever est avant celle du coucher.','f');
  if(t==='change'&&!c.pi&&!c.c&&!c.er&&!c.cr&&!c.n&&!c.as)return bloc('Choisissez au moins un élément.');
  if((t==='soin'||t==='symp'||t==='acti')&&!c.s&&!c.n)return bloc('Choisissez au moins un élément.');
  const {kid:id,id:eid}=F,ex=t==='soir'&&c.h?{dep:c.h}:{};fermer();const u=await poser(id,eid,{...c,t},ex);if(t==='refus')toast('Alerte notée. Gardez l’enfant et prévenez aussi la direction de vive voix.');else toast('Enregistré',u)}
 else{const W=[];for(const id of F.l){const g=F.g[id];if(!g)continue;
   if(t==='acti'){W.push([id,uid(),{...propre(v),t}]);continue}
   const c=propre(g);if(!Object.keys(c).filter(k=>k!=='h'&&k!=='t').length)continue;
   if(t!=='change'&&!F.mod[id])continue;
   W.push([id,T[t].id||uid(),{...c,h:t!=='change'&&g.h&&!F.ht?g.h:v.h,t}])}
  if(t==='acti'&&!v.s?.length&&!v.n)return bloc('Choisissez une activité.');
  if(!W.length)return bloc('Rien à enregistrer : touchez au moins une case.');
  fermer();const U=await Promise.all(W.map(w=>poser(...w)));toast('Enregistré pour '+W.length+' enfant'+(W.length>1?'s':''),()=>U.forEach(u=>u()))}};
const fermer=()=>{F=null;$('dlg').close()};
$('dlg').addEventListener('close',()=>{F=null;if(relacher){relacher=false;qui=quiDef()}rendre();const e=ouvreur&&document.querySelector(ouvreur);e?e.focus({preventScroll:true}):titre()});
const enfantForm=id=>{const k=id?kid(id):{prenom:'',nom:'',section:'Moussaillons',semaine:{}};F={m:'enfant',id};
 const i=(n,l,v,ty='text')=>`<label>${l}<input id="k_${n}" type="${ty}" value="${esc(v)}"></label>`;
 ouvrir(id?k.prenom+' '+k.nom:'Nouvel enfant',i('prenom','Prénom',k.prenom)+i('nom','Nom',k.nom)+`<label>Fille ou garçon<select id="k_sexe">${[['','Non précisé'],['F','Fille'],['G','Garçon']].map(x=>`<option value="${x[0]}" ${(k.sexe||'')===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select></label><label>Section<select id="k_section">${SEC.map(s=>`<option ${s[0]===k.section?'selected':''}>${s[0]}</option>`).join('')}</select></label><label>Est-ce que l’enfant marche ?<select id="k_marche">${[['','Non précisé'],['0','Pas encore'],['1','Oui']].map(x=>`<option value="${x[0]}" ${(k.marche==null?'':k.marche?'1':'0')===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select></label>
 <fieldset><legend>Jours et horaires habituels</legend>${[1,2,3,4,5].map(d=>{const p=k.semaine?.[d];return`<div class="wk" style="margin-top:6px"><button data-a="tog2" id="k_j${d}" aria-pressed="${!!p}">${JOURS[d]}</button><input type="time" id="k_a${d}" aria-label="${JOURS[d]}, arrivée" value="${esc(p?.[0])}"><input type="time" id="k_b${d}" aria-label="${JOURS[d]}, départ" value="${esc(p?.[1])}"></div>`}).join('')}</fieldset>`
 +i('allergies','Allergies',k.allergies)+i('regime','Régime alimentaire',k.regime)+i('pai','PAI (en quelques mots)',k.pai)+`<div class="chips"><button data-a="tog2" id="k_biberon" aria-pressed="${!!k.biberon}"><i>🍼</i>Prend encore des biberons</button></div>`+(MSGS?i('mails','Adresses mail des parents (séparées par une virgule)',k.mails):'')+i('debut','Premier jour à la crèche',k.debut,'date')+i('fin','Dernier jour à la crèche',k.fin,'date'),'<button data-a="fermer">Annuler</button><button class="main" data-a="saveKid">Enregistrer</button>')};
const absForm=()=>{F={m:'abs'};ouvrir('📅 Prévoir une absence',`<label>Enfant<select id="a_k">${kids.filter(k=>!k.fin||k.fin>=auj()).map(k=>`<option value="${esc(k.id)}">${esc(k.prenom+' '+k.nom)}</option>`).join('')}</select></label><label>Motif<select id="a_t"><option>Congés</option><option>Absence</option><option>Maladie</option><option value="">Annuler une absence prévue</option></select></label><label>Du<input type="date" id="a_d" value="${S.date}"></label><label>Au (inclus)<input type="date" id="a_f" value="${S.date}"></label>`,'<button data-a="fermer">Annuler</button><button class="main" data-a="saveAbs">Enregistrer</button>')};
const chercher=async id=>{S.hist=id;histo=null;rendre(true);if(!id)return;const M=[0,1,2].map(n=>{const d=D(S.date.slice(0,7)+'-01');d.setMonth(d.getMonth()-n);return iso(d)});
 try{const R=await Promise.all(M.map(m=>db.collection(mois(m)+'/jours').where('enfant','==',id).get()));if(S.hist!==id)return;histo=R.flatMap(r=>r.docs.map(d=>d.data())).filter(j=>j.ar||j.abs||evs(j).length).sort((a,b)=>b.date.localeCompare(a.date));rendre(true)}catch{info('L’historique n’a pas pu être lu.')}};

/* ---------- Actions ---------- */
const aller=d=>{S.pj=null;depl=null;absC={};S.date=d;info('');abonner();rendre(true)};
const ouvert=d=>[0,6].includes(D(d).getDay());
const A={
 sec:v=>{if(v==='Direction'&&!dirOK)return garde(()=>A.sec('Direction'));S.sec=v;S.kid=null;try{localStorage.setItem('section',v)}catch{}rendre(true);scrollTo(0,0)},
 jour:v=>{let d=S.date;do d=plus(d,+v);while(ouvert(d));aller(d)},auj:()=>aller(auj()),
 kid:v=>{S.kid=v;rendre(true);scrollTo(0,0);titre()},retour:()=>{const v=S.kid;S.kid=null;rendre(true);document.querySelector(`[data-a=kid][data-v="${CSS.escape(v)}"]`)?.focus()},voir:v=>{S.sec=kid(v).section;S.kid=v;rendre(true);scrollTo(0,0);titre()},
 dir:v=>{S.dir=v;if(v==='cpt')LOC.comptes(1);rendre(true)},
 sortir:()=>(LOC||DEMO).sortir(),okQui:()=>{const n=$('q_n').value.trim()||$('q_s')?.value;if(!n)return bloc('Choisissez un prénom ou écrivez le vôtre.','q_n');choisirQui(n)},
 arrive:v=>avecQui(()=>A.arrive2(v)),arrive2:async v=>{S.kid=v;patchJ(v,{ar:now(),arq:qui,abs:null}).catch(()=>{});rendre(true);scrollTo(0,0);form('matin')},
 absent:v=>avecQui(()=>A.absent2(v)),absent2:v=>patchJ(v,{abs:'Absent'}).then(()=>toast('Noté absent',()=>patchJ(v,{abs:null}))),
 present:v=>patchJ(v,{abs:null}),
 noter:v=>avecQui(()=>form(v)),refus:()=>form('refus'),modif:v=>avecQui(()=>form(jours[S.kid].ev[v].t,v)),
 groupe:t=>avecQui(()=>A.groupe2(t)),groupe2:t=>{const L=liste().filter(k=>etat(k)==='pres');if(!L.length)return toast('Notez d’abord l’arrivée des enfants');
  F={m:'groupe',t,l:L.map(k=>k.id),v:{h:now()},g:{},mod:{},auto:true};if(T[t].id)for(const k of L){const o=jours[k.id]?.ev?.[t];if(o)F.g[k.id]={...o}}if(t==='acti')for(const k of L)F.g[k.id]={};montrer()},
 fermer,ok:()=>enregistrer().catch(()=>{}),
 suppr:async()=>{const {kid:id,id:eid,t}=F;fermer();const u=await poser(id,eid,null,t==='soir'?{dep:null}:{});toast('Supprimé',u)},
 one:(v,b)=>{const f=T[F.t].f.find(f=>f.k===b.dataset.k),O=opt(f),x=O[b.dataset.i][0];F.v[f.k]=F.v[f.k]===x?undefined:x;if(f.k==='ord'&&F.v.ord){const p=pieces.find(p=>p.id===x);F.v.nom=p.nom;F.v.dose=p.dose||F.v.dose}if(f.re){const y=$('db').scrollTop;montrer();$('db').scrollTop=y;return $('db').querySelector(`[data-a=one][data-k="${f.k}"][data-i="${b.dataset.i}"]`)?.focus({preventScroll:true})}[...b.parentNode.children].forEach((c,i)=>c.setAttribute('aria-pressed',F.v[f.k]===O[i][0]))},
 many:(v,b)=>{const f=T[F.t].f.find(f=>f.k===b.dataset.k),x=f.o[b.dataset.i][0],s=new Set(F.v[f.k]||[]);s.has(x)?s.delete(x):s.add(x);F.v[f.k]=[...s];b.setAttribute('aria-pressed',s.has(x))},
 tog:(v,b)=>{F.v[b.dataset.k]=!F.v[b.dataset.k];b.setAttribute('aria-pressed',F.v[b.dataset.k])},
 tog2:(v,b)=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true'),
 val:(v,b)=>{F.v[b.dataset.k]=+v;$('f_'+b.dataset.k).value=String(v).replace('.',',')},
 pas:(v,b)=>{const f=T[F.t].f.find(f=>f.k===b.dataset.k),c=F.v[f.k],n=c==null?(f.d??f.s):Math.max(0,Math.round((c+v*f.s)*10)/10);F.v[f.k]=n;$('f_'+f.k).value=String(n).replace('.',',')},
 coche:(v,b)=>{if(F.g[v])delete F.g[v];else F.g[v]={};b.setAttribute('aria-pressed',!!F.g[v]);b.innerHTML=(F.g[v]?'✓ ':'')+nom(kid(v),1)},
 cel:(v,b)=>{const c=colonnes(F.t)[b.dataset.i],g=F.g[v]??={};F.mod[v]=1;if(c.t==='tog')g[c.k]=!g[c.k];else{const i=c.o.findIndex(o=>o[0]===g[c.k]);g[c.k]=c.o[i+1]?.[0]}maj(b,c,g[c.k])},
 tout:()=>{for(const id of F.l){const g=F.g[id]??={};for(const c of colonnes(F.t))if(g[c.k]==null){g[c.k]=3;F.mod[id]=1}}$('db').querySelectorAll('[data-a=cel]').forEach(b=>{const c=colonnes(F.t)[b.dataset.i];maj(b,c,F.g[b.dataset.v][c.k])})},
 coucher:v=>poser(v,uid(),{t:'sieste',h:now()}).then(()=>F&&montrer()),
 lever:(v,b)=>poser(v,b.dataset.i,{...jours[v].ev[b.dataset.i],f:now()}).then(()=>F&&montrer()),
 coucherTous:()=>dodo(false),leverTous:()=>dodo(true),
 nonprevu:()=>{const L=kids.filter(k=>!prevu(k)&&(!k.fin||k.fin>=S.date));F={m:'np'};ouvrir('Enfant non prévu',`<p class="mut">L’enfant est ajouté à la liste de sa section pour ce jour.</p><div class="chips">${L.map(k=>`<button data-a="ajoute" data-v="${esc(k.id)}">${esc(k.prenom+' '+k.nom)}</button>`).join('')||'Tous les enfants sont déjà prévus.'}</div>`,'<button data-a="fermer">Fermer</button>')},
 ajoute:v=>{fermer();patchJ(v,{prevu:['','']}).then(()=>toast('Ajouté dans '+kid(v).section,()=>patchJ(v,{prevu:null})))},
 plat:v=>platForm(...v.split('~')),
 alim:(v,b)=>{const i=F.sel.indexOf(v);i<0?F.sel.push(v):F.sel.splice(i,1);b.setAttribute('aria-pressed',i<0);$('choix').innerHTML=choix()},
 platVide:()=>{F.sel=[];F.v={txt:''};$('f_txt').value='';$('db').querySelectorAll('[data-a=alim]').forEach(b=>b.setAttribute('aria-pressed',false));$('choix').innerHTML=choix()},
 platOk:()=>savePlat(false),platSuite:()=>savePlat(true),
 jsem:v=>aller(plus(S.date,+v)),pdfMenu:()=>pdfMenu(),
 alg:v=>{const [d,i]=v.split('~'),s=new Set(menus[d]?.alg||[]),a=ALG[i];s.has(a)?s.delete(a):s.add(a);return ecrire('menus/'+d,{date:d},{alg:ALG.filter(x=>s.has(x))})},
 arretVoir:v=>{const a=dirD.find(x=>x.id===v);if(a)voirDoc('Arrêt : '+a.nom,a.fichier)},arretSup:(v,b)=>arretSup(v,b),evForm:v=>evForm(v),evOk:()=>evOk().catch(()=>{}),evSup:()=>evSup().catch(()=>{}),alPlus:()=>{S.al=!S.al;rendre(true)},
 msgVoir:v=>msgForm(v),msgOk:()=>msgOk().catch(()=>{}),msgVite:v=>msgVite(v).catch(()=>{}),msgNon:v=>msgNon(v).catch(()=>{}),msgJust:v=>msgJust(v).catch(()=>{}),msgPj:v=>msgPj(v),msgMois:v=>{const d=D(S.date.slice(0,7)+'-15');d.setMonth(d.getMonth()+ +v);const m=iso(d).slice(0,7);aller(m===auj().slice(0,7)?auj():m+'-01')},
 planPlus:()=>{F={m:'plus'};ouvrir('📅 Planning','<div class="faire"><button data-a="planCopie"><span class="ic">📋</span><span><b>Reprendre la semaine d’avant</b><small>Remplit seulement les cases vides</small></span></button><button data-a="planPers"><span class="ic">➕</span><span><b>Ajouter une personne</b><small>Nouvelle collègue ou renfort</small></span></button></div>','<button data-a="fermer">Fermer</button>')},planVoirJ:v=>{S.pj=+v;rendre(true)},
 planCase:v=>depl?bouger(depl,v).catch(()=>{}):caseForm(v),planDepl:()=>{depl=F.c+'~'+F.i;fermer();rendre(true)},planReste:()=>{depl=null;rendre(true)},planOk:()=>savePlan().catch(()=>{}),planJour:(v,b)=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true'),planCopie:()=>copiePlan().catch(()=>info('La semaine d’avant n’a pas pu être reprise. Recommencez.')),planGen:()=>planGen(),planPropose:v=>planPropose(v).catch(()=>{}),pdfPlan:v=>pdfPlan(v),
 planVide:async()=>{const {c,n,i}=F,x=caseP(c,i);fermer();await poserPlan({[c]:{nom:n,j:{[i]:VIDE}}}).catch(()=>{});toast('Case vidée',()=>poserPlan({[c]:{nom:n,j:{[i]:{...VIDE,...x}}}}).catch(()=>{}))},
 planVoir:()=>montrerSemaine(),planMoi:()=>montrerMoi(),planNav:v=>{const m=F?.m;aller(plus(S.date,+v));if(m==='monPlan')montrerMoi();else montrerSemaine()},
 persForm:v=>persForm(v),persSave:()=>persSave().catch(()=>{}),persOff:()=>persOff().catch(()=>{}),jourForm:v=>jourForm(v),jourOk:()=>jourOk().catch(()=>{}),
 planPers:()=>{F={m:'pers'};ouvrir('➕ Ajouter une personne',`<label>Prénom<input id="p_n" maxlength="40" autocomplete="off"></label><label>Section habituelle<select id="n_s">${optsP(LIEUX)}</select></label><p class="mut">Pour qu’elle voie « Mon planning » dans sa session, son compte doit avoir le même prénom.</p>`,'<button data-a="fermer">Annuler</button><button class="main" data-a="persOk">Ajouter</button>')},persOk:()=>persOk().catch(()=>{}),
 copieMenu:async()=>{let n=0;const U=[];for(const d of semaine(S.date)){const av=menus[plus(d,-7)],m=menus[d]||{},p={},u={};if(!av)continue;for(const k of MENU.flatMap(g=>g[1].map(c=>c[0])))if(av[k]&&!m[k]){p[k]=av[k];u[k]='';n++}if(!Object.keys(p).length)continue;if(av.alg?.length){p.alg=ALG.filter(a=>av.alg.includes(a)||m.alg?.includes(a));u.alg=m.alg||[]}await ecrire('menus/'+d,{date:d},p);U.push([d,u])}toast(n?'Cases vides remplies. Vérifiez les allergènes.':'Rien à reprendre',n&&(()=>U.forEach(([d,u])=>ecrire('menus/'+d,{date:d},u))))},
 enc:v=>{const [s,d]=v.split('~'),av=feuilles[s]?.enc??null,j=S.date,n=Math.min(30,Math.max(0,av==null?(+d>0?1:0):av+ +d));if(n===av)return;const pose=x=>{if(S.date===j){feuilles[s]={date:j,section:s,...feuilles[s],enc:x};rendre(true)}};pose(n);return patchF({enc:n},s).catch(()=>pose(av))},
 marche:(v,b)=>db.doc('enfants/'+v).update({marche:b.dataset.i==='1'}).catch(()=>info('Le changement n’a pas été enregistré. Recommencez.')),
 marcheTous:async v=>{const [s,x]=v.split('~'),L=kids.filter(k=>k.section===s&&k.marche==null&&!(k.fin&&k.fin<auj())).map(k=>k.id),met=m=>Promise.all(L.map(id=>db.doc('enfants/'+id).update({marche:m})));try{await met(x==='1');toast('Noté pour '+pl(L.length,'enfant'),()=>met(null).catch(()=>info('Le changement n’a pas été annulé en entier.')))}catch{info('Le changement n’a pas été enregistré en entier. Recommencez.')}},
 regles:()=>{F={m:'regles'};ouvrir('📋 Règles de la crèche',(reg.regles?`<h3>Chez nous</h3><p style="white-space:pre-line;overflow-wrap:anywhere">${esc(reg.regles)}</p>`:'')+REGLES().map(x=>`<div><h3>${x[0]} ${x[1]}</h3><p>${esc(x[2])}</p></div>`).join('')+'<p class="mut">D’après le code de la santé publique (articles R. 2324-27 et R. 2324-42 à R. 2324-46-5) et la foire aux questions du ministère de septembre 2026. En cas de doute, demandez à la PMI. L’application aide à compter : elle ne remplace pas la vérification par la direction.</p>','<button class="main" data-a="fermer">Fermer</button>')},
 fiche:v=>enfantForm(v),sexe:(v,b)=>db.doc('enfants/'+v).update({sexe:b.dataset.i}).catch(()=>info('Le changement n’a pas été enregistré. Recommencez.')),absence:absForm,
 saveKid:async()=>{const g=n=>$('k_'+n).value.trim(),sem={};if(!g('prenom')||!g('nom'))return bloc('Le prénom et le nom sont nécessaires.');for(const d of[1,2,3,4,5])if($('k_j'+d).getAttribute('aria-pressed')==='true')sem[d]=[g('a'+d),g('b'+d)];
  if(g('debut')&&g('fin')&&g('fin')<g('debut'))return bloc('Le dernier jour est avant le premier.');
  const o={semaine:sem,biberon:$('k_biberon').getAttribute('aria-pressed')==='true'};for(const n of['prenom','nom','sexe','section','allergies','regime','pai','debut','fin'])o[n]=g(n);const km=$('k_mails')?.value.trim()??kid(F.id)?.mails;if(km)o.mails=km;if(g('marche'))o.marche=g('marche')==='1';
  const id=F.id||uid();try{await db.doc('enfants/'+id).set(o);fermer();toast('Fiche enregistrée')}catch{bloc('La fiche n’a pas été enregistrée. Recommencez.')}},
 saveAbs:async()=>{const id=$('a_k').value,t=$('a_t').value,d=$('a_d').value,f=$('a_f').value;if(!d||!f||f<d)return bloc('Vérifiez les dates.');const L=[];for(let x=d;x<=f;x=plus(x,1)){if(kid(id).semaine?.[D(x).getDay()]&&!(t&&fermeLe(x)))L.push(x);if(L.length>60)return bloc('60 jours au maximum à la fois.')}
  if(!L.length)return bloc('L’enfant n’est pas prévu sur cette période.');$('df').innerHTML='<p>Enregistrement…</p>';try{for(const x of L)await patchJ(id,{abs:t||null},x);absC={};rendre(true);fermer();toast(L.length+' jour'+(L.length>1?'s':'')+(t?' d’absence noté':' rétabli')+(L.length>1?'s':''))}catch{absForm();bloc('L’absence n’a pas été enregistrée en entier. Recommencez.')}},
 saveReg:async()=>{const noms=$('rn').value.split('\n').map(s=>s.trim()).filter(Boolean);const pn=Math.round(+$('rp').value);await ecrire('reglages/general',{},{ratio:$('rt').value,places:pn>0?pn:0,regles:$('rg').value.trim(),noms,fievre:+$('rf').value||38,selles:+$('rs').value||2,resp:$('rr').value.trim(),dpo:$('rd').value.trim(),ans:Math.min(3,Math.max(0,+$('ra').value||0))});toast('Réglages enregistrés')},
 pdf:v=>pdf(v),
 docs:v=>docs(v),ajP:v=>v==='pers'?garde(()=>pieceForm(v)):pieceForm(v),ouvrirP:v=>voirP(v),fermerVoir:()=>$('vf').close(),
 togP:(v,b)=>{F.v.aut=!F.v.aut;b.setAttribute('aria-pressed',F.v.aut)},
 retourP:()=>revenir(),saveP:()=>saveP(),
 supprP:async(v,b)=>{if(!dirOK)return garde(()=>{});if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmer la suppression définitive';return}const p=pieces.find(p=>p.id===v),k=p.enfant;try{await jeter(p);await new Promise(r=>setTimeout(r,150));docs(k)}catch{bloc('Le document n’a pas pu être supprimé. Recommencez.')}},
 copie:()=>copie($('gk').value),
 reprendreF:()=>garde(()=>$('imp').click()),importer:(v,b)=>importer(b),
 exporter:v=>{const av=dirOK;dirOK=false;garde(()=>exporter(v),()=>{dirOK=av})},
 effacer:v=>{const id=v||$('gk').value,k=kid(id);F={m:'eff',id};ouvrir('Effacer le dossier',`<p>La fiche, toutes les transmissions, les ordonnances et les autorisations de <b>${esc(k.prenom+' '+k.nom)}</b> seront effacées. C’est définitif.</p><label>Pour confirmer, écrivez le nom de famille<input id="e_n" autocomplete="off"></label>`,'<button data-a="fermer">Annuler</button><button class="danger" data-a="effOk">Effacer définitivement</button>')},
 effOk:async()=>{const id=F.id,k=kid(id);if($('e_n').value.trim().toLowerCase()!==k.nom.toLowerCase())return bloc('Le nom ne correspond pas.','e_n');$('df').innerHTML='<p role="status">Effacement en cours, ne fermez pas la page…</p>';
  try{for(const p of pieces.filter(p=>p.enfant===id))await jeter(p);for(const j of await toutLire(id))await db.doc(jp(j.date,id)).delete();await db.doc('enfants/'+id).delete();fermer();toast('Dossier effacé')}catch{F={m:'eff',id};$('df').innerHTML='<button data-a="fermer">Fermer</button><button class="danger" data-a="effOk">Reprendre l’effacement</button>';bloc('Tout n’a pas été effacé. Reprenez l’effacement.')}},
 confid:()=>{F={m:'c'};ouvrir('🔒 Confidentialité et accessibilité',`<h3>Pourquoi ces informations</h3><p>Suivre la journée, la santé et la sécurité de chaque enfant, et la raconter à ses parents. Notez seulement ce qui est utile à l’enfant, sans jugement sur la famille.</p><h3>Qui y a accès</h3><p>${LOC?'Les personnes qui ont un compte créé par la direction, et elles seules. La cuisine ne voit que ce qui sert aux repas.':'Les personnes invitées par la direction, et elles seules.'} La cuisine utilise les prénoms, les allergies et les régimes pour préparer les repas. Ne prêtez pas votre accès et masquez l’écran quand vous quittez la tablette. Il se masque aussi après 5 minutes sans activité. L’espace Direction et l’ajout de personnes autorisées demandent un ${LOC?'compte de direction':'code'}.</p><h3>Prénoms de l’équipe</h3><p>Le prénom de la personne qui note est gardé avec chaque note, pour savoir à qui poser une question. Il est visible par l’équipe et la direction, pas sur la fiche des parents. Chaque membre de l’équipe doit en être informé.</p><h3>Où elles sont</h3><p>${DEMO?'Dans cette maquette, rien n’est enregistré et les enfants sont inventés.':LOC?.enLigne?'Les données sont enregistrées sur le serveur de l’hébergeur choisi par le gestionnaire. La connexion est chiffrée.':LOC?.internet?'Les données sont enregistrées sur l’ordinateur de la crèche. On peut les consulter depuis Internet, avec un compte et une connexion chiffrée.':LOC?'Les données sont enregistrées sur l’ordinateur de la crèche. Elles ne sortent pas de son réseau.':'Les données sont enregistrées dans Claude, le service d’Anthropic qui héberge cette application.'} La page n’utilise ni publicité, ni mesure d’audience, ni police ou script d’un autre site.</p><h3>Combien de temps</h3><p>Au plus ${esc(reg.ans??3)} an(s) après le départ de l’enfant. La direction efface ensuite le dossier.</p><h3>Droits des parents</h3><p>Ils peuvent demander à voir, corriger ou effacer les informations de leur enfant. Responsable : ${esc(reg.resp)||'<b>à compléter dans Direction, Réglages</b>'}. Contact : ${esc(reg.dpo)||'<b>à compléter dans Direction, Réglages</b>'}. Ils peuvent aussi s’adresser à la CNIL (cnil.fr).</p><h3>Accessibilité</h3><p>L’application est conçue pour suivre les règles WCAG 2.2, niveau AA : clavier, lecteur d’écran, zoom, contrastes et grandes touches. Une difficulté ? Signalez-la à la direction.</p>`,'<button class="main" data-a="fermer">Fermer</button>')},
 masquer:()=>{dirOK=false;if($('dlg').open)relacher=true;else qui=quiDef();if($('cd').open)$('cd').close();if(!$('voile').open)$('voile').showModal()},reprendre:()=>{if(S.sec!=='Direction'){$('voile').close();return rendre()}garde(()=>$('voile').close(),()=>{S.sec='Moussaillons';if($('dlg').open)$('dlg').close();$('voile').close();rendre(true)})},
 vu:(v,b)=>patchJ(v,{vu:{[b.dataset.i]:now()}}).then(()=>toast('Alerte marquée comme vue',()=>patchJ(v,{vu:{[b.dataset.i]:null}}))),
 verrou:()=>{dirOK=false;if(S.dir==='cpt')S.dir='jour';S.sec='Moussaillons';S.kid=null;rendre(true);toast('Direction verrouillée')},changeCode:()=>codeForm('creer',()=>toast('Code changé')),
 oubli:()=>codeForm('creer',cible,sinon),annuleCode:()=>{const f=sinon;cible=sinon=null;$('cd').close();f?.()}
};
/* ---------- Code de la direction ----------
   Le code n'est jamais enregistré : seule une empreinte (PBKDF2) l'est.
   Il protège l'écran d'une tablette partagée ; les droits d'accès aux données se règlent dans le partage de l'application. */
let dirOK=!!DEMO?.dir||!!(window.LOCAL?.frais&&LOCAL.role==='direction'),cible=null,sinon=null,acces,proprio=null,essais=0,bloque=0;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const empreinte=async(code,sel)=>{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(sel),iterations:250000},k,256))};
const garde=(ok,non)=>{if(DEMO)dirOK=true;if(dirOK)return ok();if(acces===undefined)return toast('Les données ne sont pas encore chargées. Réessayez dans un instant.');codeForm(acces?.h?'entrer':'creer',ok,non)};
const codeForm=(m,ok,non)=>{cible=ok;sinon=non||null;const nouv=m==='creer',c=(id,l,ac)=>`<label>${l}<input id="${id}" type="password" autocomplete="${ac}" minlength="5" maxlength="40"></label>`;
 const interdit=nouv&&!dirOK&&proprio===false;
 $('cf').dataset.m=m;$('cf').innerHTML=`<h2 id="ct">🔒 ${nouv?(acces?.h?'Nouveau code de la direction':'Créer le code de la direction'):'Espace réservé à la direction'}</h2><p id="ce" class="warn" role="alert" hidden></p>${interdit?'<p>Seule la personne qui possède l’application peut créer le code.</p>':nouv?'<p>5 caractères au minimum : chiffres, lettres ou les deux. Ne le notez pas sur la tablette et ne réutilisez pas un autre mot de passe.</p>'+c('c1','Nouveau code','new-password')+c('c2','Le même code, encore une fois','new-password'):`<p>${LOC?'Entrez votre mot de passe.':'Entrez le code de la direction.'}</p>`+c('c1',LOC?'Mot de passe':'Code','current-password')}
 <div class="row"><button type="button" data-a="annuleCode">Annuler</button>${interdit?'':`<button class="main" type="submit">${nouv?'Enregistrer le code':'Ouvrir'}</button>`}</div>${!nouv&&proprio&&!LOC?'<button type="button" data-a="oubli">Code oublié ? En créer un nouveau</button>':''}`;
 deco($('cf'));if(!$('cd').open)$('cd').showModal();$('c1')?.focus()};
const errC=t=>{const e=$('ce');e.hidden=false;e.textContent=t;const i=$('c1');i.setAttribute('aria-invalid','true');i.setAttribute('aria-describedby','ce');i.focus()};
$('cf').addEventListener('submit',async e=>{e.preventDefault();const m=$('cf').dataset.m,a=$('c1').value,b=e.submitter;if(!b||b.disabled)return;
 if(m==='entrer'&&Date.now()<bloque)return errC('Trop d’essais. Réessayez dans '+Math.ceil((bloque-Date.now())/1000)+' secondes.');
 if(m==='creer'){if(a.length<5)return errC('Le code doit avoir au moins 5 caractères.');if(/^(.)\1+$/.test(a)||'0123456789 9876543210 azertyuiop'.includes(a.toLowerCase()))return errC('Ce code est trop facile à deviner.');if(a!==$('c2').value)return errC('Les deux codes sont différents.')}
 b.disabled=true;try{
  if(m==='creer'){const sel=hex(crypto.getRandomValues(new Uint8Array(16))),n={sel,h:await empreinte(a,sel)};await db.doc('reglages/acces').set(n);acces=n}
  else if(LOC?!await LOC.verif(a):await empreinte(a,acces.sel)!==acces.h){if(++essais>=5){essais=0;bloque=Date.now()+60000;errC('Code faux 5 fois. Attendez une minute.')}else errC('Ce n’est pas le bon code.');$('c1').value='';b.disabled=false;return}
  essais=0;dirOK=true;const f=cible;cible=sinon=null;$('cd').close();f?.()
 }catch{errC(m==='creer'?'Le code n’a pas été enregistré. Vérifiez la connexion et vos droits.':'Le code n’a pas pu être vérifié. Réessayez.')}b.disabled=false});
$('cd').addEventListener('cancel',e=>{e.preventDefault();A.annuleCode()});$('cd').addEventListener('close',()=>{$('cf').innerHTML=''});
let jourA=auj();setInterval(()=>{const d=auj();if(d!==jourA){const suivait=S.date===jourA;jourA=d;if(db)suivait?aller(d):abonner()}else if(pret&&!$('dlg').open&&nbAl()!==nbA)rendre()},60000);
/* ---------- Ordonnances et personnes autorisées ---------- */
const jeter=async p=>{if(p.fichier){if(!as)throw{code:'not_granted'};await as.delete(p.fichier.id)}await db.doc('pieces/'+p.id).delete()};
const dfr=d=>D(d).toLocaleDateString('fr-FR');
const docs=id=>{const k=kid(id);F={m:'docs',kid:id};const li=p=>`<li style="flex-wrap:wrap"><span><b>${esc(p.nom)}</b>${p.type==='pers'?', '+esc(p.lien)+(p.tel?', '+esc(p.tel):''):p.dose?', '+esc(p.dose):''}<br><span class="mut">${p.fin?(p.fin<auj()?'Expiré depuis le ':'Valable jusqu’au ')+dfr(p.fin):'Sans date de fin'}</span></span><span class="row"><button data-a="ouvrirP" data-v="${esc(p.id)}" aria-label="Voir ${esc(p.nom)}">👁️ Voir</button>${as&&peut?`<button class="danger" data-a="supprP" data-v="${esc(p.id)}" aria-label="Supprimer ${esc(p.nom)}">Supprimer</button>`:''}</span></li>`;
 const bl=(t,ti,v,b)=>`<h3>${ti}</h3>${pcs(id,t).length?`<ul class="lst">${pcs(id,t).map(li).join('')}</ul>`:`<p class="mut">${v}</p>`}${as&&(peut||t==='ord')?`<button data-a="ajP" data-v="${t}">📜 ${b}</button>`:''}`;
 ouvrir('📜 Documents · '+k.prenom,bl('ord','Ordonnances','Aucune ordonnance jointe.','Joindre une ordonnance')+bl('pers','Personnes autorisées à venir le chercher','Aucune personne enregistrée : seuls les parents peuvent venir.','Ajouter une personne autorisée')+(as?'':'<p class="warn">Seules les personnes qui ont le droit de modifier l’application peuvent joindre un document.</p>'),'<button class="main" data-a="fermer">Terminé</button>')};
const pieceForm=type=>{const avant=F.m==='un'?F:null,id=F.kid,o=type==='ord';F={m:'piece',type,kid:id,avant,v:{}};
 const i=(k,l,ty='text',x='')=>`<label>${l}<input id="f_${k}" data-k="${k}" type="${ty}" ${x}></label>`,ob=' <span class="mut">(obligatoire)</span>';
 ouvrir((o?'📄 Ordonnance · ':'🧑 Personne autorisée · ')+kid(id).prenom,(o?i('nom','Médicament prescrit'+ob)+i('dose','Dose et moments')+i('fin','Valable jusqu’au'+ob,'date'):i('nom','Nom et prénom'+ob)+i('lien','Lien avec l’enfant'+ob)+i('tel','Téléphone','tel')+i('fin','Valable jusqu’au (vide si sans limite)','date'))
 +`<label>${o?'Ordonnance scannée ou photographiée':'Autorisation signée par les parents'}${ob}<input type="file" id="f_file" accept=".pdf,.jpg,.jpeg,.png,.webp"></label><p class="mut">PDF, JPG ou PNG, 10 Mo au maximum.</p><div class="chips"><button data-a="togP" data-k="aut" aria-pressed="false">✍️ ${o?'Les parents ont autorisé par écrit la prise du médicament':'La fiche est signée par les parents'}</button></div>`,'<button data-a="retourP">Annuler</button><button class="main" data-a="saveP">Enregistrer</button>')};
const revenir=nv=>{const {avant,kid:id,type}=F;if(!avant)return docs(id);F=avant;if(nv){if(type==='ord')Object.assign(F.v,{ord:nv.id,nom:nv.nom,dose:nv.dose||F.v.dose});else F.v.pid=nv.id}montrer()};
const saveP=async()=>{const {type,kid:id,v}=F,o=type==='ord',f=$('f_file').files[0],x=n=>(v[n]||'').trim();
 if(!x('nom'))return bloc(o?'Indiquez le médicament.':'Indiquez le nom de la personne.','nom');if(!o&&!x('lien'))return bloc('Indiquez le lien avec l’enfant.','lien');
 if(o&&!v.fin)return bloc('Indiquez la date de fin de l’ordonnance.','fin');if(v.fin&&v.fin<auj())return bloc('Ce document n’est plus valable à cette date.','fin');
 if(!f)return bloc('Choisissez le fichier sur l’ordinateur.','file');
 const ty=typeF(f);
 if(!ty)return bloc('Ce format n’est pas accepté : choisissez un PDF, un JPG ou un PNG.','file');if(f.size>10485760)return bloc('Le fichier dépasse 10 Mo.','file');
 if(!v.aut)return bloc(o?'L’autorisation écrite des parents est nécessaire.':'La fiche doit être signée par les parents.','aut');
 const moi=F,pied=$('df').innerHTML;$('df').innerHTML='<p role="status">Envoi du document…</p>';let a;
 try{a=await as.upload(f,{type:ty});const p={type,enfant:id,nom:x('nom'),dose:x('dose'),lien:x('lien'),tel:x('tel'),fin:v.fin||'',aut:true,ajoute:auj(),fichier:{id:a.id,type:ty}},pid=uid();await db.doc('pieces/'+pid).set(p);if(!pieces.some(q=>q.id===pid))pieces.push({...p,id:pid});if(F===moi)revenir({...p,id:pid});toast('Document enregistré')}
 catch(e){if(a)as.delete(a.id).catch(()=>{});if(F!==moi)return info('Le document n’a pas été enregistré.');$('df').innerHTML=pied;bloc(e.code==='unsupported_type'?'Ce fichier est refusé. '+(e.message||''):e.code==='quota_or_state'?'L’espace de stockage est plein.':'Le document n’a pas été enregistré. Vérifiez la connexion et recommencez.','file')}};
const voirP=id=>{const p=pieces.find(p=>p.id===id);return p?.fichier&&voirDoc((p.type==='ord'?'Ordonnance : ':'Autorisation : ')+p.nom,p.fichier)};
const voirDoc=async(t,f)=>{let u;try{u=DEMO?DEMO.url(f.id):LOC?.url?await LOC.url(f.id):'/_blob/'+encodeURIComponent(f.id)}catch{return toast('Le document n’a pas pu être ouvert. Recommencez.')}$('vt').textContent=t;
 $('vb').innerHTML=(f.type==='application/pdf'?'':`<img src="${u}" alt="${esc(t)}, document numérisé">`)+`<p style="margin-top:12px"><a class="btn" href="${u}" target="_blank" rel="noopener">Ouvrir le document dans un nouvel onglet</a></p>`;$('vf').showModal()};
/* ---------- Droits des parents ---------- */
const toutLire=async id=>{const L=[],f=D(auj().slice(0,7)+'-01');f.setMonth(f.getMonth()+13);for(const d=D('2026-12-01');d<f;d.setMonth(d.getMonth()+1)){const s=await db.collection(mois(iso(d))+'/jours').where('enfant','==',id).get();L.push(...s.docs.map(x=>x.data()))}return L.sort((a,b)=>a.date.localeCompare(b.date))};
/* ---------- Export ---------- */
const toutMois=async nom=>{const L=[],f=D(auj().slice(0,7)+'-01');f.setMonth(f.getMonth()+13);for(const d=D('2026-12-01');d<f;d.setMonth(d.getMonth()+1)){const s=await db.collection(mois(iso(d))+'/'+nom).get();if(s.metadata.fromCache)throw{code:'unavailable'};L.push(...s.docs.map(x=>x.data()))}return L.sort((a,b)=>a.date.localeCompare(b.date))};
/* Point-virgule et BOM : Excel en français ouvre le fichier directement. L'apostrophe empêche Excel de lire un texte comme une formule. */
const csv=L=>'\uFEFF'+L.map(l=>l.map(x=>{let t=String(x??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t;return'"'+t.replace(/"/g,'""')+'"'}).join(';')).join('\r\n')+'\r\n';
const exporter=async q=>{if(!dl)return toast('L’export n’est pas disponible ici : ouvrez l’application dans un navigateur.');toast('Préparation de l’export…');
 try{const fr=d=>d?d.split('-').reverse().join('/'):'',nk=id=>{const k=kid(id);return[k?.prenom||'(dossier effacé)',k?.nom||'']};let nomF,data,n;
  if(q==='enfants'){n=kids.length;nomF='Enfants.csv';data=csv([['Prénom','Nom','Fille ou garçon','Section','Marche',...JOURS.slice(1).flatMap(j=>[j+' arrivée',j+' départ']),'Biberon','Allergies','Régime','PAI','Premier jour','Dernier jour','Documents joints'],...kids.map(k=>[k.prenom,k.nom,{F:'Fille',G:'Garçon'}[k.sexe],k.section,k.marche==null?'':k.marche?'oui':'non',...[1,2,3,4,5].flatMap(d=>k.semaine?.[d]?k.semaine[d].map(x=>x||'à préciser'):['','']),k.biberon?'oui':'',k.allergies,k.regime,k.pai,fr(k.debut),fr(k.fin),pieces.filter(p=>p.enfant===k.id).map(p=>(p.type==='ord'?'Ordonnance ':'Personne autorisée ')+p.nom+(p.lien?' ('+p.lien+')':'')+(p.fin?', valable jusqu’au '+fr(p.fin):'')).join(' ; ')])])}
  else if(q==='menus'){const M=Object.values(menus).sort((a,b)=>a.date.localeCompare(b.date));n=M.length;nomF='Menus.csv';data=csv([['Date',...MENU.flatMap(g=>g[1].map(c=>g[0]+', '+c[1])),'Allergènes'],...M.map(m=>[fr(m.date),...SUITE.map(k=>m[k]),(m.alg||[]).join(', ')])])}
  else{const Jn=await toutMois('jours');
   if(q==='notes'){const R=[];for(const j of Jn){const a=[fr(j.date),j.section,...nk(j.enfant)],l=(t,he,x,p,m,i)=>R.push([...a,t,he||'',x,p||'',m||'',i?'oui':'']);if(j.abs)l('Absence','',j.abs);if(j.ar)l('Arrivée',j.ar,'',j.arq);for(const v of evs(j))if(T[v.t])l(T[v.t].l,v.h,dit(v.t,v),v.qp,v.mp,v.int);if(j.dep&&!j.ev?.soir)l('Départ',j.dep,'')}n=R.length;nomF='Transmissions.csv';data=csv([['Date','Section','Prénom','Nom','Type','Heure','Détail','Noté par','Modifié par','Réservé à l’équipe'],...R])}
   else{const Fe=await toutMois('feuilles'),Pl=PLAN?(await db.collection('reglages').get()).docs.filter(d=>d.id.startsWith('planning-')).map(d=>d.data()):[];n=Jn.length;nomF='Tout.json';data=JSON.stringify({application:'Poisson d’Avril, transmissions',format:1,exporte_le:auj()+' '+now(),enfants:kids,journees:Jn,equipes:Fe,menus:Object.values(menus),plannings:Pl,personnel:eqp,documents:pieces.map(({fichier,...p})=>p),reglages:reg},null,1)}}
  if(!n)return toast('Il n’y a encore rien à exporter ici.');
  await dl.save({filename:'Poisson d Avril '+auj()+' '+nomF,data:new Blob([data],{type:nomF.endsWith('json')?'application/json':'text/csv;charset=utf-8'})});LOC?.trace?.();toast('Export prêt : '+n+(q==='notes'?' lignes':q==='enfants'?' enfants':q==='menus'?' jours de menus':' journées d’enfants'))
 }catch(e){toast(e?.code==='declined'?'Export annulé':'L’export n’a pas pu être fait. Recommencez.')}};
/* ---------- Reprise d'un export ---------- */
const lireExport=(x,la=[])=>{const id=v=>typeof v==='string'&&/^[\w-]{1,80}$/.test(v),jr=v=>typeof v==='string'&&/^20\d\d-\d\d-\d\d$/.test(v),se=v=>SEC.some(s=>s[0]===v),L=k=>Array.isArray(x[k])?x[k].filter(o=>o&&typeof o==='object'):[],sans=({id,vieux,...o})=>o;
 if(x?.format!==1||!Array.isArray(x.enfants))throw 0;
 /* Un enfant déjà ici sous un autre numéro (saisi deux fois) est reconnu à son nom : ses journées rejoignent sa fiche */
 const cn=k=>cleA((k.prenom+' '+k.nom).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()),ici=new Set(la.map(k=>k.id)),par=new Map(la.map(k=>[cn(k),k.id])),E=L('enfants').filter(k=>id(k.id)&&se(k.section)&&typeof k.prenom==='string'&&typeof k.nom==='string').map(k=>({...k,vieux:k.id,id:ici.has(k.id)?k.id:par.get(cn(k))||k.id})),vers=new Map(E.map(k=>[k.vieux,k.id])),ne=o=>({...o,enfant:vers.get(o.enfant)||o.enfant}),R=[...E.map(k=>['enfants/'+k.id,sans(k),'enfant']),
  ...L('journees').filter(j=>jr(j.date)&&id(j.enfant)&&se(j.section)).map(ne).map(j=>[jp(j.date,j.enfant),j,'journée']),
  ...L('equipes').filter(f=>jr(f.date)&&se(f.section)).map(f=>[mois(f.date)+'/feuilles/'+f.date+'~'+f.section,f,'feuille']),
  ...L('menus').filter(m=>jr(m.date)).map(m=>['menus/'+m.date,m,'menu']),
  ...L('documents').filter(p=>id(p.id)&&id(p.enfant)&&['ord','pers'].includes(p.type)&&typeof p.nom==='string').map(ne).map(p=>['pieces/'+p.id,sans(p),'document'])];
 R.push(...L('plannings').filter(s=>jr(s.lundi)&&s.p&&typeof s.p==='object').map(s=>[planP(s.lundi),s,'planning']));
 const EQ=x.personnel&&typeof x.personnel==='object'?Object.entries(x.personnel).filter(([c,f])=>f&&typeof f.nom==='string'&&cleA(c)===c):[];if(EQ.length)R.push(['reglages/equipe',{p:Object.fromEntries(EQ)},'équipe']);
 if(x.reglages&&typeof x.reglages==='object'&&Object.keys(x.reglages).length)R.push(['reglages/general',x.reglages,'réglages']);
 return{R,ecart:['enfants','journees','equipes','menus','documents','plannings'].reduce((n,k)=>n+(Array.isArray(x[k])?x[k].length:0),0)-R.filter(r=>!['réglages','équipe'].includes(r[2])).length}};
const trier=async R=>{const cols=[...new Set(R.map(r=>r[0].slice(0,r[0].lastIndexOf('/'))))],la=new Set;for(const c of cols){const s=await db.collection(c).get();if(s.metadata.fromCache)throw 0;s.docs.forEach(d=>la.add(c+'/'+d.id))}return R.filter(r=>!la.has(r[0]))};
const compte=R=>[['enfant','enfants'],['journée','journées'],['feuille','feuilles d’équipe'],['menu','menus'],['planning','plannings'],['équipe','équipes'],['document','documents, sans leur photo ou PDF'],['réglages','réglages']].map(([a,b])=>[R.filter(r=>r[2]===a).length,b,a]).filter(x=>x[0]).map(x=>x[1]==='réglages'?'les réglages':x[0]+' '+(x[0]>1?x[1]:x[2])).join(', ');
const choisirExport=async f=>{let x;try{if(f.size>5e7)throw 0;x=lireExport(JSON.parse(await f.text()),kids)}catch{return info('Ce fichier n’est pas un export « Tout en un fichier (JSON) » de l’application.')}
 let N;try{N=await trier(x.R)}catch{return info('Les données déjà en ligne n’ont pas pu être vérifiées. Rien n’a été ajouté, recommencez.')}
 const deja=x.R.length-N.length;F={m:'imp',N};ouvrir('📥 Reprendre des données',`<p>${N.length?'À ajouter : <b>'+esc(compte(N))+'</b>.':'Tout ce qui est dans ce fichier est déjà ici.'}</p>${deja&&N.length?`<p>${deja} élément(s) déjà ici : laissés tels quels.</p>`:''}${x.ecart?`<p class="warn">${x.ecart} élément(s) du fichier sont illisibles et ne seront pas repris.</p>`:''}`,'<button data-a="fermer">Annuler</button>'+(N.length?'<button class="main" data-a="importer">Ajouter</button>':''))};
const importer=async b=>{const N=F.N;b.disabled=true;b.textContent='Ajout en cours…';let n=0;try{for(let i=0;i<N.length;i+=8){await Promise.all(N.slice(i,i+8).map(r=>db.doc(r[0]).set(r[1])));n+=Math.min(8,N.length-i)}LOC?.trace?.('données reprises : '+compte(N));fermer();toast('Données ajoutées : '+compte(N))}catch{fermer();info('L’ajout s’est arrêté en route. Reprenez le même fichier : seul ce qui manque sera ajouté.')}};
const copie=async id=>{if(!dl||!window.jspdf)return toast('La copie n’est pas disponible ici.');const k=kid(id);toast('Préparation de la copie…');let J;try{J=await toutLire(id)}catch{return toast('Le dossier n’a pas pu être lu en entier. Recommencez.')}
 const P=new window.jspdf.jsPDF();P.setFontSize(18);P.text(net('Dossier de '+k.prenom+' '+k.nom),14,18);
 P.autoTable({startY:26,theme:'plain',body:[['Section',k.section],['Fille ou garçon',{F:'Fille',G:'Garçon'}[k.sexe]],['Marche',k.marche==null?'':k.marche?'oui':'pas encore'],['Jours habituels',Object.entries(k.semaine||{}).map(([d,p])=>JOURS[d]+' '+h(p[0])+' - '+h(p[1])).join(', ')],['Allergies',k.allergies],['Régime',k.regime],['PAI',k.pai],['Dernier jour',k.fin&&dfr(k.fin)],['Documents joints',pieces.filter(p=>p.enfant===id).map(p=>(p.type==='ord'?'Ordonnance ':'Personne autorisée ')+p.nom+[p.dose,p.lien,p.tel].filter(Boolean).map(x=>', '+x).join('')).join('\n')]].map(r=>r.map(x=>net(x||'-')))});
 P.autoTable({startY:P.lastAutoTable.finalY+6,head:[['Date','Transmissions']],body:J.map(j=>[dfr(j.date),net([j.abs,j.ar&&'Arrivée '+h(j.ar),...evs(j).filter(v=>T[v.t]).map(v=>(v.h?h(v.h)+' ':'')+dit(v.t,v)+(v.int?' [équipe]':'')),j.dep&&'Départ '+h(j.dep)].filter(Boolean).join('\n'))])});
 try{await dl.save({filename:'Dossier '+k.prenom+' '+auj()+'.pdf',data:P.output('blob')});toast('Copie prête')}catch{toast('La copie n’a pas été enregistrée')}};
let veille;const actif=()=>{clearTimeout(veille);veille=setTimeout(()=>A.masquer(),3e5)};for(const e of['pointerdown','keydown','scroll'])addEventListener(e,actif,true);actif();
$('voile').addEventListener('cancel',e=>e.preventDefault());

const dodo=lever=>{const W=[];for(const id of F.l){const s=evs(jours[id]).filter(x=>x.t==='sieste'),d=s.find(x=>!x.f&&x.q!=='pas dormi');if(lever&&d){const{id:e,...r}=d;W.push(poser(id,e,{...r,f:now()}))}if(!lever&&!d&&(S.sec==='Moussaillons'||!s.length))W.push(poser(id,uid(),{t:'sieste',h:now()}))}Promise.all(W).then(()=>F&&montrer()).catch(()=>{})};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const r=A[b.dataset.a](b.dataset.v,b);r?.catch?.(()=>{})});
document.addEventListener('input',e=>{const k=e.target.dataset.k;if(!k||!F)return;let v=e.target.value;if(e.target.dataset.n){v=v===''?null:parseFloat(v.replace(',','.'));if(Number.isNaN(v))v=null}F.v[k]=v;if(k==='h'){F.auto=false;F.ht=true}});
document.addEventListener('change',e=>{const i=e.target.id,v=e.target.value;if(i==='date'&&v)aller(v);if(i==='quiSel'){if(v==='+'){e.target.value=qui;quiForm(null)}else if(v)choisirQui(v);else{qui='';rendre(true)}}if(i==='infos')patchF({infos:v}).catch(()=>{});if(i==='ar')patchJ(S.kid,{[i]:v||null}).catch(()=>{});if(i==='p_s')majPlan();if(i==='g_t'||i==='g_p')majMsg();if(i==='e_x'||i==='e_s'||i==='e_t')majPers();if(i==='imp'&&e.target.files[0]){const f=e.target.files[0];e.target.value='';e.target.blur();choisirExport(f)}if(i==='hk'){e.target.blur();chercher(v)}});

/* ---------- PDF ---------- */
const net=s=>String(s??'').replace(/[’‘]/g,"'").replace(/œ/g,'oe').replace(/−|–/g,'-').replace(/[\u202f\u00a0]/g,' ');
const pdf=async q=>{if(!dl||!window.jspdf)return toast(dl?'Le module d’impression n’est pas chargé. Réessayez.':'L’impression n’est pas disponible ici : ouvrez l’application connecté à votre compte.');
 const P=new window.jspdf.jsPDF({orientation:q==='fiche'?'portrait':'landscape',format:'a4'}),col=s=>{const c=SEC.find(x=>x[0]===s)[2];return[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))};
 const tete=(s,t)=>{P.setFillColor(...col(s));P.roundedRect(8,7,50,10,2,2,'F');P.setTextColor(0);P.setFont('helvetica','bold');P.setFontSize(14);P.text(s,33,13.8,{align:'center'});P.text(t,P.internal.pageSize.width/2,13.8,{align:'center'});P.setFontSize(12);P.text(net(long(S.date)),P.internal.pageSize.width-8,13.8,{align:'right'})};
 if(q==='fiche'){const k=kid(S.kid),R=resume(jours[k.id]);P.setFillColor(...col(k.section));P.rect(0,0,210,36,'F');P.setFont('helvetica','bold');P.setFontSize(22);P.text(net(k.prenom+' '+k.nom),16,17);P.setFontSize(12);P.setFont('helvetica','normal');P.text(net('Poisson d’Avril, '+k.section+', '+long(S.date)),16,27);
  P.autoTable({startY:44,theme:'plain',body:[...R.filter(r=>!r[2]).map(r=>[net(r[1])]),...(R.some(r=>r[2])?[[{content:'Santé',styles:{fontStyle:'bold',fontSize:14}}]]:[]),...R.filter(r=>r[2]).map(r=>[net(r[1])])],styles:{fontSize:12.5,cellPadding:{top:2.6,bottom:2.6,left:2,right:2},lineColor:210,lineWidth:{bottom:.2}},margin:{left:14,right:14}})}
 else{const SS=q==='toutes'||q==='vierges'?SEC.map(s=>s[0]):[S.sec];SS.forEach((s,n)=>{if(n)P.addPage();
  if(q[0]==='v')vierge(P,s,tete,col);
  else{const L=liste(s),tx=(j,ts)=>evs(j).filter(v=>ts.includes(v.t)).map(v=>(v.h&&v.t!=='sieste'?h(v.h)+' ':'')+dit(v.t,v)+(v.int?' [équipe]':'')+(v.qp?' ('+v.qp+')':'')).join('\n'),f=feuilles[s]||{};
   P.autoTable({startY:21,margin:{left:8,right:8,top:21,bottom:10},rowPageBreak:'avoid',didDrawPage:()=>tete(s,'Feuille de transmission'),head:[['Enfant','Matin (parents)','Repas','Siestes','Changes','Santé','Activités, à noter, départ']],
   body:L.map(k=>{const j=jours[k.id],n=k.prenom+' '+k.nom+'\n'+horaire(prevu(k))+(j?.ar?'\nArrivée '+h(j.ar):'')+(j?.dep?'\nDépart '+h(j.dep):'')+(badges(k).length?'\n'+badges(k).map(b=>b.replace(/^\S+ /,'')).join('\n'):'');return j?.abs?[net(n),{content:net(j.abs).toUpperCase(),colSpan:6,styles:{halign:'center',valign:'middle',fontStyle:'bold',fontSize:13}}]:[n,tx(j,['matin']),tx(j,['bib','dej','gou']),tx(j,['sieste']),tx(j,['change']),tx(j,['temp','soin','symp','medic','chute']),tx(j,['acti','hum','note','refus','soir'])].map(net)}),
   styles:{fontSize:8.5,cellPadding:1.8,lineColor:90,lineWidth:.2,textColor:20,minCellHeight:16},headStyles:{fillColor:col(s),textColor:20,halign:'center',minCellHeight:7},alternateRowStyles:{fillColor:255},columnStyles:{0:{cellWidth:42,fontStyle:'bold'}},didParseCell:c=>{if(c.section==='body'&&c.column.index===0)c.cell.styles.textColor=encre(L[c.row.index])}});
   P.setFont('helvetica','normal');P.setFontSize(9);const t=P.splitTextToSize(net('Rempli par : '+signe(f)+'     Infos pour l’équipe : '+(f.infos||'')),278);let y=P.lastAutoTable.finalY+7;if(y+t.length*4>204){P.addPage();tete(s,'Feuille de transmission');y=28}P.text(t,8,y)}})}
 const nomf={fiche:'Fiche '+(S.kid?kid(S.kid).prenom:''),remplie:'Transmission '+S.sec,vierge:'Feuille vierge '+S.sec,toutes:'Transmissions 3 sections',vierges:'Feuilles vierges 3 sections'}[q]+' '+S.date+'.pdf';
 try{await dl.save({filename:nomf,data:P.output('blob')});toast('PDF prêt à imprimer')}catch{toast('Le PDF n’a pas été enregistré')}};
/* Feuille de secours : 4 enfants par page pour des cases plus grandes ; # dessine une case à cocher */
const encre=k=>k?.sexe==='F'?[125,61,86]:k?.sexe==='G'?[52,86,117]:[20,20,20];
const vierge=(P,s,tete,col)=>{const L=[...liste(s).filter(k=>etat(k)!=='abs'),null],bb=s==='Moussaillons',W=[38,46,46,36,46,42,27],X=W.reduce((a,w)=>[...a,a.at(-1)+w],[8]),H=43;
 const t4=t=>t+': # tout # moitié # peu # rien';
 const C=[null,['Nuit : # bien # agitée','Humeur : _______________','Biberon ___h___ ____ ml','T° ______','Médic. _________ à ___h___','Infos : __________________','________________________'],
  bb?['Bib. ___h___ ______ ml','Bib. ___h___ ______ ml','Bib. ___h___ ______ ml','Purée','# tout # moitié # peu # rien','Goûter','# tout # moitié # peu # rien']:['Entrée','# tout # moitié # peu # rien','Plat','# tout # moitié # peu # rien','Dessert','# tout # moitié # peu # rien','Goûter # tout # moitié # peu'],
  [...(bb?Array(4).fill('___h___ à ___h___'):['De ___h___','à ___h___']),'# calme # agitée','# pas dormi','_________________'].slice(0,7),
  ['___h___ # pipi  # selles ____','___h___ # pipi  # selles ____','___h___ # pipi  # selles ____','___h___ # pipi  # selles ____','D dures N normales','M molles L liquides','# érythème # crème'],
  ['T° ______ à ___h___','T° ______ à ___h___','# lavage de nez ___h___','# médic. ______________','à ___h___ par _________','# chute, bobo ___h___','Signes : _______________'],Array(7).fill('______________')];
 for(let i=0;i<L.length;i++){const r=i%4;if(!r){if(i)P.addPage();tete(s,'Feuille de transmission');P.setFillColor(...col(s));P.rect(8,20,281,7,'F');P.setFontSize(10);['Enfant','Matin (parents)','Repas','Siestes','Changes','Santé','À noter'].forEach((t,c)=>P.text(t,X[c]+W[c]/2,24.8,{align:'center'}));P.setFont('helvetica','normal');P.setFontSize(9);P.text("Rempli par : _____________________     Infos pour l'équipe : ".padEnd(150,'_'),8,205)}
  const y=27+r*H,k=L[i];P.setDrawColor(60);P.setLineWidth(.25);W.forEach((w,c)=>P.rect(X[c],y,w,H));
  P.setFont('helvetica','bold');P.setFontSize(10.5);P.setTextColor(...(k?encre(k):[0,0,0]));if(k)P.text(P.splitTextToSize(net(k.prenom+' '+k.nom),35),9.5,y+5);else P.text('_________________',9.5,y+5);
  P.setTextColor(0);P.setFont('helvetica','normal');P.setFontSize(8.5);if(k){P.text(net(horaire(prevu(k))),9.5,y+14);const b=badges(k).map(b=>b.replace(/^\S+ /,''));if(b.length){P.setFont('helvetica','bold');P.text(P.splitTextToSize(net(b.join(', ')),35).slice(0,4),9.5,y+19);P.setFont('helvetica','normal')}}
  P.text('Arrivée ____h____',9.5,y+36);P.text('Départ  ____h____',9.5,y+41);
  C.forEach((ls,c)=>ls?.forEach((l,n)=>{let x=X[c]+1.5;const yy=y+5+n*5.9;l.split('#').forEach((p,m)=>{if(m){P.rect(x,yy-2.6,2.8,2.8);x+=3.9}P.text(net(p.trim()),x,yy);x+=P.getTextWidth(net(p.trim()))+1.3})}))}};

deco(document.querySelector('footer'));
const depart=d=>{if(d?.S)S={...S,...d.S};rendre(true);demarrer().then(()=>{if(d?.F?.m==='un'||d?.F?.m==='groupe'){const i=setInterval(()=>{if(pret&&(F||(!d.F.kid||kid(d.F.kid)))){clearInterval(i);if(!F){F=d.F;montrer()}}},200)}})};
window.claude?.hot?.snapshot?.(()=>({S,F}));
if(window.claude?.hot?.ready)window.claude.hot.ready(depart);else depart(window.claude?.hot?.data??{});
}
