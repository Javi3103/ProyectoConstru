#!/bin/sh
# RNF-04: el gateway solo atiende por HTTPS. Si no se montó un certificado en /certs,
# se genera uno autofirmado para localhost (válido para desarrollo y la demo).
set -e
if [ "${SSL_ENABLED:-true}" = "true" ] && [ ! -f "$SSL_KEYSTORE_PATH" ]; then
  mkdir -p "$(dirname "$SSL_KEYSTORE_PATH")"
  keytool -genkeypair -alias gateway -keyalg RSA -keysize 2048 -validity 825 \
    -storetype PKCS12 -keystore "$SSL_KEYSTORE_PATH" -storepass "$SSL_KEYSTORE_PASSWORD" \
    -dname "CN=localhost, OU=InterviewAI, O=ESPE, C=EC" \
    -ext "SAN=dns:localhost,ip:127.0.0.1" >/dev/null 2>&1
  echo "Certificado autofirmado generado en $SSL_KEYSTORE_PATH"
fi
exec java -jar /app/app.jar
