package dev.gfacundon.tuttotuto.usuarios;

import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.stereotype.Repository;

@Repository
public class Usuarios {

    private final JdbcClient jdbc;

    Usuarios(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Crea la cuenta la primera vez; después actualiza el nombre y la foto. */
    public void registrarIngreso(OAuth2AuthenticationToken ingreso) {
        var datos = ingreso.getPrincipal();
        // Google manda "name" y "picture"; GitHub, "name" (puede venir vacío), "login" y "avatar_url".
        String nombre = primero(datos.getAttribute("name"), datos.getAttribute("login"), "Sin nombre");
        String avatar = primero(datos.getAttribute("picture"), datos.getAttribute("avatar_url"), null);
        jdbc.sql("""
                insert into usuarios (proveedor, id_externo, nombre, avatar)
                values (:proveedor, :idExterno, :nombre, :avatar)
                on conflict (proveedor, id_externo) do update
                set nombre = excluded.nombre, avatar = excluded.avatar, ultimo_ingreso = now()
                """)
                .param("proveedor", ingreso.getAuthorizedClientRegistrationId())
                .param("idExterno", ingreso.getName())
                .param("nombre", nombre)
                .param("avatar", avatar)
                .update();
    }

    /** El usuario de la sesión. Vacío si no ingresó o si borró la cuenta desde otro dispositivo. */
    public Optional<Usuario> actual(Authentication autenticacion) {
        if (!(autenticacion instanceof OAuth2AuthenticationToken ingreso)) {
            return Optional.empty();
        }
        return jdbc.sql("""
                select id, proveedor, nombre, avatar from usuarios
                where proveedor = :proveedor and id_externo = :idExterno
                """)
                .param("proveedor", ingreso.getAuthorizedClientRegistrationId())
                .param("idExterno", ingreso.getName())
                .query(Usuario.class)
                .optional();
    }

    /** Borra la cuenta y, en cascada, todo su progreso. */
    public void borrar(long id) {
        jdbc.sql("delete from usuarios where id = :id").param("id", id).update();
    }

    private static String primero(String a, String b, String porDefecto) {
        if (a != null && !a.isBlank()) {
            return a;
        }
        return b != null && !b.isBlank() ? b : porDefecto;
    }
}
