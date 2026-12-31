// Gera os desenhos das telas do carro em android/res/drawable (Material Design Icons, licença Apache 2.0).
const m=require('@mdi/js'),fs=require('fs'),path=require('path');
const n={tipo_compras:'mdiCart',tipo_escola:'mdiSchool',tipo_festa:'mdiPartyPopper',tipo_comida:'mdiSilverwareForkKnife',tipo_saude:'mdiMedicalBag',tipo_banco:'mdiBank',tipo_casa:'mdiHome',tipo_carro:'mdiCar',tipo_roupa:'mdiTshirtCrew',tipo_treino:'mdiDumbbell',tipo_igreja:'mdiChurch',tipo_outra:'mdiFlag',
rota_esquerda:'mdiArrowLeftTop',rota_direita:'mdiArrowRightTop',rota_leve_esquerda:'mdiArrowTopLeft',rota_leve_direita:'mdiArrowTopRight',rota_forte_esquerda:'mdiArrowDownLeft',rota_forte_direita:'mdiArrowDownRight',rota_retorno:'mdiArrowUDownLeft',rota_rotatoria:'mdiRotateLeft',rota_frente:'mdiArrowUp',rota_chegada:'mdiFlagCheckered',
carro_rota:'mdiDirections',carro_certo:'mdiFlagCheckered',carro_vazio:'mdiCheckboxBlankOutline',carro_marcado:'mdiCheckboxMarked',carro_centrar:'mdiCrosshairsGps',carro_mais:'mdiPlus',carro_menos:'mdiMinus',carro_voz:'mdiVolumeHigh',carro_mudo:'mdiVolumeOff'};
for(const k in n){if(!m[n[k]])throw Error(n[k]);fs.writeFileSync(path.join(__dirname,'../android/res/drawable',k+'.xml'),`<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="48dp" android:height="48dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="${m[n[k]]}"/>
</vector>
`)}
