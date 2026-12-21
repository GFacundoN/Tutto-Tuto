package com.equipo.tareas;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional // cada test deshace sus cambios en la base
class ApiTest {

  @Autowired MockMvcTester mvc;

  private String entrar(String email) throws Exception {
    var respuesta = mvc.post().uri("/api/login")
        .contentType(MediaType.APPLICATION_JSON)
        .content("""
            { "email": "%s", "clave": "clave123" }
            """.formatted(email))
        .exchange();
    return "Bearer " + JsonPath.read(respuesta.getResponse().getContentAsString(), "$.token");
  }

  @Test
  void creaUnaTareaYLaEncuentra() throws Exception {
    var token = entrar("beto@equipo.com");

    var creada = mvc.post().uri("/api/tareas")
        .header("Authorization", token)
        .contentType(MediaType.APPLICATION_JSON)
        .content("""
            { "titulo": "Probar la API", "responsable": "ana@equipo.com" }
            """)
        .exchange();

    assertThat(creada).hasStatus(HttpStatus.CREATED);
    assertThat(mvc.get().uri(creada.getResponse().getHeader("Location")).header("Authorization", token))
        .hasStatusOk()
        .bodyJson()
        .extractingPath("$.responsable")
        .isEqualTo("Ana Gómez");
  }

  @Test
  void soloUnAdminBorra() throws Exception {
    assertThat(mvc.delete().uri("/api/tareas/1").header("Authorization", entrar("beto@equipo.com")))
        .hasStatus(HttpStatus.FORBIDDEN);
    assertThat(mvc.delete().uri("/api/tareas/1").header("Authorization", entrar("ana@equipo.com")))
        .hasStatus(HttpStatus.NO_CONTENT);
  }

  @Test
  void conLaClaveMalNoEntra() {
    assertThat(mvc.post().uri("/api/login")
            .contentType(MediaType.APPLICATION_JSON)
            .content("""
                { "email": "ana@equipo.com", "clave": "otra" }
                """))
        .hasStatus(HttpStatus.UNAUTHORIZED);
  }

  @Test
  void unaTareaQueNoExisteResponde404() throws Exception {
    assertThat(mvc.get().uri("/api/tareas/999").header("Authorization", entrar("ana@equipo.com")))
        .hasStatus(HttpStatus.NOT_FOUND)
        .bodyJson()
        .extractingPath("$.detail")
        .isEqualTo("No existe la tarea 999");
  }

  @Test
  void elFrontPuedeLlamarDesdeOtroOrigen() {
    assertThat(mvc.options().uri("/api/tareas")
            .header("Origin", "http://localhost:4200")
            .header("Access-Control-Request-Method", "GET")
            .header("Access-Control-Request-Headers", "authorization"))
        .hasStatusOk()
        .hasHeader("Access-Control-Allow-Origin", "http://localhost:4200");
  }

  @Test
  void alCerrarlaPasaAHechas() throws Exception {
    var token = entrar("ana@equipo.com");
    assertThat(mvc.patch().uri("/api/tareas/1").header("Authorization", token)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{ \"estado\": \"hecha\" }"))
        .hasStatusOk();
    assertThat(mvc.get().uri("/api/tareas?estado=hecha").header("Authorization", token))
        .bodyJson().extractingPath("$[0].id").isEqualTo(1);
  }
}
