// Mapa do carro (Android Auto) no navegador, com o percurso simulado. Uso: node ferramentas/testar-carro.js [pasta-das-capturas]
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'../web'),publicado=path.join(__dirname,'../publicado'),pasta=process.argv[2];
const tipos={html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(raiz,path.normalize(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':tipos[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(8129);
const ok=(b,n)=>{console.log((b?'ok ':'FALHOU ')+n);if(!b)process.exitCode=1};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost'}:undefined});
 const c=await b.newContext({viewport:{width:800,height:480},locale:'pt-BR',timezoneId:'America/Fortaleza',geolocation:{longitude:-35.4895,latitude:-6.8532},permissions:['geolocation']});
 const h={'access-control-allow-origin':'*'};let rotas=0;
 await c.route('**/publicado/predios/**',r=>{const f=path.join(publicado,'predios',new URL(r.request().url()).pathname.split('/predios/')[1]);fs.existsSync(f)?r.fulfill({path:f,contentType:'application/octet-stream',headers:h}):r.fulfill({status:404,headers:h})});
 c.on('request',r=>{if(r.url().includes('routing.openstreetmap.de'))rotas++});
 await c.addInitScript(l=>{if(!localStorage.missoes)localStorage.missoes=JSON.stringify(l);window.rec=[];window.Carro=new Proxy({},{get:(_,f)=>(...a)=>rec.push([f,...a])})},
  [{id:'a',titulo:'Master Carnes',tipo:'compras',local:'Master Carnes',lugar:[-35.49284,-6.85107],data:'',hora:'',nota:'',itens:[{t:'Picanha',ok:false},{t:'Carvão',ok:false}],feita:false},{id:'b',titulo:'Corrigir as provas',tipo:'escola',local:'',lugar:[-35.4869,-6.8557],data:'',hora:'',nota:'',itens:[],feita:false}]);
 const p=await c.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>ok(false,'erro na página: '+e.message));
 const foto=n=>pasta&&p.screenshot({path:path.join(pasta,n+'.png')});const ultimo=f=>p.evaluate(f=>{const r=rec.filter(x=>x[0]===f).at(-1);return r&&(f==='falar'?r[1]:JSON.parse(r[1]))},f);
 await p.goto('http://localhost:8129/carro.html');await p.waitForFunction(()=>eu&&mapa.loaded());await p.evaluate(()=>carro.area(10,10,10,330));
 const e=await ultimo('estado');ok(e.gps&&e.missoes.length===2&&e.missoes[0].longe>300,'lista de missões com distância');await p.waitForTimeout(2500);await foto('carro-1-lista');
 await p.evaluate(()=>carro.abrir('a'));await p.waitForTimeout(3500);ok(await p.evaluate(()=>mapa.getPitch()>55&&mapa.getZoom()>17),'missão aberta em 3D');await foto('carro-2-missao');
 // Celular e carro abertos juntos: um vê o que o outro mudou.
 const t=await c.newPage();await t.goto('http://localhost:8129/index.html');await t.waitForFunction(()=>eu);
 await p.evaluate(()=>carro.item('a',0,true));await t.waitForFunction(()=>missoes[0].itens[0].ok);ok(true,'item marcado no carro aparece no celular');
 await t.evaluate(()=>{missoes[0].itens[1].ok=true;salvar()});await p.waitForFunction(()=>missoes[0].itens[1].ok);ok(true,'item marcado no celular aparece no carro');await t.close();
 await p.evaluate(()=>{carro.area(110,10,60,10);carro.tracar('a')});await p.waitForFunction(()=>nav?.rota);let g=await ultimo('guia');ok(g.estado==='indo'&&g.texto&&g.restante>500,'rota com manobra: '+g.texto+' ('+g.rua+'), '+g.em+' m');
 await p.evaluate(()=>carro.simular(60));await p.waitForTimeout(9000);await foto('carro-3-navegando');g=await ultimo('guia');ok(g.estado==='indo'&&g.restante<800,'avança na rota, faltam '+g.restante+' m');
 // Sai da rota: pede outra.
 const n=rotas;await p.evaluate(()=>{pararDemo();demo=1;ultimoPedido=0;const l=[-35.4893,-6.8500];let i=0;window.fuga=setInterval(()=>posicao([l[0]+i*5e-5,l[1]+(i++)*9e-5],9,30,5),300)});
 await p.waitForFunction(()=>rec.some(x=>x[0]==='falar'&&x[1].startsWith('Recalculando')));await p.waitForTimeout(3000);ok(rotas>n,'fora da rota, recalcula ('+(rotas-n)+' pedido)');
 await p.evaluate(()=>{clearInterval(fuga);demo=null;carro.encerrar();posicao([-35.4895,-6.8532],0,null,5);carro.tracar('a')});await p.waitForFunction(()=>nav?.rota);await p.evaluate(()=>carro.simular(200));
 await p.waitForFunction(()=>rec.some(x=>x[0]==='guia'&&JSON.parse(x[1]).estado==='chegou'),null,{timeout:40000});ok((await ultimo('falar')).startsWith('Você chegou'),'avisa a chegada');
 console.log('  falas:',(await p.evaluate(()=>rec.filter(x=>x[0]==='falar').map(x=>x[1]))).join(' | '));
 await p.evaluate(()=>carro.cumprir('a'));ok((await ultimo('estado')).missoes.length===1&&(await ultimo('avisos')).length===1,'cumprir no carro tira da lista e da notificação');
 await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
