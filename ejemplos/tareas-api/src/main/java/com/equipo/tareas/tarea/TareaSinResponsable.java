package com.equipo.tareas.tarea;

public class TareaSinResponsable extends RuntimeException {
  public TareaSinResponsable(Long id) {
    super("La tarea " + id + " no tiene responsable: asignala antes de cerrarla");
  }
}
