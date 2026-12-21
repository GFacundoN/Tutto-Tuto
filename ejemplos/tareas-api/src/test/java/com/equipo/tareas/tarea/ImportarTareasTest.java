package com.equipo.tareas.tarea;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.equipo.tareas.usuario.UsuarioNoEncontrado;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class ImportarTareasTest {

  @Autowired TareaService servicio;
  @Autowired TareaRepository tareas;

  @Test
  void siUnaFallaNoQuedaNinguna() {
    var antes = tareas.count();
    var lista = List.of(
        new CrearTarea("Primera", null, "ana@equipo.com"),
        new CrearTarea("Segunda", null, "nadie@equipo.com"));

    assertThatThrownBy(() -> servicio.importar(lista)).isInstanceOf(UsuarioNoEncontrado.class);

    assertThat(tareas.count()).isEqualTo(antes);
  }
}
