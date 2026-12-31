#!/usr/bin/env bash
# Testa e monta o APK (instalar direto) e o AAB (Play Store).
# Uso: CHAVE=arquivo.p12 SENHA=... VERSAO=1 NOME_VERSAO=1.0 ./montar.sh saida.apk [opções do gradle]
# Requer JDK 17+, Gradle 8.13+ e ANDROID_HOME com platforms;android-36.
set -euo pipefail
saida=$(realpath -m "$1"); shift; cd "$(dirname "$0")"
export CHAVE=$(realpath "$CHAVE") SENHA VERSAO NOME_VERSAO
export APELIDO=$(LC_ALL=C keytool -list -keystore "$CHAVE" -storetype PKCS12 -storepass:env SENHA 2>/dev/null | sed -n 's/^\(.*\), [A-Z][a-z][a-z] .*PrivateKeyEntry.*/\1/p' | head -1)
gradle --no-daemon -q "$@" testReleaseUnitTest assembleRelease bundleRelease
mkdir -p "$(dirname "$saida")"
cp build/outputs/apk/release/*.apk "$saida"; cp build/outputs/bundle/release/*.aab "${saida%.apk}.aab"
"$(ls -d "$ANDROID_HOME"/build-tools/* | tail -1)/apksigner" verify --print-certs "$saida"
