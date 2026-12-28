'use strict';
const NOME='Bora!';
const TIPOS={compras:'Compras',escola:'Escola',festa:'Festa',comida:'Comida',saude:'Saúde',banco:'Banco',casa:'Casa',carro:'Carro',roupa:'Roupas',treino:'Treino',igreja:'Igreja',outra:'Outra'};
const LISTA_DO_TIPO={compras:'O que comprar',escola:'O que fazer na escola',festa:'O que levar ou resolver'};
const $=s=>document.querySelector(s);

/* ---------- utilidades ---------- */
function icone(nome){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');
  const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',ICONES[nome]);s.append(p);return s}
// el('div.classe',{onclick},filhos…): texto do usuário entra sempre como texto, nunca como HTML.
function el(sel,props={},...filhos){const [tag,...cls]=sel.split('.');const e=document.createElement(tag||'div');e.className=cls.join(' ');
  for(const [k,v] of Object.entries(props)){if(k==='rotulo')e.setAttribute('aria-label',v);else if(k in e)e[k]=v;else e.setAttribute(k,v)}
  e.append(...filhos.flat().filter(f=>f!=null&&f!==false));return e}
document.querySelectorAll('[data-icone]').forEach(e=>e.append(icone(e.dataset.icone)));
let relogioAviso;
function aviso(t){const a=$('#aviso');a.textContent=t;a.hidden=false;clearTimeout(relogioAviso);relogioAviso=setTimeout(()=>a.hidden=true,3800)}
const dia=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function quando(m){if(!m.data)return '';const am=new Date();am.setDate(am.getDate()+1);
  const d=m.data===dia()?'Hoje':m.data===dia(am)?'Amanhã':new Date(m.data+'T12:00').toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'});
  return d+(m.hora?' às '+m.hora:'')+(atrasada(m)?' (atrasada)':'')}
const atrasada=m=>!m.feita&&m.data&&(m.data<dia()||(m.data===dia()&&m.hora&&m.hora<new Date().toTimeString().slice(0,5)));
function metros(a,b){const r=Math.PI/180,x=(b[0]-a[0])*r*Math.cos((a[1]+b[1])/2*r),y=(b[1]-a[1])*r;return Math.hypot(x,y)*6371000}
const distancia=m=>m<950?Math.max(10,Math.round(m/10)*10)+' m':(m/1000).toLocaleString('pt-BR',{maximumFractionDigits:m<10000?1:0})+' km';
const duracao=s=>{const m=Math.max(1,Math.round(s/60));return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min'};
async function buscarJson(url,limite=12000){const c=new AbortController(),t=setTimeout(()=>c.abort(),limite);
  try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}

/* ---------- dados, guardados no próprio celular ---------- */
let missoes=[],eu=null;
try{missoes=JSON.parse(localStorage.getItem('missoes'))||[]}catch{}
function salvar(){try{localStorage.setItem('missoes',JSON.stringify(missoes))}catch{aviso('Não consegui salvar. Verifique o espaço livre do celular.')}
  desenharLateral();desenharPinos()}

/* ---------- mapa ---------- */
let visao;try{visao=JSON.parse(localStorage.getItem('visao'))}catch{}
const mapa=new maplibregl.Map({container:'mapa',style:estiloMapa(),center:visao?.c||[-35.49,-6.855],zoom:visao?.z||13.5,pitch:visao?.p??40,bearing:visao?.b||0,maxPitch:65,attributionControl:false});
mapa.addControl(new maplibregl.AttributionControl({compact:false,customAttribution:'<a href="https://www.openstreetmap.org/fixthemap" target="_blank">Corrigir o mapa</a>'}),'bottom-right');
mapa.on('moveend',()=>{const c=mapa.getCenter();localStorage.setItem('visao',JSON.stringify({c:[c.lng,c.lat],z:mapa.getZoom(),p:mapa.getPitch(),b:mapa.getBearing()}))});
let avisouMapa=false;
mapa.on('error',e=>{console.warn(e.error?.message);if(!avisouMapa&&!mapa.isSourceLoaded('osm')){avisouMapa=true;aviso('Sem internet para carregar o mapa. Suas missões continuam salvas.')}});
mapa.on('load',()=>{
  mapa.addSource('rota',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  const j={'line-cap':'round','line-join':'round'};
  mapa.addLayer({id:'rota-borda',type:'line',source:'rota',layout:j,paint:{'line-color':'#7d0f42','line-width':11}},'predio');
  mapa.addLayer({id:'rota-linha',type:'line',source:'rota',layout:j,paint:{'line-color':'#ff3f8e','line-width':7}},'predio');
  mostrarLinha();desenharPinos();
});
mapa.on('click',()=>{if(!$('#resultados').hidden)$('#resultados').hidden=true;else if(!mirando)fecharFolha()});
mapa.on('contextmenu',e=>{if(!mirando)abrirFormulario({lugar:[e.lngLat.lng,e.lngLat.lat]})});

function balao(tipo,feita){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 46 56');
  s.innerHTML=`<path d="M14 2h18l12 12v18L32 44h-3l-6 10-6-10h-3L2 32V14z" fill="${feita?'#ffd9e6':'#ff3f8e'}" stroke="#1b0710" stroke-width="2.5" stroke-linejoin="round"/><path transform="translate(9 9) scale(1.17)" d="${ICONES[feita?'certo':tipo]}" fill="#16060d"/>`;return s}
$('#mira-pino').append(balao('outra'));

// Mira em volta do balão escolhido, com a distância embaixo.
function anel(){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('class','anel');s.setAttribute('viewBox','0 0 76 76');
  s.innerHTML='<g fill="none" stroke-linecap="butt" stroke-dasharray="26 27.4" stroke-dashoffset="13"><circle cx="38" cy="38" r="34" stroke="#16060d" stroke-width="7"/><circle cx="38" cy="38" r="34" stroke="#fff" stroke-width="4"/></g>';return s}
const textoMetros=m=>eu?distancia(metros(eu,m.lugar)):'';
let filtro=null,escolhida=null;const pinos=[];
const visiveis=()=>missoes.filter(m=>(!filtro||m.tipo===filtro)&&(!m.feita||m.id===escolhida));
const FILTRO_LUGARES=['<=',['coalesce',['get','rank'],99],25];
function desenharPinos(){if(mapa.getLayer('nome-lugar')){const l=visiveis().map(m=>m.lugar);
    mapa.setFilter('nome-lugar',l.length?['all',FILTRO_LUGARES,['>',['distance',{type:'MultiPoint',coordinates:l}],45]]:FILTRO_LUGARES)}
  pinos.splice(0).forEach(p=>p.remove());
  for(const m of visiveis()){const e=el('div.pino'+(m.feita?'.feita':'')+(m.id===escolhida?'.escolhido':''),{role:'button',tabIndex:0,rotulo:'Missão: '+m.titulo,
      onclick:ev=>{ev.stopPropagation();if(!mirando)abrirMissao(m.id)}},balao(m.tipo,m.feita),m.id===escolhida&&[anel(),el('span.metros',{},textoMetros(m))]);
    pinos.push(new maplibregl.Marker({element:e,anchor:'bottom'}).setLngLat(m.lugar).addTo(mapa))}}
function desenharLateral(){const l=$('#lateral');const usados=Object.keys(TIPOS).filter(t=>missoes.some(m=>!m.feita&&m.tipo===t));
  if(filtro&&!usados.includes(filtro))filtro=null;
  const b=(ic,rot,ativo,fn,h)=>el('button'+(ativo?'.ativo':'')+(h?'.hoje':''),{rotulo:rot,onclick:fn},icone(ic));
  l.replaceChildren(b('diario','Registro de missões',false,abrirDiario),b('mapa','Todas as missões',!filtro,()=>filtrar(null)),
    ...usados.map(t=>b(t,TIPOS[t],filtro===t,()=>filtrar(t),missoes.some(m=>!m.feita&&m.tipo===t&&m.data&&m.data<=dia()))))}
function filtrar(t){filtro=t;desenharLateral();fecharFolha();enquadrar(visiveis().map(m=>m.lugar))}
function enquadrar(pontos,topo=110,baixo=90){if(!pontos.length)return;const l=new maplibregl.LngLatBounds();pontos.forEach(p=>l.extend(p));
  const alt=mapa.getContainer().clientHeight;if(topo+baixo>alt-120)baixo=Math.max(40,alt-120-topo);
  mapa.fitBounds(l,{padding:{top:topo,bottom:baixo,left:75,right:75},maxZoom:16.5,pitch:mapa.getPitch(),bearing:mapa.getBearing()})}

/* ---------- onde estou ---------- */
let marcaEu=null,seguir=false,vigia=null;
function ligarGps(){if(vigia!=null)return;if(!navigator.geolocation){seguir=false;return aviso('Este aparelho não informa a localização.')}
  vigia=navigator.geolocation.watchPosition(p=>{eu=[p.coords.longitude,p.coords.latitude];
    if(!marcaEu){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 34 34');
      s.innerHTML=`<circle cx="17" cy="17" r="15" fill="#111" stroke="#fff" stroke-width="3"/><path transform="translate(7 6) scale(.83)" d="${ICONES.seta}" fill="#fff"/>`;
      marcaEu=new maplibregl.Marker({element:el('div.eu',{rotulo:'Você está aqui'},s),rotationAlignment:'map'}).setLngLat(eu).addTo(mapa)}
    marcaEu.setLngLat(eu);if(p.coords.heading!=null&&!isNaN(p.coords.heading)&&p.coords.speed>1)marcaEu.setRotation(p.coords.heading);
    const alvo=missoes.find(m=>m.id===escolhida),rotulo=$('.pino .metros');if(alvo&&rotulo)rotulo.textContent=textoMetros(alvo);
    if(seguir){seguir=false;mapa.flyTo({center:eu,zoom:Math.max(15.5,mapa.getZoom())})}
    if(esperaRota){const id=esperaRota;esperaRota=null;tracarRota(id)}else acompanharRota();
  },e=>{if(e.code===1||!eu){const pediu=seguir||esperaRota;navigator.geolocation.clearWatch(vigia);vigia=null;seguir=false;esperaRota=null;
      if(pediu)aviso(e.code===1?'Permita a localização para o app saber onde você está.':'Não encontrei sua localização. Ligue o GPS e tente de novo.')}},
  {enableHighAccuracy:true,maximumAge:5000,timeout:25000})}
$('#bt-gps').onclick=()=>{if(eu)mapa.flyTo({center:eu,zoom:Math.max(15.5,mapa.getZoom())});else{seguir=true;aviso('Procurando sua localização…')}ligarGps()};
const rotulo3d=()=>$('#bt-3d').textContent=mapa.getPitch()>5?'2D':'3D';
$('#bt-3d').onclick=()=>mapa.easeTo({pitch:mapa.getPitch()>5?0:50,bearing:0});mapa.on('pitchend',rotulo3d);rotulo3d();

/* ---------- busca ---------- */
let relogioBusca,pedidoBusca=0,nomeBuscado=null;
const campo=$('#campo-busca');
campo.oninput=()=>{clearTimeout(relogioBusca);$('#limpar-busca').hidden=!campo.value;const q=campo.value.trim();
  if(q.length<3){pedidoBusca++;$('#resultados').hidden=true;return}relogioBusca=setTimeout(()=>buscar(q),500)};
campo.onkeydown=e=>{if(e.key==='Enter'){clearTimeout(relogioBusca);const q=campo.value.trim();if(q.length>2)buscar(q,true);campo.blur()}};
$('#limpar-busca').onclick=()=>{campo.value='';campo.oninput()};
const enderecoCurto=(...p)=>[...new Set(p.filter(Boolean))].join(' · ');
// Enquanto a pessoa digita: Photon. Ao confirmar a busca: Nominatim, que não permite sugestões a cada letra.
async function sugestoes(q,c){const j=await buscarJson(`https://photon.komoot.io/api/?limit=8&lat=${c.lat.toFixed(3)}&lon=${c.lng.toFixed(3)}&q=${encodeURIComponent(q)}`,5000);
  return j.features.map(f=>{const p=f.properties,rua=[p.street,p.housenumber].filter(Boolean).join(', '),nome=p.name||rua||p.city||q;
    return {nome,sub:enderecoCurto(nome===rua?'':rua,p.district,p.city||p.county,p.state),lugar:f.geometry.coordinates}})}
async function buscaCompleta(q,c){const area=[c.lng-.6,c.lat+.6,c.lng+.6,c.lat-.6].map(n=>n.toFixed(2)).join(',');
  const j=await buscarJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&countrycodes=br&accept-language=pt-BR&viewbox=${area}&q=${encodeURIComponent(q)}`);
  return j.map(r=>{const a=r.address||{},rua=[a.road,a.house_number].filter(Boolean).join(', '),nome=r.name||rua||r.display_name.split(',')[0];
    return {nome,sub:enderecoCurto(nome===rua?'':rua,a.suburb,a.city||a.town||a.village||a.municipality,a.state),lugar:[+r.lon,+r.lat]}})}
async function buscar(q,completa){const n=++pedidoBusca,r=$('#resultados');r.hidden=false;r.replaceChildren(el('p',{},'Buscando…'));
  const outra=()=>el('button',{onclick:()=>{campo.blur();buscar(q,true)}},`Procurar “${q}”`,el('small',{},'Busca completa'));
  try{const l=await (completa?buscaCompleta:sugestoes)(q,mapa.getCenter());if(n!==pedidoBusca)return;
    const itens=l.map(x=>el('button',{onclick:()=>{r.hidden=true;campo.blur();campo.value='';$('#limpar-busca').hidden=true;mirar(x.lugar,x.nome)}},x.nome,el('small',{},x.sub)));
    if(!completa)itens.push(outra());
    r.replaceChildren(...(itens.length?itens:[el('p',{},'Não achei esse lugar. Toque no + e marque o ponto direto no mapa.')]));
  }catch{if(n===pedidoBusca)r.replaceChildren(completa?el('p',{},'A busca não respondeu. Confira a internet ou marque o ponto direto no mapa.'):outra())}}

/* ---------- marcar o local com a mira ---------- */
let mirando=false,rascunho=null;
function mirar(centro,nome,base){fecharFolha();fecharTela();mirando=true;rascunho=base||null;nomeBuscado=nome?{nome,centro}:null;
  $('#mira').hidden=false;$('#controles').hidden=true;$('#lateral').hidden=true;$('#barra-rota').hidden=true;$('#busca').hidden=false;
  if(centro)mapa.jumpTo({center:centro,zoom:Math.max(16.5,mapa.getZoom()),pitch:0});else mapa.easeTo({pitch:0,duration:300})}
function sairMira(){mirando=false;$('#mira').hidden=true;$('#controles').hidden=false;$('#lateral').hidden=false;pintarRota()}
$('#bt-nova').onclick=()=>mirar();
$('#mira-cancelar').onclick=()=>{const r=rascunho;sairMira();if(r)abrirFormulario(r)};
$('#mira-ok').onclick=()=>{const c=mapa.getCenter(),lugar=[c.lng,c.lat],r=rascunho||{};
  const perto=nomeBuscado&&metros(nomeBuscado.centro,lugar)<150;sairMira();abrirFormulario({...r,lugar,local:perto?nomeBuscado.nome:(r.local||'')})};

/* ---------- formulário ---------- */

function abrirFormulario(base){fecharFolha();const m={titulo:'',tipo:'compras',local:'',data:'',hora:'',nota:'',itens:[],...structuredClone(base)};
  const titulo=el('input.campo',{id:'f-titulo',value:m.titulo,maxLength:80,placeholder:'Ex.: Fazer a feira do mês',autocomplete:'off'});
  const local=el('input.campo',{id:'f-local',value:m.local,maxLength:80,placeholder:'Ex.: Supermercado',autocomplete:'off'});
  const data=el('input.campo',{id:'f-data',type:'date',value:m.data}),hora=el('input.campo',{id:'f-hora',type:'time',value:m.hora});
  const nota=el('textarea.campo',{id:'f-nota',rows:2,value:m.nota,maxLength:500});
  const rotItens=el('label',{htmlFor:'f-item'}),tipos=el('div.tipos'),lista=el('ul.itens');
  const pintarTipos=()=>{tipos.replaceChildren(...Object.entries(TIPOS).map(([t,n])=>el('button'+(m.tipo===t?'.ativo':''),{type:'button','aria-pressed':String(m.tipo===t),onclick:()=>{m.tipo=t;pintarTipos()}},icone(t),n)));
    rotItens.textContent=LISTA_DO_TIPO[m.tipo]||'Objetivos da missão'};
  const pintarItens=()=>lista.replaceChildren(...m.itens.map((it,i)=>el('li',{},el('span.marca',{},it.t),el('button.tirar',{type:'button',rotulo:'Tirar '+it.t,onclick:()=>{m.itens.splice(i,1);pintarItens()}},icone('fechar')))));
  const novo=linhaNovoItem('f-item',t=>{m.itens.push({t,ok:false});pintarItens()});
  const ler=()=>Object.assign(m,{titulo:titulo.value.trim(),local:local.value.trim(),data:data.value,hora:data.value?hora.value:'',nota:nota.value.trim()});
  pintarTipos();pintarItens();
  const form=el('form',{onsubmit:e=>{e.preventDefault();novo.guardar();ler();
      if(!m.titulo){aviso('Dê um nome para a missão.');return titulo.focus()}
      const limpa=m;if(limpa.id)missoes=missoes.map(x=>x.id===limpa.id?limpa:x);else{limpa.id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);limpa.feita=false;missoes.push(limpa)}
      filtro=null;salvar();fecharTela();abrirMissao(limpa.id)}},
    el('label',{htmlFor:'f-titulo'},'Nome da missão'),titulo,el('label',{},'Ícone'),tipos,
    el('label',{htmlFor:'f-local'},'Nome do local'),local,
    el('button.discreto',{type:'button',onclick:()=>{ler();mirar(m.lugar,null,m)}},icone('mapa'),'Ajustar o ponto no mapa'),
    el('label',{htmlFor:'f-data'},'Dia e hora, se tiver'),el('div.linha',{},data,hora),
    rotItens,lista,novo,el('label',{htmlFor:'f-nota'},'Anotação'),nota,
    el('button.primario',{type:'submit'},'Salvar missão'),m.id&&botaoApagar(m.id));
  abrirTela(m.id?'Editar missão':'Nova missão',form)}
function botaoApagar(id){let certeza=false;const b=el('button.discreto',{type:'button',onclick:()=>{
    if(!certeza){certeza=true;b.classList.add('confirma');b.lastChild.textContent='Toque de novo para apagar de vez';return}
    if(rota?.id===id)encerrarRota();missoes=missoes.filter(x=>x.id!==id);fecharTela();salvar();aviso('Missão apagada.')}},icone('lixo'),el('span',{},'Apagar missão'));return b}
function linhaNovoItem(id,aoGuardar){const c=el('input.campo',{id,maxLength:120,placeholder:'Adicionar item',autocomplete:'off',enterKeyHint:'done',rotulo:'Adicionar item'});
  const guardar=()=>{const t=c.value.trim();if(t){c.value='';aoGuardar(t)}};
  c.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();guardar();c.focus()}};
  const l=el('div.novo-item',{},c,el('button',{type:'button',rotulo:'Adicionar item à lista',onclick:()=>{guardar();c.focus()}},icone('mais')));l.guardar=guardar;return l}

/* ---------- telas ---------- */
function abrirTela(titulo,...conteudo){const t=$('#tela');t.replaceChildren(el('div.topo',{},el('div',{},el('h2',{},titulo)),el('button.fechar',{rotulo:'Fechar',onclick:fecharTela},icone('fechar'))),...conteudo);t.hidden=false;t.scrollTop=0}
function fecharTela(){$('#tela').hidden=true;$('#tela').replaceChildren()}
function abrirDiario(){fecharFolha();const ordem=(a,b)=>((a.data||'9')+(a.hora||'99')).localeCompare((b.data||'9')+(b.hora||'99'));
  const abertas=missoes.filter(m=>!m.feita).sort(ordem),feitas=missoes.filter(m=>m.feita).sort((a,b)=>(b.feitaEm||0)-(a.feitaEm||0));
  const grupos=[['Para hoje',abertas.filter(m=>m.data&&m.data<=dia())],['Próximas',abertas.filter(m=>m.data>dia())],['Sem data',abertas.filter(m=>!m.data)],['Cumpridas',feitas]];
  const cartao=m=>{const n=m.itens.length,ok=m.itens.filter(i=>i.ok).length;
    return el('button.cartao'+(m.feita?'.feita':''),{onclick:()=>{fecharTela();filtro=null;desenharLateral();abrirMissao(m.id)}},el('span.selo',{},icone(m.feita?'certo':m.tipo)),
      el('div',{},el('b',{},m.titulo),el('small',{},[m.feita?'':quando(m),m.local,n?`${ok} de ${n} ${n>1?"itens":"item"}`:'',eu&&!m.feita?distancia(metros(eu,m.lugar)):''].filter(Boolean).join(' · '))))};
  abrirTela('Registro de missões',...(missoes.length?grupos.filter(g=>g[1].length).flatMap(([t,l])=>[el('h3',{},t),...l.map(cartao)]):[el('p.vazio',{},'Nenhuma missão ainda. Toque no + do mapa para marcar a primeira.')]),versao&&el('p.versao',{},'Bora! '+versao)||'')}

function fecharFolha(){if($('#folha').hidden)return;$('#folha').hidden=true;$('#controles').hidden=mirando;escolhida=null;desenharPinos()}
function abrirMissao(id,mover=true){const m=missoes.find(x=>x.id===id);if(!m)return;escolhida=id;desenharPinos();pintarFolha(m);
  if(mover)mapa.easeTo({center:m.lugar,zoom:Math.max(15.5,mapa.getZoom()),offset:[0,-Math.round($('#folha').offsetHeight/2)+30]})}
function pintarFolha(m){const f=$('#folha'),rolagem=f.scrollTop,todos=m.itens.length&&m.itens.every(i=>i.ok);
  const itens=el('ul.itens',{},m.itens.map(it=>el('li'+(it.ok?'.ok':''),{},el('button.marca',{role:'checkbox','aria-checked':String(it.ok),onclick:()=>{it.ok=!it.ok;salvar();pintarFolha(m)}},el('span.caixa',{},it.ok&&icone('certo')),el('span.txt',{},it.t)))));
  const novo=linhaNovoItem('novo-item',t=>{m.itens.push({t,ok:false});salvar();pintarFolha(m);$('#novo-item').focus();f.scrollTop=1e6});
  f.replaceChildren(el('div.topo',{},el('span.selo',{},icone(m.tipo)),
      el('div',{},el('h2',{},m.titulo),m.local&&el('p',{},m.local),m.data&&el('p.quando',{},quando(m))),
      el('button.fechar',{rotulo:'Editar missão',onclick:()=>abrirFormulario(m)},icone('editar')),el('button.fechar',{rotulo:'Fechar',onclick:fecharFolha},icone('fechar'))),
    m.nota&&el('p.nota',{},m.nota)||'',itens,m.feita?'':novo,
    el('div.acoes',{},m.feita?el('button.secundario',{onclick:()=>{m.feita=false;salvar();pintarFolha(m)}},'Reabrir missão'):
      el('div.linha',{},el('button'+(todos?'.secundario':'.primario'),{onclick:()=>tracarRota(m.id)},icone('rota'),'Traçar rota'),el('button'+(todos?'.primario':'.secundario'),{onclick:()=>cumprir(m)},icone('certo'),'Cumprir'))));
  f.hidden=false;f.scrollTop=rolagem;$('#controles').hidden=true}
function cumprir(m){m.feita=true;m.feitaEm=Date.now();if(rota?.id===m.id)encerrarRota();fecharFolha();salvar();
  const c=$('#cumprida');c.querySelector('span').textContent=m.titulo;c.hidden=true;void c.offsetWidth;c.hidden=false;setTimeout(()=>c.hidden=true,3000)}

/* ---------- rota ---------- */
const MODOS={carro:['routed-car','driving','Carro'],pe:['routed-foot','foot','A pé'],bike:['routed-bike','bike','Bicicleta']};
const MODO_GOOGLE={carro:'driving',pe:'walking',bike:'bicycling'};
let rota=null,esperaRota=null,modo=localStorage.getItem('modo')||'carro',pedidoRota=0;
async function tracarRota(id,refazer){const m=missoes.find(x=>x.id===id);if(!m)return;
  if(!eu){esperaRota=id;ligarGps();if(esperaRota)aviso('Procurando sua localização para traçar a rota…');return}
  const n=++pedidoRota,[srv,perfil]=MODOS[modo],de=eu.slice();
  if(!refazer){fecharFolha();rota={id,de,quando:Date.now(),carregando:true};mostrarLinha();pintarRota()}else rota.quando=Date.now();
  try{const j=await buscarJson(`https://routing.openstreetmap.de/${srv}/route/v1/${perfil}/${de.join(',')};${m.lugar.join(',')}?overview=full&geometries=geojson`);
    if(n!==pedidoRota||!rota)return;if(j.code!=='Ok')throw Error(j.code);const r=j.routes[0];
    rota={id,de,quando:Date.now(),linha:r.geometry,km:r.distance,seg:r.duration};
  }catch(e){if(n!==pedidoRota||!rota)return;if(refazer)return;rota={...rota,carregando:false,falhou:true}}
  mostrarLinha();pintarRota();if(!refazer)enquadrar(rota.linha?.coordinates||[de,m.lugar],190,70)}
// Refaz a rota conforme a pessoa anda, no máximo a cada 30 s, para respeitar o servidor gratuito.
function acompanharRota(){if(!rota||rota.carregando)return;const m=missoes.find(x=>x.id===rota.id);if(!m)return;
  if(metros(eu,m.lugar)<60&&!rota.chegou){rota.chegou=true;if(!mirando&&$('#tela').hidden){aviso('Você chegou. Veja o que precisa fazer aqui.');abrirMissao(m.id)}return}
  if(!rota.chegou&&metros(eu,rota.de)>120&&Date.now()-rota.quando>30000)tracarRota(m.id,true)}
function mostrarLinha(){mapa.getSource('rota')?.setData(rota?.linha?{type:'Feature',properties:{},geometry:rota.linha}:{type:'FeatureCollection',features:[]})}
function encerrarRota(){rota=null;pedidoRota++;mostrarLinha();pintarRota()}
function pintarRota(){const b=$('#barra-rota');b.hidden=!rota||mirando;$('#busca').hidden=!!rota&&!mirando;$('#lateral').hidden=!!rota||mirando;if(!rota)return;
  const m=missoes.find(x=>x.id===rota.id);
  b.replaceChildren(el('div.resumo',{},el('div',{},el('b',{},rota.carregando?'Traçando rota…':rota.falhou?'Rota indisponível':`${duracao(rota.seg)} · ${distancia(rota.km)}`),
      el('small',{},rota.falhou?'Tente de novo ou use o Google Maps':m.titulo+(m.local?' · '+m.local:''))),el('button.fechar',{rotulo:'Encerrar rota',onclick:encerrarRota},icone('fechar'))),
    el('div.modos',{},...Object.entries(MODOS).map(([k,v])=>el('button'+(k===modo?'.ativo':''),{rotulo:v[2],onclick:()=>{modo=k;localStorage.setItem('modo',k);tracarRota(m.id)}},icone(k))),
      el('button.google',{onclick:()=>window.open(`https://www.google.com/maps/dir/?api=1&destination=${m.lugar[1]},${m.lugar[0]}&travelmode=${MODO_GOOGLE[modo]}`,'_blank')},icone('abrir'),'Google Maps')))}

/* ---------- botão voltar do Android: devolve true quando já tratou ---------- */
window.voltar=()=>{if(!$('#resultados').hidden){$('#resultados').hidden=true;return true}
  if(!$('#tela').hidden){fecharTela();return true}if(mirando){$('#mira-cancelar').click();return true}
  if(!$('#folha').hidden){fecharFolha();return true}if(rota){encerrarRota();return true}if(filtro){filtrar(null);return true}return false};

/* ---------- versão nova: o Android chama quando já baixou ou quando há instalador mais novo ---------- */
let versao='';fetch('pacote.json').then(r=>r.json()).then(p=>versao=p.versao).catch(()=>{});
window.versaoNova=n=>{const f=$('#novidade');const agora=()=>{if(n.novo)location.reload();else{f.hidden=true;window.open(n.apk,'_blank')}};
  f.replaceChildren(el('p',{},n.novo?`Versão ${n.versao} pronta`:'Há um instalador novo do Bora!'),el('button.primario',{onclick:agora},n.novo?'Atualizar':'Baixar'),el('button.fechar',{rotulo:'Depois',onclick:()=>f.hidden=true},icone('fechar')));f.hidden=false};

document.title=NOME;desenharLateral();desenharPinos();
if(!visao)seguir=true;
ligarGps();
if(!missoes.length)aviso('Toque no + para marcar sua primeira missão no mapa.');
