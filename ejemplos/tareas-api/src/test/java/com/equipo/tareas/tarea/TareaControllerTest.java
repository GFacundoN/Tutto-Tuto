package com.equipo.tareas.tarea;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.BDDMockito.given;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;

import com.equipo.tareas.seguridad.ConfiguracionJwt;
import com.equipo.tareas.seguridad.ConfiguracionSeguridad;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(TareaController.class)
@Import({ConfiguracionSeguridad.class, ConfiguracionJwt.class})
class TareaControllerTest {

  @Autowired MockMvcTester mvc;
  @MockitoBean TareaService servicio;

  @Test
  void listaLasTareas() {
    given(servicio.listar(null))
        .willReturn(List.of(new TareaRespuesta(1L, "Dockerizar el front", null, EstadoTarea.EN_CURSO, "Ana Gómez")));

    assertThat(mvc.get().uri("/api/tareas").with(jwt()))
        .hasStatusOk()
        .bodyJson()
        .extractingPath("$[0].estado")
        .isEqualTo("en-curso");
  }

  @Test
  void rechazaUnTituloVacio() {
    assertThat(mvc.post().uri("/api/tareas").with(jwt())
            .contentType(MediaType.APPLICATION_JSON)
            .content("""
                { "titulo": "" }
                """))
        .hasStatus(HttpStatus.BAD_REQUEST)
        .bodyJson()
        .extractingPath("$.campos.titulo")
        .isEqualTo("El título es obligatorio");
  }

  @Test
  void sinTokenResponde401() {
    assertThat(mvc.get().uri("/api/tareas")).hasStatus(HttpStatus.UNAUTHORIZED);
  }

  @Test
  void avisaSiNoExiste() {
    given(servicio.obtener(99L)).willThrow(new TareaNoEncontrada(99L));

    assertThat(mvc.get().uri("/api/tareas/99").with(jwt()))
        .hasStatus(HttpStatus.NOT_FOUND)
        .bodyJson()
        .extractingPath("$.detail")
        .isEqualTo("No existe la tarea 99");
  }
}
