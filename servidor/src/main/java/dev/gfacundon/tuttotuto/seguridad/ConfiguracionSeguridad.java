package dev.gfacundon.tuttotuto.seguridad;

import dev.gfacundon.tuttotuto.Ajustes;
import dev.gfacundon.tuttotuto.usuarios.Usuarios;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;

@Configuration
class ConfiguracionSeguridad {

    @Bean
    SecurityFilterChain seguridad(HttpSecurity http, Proveedores proveedores, Usuarios usuarios, Ajustes ajustes)
            throws Exception {
        return http
                .authorizeHttpRequests(rutas -> rutas
                        .requestMatchers("/api/sesion", "/actuator/health/**", "/error").permitAll()
                        .anyRequest().authenticated())
                // Cookie XSRF-TOKEN que Angular lee y devuelve sola en el encabezado X-XSRF-TOKEN.
                .csrf(csrf -> csrf.spa())
                .oauth2Login(ingreso -> ingreso
                        .loginPage("/") // la pantalla de ingreso es la web, no la que genera Spring
                        .clientRegistrationRepository(proveedores)
                        .authorizedClientRepository(new SinTokens())
                        .successHandler((pedido, respuesta, quien) -> {
                            usuarios.registrarIngreso((OAuth2AuthenticationToken) quien);
                            pedido.getSession().setMaxInactiveInterval((int) ajustes.duracionSesion().toSeconds());
                            respuesta.sendRedirect("/");
                        })
                        .failureHandler((pedido, respuesta, error) -> respuesta.sendRedirect("/?ingreso=error")))
                // La API contesta 401; no redirige a una pantalla de ingreso.
                .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .requestCache(cache -> cache.disable())
                .logout(salir -> salir
                        .logoutUrl("/api/salir")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
                .build();
    }
}
