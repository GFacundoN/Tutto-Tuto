package com.equipo.tareas.usuario;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "usuarios")
public class Usuario {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String nombre;
  private String email;
  private String clave; // el hash, nunca la clave en texto

  @Enumerated(EnumType.STRING)
  private Rol rol;

  protected Usuario() {}

  public Usuario(String nombre, String email, String clave, Rol rol) {
    this.nombre = nombre;
    this.email = email;
    this.clave = clave;
    this.rol = rol;
  }

  public Long getId() {
    return id;
  }

  public String getNombre() {
    return nombre;
  }

  public String getEmail() {
    return email;
  }

  public String getClave() {
    return clave;
  }

  public Rol getRol() {
    return rol;
  }
}
