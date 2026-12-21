package dev.gfacundon.tuttotuto.progreso;

import dev.gfacundon.tuttotuto.usuarios.Usuario;
import dev.gfacundon.tuttotuto.usuarios.Usuarios;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/progreso")
class ProgresoController {

    /** Topes para que una cuenta no pueda llenar el disco. Un curso completo ocupa menos de 10 KB. */
    private static final int MAXIMO_CARACTERES = 64 * 1024;
    private static final int MAXIMO_CURSOS = 50;

    private final Usuarios usuarios;
    private final Progresos progresos;

    ProgresoController(Usuarios usuarios, Progresos progresos) {
        this.usuarios = usuarios;
        this.progresos = progresos;
    }

    record Version(long version) {
    }

    @GetMapping
    Map<String, ProgresoGuardado> todos(Authentication autenticacion) {
        return progresos.de(usuario(autenticacion).id());
    }

    /** 200 con la versión nueva, o 409 con lo que hay guardado para que el navegador fusione y reintente. */
    @PutMapping("/{cursoId}")
    ResponseEntity<?> guardar(Authentication autenticacion, @PathVariable String cursoId,
            @RequestBody ProgresoGuardado progreso) {
        if (!cursoId.matches("[a-z0-9-]{1,40}") || progreso.datos() == null || !progreso.datos().isObject()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (progreso.datos().toString().length() > MAXIMO_CARACTERES) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE);
        }
        long usuarioId = usuario(autenticacion).id();
        if (progreso.version() == 0 && progresos.cuantos(usuarioId) >= MAXIMO_CURSOS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        var guardado = progresos.guardar(usuarioId, cursoId, progreso);
        if (guardado.isPresent()) {
            return ResponseEntity.ok(new Version(guardado.get()));
        }
        var actual = progresos.de(usuarioId).get(cursoId);
        return actual == null
                ? ResponseEntity.badRequest().build() // dice actualizar algo que no existe
                : ResponseEntity.status(HttpStatus.CONFLICT).body(actual);
    }

    private Usuario usuario(Authentication autenticacion) {
        return usuarios.actual(autenticacion)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
}
