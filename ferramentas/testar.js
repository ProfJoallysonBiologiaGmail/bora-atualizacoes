// Abre o app num celular simulado. Uso: node ferramentas/testar.js pasta-das-capturas
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'../web'),out=process.argv[2]||'/tmp/capturas';fs.mkdirSync(out,{recursive:true});
const tipos={html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(raiz,path.normalize(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':tipos[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(8123);
const mercado=[-35.4961364,-6.8505998];
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost'}:undefined});
 const c=await b.newContext({viewport:{width:412,height:860},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'pt-BR',timezoneId:'America/Fortaleza',geolocation:{longitude:-35.4902,latitude:-6.8551},permissions:['geolocation']});
 const p=await c.newPage();const erros=[];p.on('pageerror',e=>erros.push('ERRO '+e.message));p.on('console',m=>['error','warning'].includes(m.type())&&erros.push(m.text()));p.on('requestfailed',r=>erros.push('FALHOU '+r.url().slice(0,90)));
 const hoje=new Date().toLocaleDateString('sv',{timeZone:'America/Fortaleza'});
 await p.addInitScript(([l,h])=>{if(!localStorage.missoes){localStorage.missoes=JSON.stringify([{id:'a',titulo:'Fazer as compras da ceia',tipo:'compras',local:'Supermercado São Manoel',lugar:l,data:h,hora:'17:00',nota:'A ceia é amanhã. Passe no mercado e volte com tudo da lista.',itens:[{t:'Arroz e uvas-passas',ok:true},{t:'Refrigerante',ok:false},{t:'Panetone',ok:false}],feita:false}]);localStorage.visao=JSON.stringify({c:l,z:16,p:45,b:0})}},[mercado,hoje]);
 const foto=async n=>{await p.waitForTimeout(500);await p.waitForFunction(()=>mapa.loaded()&&!mapa.isMoving(),null,{timeout:60000}).catch(()=>erros.push('mapa lento em '+n));await p.screenshot({path:`${out}/${n}.png`})};
 await p.goto('http://localhost:8123/index.html');await p.waitForFunction(()=>mapa.loaded(),null,{timeout:60000});
 await foto('1-mapa');await p.locator('.pino').click();await foto('2-missao');
 if(process.argv[3]!=='previa'){
 await p.getByRole('checkbox',{name:'Refrigerante'}).click();await p.locator('#novo-item').fill('Farofa');await p.keyboard.press('Enter');
 console.log('itens',await p.evaluate(()=>missoes[0].itens));
 await p.getByRole('button',{name:'Traçar rota'}).click();await p.waitForFunction(()=>rota&&!rota.carregando,null,{timeout:20000});console.log('rota',await p.evaluate(()=>[rota.km,rota.seg,rota.falhou]));await foto('3-rota');
 await p.getByRole('button',{name:'A pé'}).click();await p.waitForTimeout(3000);console.log('a pe',await p.locator('#barra-rota b').textContent());
 await p.getByRole('button',{name:'Encerrar rota'}).click();
 await p.locator('#campo-busca').fill('rodoviaria guarabira');await p.waitForTimeout(3500);console.log('busca',await p.locator('#resultados').innerText());await foto('4-busca');await p.locator('#limpar-busca').click();
 await p.locator('#bt-nova').click();await foto('5-mira');await p.locator('#mira-ok').click();await p.locator('.tipos button',{hasText:'Escola'}).click();await p.locator('#f-titulo').fill('Corrigir as provas');await p.locator('#f-item').fill('Provas do 9º ano');await foto('6-formulario');
 await p.getByRole('button',{name:'Salvar missão'}).click();await foto('7-salva');console.log('missoes',await p.evaluate(()=>missoes.map(m=>[m.titulo,m.tipo,m.itens.length])));
 await p.getByRole('button',{name:'Cumprir'}).click();await p.waitForTimeout(700);await p.screenshot({path:out+'/8-cumprida.png'});
 await p.getByRole('button',{name:'Registro de missões'}).click();await foto('9-registro');
 console.log('voltar',await p.evaluate(()=>[voltar(),voltar()]));await p.reload();await p.waitForTimeout(1500);console.log('apos recarregar',await p.evaluate(()=>missoes.length));}
 console.log(erros.slice(0,15));await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
