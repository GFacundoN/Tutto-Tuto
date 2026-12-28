# Tutto-Tuto

Cursos interactivos cortos, con práctica en cada paso: lecciones de 5 a 15 minutos con explicación, video, ejercicio con corrección automática y quiz. Guarda XP, racha y progreso en el navegador y, en la versión con servidor propio, en tu cuenta de Google o GitHub.

- **`motor/`**: la app en Angular 22. Es la misma para todos los cursos.
- **`contenido/`**: los cursos en JSON, cada uno con dos recorridos: *En una semana* (para quien ya programa) y *Desde cero*.
  - `contenido/html/`, `contenido/css/`, `contenido/javascript/` y `contenido/typescript/`: de la primera página a una aplicación con tipos. Se practican en un editor con vista previa dentro de la lección.
  - `contenido/angular/`: Angular 22, del primer componente a una app que consume una API.
  - `contenido/docker/`: Docker Engine 29 y Compose v5, de `docker run` a levantar front, API y base con un comando.
  - `contenido/cypress/`: Cypress 16, de tu primer test a una suite estable en GitHub Actions, con una app de práctica en `app-practica/` para correr cada ejemplo.
  - `contenido/sql/`: PostgreSQL 19, de `select` a transacciones, procedimientos y triggers. Los ejemplos corren en un PostgreSQL de verdad dentro del navegador ([PGlite](https://pglite.dev)), sobre la base de práctica `base.sql`.
  - `contenido/git-equipo/`: Git en equipo, de ramas y conflictos a rebase y versiones. Se practica en un Git que corre en el navegador.
  - `contenido/java-spring/`: Java 21 y Spring Boot 4, del primer controlador a una API con JPA, JWT y tests.
  - `contenido/cursos.json`: el índice del home. Un curso con `"estado": "proximamente"` se anuncia sin contenido todavía.
  - `contenido/programas.json`: varios cursos en orden, como «Desarrollo web desde cero» (HTML, CSS, JavaScript y TypeScript). Cada curso se puede hacer también por separado.
  - `contenido/roadmaps.json`: los caminos hasta cada trabajo y el test para elegir uno. Un paso cuyo `id` todavía no es un curso sale como «Todavía no está» con un recurso oficial; al publicar un curso con ese `id`, se enciende solo.
  - `contenido/carreras.json`: carreras de universidades argentinas con sus materias, costo y fuentes oficiales, para el buscador de `/carreras`, la página de cada universidad (`/carreras/uade`) y el detalle de cada carrera (`/carreras/uba/computacion`). Solo entran las que tienen algo de sistemas o informática. Los resultados de entrevistas técnicas por universidad salen del [índice de Silver.dev](https://silver.dev/university-ranking?v=1).
- **`ejemplos/tareas-api/`**: la API del curso de Spring Boot, con sus tests. `npm run validar-contenido` controla que los ejemplos de las lecciones coincidan con este código.
- **`servidor/`**: la API en Spring Boot 4 con PostgreSQL: ingreso con Google y GitHub y progreso por cuenta. Es opcional: sin ella, la app funciona igual y sin cuentas.
- **Tipos de ejercicio**: `completar` (huecos en código), `ordenar` (líneas o pasos), `proyecto` (proyecto real en StackBlitz), `terminal` (comandos que se corrigen sin ejecutarse, aceptando variantes equivalentes; entiende `docker`, `npx cypress` y `npm`), `git` (se corre en el Git del navegador y se corrige por cómo queda el repositorio) y `sql` (se ejecuta en PostgreSQL y se corrige comparando el resultado con el de la solución, no el texto) y `web` (HTML, CSS, JavaScript o TypeScript: se abre la página en un recuadro aislado y se revisa cómo queda y qué hace). Los bloques de código marcados `ejecutable` se pueden editar y correr dentro de la lección.
- **`RECURSOS.md`**: los videos y la documentación de cada curso, verificados.
- **`CONTRIBUTING.md`**: cómo corregir una lección o cambiar la app.
- **`DESPLIEGUE.md`**: cómo subir todo a un servidor propio con Docker y HTTPS.
- **`GUIA-ANGULAR.md`**: recorrido del código del motor y 5 ejercicios para modificarlo.

## Correrlo en tu PC

Necesitás Node.js 22.22+ o 24.15+.

```powershell
cd motor
npm install
npm start
```

Abrí <http://localhost:4200>.

### Con cuentas

Necesitás Java 21, Maven y un PostgreSQL con una base `tutto_test` del usuario `tutto` (clave `tutto`). La API de prueba trae un GitHub simulado, así que no hacen falta credenciales:

```powershell
cd servidor
mvn spring-boot:test-run
```

Y en otra terminal, dentro de `motor/`, `npx ng serve --configuration servidor`. Los tests (`mvn test`) vacían esa base.

### Comprobar los cambios

Dentro de `motor/`:

- `npm run validar-contenido`: revisa todas las lecciones y corre los ejercicios de SQL, de Git y de la web. Los de la web se corren en el Chrome o Edge que tengas instalado.
- `npm run comparar-git`: corre los mismos comandos en el Git del navegador y en el de tu PC, y compara los resultados.
- `npx ng test --watch=false`: los tests de la app.

En `ejemplos/tareas-api/`, `./mvnw test`.

## Publicación

El build arma una página por lección para los buscadores. Las direcciones completas y el `sitemap.xml` usan la variable `SITIO`, que en GitHub Pages ya está puesta.

Cada push a `main` valida el contenido (incluido correr en PostgreSQL cada ejemplo y ejercicio de SQL), corre los tests y publica en GitHub Pages (`.github/workflows/publicar.yml`).

En paralelo, `.github/workflows/servidor.yml` prueba la API, levanta todo con Docker y publica las imágenes que usa el servidor.

## Licencia

El código y las lecciones están bajo la [licencia MIT](LICENSE): podés usarlos, modificarlos y compartirlos mientras mantengas el aviso de copyright.

Los logos de los cursos son marcas de sus dueños, y los videos enlazados son de sus autores. La licencia no los incluye.
