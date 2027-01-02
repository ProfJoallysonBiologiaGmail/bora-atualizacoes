'use strict';
const NOME='Bora!';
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

/* ---------- dados, guardados no próprio celular ---------- */
let missoes=[],eu=null;
try{missoes=JSON.parse(localStorage.getItem('missoes'))||[]}catch{}
function salvar(){try{localStorage.setItem('missoes',JSON.stringify(missoes))}catch{aviso('Não consegui salvar. Verifique o espaço livre do celular.')}
  desenharLateral();desenharPinos();avisarAndroid()}
// O Android mantém uma notificação fixa com as missões abertas (a partir do app 1.6).
function avisarAndroid(){window.Bora?.missoes(paraAviso(missoes))}
// A tela do carro também mexe nas missões: relê o que ela gravou.
function reler(){if(formAberto())return;try{const l=localStorage.getItem('missoes');if(l&&l!==JSON.stringify(missoes)){missoes=JSON.parse(l);if(escolhida&&!missoes.some(m=>m.id===escolhida&&!m.feita))fecharFolha();desenharLateral();desenharPinos();const m=missoes.find(x=>x.id===escolhida);if(m)pintarFolha(m)}}catch{}}
addEventListener('storage',e=>e.key==='missoes'&&reler());document.addEventListener('visibilitychange',()=>document.hidden||reler());
window.abrirPeloAviso=id=>{if(mirando||formAberto())return;fecharTela();filtro=null;desenharLateral();abrirMissao(id)};
const formAberto=()=>!!$('#tela form');

/* ---------- mapa ---------- */
let visao;try{visao=JSON.parse(localStorage.getItem('visao'))}catch{}
const mapa=new maplibregl.Map({container:'mapa',style:estiloMapa(),center:visao?.c||[-35.49,-6.855],zoom:visao?.z||13.5,pitch:visao?.p??40,bearing:visao?.b||0,maxPitch:65,attributionControl:false});
mapa.addControl(new maplibregl.AttributionControl({compact:false,customAttribution:'<a href="https://www.openstreetmap.org/fixthemap" target="_blank">Corrigir o mapa</a>'}),'bottom-right');
mapa.on('moveend',()=>{const c=mapa.getCenter();localStorage.setItem('visao',JSON.stringify({c:[c.lng,c.lat],z:mapa.getZoom(),p:mapa.getPitch(),b:mapa.getBearing()}))});
let avisouMapa=false;
mapa.on('error',e=>{console.warn(e.error?.message);if(!avisouMapa&&!mapa.isSourceLoaded('osm')){avisouMapa=true;aviso('Sem internet para carregar o mapa. Suas missões continuam salvas.')}});
mapa.on('load',()=>{
  camadasDaRota(mapa);
  mostrarLinha();desenharPinos();
});
mapa.on('click',()=>{if(!$('#resultados').hidden)$('#resultados').hidden=true;else if(!mirando)largarMissao()});
mapa.on('contextmenu',e=>{if(!mirando)abrirFormulario({lugar:[e.lngLat.lng,e.lngLat.lat]})});

$('#mira-pino').append(balao('outra'));

const textoMetros=m=>eu?distancia(metros(eu,m.lugar)):'';
let filtro=null,escolhida=null;const pinos=[];
const visiveis=()=>missoes.filter(m=>(!filtro||m.tipo===filtro)&&(!m.feita||m.id===escolhida));
const FILTRO_LUGARES=['<=',['coalesce',['get','rank'],99],25];
function desenharPinos(){if(mapa.getLayer('nome-lugar')){const l=visiveis().map(m=>m.lugar);
    mapa.setFilter('nome-lugar',l.length?['all',FILTRO_LUGARES,['>',['distance',{type:'MultiPoint',coordinates:l}],45]]:FILTRO_LUGARES)}
  pinos.splice(0).forEach(p=>p.remove());
  for(const m of visiveis()){const e=el('div.pino'+(m.feita?'.feita':'')+(m.id===escolhida?'.escolhido':''),{role:'button',tabIndex:0,rotulo:'Missão: '+m.titulo,
      onclick:ev=>{ev.stopPropagation();if(!mirando)abrirMissao(m.id)}},el('div.corpo',{},balao(m.tipo,m.feita),m.id===escolhida&&[anel(),el('span.metros',{},textoMetros(m))]));
    const p=new maplibregl.Marker({element:e,anchor:'bottom'}).setLngLat(m.lugar).addTo(mapa);p.missao=m;p.corpo=e.firstChild;pinos.push(p)}
  separarPinos()}
// Com o mapa longe, balões vizinhos cairiam um em cima do outro: cada um vai para a vaga livre mais próxima do seu lugar.
const VAGAS=[];for(let y=0;y<6;y++)for(let x=-6;x<=6;x++)VAGAS.push([x*40,-y*50]);VAGAS.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
function separarPinos(){const ocupado=[],ordem=p=>p.missao.id===escolhida?0:1;
  for(const p of [...pinos].sort((a,b)=>ordem(a)-ordem(b)||porData(a.missao,b.missao))){const c=mapa.project(p.getLngLat());
    const [x,y]=VAGAS.find(([x,y])=>!ocupado.some(o=>Math.abs(o[0]-c.x-x)<38&&Math.abs(o[1]-c.y-y)<48))||[0,0];
    ocupado.push([c.x+x,c.y+y]);p.corpo.style.transform=x||y?`translate(${x}px,${y}px)`:''}}
mapa.on('move',separarPinos);
function desenharLateral(){const l=$('#lateral');const usados=Object.keys(TIPOS).filter(t=>missoes.some(m=>!m.feita&&m.tipo===t));
  if(filtro&&!usados.includes(filtro))filtro=null;
  const b=(ic,rot,ativo,fn,h)=>el('button'+(ativo?'.ativo':'')+(h?'.hoje':''),{rotulo:rot,onclick:fn},icone(ic));
  l.replaceChildren(b('diario','Registro de missões',false,abrirDiario),b('mapa','Todas as missões',!filtro,()=>filtrar(null)),b('calendario','Calendário',false,()=>abrirCalendario()),
    ...usados.map(t=>b(t,TIPOS[t],filtro===t,()=>filtrar(t),missoes.some(m=>!m.feita&&m.tipo===t&&m.data&&m.data<=dia()))))}
function filtrar(t){filtro=t;desenharLateral();fecharFolha();desenharPinos();enquadrar(visiveis().map(m=>m.lugar))}
function enquadrar(pontos,topo=110,baixo=90){if(!pontos.length)return;const l=new maplibregl.LngLatBounds();pontos.forEach(p=>l.extend(p));
  const alt=mapa.getContainer().clientHeight;if(topo+baixo>alt-120)baixo=Math.max(40,alt-120-topo);
  mapa.fitBounds(l,{padding:{top:topo,bottom:baixo,left:105,right:75},maxZoom:16.5,pitch:Math.min(45,mapa.getPitch()),bearing:mapa.getBearing()})}

/* ---------- onde estou ---------- */
let marcaEu=null,seguir=false,vigia=null;
function ligarGps(){if(vigia!=null)return;if(!navigator.geolocation){seguir=false;return aviso('Este aparelho não informa a localização.')}
  vigia=navigator.geolocation.watchPosition(p=>{eu=[p.coords.longitude,p.coords.latitude];
    if(!marcaEu){      marcaEu=new maplibregl.Marker({element:el('div.eu',{rotulo:'Você está aqui'},seta()),rotationAlignment:'map'}).setLngLat(eu).addTo(mapa)}
    marcaEu.setLngLat(eu);if(p.coords.heading!=null&&!isNaN(p.coords.heading)&&p.coords.speed>1)marcaEu.setRotation(p.coords.heading);
    const alvo=missoes.find(m=>m.id===escolhida),rotulo=$('.pino .metros');if(alvo&&rotulo)rotulo.textContent=textoMetros(alvo);
    if(seguir){seguir=false;mapa.flyTo({center:eu,zoom:Math.max(15.5,mapa.getZoom())})}
    if(esperaRota){const id=esperaRota;esperaRota=null;tracarRota(id)}else acompanharRota();
  },e=>{if(e.code===1||!eu){const pediu=seguir||esperaRota;navigator.geolocation.clearWatch(vigia);vigia=null;seguir=false;esperaRota=null;
      if(pediu)aviso(e.code===1?'Permita a localização para o app saber onde você está.':'Não encontrei sua localização. Ligue o GPS e tente de novo.')}},
  {enableHighAccuracy:true,maximumAge:5000,timeout:25000})}
$('#bt-gps').onclick=()=>{if(eu)mapa.flyTo({center:eu,zoom:Math.max(15.5,mapa.getZoom())});else{seguir=true;aviso('Procurando sua localização…')}ligarGps()};
const rotulo3d=()=>$('#bt-3d').textContent='Visualização '+(mapa.getPitch()>5?'2D':'3D');
$('#bt-3d').onclick=()=>mapa.easeTo({pitch:mapa.getPitch()>5?0:58,bearing:0});mapa.on('pitchend',rotulo3d);rotulo3d();

/* ---------- marcar o local com a mira ---------- */
let mirando=false,rascunho=null,nomeBuscado=null;
function mirar(centro,nome,base){fecharFolha();fecharTela();rascunho=base||(mirando?rascunho:null);mirando=true;nomeBuscado=nome?{nome,centro}:null;
  $('#mira').hidden=false;$('#controles').hidden=true;$('#lateral').hidden=true;$('#barra-rota').hidden=true;$('#busca').hidden=false;
  if(centro)mapa.jumpTo({center:centro,zoom:Math.max(16.5,mapa.getZoom()),pitch:0});else mapa.easeTo({pitch:0,duration:300})}
function sairMira(){mirando=false;$('#mira').hidden=true;$('#controles').hidden=false;$('#lateral').hidden=false;pintarRota()}
$('#bt-nova').onclick=()=>mirar();
$('#mira-cancelar').onclick=()=>{const r=rascunho;sairMira();if(r?.lugar)abrirFormulario(r);else if(r?.data)abrirCalendario(r.data)};
$('#mira-ok').onclick=()=>{const c=mapa.getCenter(),lugar=[c.lng,c.lat],r=rascunho||{},achado=nomeBuscado&&metros(nomeBuscado.centro,lugar)<150?nomeBuscado.nome:'';
  // Ao mudar o ponto de uma missão ainda não salva, o nome sugerido antes não vale mais.
  const mudou=!r.id&&r.lugar&&(achado||metros(r.lugar,lugar)>30),sugerido=mudou&&r.titulo===r.local;
  sairMira();abrirFormulario({...r,lugar,local:achado||(mudou?'':r.local||''),titulo:sugerido?'':r.titulo||''})};
// Próxima hora cheia: 7h36 vira 8h; depois das 23h, passa para o dia seguinte.
function proximaHora(){const d=new Date();d.setHours(d.getHours()+1,0,0,0);return {data:dia(d),hora:String(d.getHours()).padStart(2,'0')+':00'}}

/* ---------- formulário ---------- */

function abrirFormulario(base){fecharFolha();const m={titulo:'',tipo:'compras',local:'',...proximaHora(),nota:'',itens:[],...structuredClone(base)};if(!m.id&&!m.titulo)m.titulo=m.local;
  const titulo=el('input.campo',{id:'f-titulo',value:m.titulo,maxLength:80,placeholder:'Ex.: Fazer a feira do mês',autocomplete:'off'});
  const local=el('input.campo',{id:'f-local',value:m.local,maxLength:80,placeholder:'Ex.: Supermercado',autocomplete:'off'});
  const data=el('input.campo',{id:'f-data',type:'date',value:m.data}),hora=el('input.campo',{id:'f-hora',type:'time',value:m.hora});
  const semData=el('button.discreto',{type:'button',onclick:()=>{data.value=hora.value='';semData.hidden=true}},icone('fechar'),'Deixar sem data e hora');
  const verData=()=>semData.hidden=!data.value&&!hora.value;data.oninput=hora.oninput=verData;verData();
  // Tocar no nome sugerido seleciona tudo, para trocar digitando por cima.
  titulo.onfocus=()=>{if(titulo.value&&titulo.value===local.value)titulo.select()};
  const nota=el('textarea.campo',{id:'f-nota',rows:2,value:m.nota,maxLength:500});
  const rotItens=el('label',{htmlFor:'f-item'}),tipos=el('div.tipos'),lista=el('ul.itens');
  const pintarTipos=()=>{tipos.replaceChildren(...Object.entries(TIPOS).map(([t,n])=>el('button'+(m.tipo===t?'.ativo':''),{type:'button','aria-pressed':String(m.tipo===t),onclick:()=>{m.tipo=t;pintarTipos()}},icone(t),n)));
    rotItens.textContent=LISTA_DO_TIPO[m.tipo]||'Objetivos da missão'};
  const pintarItens=()=>lista.replaceChildren(...m.itens.map((it,i)=>el('li',{},el('span.marca',{},el('span.txt',{},it.t)),el('button.tirar',{type:'button',rotulo:'Tirar '+it.t,onclick:()=>{m.itens.splice(i,1);pintarItens()}},icone('fechar')))));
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
    el('label',{htmlFor:'f-data'},'Dia e hora (opcional)'),el('div.linha',{},data,hora),semData,
    rotItens,lista,novo,el('label',{htmlFor:'f-nota'},'Anotação'),nota,
    m.id&&botaoApagar(m.id),el('div.salvar',{},el('button.primario',{type:'submit'},'Salvar missão')));
  abrirTela(m.id?'Editar missão':'Nova missão',form);
  if(!m.id&&!m.local)nomeDoPonto(m.lugar).then(n=>{if(!n||!form.isConnected||local.value)return;local.value=n;if(!titulo.value)titulo.value=n}).catch(()=>{})}
function botaoApagar(id){let certeza=false;const b=el('button.discreto',{type:'button',onclick:()=>{
    if(!certeza){certeza=true;b.classList.add('confirma');b.lastChild.textContent='Toque de novo para apagar de vez';return}
    if(rota?.id===id)encerrarRota();missoes=missoes.filter(x=>x.id!==id);fecharTela();salvar();aviso('Missão apagada.')}},icone('lixo'),el('span',{},'Apagar missão'));return b}
function linhaNovoItem(id,aoGuardar){const c=el('input.campo',{id,maxLength:120,placeholder:'Adicionar item',autocomplete:'off',enterKeyHint:'done',rotulo:'Adicionar item'});
  const guardar=()=>{const t=c.value.trim();if(t){c.value='';aoGuardar(t)}};
  c.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();guardar();c.focus()}};
  const l=el('div.novo-item',{},c,el('button',{type:'button',rotulo:'Adicionar item à lista',onclick:()=>{guardar();c.focus()}},icone('mais')));l.guardar=guardar;return l}

/* ---------- telas ---------- */
function abrirTela(titulo,...conteudo){const t=$('#tela');$('#aviso').hidden=true;t.replaceChildren(el('div.topo',{},el('div',{},el('h2',{},titulo)),el('button.fechar',{rotulo:'Fechar',onclick:fecharTela},icone('fechar'))),...conteudo);t.hidden=false;t.scrollTop=0}
function fecharTela(){$('#tela').hidden=true;$('#tela').replaceChildren()}
function cartao(m){const n=m.itens.length,ok=m.itens.filter(i=>i.ok).length;
  return el('button.cartao'+(m.feita?'.feita':''),{onclick:()=>{fecharTela();filtro=null;desenharLateral();abrirMissao(m.id)}},el('span.selo',{},icone(m.feita?'certo':m.tipo)),
    el('div',{},el('b',{},m.titulo),el('small',{},[m.feita?'':quando(m),m.local===m.titulo?'':m.local,n?`${ok} de ${n} ${n>1?"itens":"item"}`:'',eu&&!m.feita?distancia(metros(eu,m.lugar)):''].filter(Boolean).join(' · '))))}
function abrirDiario(){fecharFolha();const abertas=missoes.filter(m=>!m.feita).sort(porData),feitas=missoes.filter(m=>m.feita).sort((a,b)=>(b.feitaEm||0)-(a.feitaEm||0));
  const grupos=[['Para hoje',abertas.filter(m=>m.data&&m.data<=dia())],['Próximas',abertas.filter(m=>m.data>dia())],['Sem data',abertas.filter(m=>!m.data)],['Cumpridas',feitas]];
  abrirTela('Registro de missões',...(missoes.length?grupos.filter(g=>g[1].length).flatMap(([t,l])=>[el('h3',{},t),...l.map(cartao)]):[el('p.vazio',{},'Nenhuma missão ainda. Toque no + do mapa para marcar a primeira.')]),versao&&el('p.versao',{},'Bora! '+versao+' · Lugares e prédios: Overture Maps, OpenStreetMap, Google Open Buildings e Microsoft. Alturas estimadas por satélite.')||'')}

/* ---------- calendário: o mês com os ícones das missões em cada dia; embaixo, as missões do dia tocado ---------- */
function abrirCalendario(escolhido=dia()){fecharFolha();let [ano,mes]=escolhido.split('-').map(Number);
  const nome=el('h3',{'aria-live':'polite'}),grade=el('div.grade'),lista=el('div.do-dia');
  const porExtenso=(d,o)=>{const t=new Date(d+'T12:00').toLocaleDateString('pt-BR',o);return t[0].toUpperCase()+t.slice(1)};
  const doDia=d=>missoes.filter(m=>m.data===d).sort((a,b)=>!!a.feita-!!b.feita||porData(a,b));
  const mudar=n=>{const d=new Date(ano,mes-1+n,1);ano=d.getFullYear();mes=d.getMonth()+1;const h=dia();escolhido=h.startsWith(dia(d).slice(0,7))?h:dia(d);pintar()};
  const pintar=()=>{const hoje=dia(),sem=missoes.filter(m=>!m.feita&&!m.data),l=doDia(escolhido);
    nome.textContent=porExtenso(dia(new Date(ano,mes-1,1)),{month:'long',year:'numeric'});
    grade.replaceChildren(...['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(x=>el('span',{'aria-hidden':'true'},x)),...Array.from({length:new Date(ano,mes-1,1).getDay()},()=>el('i')),
      ...Array.from({length:new Date(ano,mes,0).getDate()},(_,i)=>{const d=dia(new Date(ano,mes-1,i+1)),t=doDia(d),cabem=t.length>4?3:4;
        return el('button'+(d===hoje?'.hoje':'')+(d===escolhido?'.ativo':''),{'aria-pressed':String(d===escolhido),rotulo:porExtenso(d,{day:'numeric',month:'long'})+(d===hoje?', hoje':'')+(t.length?`, ${t.length} ${t.length>1?'missões':'missão'}`:''),onclick:()=>{escolhido=d;pintar()}},
          el('b',{},String(i+1)),el('div',{},t.slice(0,cabem).map(m=>el('span.selo'+(m.feita?'.feita':''),{},icone(m.feita?'certo':m.tipo))),t.length>cabem&&el('small',{},'+'+(t.length-cabem))))}));
    lista.replaceChildren(el('h3',{},(escolhido===hoje?'Hoje, ':'')+(escolhido===hoje?new Date(escolhido+'T12:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long'}):porExtenso(escolhido,{weekday:'long',day:'numeric',month:'long'}))),
      ...(l.length?l.map(cartao):[el('p.nada',{},'Nenhuma missão neste dia.')]),
      ...(escolhido>=hoje?[el('button.secundario',{onclick:()=>mirar(null,null,escolhido===hoje?{...proximaHora()}:{data:escolhido})},icone('mais'),'Nova missão neste dia')]:[]),
      ...(sem.length?[el('h3',{},'Sem data'),...sem.map(cartao)]:[]))};
  pintar();
  abrirTela('Calendário',el('div.mes',{},el('button',{rotulo:'Mês anterior',onclick:()=>mudar(-1)},icone('antes')),nome,el('button',{rotulo:'Próximo mês',onclick:()=>mudar(1)},icone('depois'))),grade,lista)}

// Ao abrir a missão o mapa chega perto e inclina; ao fechar, volta para onde estava (se a pessoa não mexeu no mapa).
let antes=null;mapa.on('dragstart',()=>antes=null);
function largarMissao(){const v=antes;fecharFolha();if(v)mapa.easeTo({...v,duration:900})}
function fecharFolha(){antes=null;if($('#folha').hidden)return;$('#folha').hidden=true;$('#controles').hidden=mirando;escolhida=null;desenharPinos()}
function abrirMissao(id,mover=true){const m=missoes.find(x=>x.id===id);if(!m)return;escolhida=id;desenharPinos();pintarFolha(m);
  if(!mover)return;antes||={center:mapa.getCenter(),zoom:mapa.getZoom(),pitch:mapa.getPitch(),bearing:mapa.getBearing()};
  mapa.flyTo({center:m.lugar,zoom:Math.max(17.6,mapa.getZoom()),pitch:62,bearing:antes.bearing||-24,offset:[0,-Math.round($('#folha').offsetHeight/2)+50],duration:1800,maxDuration:3500})}
function pintarFolha(m){const f=$('#folha'),rolagem=f.scrollTop,todos=m.itens.length&&m.itens.every(i=>i.ok);
  const itens=el('ul.itens',{},m.itens.map(it=>el('li'+(it.ok?'.ok':''),{},el('button.marca',{role:'checkbox','aria-checked':String(it.ok),onclick:()=>{it.ok=!it.ok;salvar();pintarFolha(m)}},el('span.caixa',{},it.ok&&icone('certo')),el('span.txt',{},it.t)))));
  const novo=linhaNovoItem('novo-item',t=>{m.itens.push({t,ok:false});salvar();pintarFolha(m);$('#novo-item').focus();f.scrollTop=1e6});
  f.replaceChildren(el('div.topo',{},el('span.selo',{},icone(m.tipo)),
      el('div',{},el('h2',{},m.titulo),m.local&&m.local!==m.titulo&&el('p',{},m.local),m.data&&el('p.quando',{},quando(m))),
      el('button.fechar',{rotulo:'Editar missão',onclick:()=>abrirFormulario(m)},icone('editar')),el('button.fechar',{rotulo:'Fechar',onclick:largarMissao},icone('fechar'))),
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
      el('small',{},rota.falhou?'Tente de novo ou use o Google Maps':m.titulo+(m.local&&m.local!==m.titulo?' · '+m.local:''))),el('button.fechar',{rotulo:'Encerrar rota',onclick:encerrarRota},icone('fechar'))),
    el('div.modos',{},...Object.entries(MODOS).map(([k,v])=>el('button'+(k===modo?'.ativo':''),{rotulo:v[2],onclick:()=>{modo=k;localStorage.setItem('modo',k);tracarRota(m.id)}},icone(k))),
      el('button.google',{onclick:()=>window.open(`https://www.google.com/maps/dir/?api=1&destination=${m.lugar[1]},${m.lugar[0]}&travelmode=${MODO_GOOGLE[modo]}`,'_blank')},icone('abrir'),'Google Maps')))}

/* ---------- botão voltar do Android: devolve true quando já tratou ---------- */
window.voltar=()=>{if(!$('#resultados').hidden){$('#resultados').hidden=true;return true}
  if(!$('#tela').hidden){fecharTela();return true}if(mirando){$('#mira-cancelar').click();return true}
  if(!$('#folha').hidden){largarMissao();return true}if(rota){encerrarRota();return true}if(filtro){filtrar(null);return true}return false};

/* ---------- versão nova: o Android chama quando já baixou ou quando há instalador mais novo ---------- */
let versao='';fetch('pacote.json').then(r=>r.json()).then(p=>versao=p.versao).catch(()=>{});
window.versaoNova=n=>{const f=$('#novidade');const agora=()=>{if(n.novo)location.reload();else{f.hidden=true;window.open(n.apk,'_blank')}};
  f.replaceChildren(el('p',{},n.novo?`Versão ${n.versao} pronta`:'Há um instalador novo do Bora!'),el('button.primario',{onclick:agora},n.novo?'Atualizar':'Baixar'),el('button.fechar',{rotulo:'Depois',onclick:()=>f.hidden=true},icone('fechar')));f.hidden=false};

document.title=NOME;desenharLateral();desenharPinos();avisarAndroid();
if(!visao)seguir=true;
ligarGps();
if(!missoes.length)aviso('Toque no + para marcar sua primeira missão no mapa.');
