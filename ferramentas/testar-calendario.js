// Calendário da barra lateral. Uso: node ferramentas/testar-calendario.js [captura.png]
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'../web'),tipos={html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(raiz,path.normalize(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':tipos[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(8135);
const ok=(b,n)=>{console.log((b?'ok ':'FALHOU ')+n);if(!b)process.exitCode=1};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost'}:undefined});
 const c=await b.newContext({viewport:{width:360,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'pt-BR',timezoneId:'America/Fortaleza',geolocation:{longitude:-35.4895,latitude:-6.8532},permissions:['geolocation']});
 const m=(id,titulo,tipo,data,hora='',feita=false)=>({id,titulo,tipo,local:'',lugar:[-35.49284,-6.85107],data,hora,nota:'',itens:[],feita});
 await c.addInitScript(l=>{if(!localStorage.missoes)localStorage.missoes=JSON.stringify(l)},[m('a','Master Carnes','compras','2027-01-02','18:00'),m('b','Corrigir provas','escola','2027-01-14','08:00'),m('c','Alergologista','saude','2027-01-14','14:00'),m('d','Banco','banco','2027-01-14'),m('e','Feira','compras','2027-01-14','07:00'),m('f','Requisitar instalação','outra',''),m('g','Fotos','escola','2026-12-31','',true),m('i','Cinco','casa','2027-01-15'),m('j','Cinco','casa','2027-01-15'),m('k','Cinco','casa','2027-01-15'),m('l','Cinco','casa','2027-01-15'),m('n','Cinco','casa','2027-01-15'),m('h','Matrículas','escola','2027-02-28','09:00')]);
 const p=await c.newPage();p.setDefaultTimeout(10000);p.on('pageerror',e=>ok(false,'erro na página: '+e.message));await p.clock.setFixedTime(new Date('2027-01-02T16:30:00-03:00'));
 await p.goto('http://localhost:8135/index.html');await p.waitForFunction(()=>eu);
 const bt=n=>p.getByRole('button',{name:n}),mes=()=>p.locator('.mes h3').textContent(),lista=()=>p.locator('.do-dia').innerText(),abrir=()=>p.getByRole('button',{name:'Calendário',exact:true}).click();
 ok(await p.evaluate(()=>$('#lateral').children[1].getAttribute('aria-label'))==='Todas as missões','Todas as missões continua sendo o segundo ícone');
 if(process.argv[2]){await p.waitForTimeout(4000);await p.screenshot({path:process.argv[2].replace('.png','-mapa.png')})}
 await abrir();ok(await mes()==='Janeiro de 2027','abre no mês de hoje');let t=await lista();ok(/Master Carnes/.test(t)&&/Sem data[\s\S]*Requisitar/i.test(t),'mostra as missões de hoje e as sem data');
 ok(await p.evaluate(()=>{const g=[...$('.grade').children];return g.indexOf(g.find(x=>x.tagName==='BUTTON'))-7})===5,'1º de janeiro de 2027 cai na sexta');
 await bt(/^14 de janeiro/).click();t=await lista();ok(/quinta-feira, 14/i.test(t)&&t.indexOf('Feira\n')<t.indexOf('Corrigir')&&t.indexOf('Corrigir')<t.indexOf('Alergo'),'dia 14 em ordem de hora');ok(await bt('14 de janeiro, 4 missões').count()===1,'dia 14 conta 4 missões');
 ok(await p.evaluate(()=>$('#tela').scrollWidth<=innerWidth&&[...document.querySelectorAll('.grade button')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1)),'cabe na largura da tela');
 if(process.argv[2])await p.screenshot({path:process.argv[2]});
 await bt('Mês anterior').click();ok(await mes()==='Dezembro de 2026','volta para dezembro de 2026');await bt(/^31 de dezembro/).click();ok(/Fotos/.test(await lista())&&!await bt('Nova missão neste dia').count(),'dia passado mostra a cumprida e não oferece nova missão');
 await bt('Próximo mês').click();await bt('Próximo mês').click();ok(await mes()==='Fevereiro de 2027'&&await p.locator('.grade button').count()===28,'fevereiro tem 28 dias');
 await bt(/^10 de fevereiro/).click();await bt('Nova missão neste dia').click();await bt('Cancelar').click();ok(await mes()==='Fevereiro de 2027'&&/10 de fevereiro/i.test(await lista()),'cancelar volta ao mesmo dia');
 await bt('Nova missão neste dia').click();await p.evaluate(()=>mirar([-35.48816,-6.85472],'Colégio OGB Guarabira'));await bt('Marcar aqui').click();
 ok(await p.locator('#f-data').inputValue()==='2027-02-10'&&await p.locator('#f-titulo').inputValue()==='Colégio OGB Guarabira','nova missão leva o dia, mesmo usando a busca');
 await bt('Salvar missão').click();ok(await p.locator('#folha h2').textContent()==='Colégio OGB Guarabira','salvou');await bt('Fechar').click();
 await abrir();await bt('Próximo mês').click();await bt(/^10 de fevereiro, 1 missão/).click();await p.locator('.cartao',{hasText:'OGB'}).click();ok(await p.locator('#folha h2').textContent()==='Colégio OGB Guarabira'&&await p.locator('#tela').isHidden(),'tocar na missão abre no mapa');
 await bt('Fechar').click();await abrir();ok(await p.evaluate(()=>voltar())&&await p.locator('#tela').isHidden(),'o voltar do Android fecha o calendário');
 await p.getByRole('button',{name:'Registro de missões'}).click();ok(await p.locator('.cartao').count()===14,'registro de missões continua inteiro');
 await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
