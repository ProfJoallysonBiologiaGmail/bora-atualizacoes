# Bora!
App Android de missões no mapa. `web/` é o app (sem framework); `android/` é a casca (WebView) e o `montar.sh`.

- Mapa: OpenFreeMap + MapLibre, cores em `web/mapa.js`. Busca (`web/busca.js`): comércios da Overture Maps em `publicado/lugares/` (gerados por `ferramentas/lugares.py`; cobre a Paraíba e vizinhança), mais ruas pelo Photon (digitando) e Nominatim (ao confirmar). Rotas: routing.openstreetmap.de, no máximo 1 pedido por segundo.
- Prédios em 3D: `publicado/predios/` (gerados por `ferramentas/predios.py`; de Campina Grande a João Pessoa, com Guarabira). Contornos da Overture Maps, alturas estimadas do Google Open Buildings 2.5D; ao mudar a área, ajuste `PREDIOS` em `web/mapa.js`. Fora dela valem os prédios do OpenStreetMap.
- Dados: `localStorage` do aparelho. Não há servidor nem conta.
- Instalador: `CHAVE=… SENHA=… VERSAO=2 NOME_VERSAO=1.1 android/montar.sh saida.apk`. Aumente `VERSAO` a cada entrega e use sempre a mesma chave, senão o Android recusa a atualização.
- Publicar: suba o número em `web/pacote.json` e rode `CHAVE=… SENHA=… VERSAO_APK=4 APP_MINIMO=2 ferramentas/publicar.sh publicado`. O app confere ao abrir (no máximo uma vez por hora), aceita só pacote assinado com a chave do APK e volta à versão embutida se o pacote não abrir. Se `android/` mudar, gere também `publicado/bora.apk` e suba `VERSAO_APK`.
- A chave de assinatura nunca entra neste repositório.
- Testes: `npm i` e `node ferramentas/testar.js pasta`, `node ferramentas/testar-busca-edicao.js`, `node ferramentas/testar-nova-missao.js`, `node ferramentas/testar-3d.js`.
