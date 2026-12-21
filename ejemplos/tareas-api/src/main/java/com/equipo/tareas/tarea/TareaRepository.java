package com.equipo.tareas.tarea;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TareaRepository extends JpaRepository<Tarea, Long> {

  @EntityGraph(attributePaths = "responsable")
  List<Tarea> findAllByOrderById();

  @EntityGraph(attributePaths = "responsable")
  List<Tarea> findByEstadoOrderById(EstadoTarea estado);

  @EntityGraph(attributePaths = "responsable")
  Page<Tarea> findByTituloContainingIgnoreCase(String texto, Pageable pagina);

  @Query("select count(t) from Tarea t where t.responsable.email = :email and t.estado <> :estado")
  long contarSinEstado(String email, EstadoTarea estado);
}
