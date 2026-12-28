#!/usr/bin/env bash
# Gera publicado/ a partir de web/pacote.json. Uso: CHAVE=… SENHA=… VERSAO_APK=2 APP_MINIMO=2 ferramentas/publicar.sh pasta-publicado
# Suba "pacote" e "versao" em web/pacote.json antes. APP_MINIMO: menor versionCode do APK que aguenta este pacote.
set -euo pipefail
saida=$(realpath -m "$1"); cd "$(dirname "$0")/../web"; mkdir -p "$saida"
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
n=$(node -p 'require("./pacote.json").pacote'); v=$(node -p 'require("./pacote.json").versao')
rm -f "$saida"/web-*.zip; zip -qrX "$saida/web-$n.zip" .
export SENHA; openssl pkcs12 -in "$CHAVE" -passin env:SENHA -nocerts -nodes 2>/dev/null | openssl pkey -out "$t/k.pem"
printf '{"pacote":%d,"versao":"%s","arquivo":"web-%d.zip","sha256":"%s","appMinimo":%d,"versaoApk":%d,"apk":"https://github.com/ProfJoallysonBiologiaGmail/bora-atualizacoes/raw/main/publicado/bora.apk"}' \
  "$n" "$v" "$n" "$(sha256sum < "$saida/web-$n.zip" | cut -d' ' -f1)" "$APP_MINIMO" "$VERSAO_APK" > "$t/d"
printf '{"dados":"%s","assinatura":"%s"}\n' "$(base64 -w0 "$t/d")" "$(openssl dgst -sha256 -sign "$t/k.pem" "$t/d" | base64 -w0)" > "$saida/versao.json"
