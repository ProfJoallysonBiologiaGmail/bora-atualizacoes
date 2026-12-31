#!/usr/bin/env bash
# Monta o APK. Uso: CHAVE=arquivo.p12 SENHA=... VERSAO=1 NOME_VERSAO=1.0 ./montar.sh saida.apk
# Requer JDK 17+ e ANDROID_HOME com platforms;android-34 e build-tools;34.0.0.
set -euo pipefail
saida=$(realpath -m "$1"); cd "$(dirname "$0")"
bt=$ANDROID_HOME/build-tools/34.0.0; jar=$ANDROID_HOME/platforms/android-34/android.jar
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
mkdir -p "$t/gen" "$t/assets" "$t/classes" "$t/dex" "$(dirname "$saida")"; cp -r ../web "$t/assets/web"
"$bt/aapt2" compile --dir res -o "$t/res.zip"
"$bt/aapt2" link -o "$t/base.apk" -I "$jar" --manifest AndroidManifest.xml -A "$t/assets" \
  --java "$t/gen" --min-sdk-version 26 --target-sdk-version 34 --version-code "$VERSAO" --version-name "$NOME_VERSAO" "$t/res.zip"
javac -nowarn -parameters --release 11 -cp "$jar" -d "$t/classes" $(find src "$t/gen" -name '*.java')
"$bt/d8" --release --min-api 26 --lib "$jar" --output "$t/dex" $(find "$t/classes" -name '*.class')
(cd "$t/dex" && zip -q "$t/base.apk" classes.dex)
"$bt/zipalign" -f 4 "$t/base.apk" "$t/alinhado.apk"
export SENHA
"$bt/apksigner" sign --ks "$CHAVE" --ks-pass env:SENHA --out "$saida" "$t/alinhado.apk"
rm -f "$saida.idsig"
"$bt/apksigner" verify --print-certs "$saida"
