'use strict';
/* Mapa da tela do carro (Android Auto). Os botões e as listas são desenhados pelo carro; aqui fica só o mapa.
   O Android (MapaCarro.java) chama as funções de "carro" e recebe tudo por Carro.estado, Carro.guia, Carro.falar e Carro.avisos. */
const avisar=(f,...a)=>window.Carro?.[f](...a.map(x=>typeof x==='string'?x:JSON.stringify(x)));
let missoes=[],eu=null,velocidade=0,precisao=0,escolhida=null,nav=null,livreAte=0,gravado='';
function ler(){const l=localStorage.getItem('missoes')||'[]';if(l===gravado)return false;gravado=l;try{missoes=JSON.parse(l)}catch{missoes=[]}return true}
// Relê antes de gravar, para não desfazer o que mudou no celular.
function mudar(id,f){ler();const m=missoes.find(x=>x.id===id);if(!m)return;f(m);gravado=JSON.stringify(missoes);localStorage.setItem('missoes',gravado);avisar('avisos',paraAviso(missoes));contar()}
function contar(){avisar('estado',{gps:!!eu,missoes:missoes.filter(m=>!m.feita).sort(porData).map(m=>({id:m.id,titulo:m.titulo,tipo:m.tipo,local:m.local===m.titulo?'':m.local,quando:quando(m),longe:eu?Math.round(metros(eu,m.lugar)):-1,itens:m.itens}))});pinos()}

let visao;try{visao=JSON.parse(localStorage.getItem('visao'))}catch{}
const mapa=new maplibregl.Map({container:'mapa',style:estiloMapa(),center:visao?.c||[-35.49,-6.855],zoom:visao?.z||14,pitch:45,maxPitch:65,interactive:false,attributionControl:false,fadeDuration:0});
mapa.addControl(new maplibregl.AttributionControl({compact:false}),'bottom-right');
mapa.on('error',e=>console.warn(e.error?.message));
mapa.on('load',()=>{camadasDaRota(mapa);linha();geral()});
const marcas=new Map();
function pinos(){const l=missoes.filter(m=>!m.feita&&(!nav||m.id===nav.id)),vivos=new Set;
  for(const m of l){const k=m.id+m.tipo+m.lugar+(m.id===escolhida);vivos.add(k);if(marcas.has(k))continue;const e=document.createElement('div');e.className='pino'+(m.id===escolhida?' escolhido':'');e.append(balao(m.tipo,false));if(m.id===escolhida)e.append(anel());
    marcas.set(k,new maplibregl.Marker({element:e,anchor:'bottom'}).setLngLat(m.lugar).addTo(mapa))}
  for(const [k,p] of marcas)if(!vivos.has(k)){p.remove();marcas.delete(k)}}
const linha=()=>mapa.getSource('rota')?.setData(nav?.rota?{type:'Feature',properties:{},geometry:nav.rota.linha}:{type:'FeatureCollection',features:[]});

let marcaEu=null;
function desenharEu(lugar,rumo){if(!marcaEu){const e=document.createElement('div');e.className='eu';e.append(seta());marcaEu=new maplibregl.Marker({element:e,rotationAlignment:'map'}).setLngLat(lugar).addTo(mapa)}
  marcaEu.setLngLat(lugar);if(rumo!=null&&!isNaN(rumo))marcaEu.setRotation(rumo)}

/* ---------- câmera ---------- */
let borda={top:20,bottom:20,left:20,right:20};
const livre=()=>Date.now()<livreAte;
function geral(){if(nav||livre())return;const m=missoes.find(x=>x.id===escolhida);
  if(m)return mapa.flyTo({center:m.lugar,zoom:17.2,pitch:60,bearing:-24,padding:borda,duration:1600});
  const p=missoes.filter(m=>!m.feita).map(m=>m.lugar);if(eu)p.push(eu);if(!p.length)return;
  // Só as missões da vizinhança entram na vista, para o mapa não abrir longe demais por causa de uma missão em outra cidade.
  const perto=eu?p.filter(x=>metros(eu,x)<15000):p,l=new maplibregl.LngLatBounds();(perto.length?perto:p).forEach(x=>l.extend(x));
  mapa.setPadding({top:0,bottom:0,left:0,right:0});mapa.fitBounds(l,{padding:{top:borda.top+70,bottom:borda.bottom+30,left:borda.left+45,right:borda.right+45},maxZoom:16,pitch:35,bearing:0,duration:900})}
function seguir(lugar,rumo){if(livre())return;const h=mapa.getContainer().clientHeight,alto=Math.max(0,h-borda.top-borda.bottom);
  mapa.easeTo({center:lugar,zoom:velocidade>22?15.8:velocidade>13?16.6:17.3,pitch:60,bearing:rumo??mapa.getBearing(),padding:{...borda,top:borda.top+Math.round(alto*.45)},duration:1000,easing:t=>t})}

/* ---------- rota ---------- */
let pedido=0,ultimoPedido=0;
async function calcular(refazer){if(!nav||!eu)return;const n=++pedido,m=missoes.find(x=>x.id===nav.id);if(!m)return;ultimoPedido=Date.now();
  if(!refazer||!nav.rota)guia({estado:'calculando'});else guia({...nav.ultima,estado:'recalculando'});
  const url=r=>`https://routing.openstreetmap.de/routed-car/route/v1/driving/${eu.join(',')};${m.lugar.join(',')}?overview=false&geometries=geojson&steps=true${r?`&bearings=${Math.round(r)},70;`:''}`;
  // Andando, pede uma rota que comece no sentido em que o carro vai; se não houver, aceita qualquer sentido.
  const rumo=velocidade>3?marcaEu?.getRotation():0,sentido=rumo?(rumo+360)%360:0;
  try{let j;try{j=await buscarJson(url(sentido));if(j.code!=='Ok')throw Error(j.code)}catch(e){if(!sentido)throw e;await new Promise(r=>setTimeout(r,1100));j=await buscarJson(url(0))}
    if(n!==pedido||!nav)return;if(j.code!=='Ok')throw Error(j.code);
    nav.rota=Navegar.criar(j.routes[0],m.titulo);nav.falhas=0;linha();andar()
  }catch(e){if(n!==pedido||!nav)return;console.warn('rota',e.message);nav.falhas=(nav.falhas||0)+1;if(!nav.rota)guia({estado:'falhou'})}}
function guia(g){if(nav){nav.ultima=g;avisar('guia',g)}}
function andar(){if(!nav)return;if(!nav.rota){if(eu&&nav.ultima?.estado==='gps'||nav.ultima?.estado==='falhou'&&Date.now()-ultimoPedido>15000)calcular();return}
  const r=nav.rota.andar({lugar:eu,v:velocidade,precisao});
  if(r.fora){seguir(eu,marcaEu?.getRotation());if(Date.now()-ultimoPedido>10000*Math.min(6,1+(nav.falhas||0))){if(!nav.falhas)avisar('falar','Recalculando a rota.');calcular(true)}return}
  desenharEu(r.ponto,r.rumo);seguir(r.ponto,r.rumo);
  guia({estado:r.chegou?'chegou':'indo',icone:r.manobra.icone,texto:r.manobra.texto,rua:r.manobra.rua,em:Math.round(r.em),depois:r.depois&&{icone:r.depois.icone,texto:r.depois.texto},restante:Math.round(r.restante),seg:r.seg});
  if(r.fala)avisar('falar',r.fala);
  if(r.chegou){const id=nav.id;pararDemo();nav=null;pedido++;linha();escolhida=id;pinos();livreAte=0;geral()}}

/* ---------- posição ---------- */
let demo=null;
function posicao(lugar,v,rumo,prec){const primeira=!eu;eu=lugar;velocidade=v||0;precisao=prec||0;desenharEu(eu,velocidade>1?rumo:null);
  if(nav)andar();else if(primeira){contar();geral()}}
function ligarGps(){navigator.geolocation?.watchPosition(p=>{if(!demo)posicao([p.coords.longitude,p.coords.latitude],p.coords.speed,p.coords.heading,p.coords.accuracy)},
  e=>{console.warn('gps',e.message);if(e.code===1)avisar('estado',{gps:false,semPermissao:true,missoes:[]})},{enableHighAccuracy:true,maximumAge:1000,timeout:30000})}
function pararDemo(){clearInterval(demo);demo=null}

window.carro={
  area(top,right,bottom,left){borda={top:top+12,right:right+12,bottom:bottom+12,left:left+12};if(!nav)geral()},
  noite(n){document.body.classList.toggle('noite',n)},
  lista(){escolhida=null;livreAte=0;pinos();geral()},
  abrir(id){escolhida=id;livreAte=0;pinos();geral()},
  item(id,i,ok){mudar(id,m=>{if(m.itens[i])m.itens[i].ok=ok})},
  cumprir(id){if(escolhida===id)escolhida=null;mudar(id,m=>{m.feita=true;m.feitaEm=Date.now()});geral()},
  tracar(id){pararDemo();nav={id};escolhida=id;livreAte=0;pinos();if(eu)calcular();else guia({estado:'gps'})},
  encerrar(){pararDemo();nav=null;pedido++;linha();livreAte=0;pinos();geral()},
  // Percurso simulado, sem GPS: exigido pelo Android Auto para testar e útil para ver a navegação parado.
  simular(kmh=45){let s=0;pararDemo();demo=setInterval(()=>{if(!nav)return pararDemo();if(!nav.rota)return;const v=kmh/3.6;s+=v;posicao(nav.rota.ponto(s),v,null,5)},1000)},
  rolar(dx,dy){livreAte=Date.now()+12000;mapa.panBy([dx,dy],{duration:0})},
  escala(x,y,f){livreAte=Date.now()+12000;const z=mapa.getZoom()+Math.log2(f);mapa.easeTo({zoom:z,...(x>=0&&y>=0?{around:mapa.unproject([x,y])}:{}),duration:f===2||f===.5?250:0})},
  centrar(){livreAte=0;if(nav&&eu)seguir(eu,marcaEu?.getRotation());else if(eu&&!escolhida)mapa.easeTo({center:eu,zoom:16,padding:borda,duration:700});else geral()}
};
setInterval(()=>{if(ler())contar()},3000);setInterval(contar,60000);
setInterval(()=>{if(eu&&!nav)contar()},10000);
addEventListener('storage',e=>{if(e.key==='missoes'&&ler())contar()});
ler();contar();ligarGps();
