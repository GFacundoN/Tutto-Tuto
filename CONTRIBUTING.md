# Cómo colaborar

Gracias por querer sumar. Lo más útil es corregir algo que esté mal, desactualizado o que no se entienda.

## Avisar de un error

Abrí un issue con el enlace de la lección, qué dice y qué debería decir. Si es un dato técnico, sumá el enlace a la documentación oficial.

## Cambiar una lección

Cada lección es un archivo JSON en `contenido/<curso>/lecciones/`. El orden y los recorridos están en `contenido/<curso>/curso.json`.

1. Instalá y levantá la app como dice el [README](README.md#correrlo-en-tu-pc). Con `npm start`, los cambios en `contenido/` se copian solos.
2. Editá la lección y mirala en el navegador.
3. Dentro de `motor/`, corré `npm run validar-contenido`. Tiene que terminar en `Contenido OK.`

Si sumás un curso a un programa, se cambia en `contenido/programas.json`: `cursos` va en orden y lleva un texto en `pasos` por cada uno.

Los roadmaps están en `contenido/roadmaps.json`. Un paso que todavía no es un curso lleva `titulo` y `mientras` (un recurso oficial para ir avanzando). Si publicás un curso con el mismo `id`, el paso lo toma solo.

Cada roadmap lleva una `foto` real, no generada con IA, de 640 × 480 y con una licencia que permita usarla (CC0 o dominio público). Guardala en `contenido/roadmaps/` y completá `autor`, `licencia` y `fuente`: se muestran en el inicio.

En `contenido/carreras.json` cada dato sale de la página o del plan oficial de la universidad:

- Entran solo carreras de Argentina que tengan algo de sistemas o informática: por el título o porque al menos el 15 % de las materias son del tema.
- `materias` lleva todas las del plan, o ninguna si todavía no las cargaste. Después del nombre van las áreas que toca; con eso se cuenta cuántas tienen que ver con cada roadmap.
- `tipo` es el título que da (`tecnicatura`, `licenciatura`, `maestria`…). De ahí sale el nivel del filtro: pregrado, grado o posgrado.
- El `id` es la universidad y la carrera (`uba-computacion`): lo que va después del primer guion arma la dirección de su detalle.
- `plan.etapas` reparte las materias por año: `[año, cuatrimestre, cuántas]`, con cuatrimestre 0 si es anual o no se aclara. Lo que el plan pide sin decir en qué año (inglés, práctica, tesis) va al final con año 0. Si la universidad no publica los años, no se pone.
- `foto` es una clave de `fotos`: tienen que ser reales y de uso libre, con autor y fuente.
- `anios` es lo que dice el plan. `real` es cuánto tardaron de verdad quienes se recibieron, solo si lo publica la universidad o un estudio, con su enlace. Si no está, el detalle muestra una estimación con el promedio nacional y lo aclara.
- `ciclo` marca los ciclos de complementación, que piden un título previo. `otrasSedes` son las otras ciudades donde se cursa: la cercanía se mide con la más próxima.
- `entrevistas`, en cada universidad, son los datos del índice de Silver.dev. Al actualizarlos, cambiá también la fecha de `indice`.
- `web` va directo a la página de esa carrera, no a la portada de la universidad.
- El nombre, la web, el logo y el color de cada universidad están una sola vez, en `universidades`. Con su sigla se arma sola su página, `/carreras/uade`. El logo es el oficial y se guarda en `contenido/universidades/`; si es blanco, va con `logoClaro`. Si no lo conseguís, no lo pongas: se muestra la sigla. El color lo elegimos nosotros y tiene que leerse con texto blanco encima.
- `costo` es `gratuita` o `mensual` solo con un enlace que lo confirme. Si no lo encontrás, va `consultar`: no se supone. En la tarjeta la cuota se muestra redondeada, como "Desde $ 144.000".
- Al revisar los datos, actualizá la fecha de `revisado`.

Los campos de una lección están en `motor/src/app/core/contenido/modelos.ts`. Los obligatorios son `titulo`, `minutos`, `objetivo`, `explicacion`, `recursos`, `ejercicio` y `quiz`.

## Cómo escribimos

- En español rioplatense, con voseo y frases cortas.
- Una lección enseña una sola cosa y dura de 5 a 15 minutos.
- Los ejemplos son de trabajo real y funcionan. Los de SQL, Git, HTML, CSS, JavaScript y TypeScript se corren al validar, y los de Spring Boot tienen que coincidir con el código de `ejemplos/tareas-api/`.
- Cada ejercicio tiene al menos dos pistas, y la primera no da la respuesta.
- Los enlaces van a la documentación oficial.

## Cambiar la app

[GUIA-ANGULAR.md](GUIA-ANGULAR.md) recorre el código. Antes de abrir el pull request, corré dentro de `motor/`:

```bash
npx ng test --watch=false
npm run build
```

Si tocás el Git del navegador (`motor/src/app/ejercicios/git/`), corré también `npm run comparar-git`: lo compara con el Git de tu PC.

## El pull request

Uno por tema y chico. Contá qué cambia y cómo lo probaste.

Lo que sumes queda bajo la misma [licencia MIT](LICENSE) que el resto del proyecto.
