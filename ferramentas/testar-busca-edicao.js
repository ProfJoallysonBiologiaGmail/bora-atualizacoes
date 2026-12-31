// Busca, edição, exclusão e uso sem localização.
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'../web');const tipos={html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(raiz,path.normalize(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':tipos[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(8124);
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost'}});
 const c=await b.newContext({viewport:{width:360,height:640},isMobile:true,hasTouch:true,locale:'pt-BR'});const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log('ERRO',e.message));
 await p.goto('http://localhost:8124/index.html');await p.waitForTimeout(1500);
 await p.locator('#campo-busca').fill('supermercado guarabira');await p.waitForTimeout(3000);console.log('sugestoes:',(await p.locator('#resultados').innerText()).replace(/\n+/g,' | '));await p.locator('#campo-busca').press('Enter');await p.locator('#resultados button',{hasText:'Manoel'}).first().click();
 await p.locator('#mira-ok').click();console.log('local preenchido:',await p.locator('#f-local').inputValue());
 await p.locator('#f-titulo').fill('Feira');await p.locator('#f-data').fill('2020-01-02');await p.getByRole('button',{name:'Ajustar o ponto no mapa'}).click();await p.locator('#mira-cancelar').click();
 console.log('rascunho mantido:',await p.locator('#f-titulo').inputValue());await p.getByRole('button',{name:'Salvar missão'}).click();
 console.log('cartao:',(await p.locator('#folha .topo').innerText()).replace(/\n/g,' | '));
 await p.getByRole('button',{name:'Traçar rota'}).click();await p.waitForTimeout(600);console.log('sem GPS:',await p.locator('#aviso').innerText());
 await p.getByRole('button',{name:'Editar missão'}).click();await p.locator('#f-titulo').fill('Feira <b>grande</b>');await p.getByRole('button',{name:'Salvar missão'}).click();console.log('editada:',await p.locator('#folha h2').textContent(),await p.evaluate(()=>missoes.length));
 await p.getByRole('button',{name:'Editar missão'}).click();const a=p.locator('#tela .discreto').last();await a.click();await a.click();console.log('apagada:',await p.evaluate(()=>missoes.length));
 await p.evaluate(()=>mapa.fire('contextmenu',{lngLat:{lng:-35.49,lat:-6.85}}));console.log('toque longo abre:',await p.locator('#tela h2').textContent());
 await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
