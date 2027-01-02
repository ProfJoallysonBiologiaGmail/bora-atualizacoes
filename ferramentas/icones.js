// Gera web/icones.js com só os ícones usados (Material Design Icons, licença Apache 2.0).
const m=require('@mdi/js'),fs=require('fs'),path=require('path');
const n={compras:'mdiCart',escola:'mdiSchool',festa:'mdiPartyPopper',comida:'mdiSilverwareForkKnife',saude:'mdiMedicalBag',banco:'mdiBank',casa:'mdiHome',carro:'mdiCar',roupa:'mdiTshirtCrew',treino:'mdiDumbbell',igreja:'mdiChurch',outra:'mdiFlag',
mapa:'mdiMap',pino:'mdiMapMarkerOutline',diario:'mdiBookOpenVariant',mais:'mdiPlus',gps:'mdiCrosshairsGps',busca:'mdiMagnify',fechar:'mdiClose',rota:'mdiDirections',pe:'mdiWalk',bike:'mdiBike',certo:'mdiCheckBold',editar:'mdiPencil',lixo:'mdiDelete',seta:'mdiNavigation',abrir:'mdiOpenInNew',camadas:'mdiCubeOutline',voltar:'mdiArrowLeft',calendario:'mdiCalendarMonth',antes:'mdiChevronLeft',depois:'mdiChevronRight'};
const o={};for(const k in n){if(!m[n[k]])throw Error(n[k]);o[k]=m[n[k]]}
fs.writeFileSync(path.join(__dirname,'../web/icones.js'),'const ICONES='+JSON.stringify(o,null,1)+';\n');
