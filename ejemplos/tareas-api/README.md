# API de tareas

La API que se arma en el [curso de Java y Spring Boot](https://gfacundon.github.io/Tutto-Tuto/java-spring). Los ejemplos de las lecciones salen de acá: compilan y tienen tests.

```bash
./mvnw spring-boot:run
```

En Windows, `.\mvnw spring-boot:run`. Solo hace falta un JDK 21. Queda en http://localhost:8080 con una base H2 en memoria y dos personas para entrar, las dos con la clave `clave123`:

| Email | Rol |
|---|---|
| ana@equipo.com | ADMIN |
| beto@equipo.com | MIEMBRO |

| Pedido | Qué hace |
|---|---|
| `POST /api/login` | Devuelve el token |
| `GET /api/yo` | Quién sos |
| `GET /api/tareas?estado=pendiente` | Lista, con filtro opcional |
| `GET /api/tareas/buscar?texto=proxy&page=0&size=10` | Busca por título, de a páginas |
| `GET /api/tareas/{id}` | Una tarea |
| `POST /api/tareas` | Crea una |
| `POST /api/tareas/importar` | Crea varias: todas o ninguna |
| `PATCH /api/tareas/{id}` | Cambia el estado |
| `DELETE /api/tareas/{id}` | Borra (solo ADMIN) |

`./mvnw test` corre los tests. En `src/test/java/pasos` está el código de las primeras lecciones, antes de sumar la base de datos y la seguridad.

Con el perfil `prod` usa PostgreSQL y no carga datos de ejemplo. Lee `DB_URL`, `DB_USUARIO`, `DB_CLAVE`, `JWT_SECRETO` (32 bytes o más) y `ORIGEN_DEL_FRONT`.
