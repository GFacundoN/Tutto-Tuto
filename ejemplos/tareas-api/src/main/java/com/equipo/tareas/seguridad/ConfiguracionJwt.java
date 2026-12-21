package com.equipo.tareas.seguridad;

import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;

@Configuration
@EnableConfigurationProperties(PropiedadesJwt.class)
public class ConfiguracionJwt {

  @Bean
  JwtEncoder firmador(PropiedadesJwt jwt) {
    return NimbusJwtEncoder.withSecretKey(clave(jwt)).build();
  }

  @Bean
  JwtDecoder verificador(PropiedadesJwt jwt) {
    return NimbusJwtDecoder.withSecretKey(clave(jwt)).build();
  }

  @Bean
  JwtAuthenticationConverter permisos() {
    var roles = new JwtGrantedAuthoritiesConverter();
    roles.setAuthoritiesClaimName("rol");
    roles.setAuthorityPrefix("ROLE_");

    var conversor = new JwtAuthenticationConverter();
    conversor.setJwtGrantedAuthoritiesConverter(roles);
    return conversor;
  }

  private SecretKey clave(PropiedadesJwt jwt) {
    return new SecretKeySpec(jwt.secreto().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
  }
}
