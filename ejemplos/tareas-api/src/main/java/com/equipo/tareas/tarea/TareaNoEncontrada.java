package com.equipo.tareas.tarea;

public class TareaNoEncontrada extends RuntimeException {
  public TareaNoEncontrada(Long id) {
    super("No existe la tarea " + id);
  }
}
