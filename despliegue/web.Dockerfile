# La web: se compila con Node y la sirve Caddy. Se arma desde la raíz del repositorio.
FROM node:24-slim AS compilar
WORKDIR /repo/motor
COPY motor/package.json motor/package-lock.json ./
RUN npm ci
COPY contenido /repo/contenido
COPY motor ./
RUN npm run build -- --configuration production,servidor

FROM caddy:2.11-alpine
COPY despliegue/Caddyfile /etc/caddy/Caddyfile
COPY --from=compilar /repo/motor/dist/motor/browser /srv
