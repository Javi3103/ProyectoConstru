#!/bin/sh
# Programa el respaldo con crond. cron no hereda las variables del contenedor, así que se guardan en un archivo.
set -eu
cat > /etc/respaldo.env <<VARS
export PGHOST='${PGHOST}'
export PGUSER='${PGUSER}'
export PGPASSWORD='${PGPASSWORD}'
export BACKUP_DBS='${BACKUP_DBS}'
export BACKUP_RETENCION_DIAS='${BACKUP_RETENCION_DIAS}'
VARS
chmod 600 /etc/respaldo.env
echo "${BACKUP_CRON} /usr/local/bin/respaldar.sh >> /proc/1/fd/1 2>&1" > /etc/crontabs/root
echo "Respaldo programado (UTC): ${BACKUP_CRON}"
# Un respaldo al arrancar, para no esperar al primer horario.
until pg_isready -h "$PGHOST" -U "$PGUSER" >/dev/null 2>&1; do sleep 2; done
/usr/local/bin/respaldar.sh || echo "El respaldo inicial falló"
exec crond -f -l 8
