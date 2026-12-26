{
const $=i=>document.getElementById(i),err=(t,id='e')=>{$('ok')&&($('ok').hidden=true);const e=$(id);e.textContent=t;e.hidden=!t;if(t)e.scrollIntoView({block:'center'})},bon=t=>{err('');$('ok').textContent=t;$('ok').hidden=false;$('ok').scrollIntoView({block:'center'})};
const WEB='enligne' in document.documentElement.dataset,ICI=WEB||/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
/* code : code d'installation, demandé seulement en ligne */
const env=async(u,b,code)=>{let r;try{r=await fetch(u,{method:'POST',headers:{'X-Poisson':'1',...(b instanceof FormData?{}:{'Content-Type':'application/json'}),...(WEB&&code?{'X-Code':encodeURIComponent(code.trim())}:{})},body:b instanceof FormData?b:JSON.stringify(b)})}catch{throw Error(WEB?'Le serveur ne répond pas. Vérifiez la connexion à Internet.':'L’ordinateur de la crèche ne répond pas.')}const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.erreur||'Une erreur est survenue.');return j};
const form=(id,f,e)=>$(id)?.addEventListener('submit',async v=>{v.preventDefault();const b=v.submitter||v.target.querySelector('.m,button');b.disabled=true;err('',e);try{await f()}catch(x){err(x.message,e)}b.disabled=false});
form('f',async()=>{await env('/api/connexion',{nom:$('nom').value,mdp:$('mdp').value});location.replace('/')});
if($('od')&&ICI)$('od').hidden=false;
form('o',async()=>{if($('om').value!==$('om2').value)throw Error('Les deux mots de passe sont différents.');await env('/api/oubli',{nom:$('on').value,phrase:$('op').value,mdp:$('om').value},$('co').value);location.replace('/')},'e3');
if($('p')&&!ICI){$('ailleurs').hidden=false;$('p').hidden=true;document.querySelector('details').hidden=true}
form('p',async()=>{if($('mdp').value!==$('mdp2').value)throw Error('Les deux mots de passe sont différents.');await env('/api/premiere',{nom:$('nom').value,mdp:$('mdp').value,phrase:$('phrase').value},$('cp').value);location.replace('/comptes')});
form('s',async()=>{const d=new FormData();d.append('fichier',$('fic').files[0]);d.append('phrase',$('ph2').value);await env('/api/restaurer',d,$('cs').value);location.replace('/')},'e2');
if($('out'))$('out').onclick=()=>env('/api/sortie',{}).catch(()=>{}).then(()=>location.replace('/'));
if($('L')){
 const RO={direction:'Direction',equipe:'Équipe',cuisine:'Cuisine'};let cible;
 const act=async(b)=>{const r=await env('/api/comptes',b);await voir();bon(r.message)};
 const voir=async()=>{const r=await fetch('/api/comptes');if(!r.ok)return location.replace('/');const d=await r.json();
  $('L').replaceChildren(...d.comptes.map(c=>{const l=document.createElement('li'),s=document.createElement('span'),q=document.createElement('span');q.className='r';q.style.margin=0;s.innerHTML='<b></b><br><span class="mut"></span>';s.children[0].textContent=c.nom+(c.moi?' (vous)':'');s.children[2].textContent=RO[c.role]+(c.partage?', compte partagé':'')+(d.internet&&c.court?', mot de passe trop court pour Internet':'');
   const m=document.createElement('button');m.textContent='Changer le mot de passe';m.setAttribute('aria-label','Changer le mot de passe : '+c.nom);m.onclick=()=>{cible=c;$('c').hidden=false;$('ct').textContent='Nouveau mot de passe pour '+c.nom;$('anc').hidden=!c.moi;$('neuf').value=$('ancien').value='';$('neuf').focus()};q.append(m);
   if(!c.moi){const x=document.createElement('button');x.className='d';x.textContent='Supprimer';x.setAttribute('aria-label','Supprimer : '+c.nom);x.onclick=()=>{if(x.dataset.ok)act({action:'supprimer',id:c.id}).catch(e=>err(e.message));else{x.dataset.ok=1;x.textContent='Confirmer la suppression';x.removeAttribute('aria-label')}};q.append(x)}
   l.append(s,q);return l}));
  $('ad').replaceChildren(...(d.adresses.length?d.adresses:['']).map(a=>{const v=document.createElement('div');if(!a){v.textContent='Aucun réseau trouvé : connectez l’ordinateur au réseau de la crèche.';return v}const q=qrcode(0,'M');q.addData(a);q.make();const g=document.createElement('div');g.className='qr';g.innerHTML=q.createSvgTag({scalable:true});g.setAttribute('role','img');g.setAttribute('aria-label','Code à scanner pour '+a);const t=document.createElement('b');t.textContent=a;v.append(g,t);return v}));
  $('emp').textContent=d.empreinte;const n=d.sauvegardes;$('sd').textContent=n.length?'Dernière sauvegarde : '+new Date(n.at(-1)+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})+'. '+n.length+' gardée'+(n.length>1?'s':'')+'.':'Aucune sauvegarde pour l’instant.';
  if(document.activeElement!==$('copie'))$('copie').value=d.copie;$('k').hidden=!d.surPC;$('net').hidden=!d.surPC;$('nt').textContent=d.internet?'Ouvert à l’adresse https://'+d.internet+'.':'Fermé : l’application n’est accessible qu’à la crèche.';if(document.activeElement!==$('ia'))$('ia').value=d.internet?'https://'+d.internet:'';$('dw').hidden=!d.windows||!d.surPC;$('dt').textContent=d.demarrage?'Poisson d’Avril s’ouvre tout seul quand la session Windows s’ouvre.':'Poisson d’Avril ne s’ouvre pas encore tout seul.';$('db').textContent=d.demarrage?'Ne plus l’ouvrir tout seul':'L’ouvrir tout seul avec Windows';$('db').onclick=()=>act({action:d.demarrage?'stopdemarrage':'demarrage'}).catch(e=>err(e.message));
  $('j').textContent=d.journal.map(x=>x.split('\t').join('  ')).join('\n')};
 form('a',async()=>{await act({action:'ajouter',nom:$('nom').value,role:$('role').value,partage:$('part').checked,mdp:$('mdp').value});$('a').reset()});
 form('c',async()=>{await act({action:'mdp',id:cible.id,mdp:$('neuf').value,ancien:$('ancien').value});$('c').hidden=true});$('cx').onclick=()=>$('c').hidden=true;
 form('i',async()=>{await act({action:'internet',internet:$('ia').value,mdp:$('im').value});$('im').value=''});
 form('k',()=>act({action:'copie',copie:$('copie').value}));$('di').onclick=()=>act({action:'icone'}).then(()=>bon('L’icône Poisson d’Avril est sur le bureau.')).catch(e=>err(e.message));$('sv').onclick=()=>act({action:'sauver'}).catch(e=>err(e.message));
 voir()}
}
