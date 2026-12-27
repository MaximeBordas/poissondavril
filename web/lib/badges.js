/* Badges bruts vers journées. Commun à l'application et à la badgeuse.
   mois/<mois>/badges/<date>~<personne>~<hasard> : un badge fait sur la badgeuse, jamais modifié { date, c, n, s, k, quand }
   mois/<mois>/badges/<date>~<personne>~corr : la correction de la direction { date, c, n, s, t, par, quand, corr:true }
   k : in (arrivée), pause, rep (fin de pause), out (départ), sec (changement de section). L'heure est celle du serveur.
   Une correction remplace les badges faits avant elle ; ceux d'après s'ajoutent. o garde les badges d'origine. */
window.PLIER=docs=>{
 const ms=q=>q?.toMillis?q.toMillis():typeof q==='string'&&!isNaN(Date.parse(q))?Date.parse(q):Date.now();
 const heure=q=>new Date(ms(q)).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',hour12:false});
 const G={};for(const d of docs)((G[d.date]??={})[d.c]??=[]).push(d);
 return Object.fromEntries(Object.entries(G).map(([j,P])=>[j,Object.fromEntries(Object.entries(P).map(([c,L])=>{
  const co=L.find(d=>d.corr),E=L.filter(d=>!d.corr).sort((a,b)=>ms(a.quand)-ms(b.quand)),f=d=>({k:d.k,h:heure(d.quand)}),R=co?E.filter(d=>ms(d.quand)>ms(co.quand)):E,der=R.at(-1)||co;
  return[c,{n:der.n,s:der.s,t:[...(co?.t||[]),...R.filter(d=>d.k!=='sec').map(f)],...(co?{par:co.par,o:E.filter(d=>d.k!=='sec').map(f)}:{})}]}))]))};
