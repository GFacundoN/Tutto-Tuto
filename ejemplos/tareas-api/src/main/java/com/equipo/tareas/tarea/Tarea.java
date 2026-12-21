package com.equipo.tareas.tarea;

import com.equipo.tareas.usuario.Usuario;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "tareas")
public class Tarea {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 80)
  private String titulo;

  private String descripcion;

  @Enumerated(EnumType.STRING)
  private EstadoTarea estado = EstadoTarea.PENDIENTE;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "responsable_id")
  private Usuario responsable;

  protected Tarea() {} // lo usa JPA

  public Tarea(String titulo, String descripcion, Usuario responsable) {
    this.titulo = titulo;
    this.descripcion = descripcion;
    this.responsable = responsable;
  }

  public void moverA(EstadoTarea nuevo) {
    if (nuevo == EstadoTarea.HECHA && responsable == null) {
      throw new TareaSinResponsable(id);
    }
    this.estado = nuevo;
  }

  public Long getId() {
    return id;
  }

  public String getTitulo() {
    return titulo;
  }

  public String getDescripcion() {
    return descripcion;
  }

  public EstadoTarea getEstado() {
    return estado;
  }

  public Usuario getResponsable() {
    return responsable;
  }
}
