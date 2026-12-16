#!/bin/sh
# RNF-10: restaura un respaldo. Uso (desde la carpeta backend/):
#   sh db/restaurar.sh                     -> lista los respaldos disponibles
#   sh db/restaurar.sh 2026-12-16_0700     -> restaura las 4 bases desde esa carpeta
#   sh db/restaurar.sh 2026-12-16_0700 auth_db   -> restaura solo una base
# Detiene los microservicios mientras restaura y los vuelve a levantar al final.
set -eu
cd "$(dirname "$0")/.."
if [ $# -eq 0 ]; then
  echo "Respaldos completos disponibles:"
  for d in backups/*/; do [ -f "$d/COMPLETO" ] && echo "  $(basename "$d")"; done
  exit 0
fi
carpeta="backups/$1"
[ -f "$carpeta/COMPLETO" ] || { echo "No existe un respaldo completo en $carpeta"; exit 1; }
bases="${2:-auth_db banco_db practica_db analisis_db}"
docker compose stop gateway ms-auth ms-banco ms-practica ms-analisis
for db in $bases; do
  echo "Restaurando $db ..."
  docker compose exec -T backup sh -c ". /etc/respaldo.env && pg_restore -h \$PGHOST -U \$PGUSER --clean --if-exists --no-owner -d $db /backups/$1/$db.dump"
done
docker compose start ms-auth ms-banco ms-practica ms-analisis gateway
echo "Restauración terminada desde $carpeta"
