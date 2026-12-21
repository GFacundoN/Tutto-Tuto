package pasos;

import java.util.List;
import java.util.Optional;

public class JavaMinimo {

  record Tarea(Long id, String titulo, String estado) {}

  interface Avisador {
    void avisar(String mensaje);
  }

  static class AvisadorPorConsola implements Avisador {
    @Override
    public void avisar(String mensaje) {
      System.out.println("Aviso: " + mensaje);
    }
  }

  static Optional<Tarea> buscar(List<Tarea> tareas, Long id) {
    return tareas.stream().filter(tarea -> tarea.id().equals(id)).findFirst();
  }

  public static void main(String[] args) {
    var tareas = List.of(
        new Tarea(1L, "Configurar el proxy", "pendiente"),
        new Tarea(2L, "Dockerizar el front", "hecha"));

    List<String> pendientes = tareas.stream()
        .filter(tarea -> tarea.estado().equals("pendiente"))
        .map(Tarea::titulo)
        .toList();
    System.out.println(pendientes);

    String titulo = buscar(tareas, 9L)
        .map(Tarea::titulo)
        .orElse("No existe");
    System.out.println(titulo);

    Avisador avisador = new AvisadorPorConsola();
    avisador.avisar("quedan " + pendientes.size());
  }
}
