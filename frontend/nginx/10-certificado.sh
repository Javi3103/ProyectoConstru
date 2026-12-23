#!/bin/sh
# Genera una sola vez un certificado autofirmado para PUBLIC_HOST (IP o nombre del servidor).
# Para un certificado real, coloca frontend.crt y frontend.key en el volumen frontend-certs.
set -e
DIR=/etc/nginx/certs
HOST="${PUBLIC_HOST:-localhost}"
mkdir -p "$DIR"
if [ ! -s "$DIR/frontend.crt" ] || [ ! -s "$DIR/frontend.key" ]; then
  SAN="DNS:localhost,IP:127.0.0.1"
  if echo "$HOST" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'; then
    SAN="$SAN,IP:$HOST"
  elif [ "$HOST" != "localhost" ]; then
    SAN="$SAN,DNS:$HOST"
  fi
  openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
    -keyout "$DIR/frontend.key" -out "$DIR/frontend.crt" \
    -subj "/CN=$HOST/O=InterviewAI" -addext "subjectAltName=$SAN" 2>/dev/null
  chmod 600 "$DIR/frontend.key"
  echo "Certificado autofirmado creado para $HOST ($SAN)"
fi
