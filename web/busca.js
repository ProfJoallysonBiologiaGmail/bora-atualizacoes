'use strict';
/* Busca de lugares: comércios da base aberta Overture (guardada em arquivos por região) + ruas e bairros do OpenStreetMap. */
const LUGARES='https://raw.githubusercontent.com/ProfJoallysonBiologiaGmail/bora-atualizacoes/main/publicado/lugares/';
const LADO=.25; // graus; igual ao de ferramentas/lugares.py
const simples=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

let indice=null,versaoLida=null,lidoEm=0;const celulas=new Map();
// Fica guardado no celular, para buscar sem internet. A cópia antiga só sai quando a nova chega; sem a nova, a antiga serve.
async function guardado(arquivo,versao){const url=LUGARES+arquivo+'?v='+versao;let c=null,antigos=[];
  try{c=await caches.open('lugares-'+versao);const r=await c.match(url);if(r)return await r.json()}catch{}
  try{for(const k of await caches.keys())if(k.startsWith('lugares-')&&k!=='lugares-'+versao){const a=await caches.open(k),r=await a.match(LUGARES+arquivo,{ignoreSearch:true});if(r)antigos.push([a,r])}}catch{}
  try{const r=await fetch(url,{signal:AbortSignal.timeout(antigos.length?8000:30000)});if(!r.ok)throw Error('HTTP '+r.status);const copia=r.clone(),d=await r.json();
    try{if(c)await c.put(url,copia);for(const [a] of antigos)await a.delete(LUGARES+arquivo,{ignoreSearch:true})}catch{}
    return d}
  catch(e){if(!antigos.length)throw e;celulas.delete(arquivo.replace('.json',''));return antigos[0][1].json()}}
// O app pode passar dias aberto: a cada 5 minutos de uso a busca confere se a base mudou.
function lerIndice(){if(indice&&Date.now()-lidoEm<300000)return indice;lidoEm=Date.now();
  return indice=buscarJson(LUGARES+'indice.json').then(i=>{try{localStorage.setItem('indice-lugares',JSON.stringify(i))}catch{}return i})
  .catch(e=>{indice=null;const i=localStorage.getItem('indice-lugares');if(i)return JSON.parse(i);throw e})
  .then(i=>{if(versaoLida!==i.versao){celulas.clear();versaoLida=i.versao}return i})}
// Carrega os arquivos em volta do ponto. raio em graus: 0,25 é cerca de 28 km.
async function lugaresPerto([x,y],raio){const i=await lerIndice(),ha=new Set(i.celulas),pedidos=[];
  for(let a=Math.floor((x-raio)/LADO);a<=Math.floor((x+raio)/LADO);a++)for(let b=Math.floor((y-raio)/LADO);b<=Math.floor((y+raio)/LADO);b++){
    const k=a+'_'+b;if(!ha.has(k))continue;
    if(!celulas.has(k))celulas.set(k,guardado(k+'.json',i.versao).then(d=>d.lugares.map(([nome,rua,c,lx,ly,duvida])=>({nome,rua,cidade:d.cidades[c],lugar:[lx/1e5,ly/1e5],duvida,
      n:' '+simples(nome),tudo:' '+simples(nome+' '+rua+' '+d.cidades[c])}))).catch(e=>{celulas.delete(k);throw e}));
    pedidos.push(celulas.get(k))}
  const r=await Promise.allSettled(pedidos);if(pedidos.length&&r.every(p=>p.status==='rejected'))throw r[0].reason;
  return r.flatMap(p=>p.value||[])}

// Aceita um erro de digitação no começo de uma palavra do nome (letra trocada, faltando ou sobrando).
function quase(p,palavra){if(p.length<5||palavra[0]!==p[0])return false;let i=0;while(i<p.length&&p[i]===palavra[i])i++;
  const r=p.slice(i+1);return palavra.startsWith(r,i+1)||palavra.startsWith(p.slice(i),i+1)||palavra.startsWith(r,i)}
// Quanto menor, melhor: distância em km mais castigos por combinar pior. null = não combina.
function nota(l,q,ps,de,tolerante){let castigo;
  if(l.n.startsWith(' '+q))castigo=0;
  else if(ps.every(p=>l.n.includes(' '+p)))castigo=.4;
  else if(l.n.replaceAll(' ','').startsWith(q.replaceAll(' ','')))castigo=.5;
  else if(ps.every(p=>l.tudo.includes(' '+p)))castigo=ps.some(p=>l.n.includes(' '+p))?.8:3;
  else if(tolerante&&ps.every(p=>l.tudo.includes(' '+p)||l.n.trim().split(' ').some(w=>quase(p,w))))castigo=2;
  else return null;
  return metros(de,l.lugar)/1000+castigo+(l.duvida?1:0)}
function ordenar(lista,texto,de,max){const q=simples(texto),ps=q.split(' ').filter(Boolean);if(!ps.length)return [];
  const passar=t=>lista.map(l=>({...l,nota:nota(l,q,ps,de,t)})).filter(l=>l.nota!=null).sort((a,b)=>a.nota-b.nota);
  let r=passar(false);if(r.length<3)r=passar(true);
  const fica=[];for(const l of r){if(fica.length>=max)break;if(!fica.some(f=>f.n===l.n&&metros(f.lugar,l.lugar)<150))fica.push(l)}
  return fica}

const lugarOsm=(nome,rua,bairro,cidade,estado,lugar)=>({nome,rua:enderecoCurto(nome===rua?'':rua,bairro),cidade:enderecoCurto(nome===cidade?'':cidade,cidade?'':estado),lugar,
  n:' '+simples(nome),tudo:' '+simples([nome,rua,bairro,cidade,estado].filter(Boolean).join(' '))});
const enderecoCurto=(...p)=>[...new Set(p.filter(Boolean))].join(' · ');
// Enquanto a pessoa digita: Photon. Ao confirmar a busca: Nominatim, que não permite sugestões a cada letra.
async function ruasPerto(q,[x,y]){const area=[x-.7,y-.7,x+.7,y+.7].map(n=>n.toFixed(2)).join(',');
  const j=await buscarJson(`https://photon.komoot.io/api/?limit=8&lat=${y.toFixed(3)}&lon=${x.toFixed(3)}&bbox=${area}&q=${encodeURIComponent(q)}`,5000);
  return j.features.filter(f=>f.properties.countrycode==='BR').map(f=>{const p=f.properties,rua=[p.street,p.housenumber].filter(Boolean).join(', ');
    return lugarOsm(p.name||rua||p.city||q,rua,p.district,p.city||p.county,p.state,f.geometry.coordinates)})}
async function buscaCompleta(q,[x,y]){const area=[x-.6,y+.6,x+.6,y-.6].map(n=>n.toFixed(2)).join(',');
  const j=await buscarJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&countrycodes=br&accept-language=pt-BR&viewbox=${area}&q=${encodeURIComponent(q)}`);
  return j.map(r=>{const a=r.address||{},rua=[a.road,a.house_number].filter(Boolean).join(', ');
    return lugarOsm(r.name||rua||r.display_name.split(',')[0],rua,a.suburb,a.city||a.town||a.village||a.municipality,a.state,[+r.lon,+r.lat])})}

// Nome para um ponto marcado à mão: o comércio a até 30 m ou, sem nenhum, a rua.
async function nomeDoPonto(l){const perto=(await lugaresPerto(l,.01).catch(()=>[])).map(x=>[metros(l,x.lugar)+(x.duvida?15:0),x.nome]).filter(x=>x[0]<30).sort((a,b)=>a[0]-b[0]);
  if(perto.length)return perto[0][1];
  const j=await buscarJson(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=pt-BR&lat=${l[1].toFixed(5)}&lon=${l[0].toFixed(5)}`);
  return j.address?.road||''}

/* ---------- caixa de busca ---------- */
let relogioBusca,pedidoBusca=0;
const campo=$('#campo-busca');
campo.onfocus=()=>lugaresPerto(pontoDaBusca(),LADO).catch(()=>{});
campo.oninput=()=>{clearTimeout(relogioBusca);$('#limpar-busca').hidden=!campo.value;const q=campo.value.trim();
  if(simples(q).length<2){pedidoBusca++;$('#resultados').hidden=true;return}buscar(q)};
campo.onkeydown=e=>{if(e.key==='Enter'){const q=campo.value.trim();if(simples(q).length>1)buscar(q,true);campo.blur()}};
$('#limpar-busca').onclick=()=>{campo.value='';campo.oninput()};
// Mede a partir da pessoa; se ela levou o mapa para longe (mais de 25 km), a partir do mapa.
function pontoDaBusca(){const c=mapa.getCenter(),m=[c.lng,c.lat];return eu&&metros(eu,m)<25000?eu:m}
async function buscar(q,completa){clearTimeout(relogioBusca);const n=++pedidoBusca,r=$('#resultados'),de=pontoDaBusca();
  let perto=[],osm=[],faltam=2,falhas=0;
  const escolher=l=>{r.hidden=true;campo.blur();campo.value='';$('#limpar-busca').hidden=true;pedidoBusca++;mirar(l.lugar,l.nome)};
  const pintar=()=>{if(n!==pedidoBusca)return;
    // Na busca completa, o que o Nominatim achou vale mesmo que o nome não bata letra por letra.
    const l=ordenar([...perto,...osm],q,de,12);if(completa)for(const o of osm)if(!l.some(x=>x.lugar===o.lugar||x.n===o.n&&metros(x.lugar,o.lugar)<150))l.push(o);
    const linhas=l.map(x=>el('button.achado',{onclick:()=>escolher(x)},el('span.longe',{},icone('pino'),distancia(metros(de,x.lugar))),el('span',{},x.nome,el('small',{},enderecoCurto(x.rua,x.cidade)))));
    if(faltam&&(completa||!l.length))linhas.push(el('p',{},'Buscando…'));
    else if(!faltam&&!l.length&&completa)linhas.push(el('p',{},falhas>1?'A busca não respondeu. Confira a internet ou marque o ponto direto no mapa.':'Não achei esse lugar. Toque no + e marque o ponto direto no mapa.'));
    if(!completa)linhas.push(el('button',{onclick:()=>{campo.blur();buscar(q,true)}},`Buscar mais resultados para “${q}”`));
    r.replaceChildren(...linhas);r.hidden=false};
  const chegou=(p,usar)=>p.then(usar,()=>{falhas++}).then(()=>{faltam--;pintar()});
  pintar();
  chegou(lugaresPerto(de,completa?1:LADO),l=>{perto=l});
  if(completa)chegou(buscaCompleta(q,de),l=>{osm=l});
  else relogioBusca=setTimeout(()=>chegou(ruasPerto(q,de),l=>{osm=l}),500)}
