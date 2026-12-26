/* Relie l'application aux données gardées sur l'ordinateur de la crèche (mêmes fonctions que la version en ligne). */
{
const env=async(u,b)=>{let r;try{r=await fetch(u,{method:'POST',headers:{'X-Poisson':'1','Content-Type':'application/json'},body:JSON.stringify(b)})}catch{throw{code:'unavailable'}}
 if(r.status===401)location.replace('/');const j=await r.json().catch(()=>({}));if(!r.ok)throw{code:r.status===404||r.status===403||r.status===400?'invalid_argument':'unavailable',message:j.erreur,status:r.status};return j};
const lis=async u=>{let r;try{r=await fetch(u)}catch{throw{code:'unavailable'}}if(r.status===401){location.replace('/');throw{code:'revoked'}}if(!r.ok)throw{code:'unavailable'};return r.json()};
const M={metadata:{fromCache:false,hasPendingWrites:false}},ab=new Set();
let src;
const suivre=()=>{src=new EventSource('/api/suivi');src.onmessage=e=>{for(const a of ab)if(e.data==='*'||a.c===e.data)a.lire()};src.onerror=()=>{if(src.readyState===2){setTimeout(()=>lis('/api/col?c=enfants').catch(()=>{}),1000);setTimeout(suivre,5000)}}};
/* Une lecture à la fois par abonnement ; une demande arrivée entre-temps est relue ensuite */
const abonner=(c,charge,next)=>{let en=false,re=false,vif=true,der;const a={c,lire:async()=>{if(en){re=true;return}en=true;do{re=false;try{const s=await charge();const j=JSON.stringify(s.docs?s.docs.map(d=>[d.id,d.data()]):[s.exists,s.data()]);if(vif&&j!==der){der=j;next(s)}}catch{if(vif)setTimeout(a.lire,3000)}}while(re&&vif);en=false}};ab.add(a);a.lire();return()=>{vif=false;ab.delete(a)}};
const snap=(id,ex,d)=>({id,exists:ex,data:()=>d,...M});
const doc=p=>{const c=p.split('/').slice(0,-1).join('/'),id=p.split('/').at(-1),get=async()=>{const r=await lis('/api/doc?p='+encodeURIComponent(p));return snap(id,r.existe,r.data)},w=async(op,data)=>{await env('/api/ecrire',{op,path:p,data});for(const a of ab)if(a.c===c)a.lire()};
 return{id,path:p,get,set:d=>w('set',d),update:d=>w('update',d),delete:()=>w('delete'),onSnapshot:n=>abonner(c,get,n)}};
const col=(c,W=[])=>{const get=async()=>{const L=(await lis('/api/col?c='+encodeURIComponent(c))).filter(d=>W.every(([k,,v])=>d.data[k]===v)).map(d=>snap(d.id,true,d.data));return{docs:L,size:L.length,empty:!L.length,...M}};
 return{where:(...x)=>{if(x[1]!=='==')throw TypeError('where');return col(c,[...W,x])},get,onSnapshot:n=>abonner(c,get,n)}};
const R=LOCAL.role;
LOCAL.verif=async m=>{try{await env('/api/verif',{mdp:m});return true}catch(e){if(e.status===400||e.status===429)return false;throw e}};
LOCAL.trace=()=>env('/api/trace',{}).catch(()=>{});
const ns={db:{doc,collection:col},
 user:{canEdit:async()=>R==='direction',isOwner:async()=>R==='direction'},
 downloads:{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}},
 assets:R==='cuisine'?null:{upload:async(f,o)=>{let r;try{r=await fetch('/api/fichier',{method:'POST',headers:{'X-Poisson':'1','Content-Type':o?.type||f.type},body:f})}catch{throw{code:'store_unavailable'}}const j=await r.json().catch(()=>({}));if(!r.ok)throw{code:r.status===415?'unsupported_type':'upstream_error',message:j.erreur};return j},delete:id=>env('/api/fichier/supprimer',{id})}};
window.claude={use:async n=>ns[n]||null};
LOCAL.sortir=async()=>{await env('/api/sortie',{}).catch(()=>{});location.replace('/')};
addEventListener('DOMContentLoaded',suivre);
}
