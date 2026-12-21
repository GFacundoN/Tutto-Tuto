package pasos.memoria;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentSkipListMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Service;

@Service
public class TareaService {

  private final Map<Long, Tarea> tareas = new ConcurrentSkipListMap<>();
  private final AtomicLong ultimoId = new AtomicLong();

  public List<Tarea> listar(String estado) {
    return tareas.values().stream()
        .filter(tarea -> estado == null || tarea.estado().equals(estado))
        .toList();
  }

  public Optional<Tarea> buscar(Long id) {
    return Optional.ofNullable(tareas.get(id));
  }

  public Tarea crear(String titulo) {
    var tarea = new Tarea(ultimoId.incrementAndGet(), titulo, "pendiente");
    tareas.put(tarea.id(), tarea);
    return tarea;
  }

  public boolean borrar(Long id) {
    return tareas.remove(id) != null;
  }
}
