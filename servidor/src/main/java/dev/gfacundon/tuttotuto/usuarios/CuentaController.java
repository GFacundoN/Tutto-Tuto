package dev.gfacundon.tuttotuto.usuarios;

import dev.gfacundon.tuttotuto.seguridad.Proveedores;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CuentaController {

    private final Usuarios usuarios;
    private final Proveedores proveedores;

    CuentaController(Usuarios usuarios, Proveedores proveedores) {
        this.usuarios = usuarios;
        this.proveedores = proveedores;
    }

    /** usuario es null si nadie ingresó: no es un error, la web también se usa sin cuenta. */
    record Sesion(Usuario usuario, List<String> proveedores) {
    }

    @GetMapping("/api/sesion")
    Sesion sesion(Authentication autenticacion) {
        return new Sesion(usuarios.actual(autenticacion).orElse(null), proveedores.activos());
    }

    @DeleteMapping("/api/cuenta")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void borrar(Authentication autenticacion, HttpServletRequest pedido, HttpServletResponse respuesta) {
        usuarios.actual(autenticacion).ifPresent(usuario -> usuarios.borrar(usuario.id()));
        new SecurityContextLogoutHandler().logout(pedido, respuesta, autenticacion);
    }
}
