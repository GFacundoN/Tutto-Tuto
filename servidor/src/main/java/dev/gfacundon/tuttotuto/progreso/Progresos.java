package dev.gfacundon.tuttotuto.progreso;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

@Repository
class Progresos {

    private final JdbcClient jdbc;
    private final JsonMapper json;

    Progresos(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    Map<String, ProgresoGuardado> de(long usuarioId) {
        Map<String, ProgresoGuardado> porCurso = new LinkedHashMap<>();
        jdbc.sql("select curso_id, datos, version from progresos where usuario_id = :usuario order by curso_id")
                .param("usuario", usuarioId)
                .query(fila -> {
                    porCurso.put(fila.getString("curso_id"),
                            new ProgresoGuardado(json.readTree(fila.getString("datos")), fila.getLong("version")));
                });
        return porCurso;
    }

    int cuantos(long usuarioId) {
        return jdbc.sql("select count(*) from progresos where usuario_id = :usuario")
                .param("usuario", usuarioId)
                .query(Integer.class)
                .single();
    }

    /**
     * Guarda solo si la versión es la que el dispositivo conoce. Devuelve la versión nueva, o vacío si
     * otro dispositivo guardó antes. La comparación va en la misma sentencia: dos pedidos a la vez no se pisan.
     */
    Optional<Long> guardar(long usuarioId, String cursoId, ProgresoGuardado progreso) {
        String sql = progreso.version() == 0
                ? """
                insert into progresos (usuario_id, curso_id, datos)
                values (:usuario, :curso, cast(:datos as jsonb))
                on conflict do nothing
                returning version
                """
                : """
                update progresos
                set datos = cast(:datos as jsonb), version = version + 1, actualizado_en = now()
                where usuario_id = :usuario and curso_id = :curso and version = :version
                returning version
                """;
        var consulta = jdbc.sql(sql)
                .param("usuario", usuarioId)
                .param("curso", cursoId)
                .param("datos", json.writeValueAsString(progreso.datos()));
        if (progreso.version() != 0) {
            consulta = consulta.param("version", progreso.version());
        }
        return consulta.query(Long.class).optional();
    }
}
