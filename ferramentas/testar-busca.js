// Busca com posição em Guarabira. Os arquivos de lugares vêm da pasta local; o resto, da internet. Uso: node ferramentas/testar-busca.js [captura.png]
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'../web'),lugares=path.join(__dirname,'../publicado/lugares');const tipos={html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(raiz,path.normalize(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':tipos[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(8125);
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost'}:undefined});
 const c=await b.newContext({viewport:{width:412,height:860},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'pt-BR',geolocation:{longitude:-35.4915,latitude:-6.8508},permissions:['geolocation']});
 const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log('ERRO',e.message));let fora=false;
 await c.route('**/publicado/lugares/**',r=>{if(fora)return r.abort();const f=path.join(lugares,path.basename(new URL(r.request().url()).pathname));fs.existsSync(f)?r.fulfill({path:f,contentType:'text/plain',headers:{'access-control-allow-origin':'*'}}):r.fulfill({status:404})});
 await p.goto('http://localhost:8125/index.html');await p.waitForFunction(()=>eu,null,{timeout:15000});
 const ver=async(q,enter)=>{await p.locator('#campo-busca').fill(q);if(enter)await p.keyboard.press('Enter');const t=Date.now();await p.locator('.achado').first().waitFor().catch(()=>{});const ms=Date.now()-t;if(enter)await p.waitForFunction(()=>!$('#resultados').innerText.includes('Buscando…'),null,{timeout:15000});
  console.log(`\n${q}${enter?' [Enter]':''} (${ms} ms)\n  `+(await p.locator('.achado').allInnerTexts()).slice(0,6).map(x=>x.replace(/\n+/g,' | ')).join('\n  '))};
 await ver('Master');if(process.argv[2])await p.screenshot({path:process.argv[2]});
 for(const q of ['mastr carnes','farmacia','objetivo','açai','supermercado sao','banco do brasil'])await ver(q);
 await ver('shopping manaira',true);await ver('rua napoleao laureano',true);await ver('zzxxqq',true);console.log(await p.locator('#resultados').innerText());
 await p.locator('#campo-busca').fill('Master Carnes');await p.locator('.achado').first().click();await p.locator('#mira-ok').click();console.log('\nlocal da missão:',await p.locator('#f-local').inputValue());
 fora=true;await p.reload();await p.waitForTimeout(1500);await ver('Master');
 await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
