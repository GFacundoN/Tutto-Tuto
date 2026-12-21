package dev.gfacundon.tuttotuto.seguridad;

import dev.gfacundon.tuttotuto.Ajustes;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.stereotype.Component;

/**
 * Los proveedores de ingreso configurados. Se arma a mano, y no con spring.security.oauth2.client.*,
 * porque Spring no arranca si un proveedor tiene el id vacío y acá cada uno es opcional.
 */
@Component
public class Proveedores implements ClientRegistrationRepository {

    private final Map<String, ClientRegistration> registros = new LinkedHashMap<>();

    Proveedores(Ajustes ajustes) {
        // Se pide lo mínimo: el perfil público. El correo no se pide ni se guarda.
        if (ajustes.google().completas()) {
            agregar(CommonOAuth2Provider.GOOGLE.getBuilder("google").scope("openid", "profile"), ajustes.google());
        }
        if (ajustes.github().completas()) {
            agregar(CommonOAuth2Provider.GITHUB.getBuilder("github").scope("read:user"), ajustes.github());
        }
    }

    private void agregar(ClientRegistration.Builder proveedor, Ajustes.Credenciales credenciales) {
        agregar(proveedor.clientId(credenciales.id()).clientSecret(credenciales.secreto()).build());
    }

    void agregar(ClientRegistration registro) {
        registros.put(registro.getRegistrationId(), registro);
    }

    public List<String> activos() {
        return List.copyOf(registros.keySet());
    }

    @Override
    public ClientRegistration findByRegistrationId(String id) {
        return registros.get(id);
    }
}
