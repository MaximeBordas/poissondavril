/* Connexion de la maquette. Le mot de passe n'est pas dans le code : seule son empreinte (PBKDF2) l'est.
   GitHub Pages ne vérifie rien lui-même : cette page écarte les visiteurs, elle ne protège pas de vraies données. */
{
const ACCES=/*ACCES*/null;
const $=i=>document.getElementById(i),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const empreinte=async(m,sel)=>{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(m),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(sel),iterations:600000},k,256))};
const err=t=>{const e=$('e');e.textContent=t;e.hidden=!t};
let essais=0,bloque=0;
$('f').addEventListener('submit',async ev=>{ev.preventDefault();const b=ev.submitter||$('f').querySelector('button');if(b.disabled)return;
 if(Date.now()<bloque)return err('Trop d’essais. Attendez une minute.');
 b.disabled=true;err('');
 try{const bon=await empreinte($('mdp').value,ACCES.sel)===ACCES.empreinte&&$('nom').value.trim().toLowerCase()===ACCES.nom;
  if(bon){sessionStorage.setItem('maquette',ACCES.empreinte);return location.replace('app.html')}
  if(++essais>=5){essais=0;bloque=Date.now()+60000}
  $('mdp').value='';err('Le prénom ou le mot de passe est incorrect.');$('mdp').focus()}
 catch{err('La connexion n’a pas pu être vérifiée. Ouvrez le site avec un navigateur récent, à son adresse en https.')}
 b.disabled=false});
}
