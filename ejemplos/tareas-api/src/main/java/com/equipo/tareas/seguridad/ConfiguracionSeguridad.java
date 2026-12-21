package com.equipo.tareas.seguridad;

import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
public class ConfiguracionSeguridad {

  @Bean
  SecurityFilterChain filtros(HttpSecurity http) {
    return http
        .cors(Customizer.withDefaults())
        .csrf(csrf -> csrf.disable()) // no hay cookies de sesión: el token viaja en un header
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(pedidos -> pedidos
            .requestMatchers(HttpMethod.POST, "/api/login").permitAll()
            .requestMatchers("/actuator/health/**").permitAll()
            .anyRequest().authenticated())
        .oauth2ResourceServer(servidor -> servidor.jwt(Customizer.withDefaults()))
        .build();
  }

  @Bean
  PasswordEncoder codificador() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  // Spring Security busca este bean por nombre: tiene que llamarse así.
  CorsConfigurationSource corsConfigurationSource(@Value("${app.origen-del-front}") String origen) {
    var reglas = new CorsConfiguration();
    reglas.setAllowedOrigins(List.of(origen));
    reglas.setAllowedMethods(List.of("GET", "POST", "PATCH", "DELETE"));
    reglas.setAllowedHeaders(List.of("Authorization", "Content-Type"));

    var porRuta = new UrlBasedCorsConfigurationSource();
    porRuta.registerCorsConfiguration("/api/**", reglas);
    return porRuta;
  }
}
