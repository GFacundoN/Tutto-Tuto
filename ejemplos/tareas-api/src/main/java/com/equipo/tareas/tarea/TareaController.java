package com.equipo.tareas.tarea;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PagedModel;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tareas")
public class TareaController {

  private final TareaService servicio;

  public TareaController(TareaService servicio) {
    this.servicio = servicio;
  }

  @GetMapping
  public List<TareaRespuesta> listar(@RequestParam(required = false) EstadoTarea estado) {
    return servicio.listar(estado);
  }

  @GetMapping("/buscar")
  public PagedModel<TareaRespuesta> buscar(@RequestParam String texto, Pageable pagina) {
    return new PagedModel<>(servicio.buscar(texto, pagina));
  }

  @GetMapping("/{id}")
  public TareaRespuesta obtener(@PathVariable Long id) {
    return servicio.obtener(id);
  }

  @PostMapping
  public ResponseEntity<TareaRespuesta> crear(@Valid @RequestBody CrearTarea datos) {
    var creada = servicio.crear(datos);
    return ResponseEntity.created(URI.create("/api/tareas/" + creada.id())).body(creada);
  }

  @PostMapping("/importar")
  public List<TareaRespuesta> importar(@RequestBody List<@Valid CrearTarea> lista) {
    return servicio.importar(lista);
  }

  @PatchMapping("/{id}")
  public TareaRespuesta cambiarEstado(@PathVariable Long id, @Valid @RequestBody CambiarEstado datos) {
    return servicio.cambiarEstado(id, datos.estado());
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @PreAuthorize("hasRole('ADMIN')")
  public void borrar(@PathVariable Long id) {
    servicio.borrar(id);
  }
}
