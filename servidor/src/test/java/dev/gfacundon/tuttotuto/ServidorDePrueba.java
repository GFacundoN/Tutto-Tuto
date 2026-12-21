package dev.gfacundon.tuttotuto;

import dev.gfacundon.tuttotuto.seguridad.GitHubSimulado;
import org.springframework.boot.SpringApplication;

/** Para desarrollar sin credenciales: mvn spring-boot:test-run levanta la API con un GitHub simulado. */
class ServidorDePrueba {

    public static void main(String[] args) {
        SpringApplication.from(ServidorApplication::main).with(GitHubSimulado.class).run(args);
    }
}
