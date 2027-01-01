// Com "Todas as missões", os balões aparecem todos, mesmo com o mapa longe; os outros itens da barra filtram. Uso: node ferramentas/testar-pinos.js [captura.png]
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'../web'),tipos={html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(raiz,path.normalize(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':tipos[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(8133);
const ok=(b,n)=>{console.log((b?'ok ':'FALHOU ')+n);if(!b)process.exitCode=1};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost'}:undefined});
 const c=await b.newContext({viewport:{width:412,height:860},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'pt-BR',geolocation:{longitude:-35.4895,latitude:-6.8532},permissions:['geolocation']});
 const m=(id,titulo,tipo,lugar)=>({id,titulo,tipo,local:'',lugar,data:'',hora:'',nota:'',itens:[],feita:false});
 await c.addInitScript(l=>{localStorage.missoes=JSON.stringify(l)},[m('a','Master Carnes','compras',[-35.49284,-6.85107]),m('b','Provas','escola',[-35.4895,-6.8557]),m('c','Consulta','saude',[-34.84,-7.1]),m('d','Oficina','outra',[-35.495,-6.849]),m('e','Feira','compras',[-35.49284,-6.85107])]);
 const p=await c.newPage();p.setDefaultTimeout(20000);p.on('console',m=>m.text().startsWith('coberto')&&console.log('  '+m.text()));p.on('pageerror',e=>ok(false,'erro na página: '+e.message));
 await p.goto('http://localhost:8133/index.html');await p.waitForFunction(()=>eu&&mapa.getLayer('predio-real'));
 // Quantos balões dá para tocar de verdade: o ponto no meio de cada um pertence a ele.
 const tocaveis=()=>p.evaluate(async()=>{await new Promise(r=>setTimeout(r,400));return pinos.filter(p=>{const r=p.corpo.querySelector('svg').getBoundingClientRect();return (t=>p.getElement().contains(t)||void(innerWidth>r.x&&console.log('coberto:',p.missao.titulo,Math.round(r.x),Math.round(r.y),t?.outerHTML.slice(0,80))))(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).length});
 const parado=()=>p.waitForFunction(()=>!mapa.isMoving());
 const quantos=()=>p.evaluate(()=>pinos.length);
 await p.getByRole('button',{name:'Saúde',exact:true}).click();await parado();ok(await quantos()===1,'Saúde mostra só as de saúde');
 await p.getByRole('button',{name:'Todas as missões'}).click();await parado();await p.evaluate(()=>mapa.jumpTo({center:[-35.3,-6.9],zoom:7.9,pitch:0}));
 ok(await quantos()===5&&await tocaveis()===5,'Todas as missões: os 5 balões aparecem com o mapa longe');
 if(process.argv[2]){await p.waitForTimeout(2500);await p.screenshot({path:process.argv[2]})}
 await p.evaluate(()=>mapa.jumpTo({center:[-35.493,-6.853],zoom:15}));{const t=await tocaveis();ok(t===4,'de perto, dois balões no mesmo endereço não se escondem ('+t+' à vista)')};
 ok(await p.evaluate(()=>pinos.filter(p=>p.corpo.style.transform).length)===1,'de perto, os outros ficam no ponto exato');
 await p.getByRole('button',{name:'Missão: Feira'}).locator('svg').first().click();ok((await p.locator('#folha h2').textContent())==='Feira','tocar no balão deslocado abre a missão certa');await parado();
 ok(await p.evaluate(()=>!$('.pino.escolhido .corpo').style.transform),'a missão aberta fica no ponto exato');
 await p.getByRole('button',{name:'Fechar'}).click();await parado();await p.getByRole('button',{name:'Compras',exact:true}).click();await parado();ok(await p.evaluate(()=>pinos.length===2&&mapa.getZoom()>14),'Compras mostra só as de compras');
 await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
