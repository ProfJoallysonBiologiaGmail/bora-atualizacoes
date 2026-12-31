// Estilo do mapa: dados reais do OpenStreetMap (via OpenFreeMap) com cores de mapa de jogo.
const COR={agua:'#3cc3dc',raso:'#8fe0e6',terra:'#c9cbd3',mato:'#b9d58a',mata:'#93bf7c',areia:'#f3dba4',rua:'#f1eff5',borda:'#a6a8b6',avenida:'#fbe8ae',bordaAvenida:'#c9a765',texto:'#1d2233'};
const TONS=['#8f9fc4','#a9b5d2','#bcc3da','#7f8db3'];
// Prédios com altura (ferramentas/predios.py). Dentro desta área eles substituem os do OpenStreetMap.
const PREDIOS={url:'https://raw.githubusercontent.com/ProfJoallysonBiologiaGmail/bora-atualizacoes/main/publicado/predios/',versao:'2026-12-16.0',area:[-35.991211,-7.362467,-34.760742,-6.686431]};
// Cada bloco fica guardado no celular: gasta internet uma vez só e aparece mesmo sem sinal.
maplibregl.addProtocol('predios',async({url},corte)=>{const u=PREDIOS.url+url.slice(10)+'.gz?v='+PREDIOS.versao,nome='predios-'+PREDIOS.versao;let c=null,r=null;
  try{c=await caches.open(nome);r=await c.match(u)}catch{}
  if(!r){r=await fetch(u,{signal:corte.signal});if(r.status===404)return {data:new ArrayBuffer(0)};if(!r.ok)throw Error('prédios: HTTP '+r.status);
    try{if(c)await c.put(u,r.clone());for(const k of await caches.keys())if(k.startsWith('predios-')&&k!==nome)await caches.delete(k)}catch{}}
  return {data:await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}});
function estiloMapa(){
  const largura=(a,b,c)=>['interpolate',['exponential',1.5],['zoom'],8,a,14,b,19,c];
  const cl=(...v)=>['match',['get','class'],v,true,false];
  const linha=(id,filtro,cor,w,extra={},minzoom=0)=>({id,type:'line',source:'osm','source-layer':'transportation',minzoom,filter:filtro,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':cor,'line-width':w,...extra}});
  const nome=['coalesce',['get','name:pt'],['get','name']];
  const texto=(id,camada,filtro,tam,minzoom,extra={},maxzoom=24)=>({id,type:'symbol',source:'osm','source-layer':camada,minzoom,maxzoom,filter:filtro,
    layout:{'text-field':nome,'text-font':['Noto Sans Bold'],'text-size':tam,'text-max-width':8,...extra},
    paint:{'text-color':'#fff','text-halo-color':COR.texto,'text-halo-width':1.7}});
  const [o,s,l,n]=PREDIOS.area,area={type:'Polygon',coordinates:[[[o,s],[l,s],[l,n],[o,n],[o,s]]]};
  const predio=(id,fonte,camada,tom,altura,extra)=>({id,type:'fill-extrusion',source:fonte,'source-layer':camada,minzoom:14.5,...extra,
    paint:{'fill-extrusion-color':['match',tom,0,TONS[0],1,TONS[1],2,TONS[2],TONS[3]],'fill-extrusion-height':['interpolate',['linear'],['zoom'],14.5,0,15.5,altura],'fill-extrusion-opacity':.94}});
  return {version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    light:{anchor:'viewport',color:'#fff',intensity:.42,position:[1.3,215,38]},
    sources:{osm:{type:'vector',url:'https://tiles.openfreemap.org/planet'},predios:{type:'vector',tiles:['predios://{x}/{y}'],minzoom:14,maxzoom:14,bounds:PREDIOS.area,attribution:'Prédios: Overture Maps, Google Open Buildings, Microsoft'}},
    layers:[
      {id:'fundo',type:'background',paint:{'background-color':COR.terra}},
      {id:'cobertura',type:'fill',source:'osm','source-layer':'landcover',filter:cl('grass','farmland','wetland'),paint:{'fill-color':COR.mato,'fill-antialias':false}},
      {id:'mata',type:'fill',source:'osm','source-layer':'landcover',filter:cl('wood'),paint:{'fill-color':COR.mata,'fill-antialias':false}},
      {id:'areia',type:'fill',source:'osm','source-layer':'landcover',filter:cl('sand'),paint:{'fill-color':COR.areia}},
      {id:'urbano',type:'fill',source:'osm','source-layer':'landuse',filter:cl('residential','commercial','industrial','retail','school','hospital','university'),paint:{'fill-color':COR.terra}},
      {id:'parque',type:'fill',source:'osm','source-layer':'park',paint:{'fill-color':COR.mato,'fill-opacity':.45}},
      {id:'campo',type:'fill',source:'osm','source-layer':'landuse',filter:cl('pitch','playground','stadium','cemetery'),paint:{'fill-color':COR.mato}},
      {id:'agua',type:'fill',source:'osm','source-layer':'water',filter:['!=',['get','brunnel'],'tunnel'],paint:{'fill-color':COR.agua}},
      {id:'beira',type:'line',source:'osm','source-layer':'water',filter:['!=',['get','brunnel'],'tunnel'],paint:{'line-color':COR.raso,'line-width':largura(1,3,14),'line-offset':0}},
      {id:'rio',type:'line',source:'osm','source-layer':'waterway',paint:{'line-color':COR.agua,'line-width':largura(.6,2,8)}},
      {id:'pista',type:'line',source:'osm','source-layer':'aeroway',minzoom:11,filter:['==',['geometry-type'],'LineString'],paint:{'line-color':'#f1eff5','line-width':largura(1,6,50)}},
      linha('caminho',cl('path','track'),'#b9a98a',largura(.3,1,4),{'line-dasharray':[2,1.5]},14),
      linha('servico',cl('service'),'#e2e1e9',largura(.2,1,9),{},14),
      linha('rua-borda',cl('minor'),COR.borda,largura(.5,3.2,24),{},13),
      linha('avenida-borda',cl('secondary','tertiary'),COR.bordaAvenida,largura(1,5.2,33)),
      linha('rodovia-borda',cl('motorway','trunk','primary'),COR.bordaAvenida,largura(2.2,8.5,42)),
      linha('rua',cl('minor'),COR.rua,largura(.3,2.2,19),{},12),
      linha('avenida',cl('secondary','tertiary'),COR.avenida,largura(.7,4,28)),
      linha('rodovia',cl('motorway','trunk','primary'),COR.avenida,largura(1.6,6.8,36)),
      linha('faixa',cl('motorway','trunk','primary'),'#d98b3f',largura(.3,1,3),{'line-dasharray':[6,4]},13),
      linha('trilho',cl('rail'),'#caa98f',largura(.5,1.5,5),{},11),
      {id:'divisa',type:'line',source:'osm','source-layer':'boundary',filter:['all',['<=',['get','admin_level'],4],['!=',['get','maritime'],1]],paint:{'line-color':'#ff9c55','line-width':2,'line-dasharray':[4,3]}},
      predio('predio','osm','building',['%',['to-number',['id'],0],4],['coalesce',['get','render_height'],5],{filter:['>',['distance',area],0]}),
      predio('predio-real','predios','predio',['get','t'],['get','h'],{}),
      texto('nome-rua','transportation_name',cl('minor','secondary','tertiary','primary','trunk','motorway'),13,14,{'symbol-placement':'line'}),
      texto('nome-agua','water_name',['has','name'],14,9),
      texto('nome-lugar','poi',['<=',['coalesce',['get','rank'],99],25],12,16),
      texto('nome-bairro','place',cl('suburb','neighbourhood','quarter','hamlet'),['interpolate',['linear'],['zoom'],12,13,16,18],12,{'text-transform':'uppercase'}),
      texto('nome-vila','place',cl('village','town'),['interpolate',['linear'],['zoom'],8,13,14,24],8,{'text-transform':'uppercase'},15),
      texto('nome-cidade','place',cl('city'),['interpolate',['linear'],['zoom'],5,14,13,34],5,{'text-transform':'uppercase'},15),
      texto('nome-estado','place',cl('state'),16,4,{'text-transform':'uppercase'},7)
    ]};
}
