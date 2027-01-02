// A base de lugares muda com o app aberto, e depois sem internet. Uso: node ferramentas/testar-base-nova.js
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'../web'),lugares=path.join(__dirname,'../publicado/lugares');const tipos={html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(raiz,path.normalize(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':tipos[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(8134);
let ruins=0;const ver=(t,ok)=>{console.log(ok?'ok  ':'RUIM',t);if(!ok)ruins++};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost'}:undefined});
 const c=await b.newContext({viewport:{width:412,height:860},geolocation:{longitude:-35.4915,latitude:-6.8508},permissions:['geolocation']});
 const p=await c.newPage();p.on('pageerror',e=>{console.log('ERRO',e.message);ruins++});let versao='antiga',quebrado=false;
 await c.route('**/photon.komoot.io/**',r=>r.fulfill({json:{features:[]}}));
 await c.route('**/publicado/lugares/**',r=>{const n=path.basename(new URL(r.request().url()).pathname),f=path.join(lugares,n),h={'access-control-allow-origin':'*'};if(!fs.existsSync(f))return r.fulfill({status:404,headers:h});
  const d=JSON.parse(fs.readFileSync(f));if(n==='indice.json')d.versao=versao;else if(quebrado)return r.abort();else if(versao==='antiga')d.lugares=d.lugares.filter(l=>!l[0].includes('OGB'));r.fulfill({json:d,headers:h})});
 const abrir=async()=>{await p.goto('http://localhost:8134/index.html');await p.waitForFunction(()=>eu,null,{timeout:15000})};
 const acha=async(q,nome)=>{await p.locator('#campo-busca').fill('');await p.locator('#campo-busca').blur();await p.locator('#campo-busca').fill(q);await p.waitForTimeout(1500);return (await p.locator('#resultados').innerText()).includes(nome)};
 await abrir();ver('base antiga não tem o colégio',!await acha('Ogb','Colégio OGB'));
 versao='nova';await p.evaluate(()=>{const d=Date.now;Date.now=()=>d()+6*60000});
 ver('base nova chega com o app aberto',await acha('Ogb','Colégio OGB'));
 versao='terceira';quebrado=true;await abrir();ver('se o arquivo novo falha, a cópia antiga responde',await acha('Ogb','Colégio OGB'));
 quebrado=false;ver('e a nova é baixada na busca seguinte',await acha('Ogb','Colégio OGB')&&await p.evaluate(async()=>{const k=await caches.keys();return !!await (await caches.open('lugares-terceira')).match(LUGARES+'-142_-28.json',{ignoreSearch:true})&&k.length>0}));
 await b.close();srv.close();process.exit(ruins?1:0)})().catch(e=>{console.error(e);process.exit(1)});
