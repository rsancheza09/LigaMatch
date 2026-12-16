#!/usr/bin/env bash
# Postgres local para desarrollo. Uso: scripts/dev-db.sh [start|reset|stop]
# Corre aparte del Postgres del sistema (puerto 5545) y crea la base con migraciones + datos de prueba.
set -e
cd "$(dirname "$0")/.."
B=/usr/lib/postgresql/16/bin; D=/var/lib/ligamatch-pg; PORT=5545; DB=ligamatch
URL="postgres://postgres@localhost:$PORT/$DB"
run() { if [ "$(id -un)" = postgres ]; then bash -c "$*"; else su postgres -c "$*"; fi; }
start() {
  if [ ! -d "$D/data" ]; then mkdir -p $D; chown postgres $D; run "$B/initdb -D $D/data -A trust >/dev/null"; fi
  run "$B/pg_ctl -D $D/data -o '-p $PORT -k /tmp' -l $D/log -w start >/dev/null" || true
}
reset() {
  start
  run "psql -h /tmp -p $PORT -d postgres -q -c 'drop database if exists $DB' -c 'create database $DB'"
  DATABASE_URL=$URL npm --prefix=api run --silent db:migrate >/dev/null
  DATABASE_URL=$URL npm --prefix=api run --silent db:seed >/dev/null
  echo "Base lista: $URL"
}
case "${1:-start}" in start) start;; reset) reset;; stop) run "$B/pg_ctl -D $D/data stop -m fast";; esac
