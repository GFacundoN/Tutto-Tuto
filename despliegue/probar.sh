#!/usr/bin/env bash
# Prueba rápida del sitio levantado con docker compose. Uso: despliegue/probar.sh http://localhost
set -euo pipefail
sitio="$1"
revisar() { # nombre, texto esperado, argumentos de curl
  local nombre="$1" esperado="$2" salida
  shift 2
  salida=$(curl -sS -i --max-time 20 "$@")
  if grep -qiE "$esperado" <<<"$salida"; then
    echo "OK    $nombre"
  else
    echo "FALLA $nombre: se esperaba $esperado"
    head -20 <<<"$salida"
    exit 1
  fi
}
js=$(curl -sS "$sitio/" | grep -oE 'main-[A-Za-z0-9_-]{8}\.js' | head -1)
revisar "la página se revalida" "cache-control: no-cache" "$sitio/"
revisar "el código se guarda en caché" "immutable" "$sitio/$js"
revisar "el contenido de los cursos" "200" -o /dev/null -w '%{http_code}' "$sitio/contenido/cursos.json"
revisar "un enlace directo a una lección" "<title>.*Angular" "$sitio/angular/leccion/signals"
revisar "la API responde y no hay nadie adentro" '"usuario":null' "$sitio/api/sesion"
revisar "el progreso pide ingresar" "^HTTP/[0-9.]+ 401" "$sitio/api/progreso"
revisar "el estado interno no se publica" "^HTTP/[0-9.]+ 404" "$sitio/actuator/health"
revisar "una dirección que no existe" "^HTTP/[0-9.]+ 404" "$sitio/no-existe"
revisar "y abre la app igual" "<app-root" "$sitio/no-existe"
for proveedor in $(curl -sS "$sitio/api/sesion" | grep -oE 'google|github' | sort -u); do
  revisar "$proveedor vuelve a este sitio" "redirect_uri=$sitio/login/oauth2/code/$proveedor" "$sitio/oauth2/authorization/$proveedor"
done
