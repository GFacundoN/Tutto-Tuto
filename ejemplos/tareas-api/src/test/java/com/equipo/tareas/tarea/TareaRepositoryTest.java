package com.equipo.tareas.tarea;

import static org.assertj.core.api.Assertions.assertThat;

import com.equipo.tareas.usuario.Rol;
import com.equipo.tareas.usuario.Usuario;
import com.equipo.tareas.usuario.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

@DataJpaTest
class TareaRepositoryTest {

  @Autowired TareaRepository tareas;
  @Autowired UsuarioRepository usuarios;

  @Test
  void filtraPorEstado() {
    var tarea = new Tarea("Dockerizar el front", null, null);
    tarea.moverA(EstadoTarea.EN_CURSO);
    tareas.save(tarea);
    tareas.save(new Tarea("Escribir el README", null, null));

    assertThat(tareas.findByEstadoOrderById(EstadoTarea.EN_CURSO))
        .extracting(Tarea::getTitulo)
        .containsExactly("Dockerizar el front");
  }

  @Test
  void buscaPorTituloDeAPaginas() {
    for (int i = 1; i <= 5; i++) tareas.save(new Tarea("Tarea " + i, null, null));

    var pagina = tareas.findByTituloContainingIgnoreCase("TAREA", PageRequest.of(1, 2, Sort.by("titulo")));

    assertThat(pagina.getTotalElements()).isEqualTo(5);
    assertThat(pagina).extracting(Tarea::getTitulo).containsExactly("Tarea 3", "Tarea 4");
  }

  @Test
  void cuentaLasQueFaltan() {
    var ana = usuarios.save(new Usuario("Ana Gómez", "ana@equipo.com", "hash", Rol.MIEMBRO));
    tareas.save(new Tarea("Una", null, ana));
    tareas.save(new Tarea("Otra", null, null));

    assertThat(tareas.contarSinEstado("ana@equipo.com", EstadoTarea.HECHA)).isEqualTo(1);
  }
}
