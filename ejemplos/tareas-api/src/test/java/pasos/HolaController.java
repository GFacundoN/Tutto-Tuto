package pasos;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HolaController {

  record Tarea(Long id, String titulo, String estado) {}

  @GetMapping("/api/hola")
  public String hola() {
    return "Hola, equipo";
  }

  @GetMapping("/api/tareas")
  public List<Tarea> listar() {
    return List.of(
        new Tarea(1L, "Configurar el proxy", "pendiente"),
        new Tarea(2L, "Dockerizar el front", "en-curso"));
  }
}
