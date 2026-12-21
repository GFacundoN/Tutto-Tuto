package com.equipo.tareas.seguridad;

import com.equipo.tareas.usuario.Usuario;
import java.time.Instant;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

@Service
public class TokenService {

  private final JwtEncoder firmador;
  private final PropiedadesJwt jwt;

  public TokenService(JwtEncoder firmador, PropiedadesJwt jwt) {
    this.firmador = firmador;
    this.jwt = jwt;
  }

  public String crear(Usuario usuario) {
    var ahora = Instant.now();
    var datos = JwtClaimsSet.builder()
        .subject(usuario.getEmail())
        .issuedAt(ahora)
        .expiresAt(ahora.plus(jwt.duracion()))
        .claim("rol", usuario.getRol().name())
        .build();
    var cabecera = JwsHeader.with(MacAlgorithm.HS256).build();
    return firmador.encode(JwtEncoderParameters.from(cabecera, datos)).getTokenValue();
  }
}
