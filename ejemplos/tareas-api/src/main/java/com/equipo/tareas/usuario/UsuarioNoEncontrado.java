package com.equipo.tareas.usuario;

public class UsuarioNoEncontrado extends RuntimeException {
  public UsuarioNoEncontrado(String email) {
    super("No hay nadie registrado con " + email);
  }
}
