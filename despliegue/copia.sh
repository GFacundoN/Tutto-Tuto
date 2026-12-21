#!/usr/bin/env bash
# Guarda una copia de la base en copias/ y borra las de más de 14 días.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p copias
chmod 700 copias
archivo="copias/$(date +%F-%H%M).dump"
# Primero a un archivo temporal: si falla a la mitad, no queda una copia rota con nombre de buena.
docker compose exec -T base pg_dump -U tutto -Fc tutto > "$archivo.tmp"
mv "$archivo.tmp" "$archivo"
find copias -name '*.dump' -mtime +14 -delete
echo "Copia lista: $archivo"
