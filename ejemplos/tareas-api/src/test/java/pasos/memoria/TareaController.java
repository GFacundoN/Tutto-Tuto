package pasos.memoria;

import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tareas")
public class TareaController {

  private final TareaService servicio;

  public TareaController(TareaService servicio) {
    this.servicio = servicio;
  }

  @GetMapping
  public List<Tarea> listar(@RequestParam(required = false) String estado) {
    return servicio.listar(estado);
  }

  @GetMapping("/{id}")
  public ResponseEntity<Tarea> obtener(@PathVariable Long id) {
    return ResponseEntity.of(servicio.buscar(id));
  }

  @PostMapping
  public ResponseEntity<Tarea> crear(@RequestBody CrearTarea datos) {
    var creada = servicio.crear(datos.titulo());
    return ResponseEntity.created(URI.create("/api/tareas/" + creada.id())).body(creada);
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Void> borrar(@PathVariable Long id) {
    return servicio.borrar(id)
        ? ResponseEntity.noContent().build()
        : ResponseEntity.notFound().build();
  }
}
