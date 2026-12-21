package dev.gfacundon.tuttotuto;

import static org.assertj.core.api.Assertions.assertThat;

import dev.gfacundon.tuttotuto.seguridad.GitHubSimulado;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** De punta a punta: HTTP real, OAuth contra el GitHub simulado y PostgreSQL real. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(GitHubSimulado.class)
class CuentasTest {

    @LocalServerPort
    int puerto;

    @Autowired
    JdbcClient jdbc;

    @BeforeEach
    void vaciar() {
        jdbc.sql("truncate usuarios, progresos, spring_session cascade").update();
    }

    @Test
    void sinIngresarNoHayUsuarioNiProgreso() throws Exception {
        var navegador = new Navegador();
        var sesion = navegador.pedir("GET", "/api/sesion", null);
        assertThat(sesion.statusCode()).isEqualTo(200);
        assertThat(sesion.body()).contains("\"usuario\":null", "\"github\"").doesNotContain("google");
        assertThat(navegador.pedir("GET", "/api/progreso", null).statusCode()).isEqualTo(401);
        assertThat(navegador.guardar("sql", 0, 5).statusCode()).isEqualTo(401);
        // Mirar la web no crea sesiones en la base.
        assertThat(cuantos("spring_session")).isZero();
    }

    @Test
    void dosDispositivosCompartenElProgresoYNoSePisan() throws Exception {
        var compu = new Navegador().ingresar(1);
        var celular = new Navegador().ingresar(1);
        assertThat(cuantos("usuarios")).isEqualTo(1);

        assertThat(compu.guardar("sql", 0, 10).body()).contains("\"version\":1");
        assertThat(celular.pedir("GET", "/api/progreso", null).body()).contains("\"xp\":10", "\"version\":1");
        assertThat(celular.guardar("sql", 1, 20).body()).contains("\"version\":2");

        // La compu todavía cree que va por la versión 1.
        var conflicto = compu.guardar("sql", 1, 15);
        assertThat(conflicto.statusCode()).isEqualTo(409);
        assertThat(conflicto.body()).contains("\"xp\":20", "\"version\":2");
        // Y crear lo que ya existe tampoco lo pisa.
        assertThat(compu.guardar("sql", 0, 1).statusCode()).isEqualTo(409);
    }

    @Test
    void cadaUnoVeSoloLoSuyo() throws Exception {
        new Navegador().ingresar(1).guardar("sql", 0, 10);
        assertThat(new Navegador().ingresar(2).pedir("GET", "/api/progreso", null).body()).isEqualTo("{}");
    }

    @Test
    void laSesionCambiaDeIdAlIngresarYDuraTreintaDias() throws Exception {
        var navegador = new Navegador().ingresar(1);
        assertThat(cuantos("spring_session")).isEqualTo(1);
        assertThat(jdbc.sql("select max_inactive_interval from spring_session").query(Integer.class).single())
                .isEqualTo(30 * 24 * 3600);
        var cookie = navegador.cookie("sesion");
        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.getMaxAge()).isEqualTo(90 * 24 * 3600);
        assertThat(navegador.pedir("GET", "/api/sesion", null).body()).contains("\"nombre\":\"persona1\"");
    }

    @Test
    void sinTokenCsrfNoSePuedeGuardar() throws Exception {
        var navegador = new Navegador().ingresar(1);
        navegador.mandarCsrf = false;
        assertThat(navegador.guardar("sql", 0, 10).statusCode()).isEqualTo(403);
        assertThat(cuantos("progresos")).isZero();
    }

    @Test
    void rechazaDatosInvalidos() throws Exception {
        var navegador = new Navegador().ingresar(1);
        assertThat(navegador.guardar("SQL_", 0, 1).statusCode()).isEqualTo(400);
        assertThat(navegador.guardar("sql", 7, 1).statusCode()).isEqualTo(400);
        assertThat(navegador.pedir("PUT", "/api/progreso/sql", "{\"datos\":[],\"version\":0}").statusCode())
                .isEqualTo(400);
        String enorme = "{\"datos\":{\"a\":\"" + "x".repeat(70_000) + "\"},\"version\":0}";
        assertThat(navegador.pedir("PUT", "/api/progreso/sql", enorme).statusCode()).isEqualTo(413);
        assertThat(cuantos("progresos")).isZero();
    }

    @Test
    void salirCierraSoloEsaSesion() throws Exception {
        var compu = new Navegador().ingresar(1);
        var celular = new Navegador().ingresar(1);
        assertThat(compu.pedir("POST", "/api/salir", "").statusCode()).isEqualTo(204);
        assertThat(compu.pedir("GET", "/api/progreso", null).statusCode()).isEqualTo(401);
        assertThat(celular.pedir("GET", "/api/progreso", null).statusCode()).isEqualTo(200);
    }

    @Test
    void borrarLaCuentaBorraElProgresoYCortaLosOtrosDispositivos() throws Exception {
        var compu = new Navegador().ingresar(1);
        var celular = new Navegador().ingresar(1);
        compu.guardar("sql", 0, 10);
        assertThat(compu.pedir("DELETE", "/api/cuenta", null).statusCode()).isEqualTo(204);
        assertThat(cuantos("usuarios") + cuantos("progresos")).isZero();
        assertThat(celular.pedir("GET", "/api/progreso", null).statusCode()).isEqualTo(401);
        assertThat(celular.pedir("GET", "/api/sesion", null).body()).contains("\"usuario\":null");
    }

    @Test
    void detrasDelProxyLaVueltaDelOAuthEsHttps() throws Exception {
        var pedido = HttpRequest.newBuilder(URI.create("http://localhost:" + puerto + "/oauth2/authorization/github"))
                .header("X-Forwarded-Proto", "https").header("X-Forwarded-Host", "tutto.example.com").build();
        var respuesta = HttpClient.newHttpClient().send(pedido, BodyHandlers.ofString());
        assertThat(respuesta.headers().firstValue("Location").orElseThrow())
                .contains("redirect_uri=https://tutto.example.com/login/oauth2/code/github");
        assertThat(respuesta.headers().allValues("Set-Cookie")).anyMatch(c -> c.startsWith("sesion=")
                && c.contains("Secure") && c.contains("HttpOnly") && c.contains("SameSite=Lax"));
    }

    @Test
    void siElProveedorRechazaVuelveALaWebConAviso() throws Exception {
        var respuesta = new Navegador().pedir("GET", "/login/oauth2/code/github?error=access_denied&state=x", null);
        assertThat(respuesta.statusCode()).isEqualTo(302);
        assertThat(respuesta.headers().firstValue("Location").orElseThrow()).endsWith("/?ingreso=error");
    }

    private int cuantos(String tabla) {
        return jdbc.sql("select count(*) from " + tabla).query(Integer.class).single();
    }

    /** Lo mínimo de un navegador: guarda cookies y devuelve el token CSRF como hace Angular. */
    private class Navegador {

        private final CookieManager cookies = new CookieManager();
        private final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        private boolean mandarCsrf = true;

        Navegador ingresar(int persona) throws Exception {
            GitHubSimulado.persona = persona;
            var ida = pedir("GET", "/oauth2/authorization/github", null);
            String antes = cookie("sesion").getValue();
            var gitHub = seguir(ida);
            var vuelta = seguir(gitHub);
            assertThat(vuelta.statusCode()).isEqualTo(302);
            assertThat(vuelta.headers().firstValue("Location").orElseThrow()).doesNotContain("error");
            assertThat(cookie("sesion").getValue()).isNotEqualTo(antes);
            pedir("GET", "/api/sesion", null); // trae el token CSRF nuevo
            return this;
        }

        HttpResponse<String> guardar(String curso, long version, int xp) throws Exception {
            return pedir("PUT", "/api/progreso/" + curso,
                    "{\"datos\":{\"xp\":" + xp + "},\"version\":" + version + "}");
        }

        HttpResponse<String> pedir(String metodo, String ruta, String cuerpo) throws Exception {
            var pedido = HttpRequest.newBuilder(URI.create("http://localhost:" + puerto + ruta))
                    .header("Content-Type", "application/json")
                    .method(metodo, cuerpo == null ? BodyPublishers.noBody() : BodyPublishers.ofString(cuerpo));
            var csrf = cookie("XSRF-TOKEN");
            if (mandarCsrf && csrf != null) {
                pedido.header("X-XSRF-TOKEN", csrf.getValue());
            }
            return http.send(pedido.build(), BodyHandlers.ofString());
        }

        private HttpResponse<String> seguir(HttpResponse<String> respuesta) throws Exception {
            var destino = URI.create(respuesta.headers().firstValue("Location").orElseThrow());
            return http.send(HttpRequest.newBuilder(destino).build(), BodyHandlers.ofString());
        }

        private HttpCookie cookie(String nombre) {
            return cookies.getCookieStore().getCookies().stream()
                    .filter(c -> c.getName().equals(nombre)).findFirst().orElse(null);
        }
    }
}
