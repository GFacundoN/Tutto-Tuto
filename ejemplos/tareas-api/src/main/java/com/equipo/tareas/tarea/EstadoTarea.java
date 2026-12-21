package com.equipo.tareas.tarea;

import com.fasterxml.jackson.annotation.JsonValue;

public enum EstadoTarea {
  PENDIENTE("pendiente"),
  EN_CURSO("en-curso"),
  HECHA("hecha");

  private final String texto;

  EstadoTarea(String texto) {
    this.texto = texto;
  }

  @JsonValue
  public String texto() {
    return texto;
  }

  public static EstadoTarea desde(String texto) {
    for (EstadoTarea estado : values()) {
      if (estado.texto.equals(texto)) return estado;
    }
    throw new IllegalArgumentException("Estado desconocido: " + texto);
  }
}
