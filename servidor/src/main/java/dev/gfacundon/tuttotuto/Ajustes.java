package dev.gfacundon.tuttotuto;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Lo que se configura con "tutto.*" en application.yml. */
@ConfigurationProperties("tutto")
public record Ajustes(Duration duracionSesion, Credenciales google, Credenciales github) {

    public record Credenciales(String id, String secreto) {

        public boolean completas() {
            return !id.isBlank() && !secreto.isBlank();
        }
    }
}
