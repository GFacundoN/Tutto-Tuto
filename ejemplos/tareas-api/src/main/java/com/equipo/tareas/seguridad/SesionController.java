package com.equipo.tareas.seguridad;

import com.equipo.tareas.usuario.UsuarioRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class SesionController {

  record Credenciales(@NotBlank String email, @NotBlank String clave) {}

  record Token(String token) {}

  record Yo(String nombre, String email, String rol) {}

  private final UsuarioRepository usuarios;
  private final PasswordEncoder codificador;
  private final TokenService tokens;

  public SesionController(UsuarioRepository usuarios, PasswordEncoder codificador, TokenService tokens) {
    this.usuarios = usuarios;
    this.codificador = codificador;
    this.tokens = tokens;
  }

  @PostMapping("/login")
  public Token entrar(@Valid @RequestBody Credenciales datos) {
    return usuarios.findByEmail(datos.email())
        .filter(usuario -> codificador.matches(datos.clave(), usuario.getClave()))
        .map(usuario -> new Token(tokens.crear(usuario)))
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email o clave incorrectos"));
  }

  @GetMapping("/yo")
  public Yo yo(@AuthenticationPrincipal Jwt token) {
    var usuario = usuarios.findByEmail(token.getSubject()).orElseThrow();
    return new Yo(usuario.getNombre(), usuario.getEmail(), usuario.getRol().name());
  }
}
