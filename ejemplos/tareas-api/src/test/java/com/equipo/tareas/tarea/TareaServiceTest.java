package com.equipo.tareas.tarea;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.equipo.tareas.usuario.Rol;
import com.equipo.tareas.usuario.Usuario;
import com.equipo.tareas.usuario.UsuarioNoEncontrado;
import com.equipo.tareas.usuario.UsuarioRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TareaServiceTest {

  @Mock TareaRepository tareas;
  @Mock UsuarioRepository usuarios;
  @InjectMocks TareaService servicio;

  @Test
  void cierraUnaTareaConResponsable() {
    var ana = new Usuario("Ana Gómez", "ana@equipo.com", "hash", Rol.MIEMBRO);
    given(tareas.findById(1L)).willReturn(Optional.of(new Tarea("Probar la API", null, ana)));

    var respuesta = servicio.cambiarEstado(1L, EstadoTarea.HECHA);

    assertThat(respuesta.estado()).isEqualTo(EstadoTarea.HECHA);
  }

  @Test
  void noCierraUnaTareaSinResponsable() {
    given(tareas.findById(1L)).willReturn(Optional.of(new Tarea("Probar la API", null, null)));

    assertThatThrownBy(() -> servicio.cambiarEstado(1L, EstadoTarea.HECHA))
        .isInstanceOf(TareaSinResponsable.class);
  }

  @Test
  void noGuardaSiElResponsableNoExiste() {
    given(usuarios.findByEmail("nadie@equipo.com")).willReturn(Optional.empty());

    var datos = new CrearTarea("Probar la API", null, "nadie@equipo.com");

    assertThatThrownBy(() -> servicio.crear(datos)).isInstanceOf(UsuarioNoEncontrado.class);
    verify(tareas, never()).save(any());
  }

  @Test
  void avisaSiLaTareaNoExiste() {
    given(tareas.findById(99L)).willReturn(Optional.empty());

    assertThatThrownBy(() -> servicio.obtener(99L)).isInstanceOf(TareaNoEncontrada.class);
  }
}
