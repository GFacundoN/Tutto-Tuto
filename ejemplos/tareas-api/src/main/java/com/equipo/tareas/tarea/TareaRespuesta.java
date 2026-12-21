package com.equipo.tareas.tarea;

public record TareaRespuesta(
    Long id, String titulo, String descripcion, EstadoTarea estado, String responsable) {

  static TareaRespuesta de(Tarea tarea) {
    var responsable = tarea.getResponsable();
    return new TareaRespuesta(
        tarea.getId(),
        tarea.getTitulo(),
        tarea.getDescripcion(),
        tarea.getEstado(),
        responsable == null ? null : responsable.getNombre());
  }
}
