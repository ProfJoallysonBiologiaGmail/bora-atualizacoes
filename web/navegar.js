'use strict';
/* Navegação curva a curva sobre a rota do OSRM. Não conhece a tela nem o mapa: recebe posições e devolve o que mostrar e falar. */
const Navegar=(()=>{
const LADO={left:'à esquerda',right:'à direita','slight left':'levemente à esquerda','slight right':'levemente à direita','sharp left':'totalmente à esquerda','sharp right':'totalmente à direita'};
const ICONE={left:'esquerda',right:'direita','slight left':'leve_esquerda','slight right':'leve_direita','sharp left':'forte_esquerda','sharp right':'forte_direita',straight:'frente',uturn:'retorno'};
const ORDINAL=['','primeira','segunda','terceira','quarta','quinta','sexta','sétima','oitava'];
const naRua=n=>!n?'':/^(rua|r\.|avenida|av\.?|travessa|estrada|rodovia|praça|alameda|ladeira|via|marginal|ponte) /i.test(n)?' na '+n:/^(beco|viaduto|anel|largo|contorno|corredor|parque) /i.test(n)?' no '+n:' em '+n;
// Transforma a manobra em {icone, texto, rua}. null = não precisa avisar (a rua só muda de nome, por exemplo).
function manobra(p){const m=p.maneuver,l=LADO[m.modifier],rua=p.name||p.ref||'',reto=m.modifier==='straight'||!m.modifier;
  const r=(icone,texto)=>({icone,texto,rua,fala:texto+naRua(rua)});
  if(m.type==='arrive')return {...r('chegada','Chegada'),fala:'Chegada'};
  if(m.type==='depart'||m.type==='exit roundabout'||m.type==='exit rotary')return null;
  if(m.modifier==='uturn')return r('retorno','Faça o retorno');
  if(m.type==='roundabout'||m.type==='rotary')return {...r('rotatoria',m.exit?'Na rotatória, '+m.exit+'ª saída':'Entre na rotatória'),fala:(m.exit?'Na rotatória, pegue a '+(ORDINAL[m.exit]||m.exit+'ª')+' saída':'Entre na rotatória')+naRua(rua)};
  if(m.type==='roundabout turn')return r('rotatoria',reto?'Siga em frente na rotatória':'Na rotatória, vire '+l);
  if(reto)return m.type==='new name'||m.type==='notification'||m.type==='continue'?null:r('frente','Siga em frente');
  if(m.type==='new name'||m.type==='notification')return null;
  const i=ICONE[m.modifier]||'frente',reta=l.replace(/^(levemente|totalmente) /,'');
  if(m.type==='fork')return r(i,'Mantenha-se '+reta);
  if(m.type==='on ramp')return r(i,'Pegue o acesso '+reta);
  if(m.type==='off ramp')return r(i,'Pegue a saída '+reta);
  if(m.type==='merge')return r(i,'Entre na via '+reta);
  return r(i,m.modifier.startsWith('slight')?'Vire '+l:'Vire '+l)}
const falaMetros=m=>m>=950?(k=>k===1?'1 quilômetro':String(k).replace('.',',')+' quilômetros')(m<10000?Math.round(m/100)/10:Math.round(m/1000)):Math.max(50,Math.round(m/50)*50)+' metros';
const R=Math.PI/180,passo=(a,b)=>{const k=Math.cos((a[1]+b[1])/2*R);return Math.hypot((b[0]-a[0])*R*k,(b[1]-a[1])*R)*6371000};
const rumo=(a,b)=>{const k=Math.cos((a[1]+b[1])/2*R);return (Math.atan2((b[0]-a[0])*k,b[1]-a[1])/R+360)%360};

/** rota: resposta do OSRM com steps=true e geometries=geojson. destino: nome para falar na chegada. */
function criar(rota,destino){
  const pts=[],ac=[],manobras=[];let soma=0;
  for(const p of rota.legs.flatMap(l=>l.steps)){
    const m=manobra(p);if(m)manobras.push({...m,em:soma,falou:0});
    for(const c of p.geometry.coordinates){const u=pts[pts.length-1];if(u){const d=passo(u,c);if(d<.05)continue;soma+=d}pts.push(c);ac.push(soma)}}
  const total=soma,segundos=rota.duration;let feito=0,longe=0,chegou=false,comecou=false;
  function achar(c){let melhor={fora:Infinity,s:0,i:0};
    for(let i=0;i+1<pts.length;i++){if(ac[i+1]<feito-60)continue;if(ac[i]>feito+3000&&melhor.fora<30)break;
      const [a,b]=[pts[i],pts[i+1]],k=Math.cos(c[1]*R),bx=(b[0]-a[0])*k,by=b[1]-a[1],px=(c[0]-a[0])*k,py=c[1]-a[1];
      const t=Math.min(1,Math.max(0,(px*bx+py*by)/(bx*bx+by*by||1))),q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],s=ac[i]+(ac[i+1]-ac[i])*t;
      // Entre dois trechos igualmente perto (ida e volta na mesma avenida), vale o que vem logo depois do já percorrido.
      const d=passo(c,q),nota=d+Math.max(0,Math.abs(s-feito)-80)*.05;if(nota<(melhor.nota??Infinity))melhor={fora:d,nota,s,i,ponto:q}}
    return melhor}
  /** p: {lugar:[lon,lat], v: m/s, precisao: m}. Devolve {manobra, em, depois, restante, seg, ponto, rumo, fala, fora, chegou}. */
  function andar(p){const v=Math.max(0,p.v||0),a=achar(p.lugar);let fala='';
    const limite=Math.max(40,Math.min(80,(p.precisao||0)*1.5));longe=a.fora>limite?longe+1:0;
    if(a.fora<=limite)feito=Math.max(feito-20,a.s);
    const restante=Math.max(0,total-feito),k=manobras.findIndex(m=>m.em>feito+3),m=manobras[k]||manobras[manobras.length-1],em=Math.max(0,m.em-feito),depois=manobras[k+1]&&k>=0?manobras[k+1]:null;
    if(!chegou&&longe===0&&restante<30){chegou=true;fala='Você chegou'+(destino?'. '+destino:'')+'.'}
    else if(!chegou&&longe===0){
      const agora=Math.max(35,v*4.5),perto=Math.max(200,v*18),nivel=em<=agora?3:em<=perto?2:em<=perto*3.2&&em>perto*1.4?1:0;
      if(nivel>m.falou){const junto=depois&&nivel===3&&depois.em-m.em<70&&depois.icone!=='chegada';
        if(m.icone==='chegada')fala=nivel===3?'Seu destino está logo à frente.':'Em '+falaMetros(em)+', você chega ao destino.';
        else fala=nivel===3?m.fala+(junto?', e depois '+depois.fala[0].toLowerCase()+depois.fala.slice(1):'')+'.':'Em '+falaMetros(em)+', '+m.fala[0].toLowerCase()+m.fala.slice(1)+'.';
        m.falou=nivel;if(junto)depois.falou=Math.max(depois.falou,2)}
      else if(!comecou||(k>0&&em>1200&&!m.falou&&!m.siga)){fala='Siga por '+falaMetros(em)+'.';m.siga=true}
      comecou=true}
    return {manobra:m,em,depois:depois&&depois.em-m.em<300?depois:null,restante,seg:Math.round(segundos*restante/(total||1)),ponto:a.ponto,rumo:rumo(pts[a.i],pts[Math.min(a.i+1,pts.length-1)]),fala,fora:longe>=3,chegou}}
  /** Ponto da rota a s metros do começo, para a demonstração. */
  function ponto(s){let i=0;while(i+2<pts.length&&ac[i+1]<s)i++;const t=Math.min(1,Math.max(0,(s-ac[i])/(ac[i+1]-ac[i]||1)));return [0,1].map(j=>pts[i][j]+(pts[i+1][j]-pts[i][j])*t)}
  return {andar,ponto,total,manobras,linha:{type:'LineString',coordinates:pts}}}
return {criar,manobra,falaMetros}})();
if(typeof module!=='undefined')module.exports=Navegar;
