# Subir Tutto-Tuto a tu servidor

Vas a tener la web con HTTPS en tu dominio, el ingreso con Google y GitHub, y el progreso de cada persona guardado en su cuenta.

```
navegador ──https──> Caddy (web) ──> archivos de la app
                        └──/api──> Spring Boot (servidor) ──> PostgreSQL (base)
```

GitHub Actions arma las imágenes en cada push a `main`. Tu servidor solo las descarga y las corre.

**Qué necesitás**

- Un VPS con Ubuntu 24.04 o 26.04, procesador x86-64 y 2 GB de RAM. Un hosting compartido (cPanel) no sirve: hace falta poder correr Docker.
- Un dominio o subdominio. Google no acepta una IP como dirección de vuelta.

En los ejemplos uso `tutto.midominio.com`: cambialo por el tuyo.

## 1. Publicar las imágenes

1. Uní la rama `cuentas` a `main` y esperá a que termine **Imágenes del servidor** en la pestaña Actions.
2. En tu perfil de GitHub → **Packages** vas a ver `tutto-tuto-web` y `tutto-tuto-servidor`. Si dicen **Private**, entrá a cada una: **Package settings** → **Change visibility** → **Public**. No tienen claves adentro. Según GitHub, una imagen pública no puede volver a ser privada.

Si preferís dejarlas privadas, en el servidor corré antes `docker login ghcr.io` con un token de GitHub que tenga el permiso `read:packages`.

## 2. Apuntar el dominio

En el panel donde compraste el dominio, creá un registro **A** con nombre `tutto` y la IP de tu servidor. Si el servidor tiene IPv6, sumá un registro **AAAA**; si no la tiene, fijate que no haya uno viejo.

Comprobalo antes de seguir, porque Caddy necesita que el dominio ya apunte bien para sacar el certificado:

```powershell
nslookup tutto.midominio.com
```

## 3. Crear el ingreso con Google

1. Entrá a <https://console.cloud.google.com/auth> y creá un proyecto. La primera vez te pide el nombre de la app y un correo de contacto.
2. En **Audience** elegí **External**.
3. En **Clients** → **Create client**, tipo **Web application**. En **Authorized redirect URIs** poné exactamente:
   `https://tutto.midominio.com/login/oauth2/code/google`
4. Copiá el **Client ID** y el **Client secret** en ese momento: el secreto se muestra una sola vez.
La app solo pide el perfil público (`openid` y `profile`), no el correo. Con esos permisos, según la [ayuda de Google](https://support.google.com/cloud/answer/15549945), puede entrar cualquier cuenta aunque la app figure en **Testing**. Pasarla a producción con **Audience** → **Publish app** es opcional, y puede que Google te pida más datos.

## 4. Crear el ingreso con GitHub

1. Foto de perfil → **Settings** → **Developer settings** → **OAuth apps** → **New OAuth App**.
2. **Homepage URL**: `https://tutto.midominio.com`
3. **Authorization callback URL**: `https://tutto.midominio.com/login/oauth2/code/github`
4. **Register application**, copiá el **Client ID** y generá un **Client secret**. Copialo ahí mismo.

Podés usar uno solo de los dos proveedores: el que quede sin configurar no aparece.

## 5. Preparar el servidor

Entrá por SSH e instalá Docker con los [pasos oficiales para Ubuntu](https://docs.docker.com/engine/install/ubuntu/#install-using-the-repository). Después abrí los puertos. El primer comando es importante: sin él, el firewall te deja afuera.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443
sudo ufw enable
```

Si tu proveedor tiene su propio firewall en el panel, abrí ahí también 80 y 443.

## 6. Levantar todo

```bash
git clone https://github.com/GFacundoN/Tutto-Tuto.git
cd Tutto-Tuto
cp .env.example .env
chmod 600 .env
openssl rand -hex 24   # esto es tu BASE_CLAVE
nano .env
```

Completá el `.env`: `DOMINIO=tutto.midominio.com` (sin `https://`), la clave de la base y los datos de Google y GitHub. Después:

```bash
sudo docker compose pull
sudo docker compose up -d --wait
bash despliegue/probar.sh https://tutto.midominio.com
```

El último comando revisa la web, la API y la dirección de vuelta de cada proveedor. Si todo dice `OK`, entrá con el navegador, ingresá con cada proveedor, completá algo y abrí la página en el celular.

> Elegí bien `BASE_CLAVE` antes del primer arranque: PostgreSQL la toma cuando crea la base. Cambiarla después en el `.env` no la cambia en la base.

## 7. Copias de seguridad

```bash
sudo bash despliegue/copia.sh
```

Para que corra sola todos los días a las 4, `sudo crontab -e` y agregá (con la ruta real):

```
0 4 * * * bash /home/USUARIO/Tutto-Tuto/despliegue/copia.sh
```

Guarda 14 días en `copias/`. Bajá una cada tanto a tu PC: si se pierde el servidor, se pierden también las copias que están adentro.

Restaurar **reemplaza** lo que hay en la base:

```bash
sudo docker compose stop servidor
sudo docker compose exec -T base pg_restore -U tutto -d tutto --clean --if-exists < copias/ARCHIVO.dump
sudo docker compose start servidor
```

## Actualizar

Cuando haya cambios en `main` y Actions haya terminado:

```bash
git pull
sudo docker compose pull
sudo docker compose up -d --wait
sudo docker image prune -f
```

Los cambios de tablas se aplican solos al arrancar (Flyway).

## Si algo no anda

| Qué ves | Qué revisar |
|---|---|
| El navegador dice que el sitio no es seguro | `sudo docker compose logs web`. Casi siempre el dominio no apunta a la IP o el puerto 80 está cerrado. |
| `redirect_uri_mismatch` (Google) o "redirect_uri is not associated" (GitHub) | La dirección de vuelta no es idéntica a la de los pasos 3 y 4. En Google un cambio puede tardar de minutos a horas. |
| No aparece "Ingresar" | Faltan el id o el secreto en `.env`. Corregilo y corré `sudo docker compose up -d`. |
| Vuelve con "No pudimos completar el ingreso" | El secreto está mal copiado. |
| `denied` o `unauthorized` al hacer `pull` | Las imágenes siguen privadas (paso 1). |
| El servidor no arranca | `sudo docker compose logs servidor` |

Si tu VPS es ARM, las imágenes publicadas no sirven: armalas ahí con `sudo docker compose up -d --build --wait` (necesita unos 4 GB de RAM).

## Qué tener en cuenta

- **GitHub Pages sigue igual**, sin cuentas. El progreso hecho en `gfacundon.github.io` no pasa solo al dominio nuevo: para el navegador son dos sitios distintos.
- **Google y GitHub son cuentas separadas.** Si alguien entra un día con cada una, ve dos progresos.
- **El XP** no se suma si practicás a la vez en dos dispositivos sin conexión: queda el mayor. Las lecciones sí se juntan todas.
