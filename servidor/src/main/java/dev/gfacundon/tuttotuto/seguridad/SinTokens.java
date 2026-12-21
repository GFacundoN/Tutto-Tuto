package dev.gfacundon.tuttotuto.seguridad;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizedClientRepository;

/**
 * Descarta el token de Google o GitHub apenas termina el ingreso. Solo sirve para saber quién es la
 * persona: lo que no se guarda no se puede filtrar.
 */
class SinTokens implements OAuth2AuthorizedClientRepository {

    @Override
    public <T extends OAuth2AuthorizedClient> T loadAuthorizedClient(String proveedor, Authentication quien,
            HttpServletRequest pedido) {
        return null;
    }

    @Override
    public void saveAuthorizedClient(OAuth2AuthorizedClient cliente, Authentication quien,
            HttpServletRequest pedido, HttpServletResponse respuesta) {
    }

    @Override
    public void removeAuthorizedClient(String proveedor, Authentication quien, HttpServletRequest pedido,
            HttpServletResponse respuesta) {
    }
}
