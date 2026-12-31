'use strict';
/* O que a tela do celular (app.js) e a do carro (carro.js) usam em comum. */
const TIPOS={compras:'Compras',escola:'Escola',festa:'Festa',comida:'Comida',saude:'Saúde',banco:'Banco',casa:'Casa',carro:'Carro',roupa:'Roupas',treino:'Treino',igreja:'Igreja',outra:'Outra'};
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
const porData=(a,b)=>((a.data||'9')+(a.hora||'99')).localeCompare((b.data||'9')+(b.hora||'99'));
// Resumo das missões abertas para a notificação fixa do Android.
const paraAviso=l=>JSON.stringify(l.filter(m=>!m.feita).sort(porData).map(({id,titulo,local,data,hora})=>({id,titulo,local:local===titulo?'':local,data,hora})));
function balao(tipo,feita){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 46 56');
  s.innerHTML=`<path d="M14 2h18l12 12v18L32 44h-3l-6 10-6-10h-3L2 32V14z" fill="${feita?'#ffd9e6':'#ff3f8e'}" stroke="#1b0710" stroke-width="2.5" stroke-linejoin="round"/><path transform="translate(9 9) scale(1.17)" d="${ICONES[feita?'certo':tipo]}" fill="#16060d"/>`;return s}
// Mira em volta do balão escolhido, com a distância embaixo.
function anel(){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('class','anel');s.setAttribute('viewBox','0 0 76 76');
  s.innerHTML='<g fill="none" stroke-linecap="butt" stroke-dasharray="26 27.4" stroke-dashoffset="13"><circle cx="38" cy="38" r="34" stroke="#16060d" stroke-width="7"/><circle cx="38" cy="38" r="34" stroke="#fff" stroke-width="4"/></g>';return s}
function seta(){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 34 34');
      s.innerHTML=`<circle cx="17" cy="17" r="15" fill="#111" stroke="#fff" stroke-width="3"/><path transform="translate(7 6) scale(.83)" d="${ICONES.seta}" fill="#fff"/>`;return s}
function camadasDaRota(mapa){
  mapa.addSource('rota',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  const j={'line-cap':'round','line-join':'round'};
  mapa.addLayer({id:'rota-borda',type:'line',source:'rota',layout:j,paint:{'line-color':'#7d0f42','line-width':12}},'predio');
  mapa.addLayer({id:'rota-linha',type:'line',source:'rota',layout:j,paint:{'line-color':'#ff3f8e','line-width':8}},'predio');
}
