package com.equipo.tareas.seguridad;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app.jwt")
public record PropiedadesJwt(String secreto, Duration duracion) {}
