#!/bin/sh
# RNF-10: respaldo de las 4 bases (formato custom de pg_dump, comprimido).
# Cada ejecución crea backups/AAAA-MM-DD_HHMM/ con un .dump por base y un archivo COMPLETO al final:
# una carpeta sin COMPLETO es un respaldo interrumpido y no se debe restaurar.
set -eu
. /etc/respaldo.env
carpeta="/backups/$(date -u +%Y-%m-%d_%H%M)"
mkdir -p "$carpeta"
for db in $BACKUP_DBS; do
  pg_dump -h "$PGHOST" -U "$PGUSER" -Fc -f "$carpeta/$db.dump" "$db"
done
date -u +%Y-%m-%dT%H:%M:%SZ > "$carpeta/COMPLETO"
echo "$(date -u +%FT%TZ) respaldo OK en $carpeta"
# Retención: se borran las carpetas con más de BACKUP_RETENCION_DIAS días.
find /backups -mindepth 1 -maxdepth 1 -type d -mtime +"$BACKUP_RETENCION_DIAS" -exec rm -rf {} +
