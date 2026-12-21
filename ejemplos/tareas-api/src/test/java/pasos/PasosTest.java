package pasos;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import pasos.memoria.TareaController;
import pasos.memoria.TareaService;

/** Los pasos intermedios del curso (antes de la base de datos y de la seguridad) también se prueban. */
class PasosTest {

  @Test
  void primerControlador() {
    var mvc = MockMvcTester.of(new HolaController());
    assertThat(mvc.get().uri("/api/hola")).hasBodyTextEqualTo("Hola, equipo");
    assertThat(mvc.get().uri("/api/tareas")).bodyJson().extractingPath("$[1].estado").isEqualTo("en-curso");
  }

  @Test
  void tareasEnMemoria() {
    var mvc = MockMvcTester.of(new TareaController(new TareaService()));
    var pedido = mvc.post().uri("/api/tareas").contentType(MediaType.APPLICATION_JSON).content("""
        { "titulo": "Probar la API" }
        """);
    assertThat(pedido).hasStatus(HttpStatus.CREATED).hasHeader("Location", "/api/tareas/1");
    assertThat(mvc.get().uri("/api/tareas/1")).hasStatusOk();
    assertThat(mvc.get().uri("/api/tareas?estado=hecha")).bodyJson().isEqualTo("[]");
    assertThat(mvc.delete().uri("/api/tareas/1")).hasStatus(HttpStatus.NO_CONTENT);
    assertThat(mvc.get().uri("/api/tareas/1")).hasStatus(HttpStatus.NOT_FOUND);
  }
}
