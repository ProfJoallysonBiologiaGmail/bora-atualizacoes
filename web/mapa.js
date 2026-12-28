// Estilo do mapa: dados reais do OpenStreetMap (via OpenFreeMap) com cores de mapa de jogo.
const COR={agua:'#1488c9',terra:'#e3e2e6',mato:'#b5cc5a',mata:'#8dbb74',areia:'#f3d468',predio:'#a8b6d3',rua:'#4b4b50',rodovia:'#6a6a70'};
function estiloMapa(){
  const largura=(a,b,c)=>['interpolate',['exponential',1.5],['zoom'],8,a,14,b,19,c];
  const cl=(...v)=>['match',['get','class'],v,true,false];
  const linha=(id,filtro,cor,w,extra={},minzoom=0)=>({id,type:'line',source:'osm','source-layer':'transportation',minzoom,filter:filtro,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':cor,'line-width':w,...extra}});
  const nome=['coalesce',['get','name:pt'],['get','name']];
  const texto=(id,camada,filtro,tam,minzoom,extra={},maxzoom=24)=>({id,type:'symbol',source:'osm','source-layer':camada,minzoom,maxzoom,filter:filtro,
    layout:{'text-field':nome,'text-font':['Noto Sans Bold'],'text-size':tam,'text-max-width':8,...extra},
    paint:{'text-color':'#fff','text-halo-color':'#3b4152','text-halo-width':1.6}});
  return {version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources:{osm:{type:'vector',url:'https://tiles.openfreemap.org/planet'}},
    layers:[
      {id:'fundo',type:'background',paint:{'background-color':COR.terra}},
      {id:'cobertura',type:'fill',source:'osm','source-layer':'landcover',filter:cl('grass','farmland','wetland'),paint:{'fill-color':COR.mato,'fill-antialias':false}},
      {id:'mata',type:'fill',source:'osm','source-layer':'landcover',filter:cl('wood'),paint:{'fill-color':COR.mata,'fill-antialias':false}},
      {id:'areia',type:'fill',source:'osm','source-layer':'landcover',filter:cl('sand'),paint:{'fill-color':COR.areia}},
      {id:'urbano',type:'fill',source:'osm','source-layer':'landuse',filter:cl('residential','commercial','industrial','retail','school','hospital','university'),paint:{'fill-color':COR.terra}},
      {id:'parque',type:'fill',source:'osm','source-layer':'park',paint:{'fill-color':COR.mato,'fill-opacity':.45}},
      {id:'campo',type:'fill',source:'osm','source-layer':'landuse',filter:cl('pitch','playground','stadium','cemetery'),paint:{'fill-color':COR.mato}},
      {id:'agua',type:'fill',source:'osm','source-layer':'water',filter:['!=',['get','brunnel'],'tunnel'],paint:{'fill-color':COR.agua}},
      {id:'rio',type:'line',source:'osm','source-layer':'waterway',paint:{'line-color':COR.agua,'line-width':largura(.6,2,8)}},
      {id:'pista',type:'line',source:'osm','source-layer':'aeroway',minzoom:11,filter:['==',['geometry-type'],'LineString'],paint:{'line-color':'#7b7b82','line-width':largura(1,6,50)}},
      linha('caminho',cl('path','track'),'#b9a98a',largura(.3,1,4),{'line-dasharray':[2,1.5]},14),
      linha('servico',cl('service'),'#8d8d94',largura(.2,1,9),{},14),
      linha('rua',cl('minor'),COR.rua,largura(.3,2.2,18),{},12),
      linha('avenida',cl('secondary','tertiary'),COR.rua,largura(.7,4,26)),
      linha('rodovia',cl('motorway','trunk','primary'),COR.rodovia,largura(1.6,6.5,34)),
      linha('faixa',cl('motorway','trunk','primary'),'#f4dc7c',largura(.3,1,3),{'line-dasharray':[6,4]},12),
      linha('trilho',cl('rail'),'#caa98f',largura(.5,1.5,5),{},11),
      {id:'divisa',type:'line',source:'osm','source-layer':'boundary',filter:['all',['<=',['get','admin_level'],4],['!=',['get','maritime'],1]],paint:{'line-color':'#ff9c55','line-width':2,'line-dasharray':[4,3]}},
      {id:'predio',type:'fill-extrusion',source:'osm','source-layer':'building',minzoom:14,paint:{'fill-extrusion-color':COR.predio,'fill-extrusion-height':['coalesce',['get','render_height'],5],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.85}},
      texto('nome-rua','transportation_name',cl('minor','secondary','tertiary','primary','trunk','motorway'),13,14,{'symbol-placement':'line'}),
      texto('nome-agua','water_name',['has','name'],14,9),
      texto('nome-lugar','poi',['<=',['coalesce',['get','rank'],99],25],12,16),
      texto('nome-bairro','place',cl('suburb','neighbourhood','quarter','hamlet'),['interpolate',['linear'],['zoom'],12,13,16,18],12,{'text-transform':'uppercase'}),
      texto('nome-vila','place',cl('village','town'),['interpolate',['linear'],['zoom'],8,13,14,24],8,{'text-transform':'uppercase'},15),
      texto('nome-cidade','place',cl('city'),['interpolate',['linear'],['zoom'],5,14,13,34],5,{'text-transform':'uppercase'},15),
      texto('nome-estado','place',cl('state'),16,4,{'text-transform':'uppercase'},7)
    ]};
}
