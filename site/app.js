'use strict';
const $=i=>document.getElementById(i),FOOD=['Burger King','KFC',"McDonald's",'Peu importe'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const lire=(k,d)=>{try{return{...d,...JSON.parse(localStorage.getItem(k)||'{}')}}catch(_){return{...d}}};
const garder=()=>{try{localStorage.setItem('arrets',JSON.stringify(S))}catch(_){}};
let S=lire('arrets',{sens:'nord',it:'r',food:'Burger King',min:3,aut:300,plein:320,off:true,go:null,rep:{},cle:'',depart:''});
let C=null,B={lu:0,aires:{}},pos=null,posDe='',R={},routesA=0,routesPos=null,cur=null,said='',msg='',gmaps=null,direct=0;
// ---------- calculs
const rad=x=>x*Math.PI/180;
function km(a,b){const h=Math.sin(rad(b[0]-a[0])/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(rad(b[1]-a[1])/2)**2;return 12742*Math.asin(Math.sqrt(h))}
const h2=d=>d.getHours()+' h '+String(d.getMinutes()).padStart(2,'0');
const dur=m=>m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');
const age=t=>{const m=Math.max(0,Math.round((Date.now()/1000-t)/60));return m<120?m+' min':m<2880?Math.round(m/60)+' h':Math.round(m/1440)+' j'};
const dest=()=>C.trajets[S.sens];
function lieu(a,it){ // distance le long du trajet, null si déjà dépassé ou position inconnue
  const b=B.aires[a.id];if(!b||!pos)return null;
  const r=R[it];
  if(r){let best=1e9,k=0;for(let i=0;i<r.p.length;i++){const d=km(r.p[i],b.ll);if(d<best){best=d;k=i}}
    if(best>4)return null;const av=r.c[k]-(routesPos?avance(r):0);
    return av<.8?null:{d:av,min:av/r.km*r.min,sur:true}}
  const reste=km(pos,dest().destLL),d=km(pos,b.ll);
  if(km(b.ll,dest().destLL)>reste-.5||d<.8)return null;
  return{d:d*1.18,min:d*1.18/110*60,sur:false}
}
function avance(r){if(r.av&&r.avP===pos)return r.av;let best=1e9,k=0;r.p.forEach((q,i)=>{const d=km(q,pos);if(d<best){best=d;k=i}});r.avP=pos;return r.av=r.c[k]||1e-9}
function bornes(a){
  const b=B.aires[a.id],rep=S.rep[a.id]||{};
  if(!b)return{n:null,tot:0,t:'Aucune donnée publique pour cette aire',lv:0,ops:[]};
  const tot=b.ops.reduce((s,o)=>s+o.total,0),vus=b.ops.filter(o=>o.connus&&o.maj&&Date.now()/1000-o.maj<6*3600);
  if(!vus.length)return{n:null,tot,t:'Disponibilité non publiée ou trop ancienne',lv:0,ops:b.ops};
  let n=vus.reduce((s,o)=>s+o.libres,0);const connus=vus.reduce((s,o)=>s+o.connus,0),maj=Math.max(...vus.map(o=>o.maj));
  if(rep.hs&&Date.now()-rep.hs<864e5)n=Math.max(0,n-2);
  const vieux=Date.now()/1000-Math.min(maj,B.lu)>3600;
  return{n,tot,maj:Math.min(maj,B.lu),ops:b.ops,lv:vieux?1:connus<tot?1.5:2,t:(vieux?'Info de plus d’une heure, prudence':connus<tot?`État connu pour ${connus} bornes sur ${tot}`:'État connu pour toutes les bornes')}
}
const ferme=(a,n)=>{const t=(S.rep[a.id]||{})['x'+n];return t&&Date.now()-t<7*864e5};
function analyse(a,it=S.it){
  const l=lieu(a,it);if(!l)return null;
  const b=bornes(a),no=[],ouverts=a.r.filter(n=>!ferme(a,n));
  if(l.d+20>S.aut)no.push('hors d’autonomie');
  if(S.food!=='Peu importe'){if(!a.r.includes(S.food))no.push('pas de '+S.food);else if(ferme(a,S.food))no.push(S.food+' fermé, signalé par toi')}
  if(b.n!==null&&b.n<S.min)no.push(b.n===0?'aucune borne libre':b.n===1?'1 seule borne libre':b.n+' bornes libres seulement');
  return{a,...l,b,no,far:l.d+20>S.aut,ouverts,sc:b.lv*2+(b.n===null?0:Math.min(b.n,6))-(a.sortie?2:0)-l.min/60}
}
const liste=(it=S.it)=>C.aires.filter(a=>(!a.sens||a.sens===S.sens)&&(!a.it||a.it===it)&&(S.off||!a.sortie)).map(a=>analyse(a,it)).filter(Boolean).sort((x,y)=>x.d-y.d);
const meilleur=l=>l.slice().sort((x,y)=>y.sc-x.sc)[0];
// ---------- affichage
function render(){
  if(!C)return;
  $('titre').textContent=dest().nom;$('sens').textContent=S.sens==='nord'?'Passer au retour':'Passer à l’aller';
  $('etat').textContent=[msg,posDe,B.lu?`Bornes lues il y a ${age(B.lu)}.`:'Données des bornes absentes.',S.cle?(R[S.it]?'Trafic Google Maps pris en compte.':'Trafic non disponible, distances estimées.'):'Sans clé Google : distances estimées, pas de trafic.'].filter(Boolean).join(' ');
  const L=pos?liste():[],bons=L.filter(x=>!x.no.length);let pick=meilleur(bons),al='',head='Arrêt conseillé';
  const go=S.go&&L.find(x=>x.a.id===S.go);
  if(go){if(!go.no.length){pick=go;head='Ton arrêt'}else{al=`${go.a.nom} ne convient plus : ${go.no.join(', ')}.`;head='Plan B'}}
  if(!pick&&L.length){pick=meilleur(L.filter(x=>!x.far&&x.b.n!==0&&x!==go));if(pick){al=al||'Aucun arrêt à portée ne remplit tous tes critères.';head=go?'Plan B':'Le meilleur malgré tout'}}
  const r=R[S.it];
  $('left').innerHTML=r?`<b>${Math.round(r.km-avance(r))} km</b> restants`:'';$('aut').innerHTML=`Autonomie <b>${Math.round(S.aut)} km</b>`;
  $('rts').innerHTML=Object.entries(C.itineraires).map(([k,v])=>{const q=R[k],m=pos?liste(k).filter(x=>S.food==='Peu importe'||x.ouverts.includes(S.food)).length:0;
    return`<button data-it="${k}" aria-pressed="${S.it===k}"><b>${esc(v.nom)}</b>${q?`Arrivée vers ${h2(new Date(routesA+q.min*6e4))}<br>`:''}${m} arrêt${m>1?'s':''} ${S.food==='Peu importe'?'devant toi':'avec '+esc(S.food)}</button>`}).join('');
  $('fork').textContent=R.r&&R.t?(d=>Math.abs(d)<3?'Les deux itinéraires se valent en ce moment.':`${C.itineraires[d>0?'t':'r'].nom} : ${dur(Math.round(Math.abs(d)))} de moins avec le trafic actuel.`)(R.r.min-R.t.min):'';
  if(pick){const{a,d,min,b,sur}=pick,m=Math.round(min);
    said=`${head} : ${a.nom}, dans ${dur(m)}. ${b.n===null?'Disponibilité inconnue.':b.n+' bornes libres sur '+b.tot+'.'} ${pick.ouverts.join(', ')}. ${al}`;
    $('sign').innerHTML=`${al?`<p class="alert">${esc(al)}</p>`:''}<p class="top">${head}, ${esc(a.axe)}</p><h2>${esc(a.nom)}</h2><div class="grid"><div><b class="big">${dur(m)}</b>${sur?'':'environ '}${Math.round(d)} km, vers ${h2(new Date(Date.now()+min*6e4))}</div><div><b class="big">${b.n===null?'?':b.n} / ${b.tot||'?'}</b>bornes libres</div><div><b class="big">${b.ops.length?Math.max(...b.ops.map(o=>o.kw)):'?'}</b>kW max</div></div>
    ${b.n===null?'':`<div class="pips" aria-hidden="true">${Array.from({length:Math.min(b.tot,30)},(_,i)=>`<i class="${i<b.n?'on':''}"></i>`).join('')}</div>`}<p class="why" style="margin-top:12px">${esc(b.t)}${b.maj?`, dernier état il y a ${age(b.maj)}`:''}. ${pick.ouverts.length?esc(pick.ouverts.join(', '))+'.':'Enseignes non renseignées.'}</p>
    <div class="acts">${S.go===a.id?'<button class="go" data-go="">Annuler cet arrêt</button>':`<button class="go" data-go="${a.id}">J'y vais</button>`}<button data-open="${a.id}">Détail</button><button data-say="1">Écouter</button></div>`}
  else{said='Aucun arrêt trouvé.';$('sign').innerHTML=pos?`<h2>${L.length?'Aucun arrêt à portée':'Aucun arrêt devant toi'}</h2><p class="why">${L.length?'Vérifie l’autonomie saisie.':'Vérifie le sens du trajet, ou la position de départ dans Réglages.'}</p>`:'<h2>Où es-tu ?</h2><p class="why">Autorise la position, ou saisis un point de départ dans Réglages.</p><div class="acts"><button class="go" data-gps="1">Utiliser ma position</button></div>'}
  $('food').innerHTML=FOOD.map(f=>`<button data-food="${esc(f)}" aria-pressed="${S.food===f}">${esc(f)}</button>`).join('');
  $('minv').textContent=S.min;$('autv').textContent=Math.round(S.aut)+' km';$('off').checked=S.off;
  $('road').innerHTML=L.map(x=>`<button data-open="${x.a.id}" class="${x.no.length?'no':''} ${S.go===x.a.id?'sel':''}"><span class="t">${dur(Math.round(x.min))}<small>${Math.round(x.d)} km</small></span><span><span class="n">${esc(x.a.nom)}</span><p class="${x.no.length?'bad':'soft'}">${esc(x.no.join(', ')||x.ouverts.join(', ')||'Bornes seules')}</p></span><span class="f">${x.b.n===null?'?':x.b.n}/${x.b.tot||'?'}<small>${x.b.maj?'il y a '+age(x.b.maj):'non publié'}</small></span></button>`).join('')||'<p style="padding:14px 16px">Aucun arrêt à afficher.</p>';
  const o=C.aires.filter(a=>(!a.sens||a.sens===S.sens)&&(!a.it||a.it===S.it)&&!B.aires[a.id]);
  $('out').hidden=!o.length;$('outs').textContent=o.length+' aire'+(o.length>1?'s':'')+' sans donnée publique de bornes';$('outl').innerHTML=o.map(a=>`<li>${esc(a.nom)} (${esc(a.axe)})</li>`).join('');
  garder();
}
function fiche(id){
  cur=id;const a=C.aires.find(x=>x.id===id),b=bornes(a),bl=B.aires[id],r=S.rep[id]||{};
  $('d').innerHTML=`<h2>${esc(a.nom)}</h2><p class="soft">${esc(a.axe)}${a.sortie?', hors autoroute':''}</p><h4>Recharge</h4><p>${esc(b.t)}.</p>${b.ops.map(o=>`<div class="r"><span><b>${esc(o.op)}</b><br><span class="soft">${o.kw} kW max</span></span><span>${o.connus?`${o.libres} libres sur ${o.total}${o.hs?`, ${o.hs} hors service`:''}<br><span class="soft">état il y a ${age(o.maj)}</span>`:`${o.total} bornes, état non publié`}</span></div>`).join('')}
  <div class="chips"><button data-direct="1">Vérifier maintenant (environ 10 Mo)</button></div><p class="soft" id="dm" role="status"></p>
  <h4>Restaurants</h4><p>${esc(a.r.join(', ')||'Enseignes non renseignées')}</p><div id="g" style="margin-top:10px"></div>
  <h4>Signaler</h4><div class="chips"><button data-rep="hs" aria-pressed="${!!r.hs}">2 bornes en panne</button>${a.r.map(n=>`<button data-rep="x${esc(n)}" aria-pressed="${!!ferme(a,n)}">${esc(n)} fermé</button>`).join('')}</div>
  ${bl?`<a href="https://www.google.com/maps/dir/?api=1&destination=${bl.ll[0]},${bl.ll[1]}&travelmode=driving" target="_blank" rel="noopener">Y aller avec Google Maps</a>`:''}
  <div class="chips"><button data-go="${id}">J'y vais</button><button data-close="1">Fermer</button></div>`;
  if(!$('dlg').open)$('dlg').showModal();
}
// ---------- Google : fiches restaurants (Places UI Kit) et trafic (Routes)
function google_(){
  if(!S.cle)return Promise.reject(Error('Ajoute ta clé Google dans Réglages.'));
  return gmaps||(gmaps=new Promise((ok,ko)=>{
    window.gm_authFailure=()=>{msg='Google refuse la clé : vérifie ses restrictions (site et API).';render()};
    window.__g=()=>ok(google.maps);const s=document.createElement('script');
    s.src='https://maps.googleapis.com/maps/api/js?'+new URLSearchParams({key:S.cle,v:'weekly',language:'fr',region:'FR',loading:'async',callback:'__g'});
    s.onerror=()=>{gmaps=null;ko(Error('Google Maps ne répond pas.'))};document.head.append(s)}))
}
async function restos(id){
  const g=$('g'),bl=B.aires[id];if(!g)return;
  if(!S.cle){g.innerHTML='<p class="soft">Horaires, notes et avis s’afficheront ici avec ta clé Google.</p>';return}
  g.innerHTML='<button data-restos="1">Voir horaires, notes et avis</button>';if(!bl)g.innerHTML='<p class="soft">Position de l’aire inconnue.</p>';
}
async function chargerRestos(){
  const g=$('g'),bl=B.aires[cur];g.textContent='Chargement…';
  try{const m=await google_();await m.importLibrary('places');
    g.innerHTML='<gmp-place-search selectable><gmp-place-standard-content></gmp-place-standard-content><gmp-place-nearby-search-request></gmp-place-nearby-search-request></gmp-place-search><div id="gd" style="margin-top:12px"></div><p class="soft">Touche un restaurant pour voir s’il est ouvert et lire les avis.</p>';
    const q=g.querySelector('gmp-place-nearby-search-request');q.maxResultCount=8;q.includedTypes=['restaurant','fast_food_restaurant','cafe','bakery'];q.locationRestriction={center:{lat:bl.ll[0],lng:bl.ll[1]},radius:600};
    const p=g.querySelector('gmp-place-search');
    p.addEventListener('gmp-error',()=>{g.innerHTML='<p class="bad">Google n’a pas renvoyé les fiches. Vérifie que Places UI Kit est activé pour ta clé.</p>'});
    p.addEventListener('gmp-select',e=>{const d=$('gd');d.innerHTML='<gmp-place-details><gmp-place-details-place-request></gmp-place-details-place-request><gmp-place-all-content></gmp-place-all-content></gmp-place-details>';d.querySelector('gmp-place-details-place-request').place=e.place;d.scrollIntoView({block:'nearest'})});
  }catch(e){g.innerHTML=`<p class="bad">${esc(e.message)}</p>`}
}
let enCours=false;
async function trafic(force){
  if(!S.cle||!pos||enCours||(!force&&routesPos&&(Date.now()-routesA<6e5||km(pos,routesPos)<5)))return;
  enCours=true;
  try{const m=await google_(),{Route}=await m.importLibrary('routes'),D=dest(),P=pos,N={};
    await Promise.all(Object.entries(C.itineraires).map(async([k,v])=>{
      const q={origin:{lat:P[0],lng:P[1]},destination:D.dest,travelMode:'DRIVING',routingPreference:'TRAFFIC_AWARE',fields:['durationMillis','distanceMeters','path']};
      if(km(P,D.destLL)>km(v.viaLL,D.destLL)+10)q.intermediates=[{location:v.via,via:true}];
      const{routes}=await Route.computeRoutes(q);if(!routes||!routes[0])return;
      const x=routes[0],p=x.path.map(z=>[typeof z.lat==='function'?z.lat():z.lat,typeof z.lng==='function'?z.lng():z.lng]);
      let c=[0];for(let i=1;i<p.length;i++)c.push(c[i-1]+km(p[i-1],p[i]));const K=x.distanceMeters/1000,f=K/(c[c.length-1]||1);
      N[k]={km:K,min:x.durationMillis/6e4,p,c:c.map(z=>z*f)}}));
    R=N;routesA=Date.now();routesPos=P;msg=''
  }catch(e){msg='Trafic indisponible ('+String(e.message||e).slice(0,120)+').';routesA=Date.now();routesPos=pos}
  enCours=false;render()
}
// ---------- données
async function charger(){
  try{if(!C)C=await(await fetch('aires.json',{cache:'no-cache'})).json();
    const b=await(await fetch('bornes.json?t='+Math.floor(Date.now()/6e4),{cache:'no-store'})).json();if(b.lu>=B.lu)B=b;msg=''}
  catch(_){msg='Pas de réseau : dernières données conservées.'}
  render()
}
async function verifier(){ // lit la base nationale en direct pour les aires connues
  const m=$('dm');m.textContent='Lecture de la base nationale…';
  try{const r=await fetch('https://www.data.gouv.fr/api/1/datasets/r/89185b1f-f958-4c5b-9282-399a66ecee97');if(!r.ok)throw 0;
    const l=(await r.text()).split(/\r?\n/),sep=(l[0].match(/;/g)||[]).length>(l[0].match(/,/g)||[]).length?';':',',cut=s=>s.split(sep).map(x=>x.replace(/^"|"$/g,'').trim());
    const h=cut(l[0].replace(/^\uFEFF/,'')),I=n=>h.indexOf(n),i=I('id_pdc_itinerance'),e=I('etat_pdc'),o=I('occupation_pdc'),t=I('horodatage');if(i<0||o<0)throw 0;
    const ou=new Map();for(const a of Object.values(B.aires))for(const op of a.ops)for(const x of op.ids)ou.set(x,op);
    const vu=new Map();for(let k=1;k<l.length;k++){const c=cut(l[k]);if(!ou.has(c[i]))continue;const T=Date.parse(c[t])/1000||0;if(!vu.has(c[i])||T>=vu.get(c[i])[2])vu.set(c[i],[c[e],c[o],T])}
    for(const op of new Set(ou.values()))Object.assign(op,{connus:0,libres:0,hs:0,maj:0});
    for(const[x,[et,oc,T]]of vu){const op=ou.get(x);if(et==='hors_service'){op.hs++;op.connus++}else if(['libre','occupe','reserve'].includes(oc)){op.connus++;if(oc==='libre')op.libres++}op.maj=Math.max(op.maj,T)}
    B.lu=Math.floor(Date.now()/1000);render();ouvrir(cur)
  }catch(_){m.textContent='Lecture directe impossible d’ici. Les données automatiques restent affichées.'}
}
function ouvrir(id){fiche(id);restos(id)}
function place(p,de){if(pos&&de==='')S.aut=Math.max(0,S.aut-(km(pos,p)>.2&&km(pos,p)<100?km(pos,p)*1.08:0));if(!pos||de||km(pos,p)>.2)pos=p;posDe=de;render();trafic()}
let suivi=null;
function gps(){
  if(!navigator.geolocation){msg='Position non disponible sur cet appareil.';return render()}
  if(suivi!==null)navigator.geolocation.clearWatch(suivi);
  suivi=navigator.geolocation.watchPosition(p=>{if(!S.depart)place([p.coords.latitude,p.coords.longitude],'')},()=>{msg='Position refusée : autorise-la pour ce site, ou saisis un départ dans Réglages.';render()},{enableHighAccuracy:true,maximumAge:15000,timeout:20000})
}
const DEP={'la fouillouse':[45.503,4.315],lyon:[45.76,4.835],beaune:[47.02,4.84],dijon:[47.32,5.04],langres:[47.86,5.33],troyes:[48.3,4.07],reims:[49.25,4.03],toul:[48.68,5.89],verdun:[49.16,5.38],mouzon:[49.607,5.076]};
function depart(){const p=DEP[S.depart.toLowerCase()];if(p){R={};routesPos=null;place(p,`Départ simulé : ${S.depart}.`)}else{R={};routesPos=null;pos=null;posDe='';gps();render()}}
function reglages(){
  $('d').innerHTML=`<h2>Réglages</h2><label class="champ" for="cle">Clé Google Maps<input id="cle" type="password" autocomplete="off" spellcheck="false" value="${esc(S.cle)}"></label><p class="soft">Elle reste sur cet iPhone et n’est jamais envoyée sur GitHub.</p>
  <label class="champ" for="plein">Autonomie après une recharge (km)<input id="plein" type="number" inputmode="numeric" min="50" max="600" value="${S.plein}"></label>
  <label class="champ" for="dep">Simuler un départ<input id="dep" list="deps" value="${esc(S.depart)}" placeholder="Vide : ma position"><datalist id="deps">${Object.keys(DEP).map(x=>`<option value="${x[0].toUpperCase()+x.slice(1)}">`).join('')}</datalist></label>
  <div class="chips"><button data-save="1">Enregistrer</button><button data-close="1">Fermer</button></div>`;
  if(!$('dlg').open)$('dlg').showModal()
}
document.addEventListener('click',e=>{
  if(e.target===$('dlg'))return $('dlg').close();
  const b=e.target.closest('button');if(!b)return;const D=b.dataset;
  if('go' in D){S.go=D.go||null;$('dlg').close()}
  else if(D.open)return ouvrir(D.open);else if(D.close)return $('dlg').close();
  else if(D.restos)return chargerRestos();else if(D.direct)return verifier();
  else if(D.gps)return gps();else if(D.food)S.food=D.food;else if(D.it)S.it=D.it;
  else if(D.say){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(said);u.lang='fr-FR';speechSynthesis.speak(u)}catch(_){}return}
  else if(D.rep){const r=S.rep[cur]||(S.rep[cur]={});r[D.rep]?delete r[D.rep]:r[D.rep]=Date.now();render();return ouvrir(cur)}
  else if(D.save){const c=$('cle').value.trim(),neuf=c!==S.cle,d=$('dep').value.trim();if(d&&!DEP[d.toLowerCase()]){$('dep').setCustomValidity('Choisis une ville de la liste');$('dep').reportValidity();$('dep').oninput=()=>$('dep').setCustomValidity('');return}
    S.cle=c;S.plein=Math.min(600,Math.max(50,+$('plein').value||320));const bouge=d!==S.depart;S.depart=d;garder();$('dlg').close();if(neuf&&window.google)return location.reload();if(bouge)depart();trafic(true)}
  else if(b.id==='regl')return reglages();
  else if(b.id==='sens'){S.sens=S.sens==='nord'?'sud':'nord';S.go=null;R={};routesPos=null;trafic(true)}
  else if(b.id==='actu'){charger();trafic(true)}
  else if(b.id==='chg'){S.aut=S.plein;S.go=null}
  else if(b.id==='m-')S.min=Math.max(1,S.min-1);else if(b.id==='m+')S.min=Math.min(8,S.min+1);
  else if(b.id==='a-')S.aut=Math.max(0,S.aut-10);else if(b.id==='a+')S.aut=Math.min(600,S.aut+10);
  render()
});
$('off').addEventListener('change',e=>{S.off=e.target.checked;render()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){charger();trafic()}});
setInterval(()=>{if(!document.hidden)charger()},12e4);
charger().then(()=>{if(C){if(S.depart)depart();else gps()}});
