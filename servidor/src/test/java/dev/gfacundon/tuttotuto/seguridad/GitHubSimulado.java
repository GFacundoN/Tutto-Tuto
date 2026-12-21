package dev.gfacundon.tuttotuto.seguridad;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;

/**
 * Un GitHub de mentira que habla OAuth de verdad: autoriza sin preguntar y devuelve a la persona elegida.
 * Permite probar el ingreso completo sin credenciales ni internet.
 */
@TestConfiguration(proxyBeanMethods = false)
public class GitHubSimulado {

    /** Quién ingresa la próxima vez. */
    public static volatile int persona = 1;

    @Bean(destroyMethod = "close")
    AutoCloseable gitHub(Proveedores proveedores) throws IOException {
        var servidor = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        String base = "http://localhost:" + servidor.getAddress().getPort();
        servidor.createContext("/authorize", pedido -> {
            String vuelta = parametro(pedido, "redirect_uri");
            pedido.getResponseHeaders().add("Location",
                    vuelta + "?code=" + persona + "&state=" + parametro(pedido, "state"));
            pedido.sendResponseHeaders(302, -1);
            pedido.close();
        });
        servidor.createContext("/token", pedido -> {
            String cuerpo = new String(pedido.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            String codigo = cuerpo.replaceAll(".*code=(\\d+).*", "$1");
            json(pedido, "{\"access_token\":\"" + codigo + "\",\"token_type\":\"bearer\"}");
        });
        servidor.createContext("/user", pedido -> {
            String id = pedido.getRequestHeaders().getFirst("Authorization").replaceAll("\\D", "");
            json(pedido, "{\"id\":" + id + ",\"login\":\"persona" + id + "\",\"name\":null,\"avatar_url\":null}");
        });
        servidor.start();
        proveedores.agregar(CommonOAuth2Provider.GITHUB.getBuilder("github")
                .clientId("prueba").clientSecret("prueba")
                .authorizationUri(base + "/authorize").tokenUri(base + "/token").userInfoUri(base + "/user")
                .build());
        return () -> servidor.stop(0);
    }

    private static String parametro(HttpExchange pedido, String nombre) {
        // Sin decodificar: vuelve a salir en otra URL. redirect_uri llega sin escapar los ":" y "/".
        return Arrays.stream(pedido.getRequestURI().getRawQuery().split("&"))
                .filter(p -> p.startsWith(nombre + "="))
                .map(p -> p.substring(nombre.length() + 1))
                .findFirst().orElseThrow();
    }

    private static void json(HttpExchange pedido, String cuerpo) throws IOException {
        byte[] bytes = cuerpo.getBytes(StandardCharsets.UTF_8);
        pedido.getResponseHeaders().add("Content-Type", "application/json");
        pedido.sendResponseHeaders(200, bytes.length);
        pedido.getResponseBody().write(bytes);
        pedido.close();
    }
}
