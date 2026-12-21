package com.equipo.tareas.tarea;

import com.equipo.tareas.usuario.Usuario;
import com.equipo.tareas.usuario.UsuarioNoEncontrado;
import com.equipo.tareas.usuario.UsuarioRepository;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class TareaService {

  private final TareaRepository tareas;
  private final UsuarioRepository usuarios;

  public TareaService(TareaRepository tareas, UsuarioRepository usuarios) {
    this.tareas = tareas;
    this.usuarios = usuarios;
  }

  public List<TareaRespuesta> listar(EstadoTarea estado) {
    var encontradas = estado == null ? tareas.findAllByOrderById() : tareas.findByEstadoOrderById(estado);
    return encontradas.stream().map(TareaRespuesta::de).toList();
  }

  public Page<TareaRespuesta> buscar(String texto, Pageable pagina) {
    return tareas.findByTituloContainingIgnoreCase(texto, pagina).map(TareaRespuesta::de);
  }

  public TareaRespuesta obtener(Long id) {
    return TareaRespuesta.de(buscarPorId(id));
  }

  @Transactional
  public TareaRespuesta crear(CrearTarea datos) {
    var tarea = new Tarea(datos.titulo(), datos.descripcion(), responsable(datos.responsable()));
    return TareaRespuesta.de(tareas.save(tarea));
  }

  /** Todas o ninguna: si una falla, no se guarda nada. */
  @Transactional
  public List<TareaRespuesta> importar(List<CrearTarea> lista) {
    return lista.stream().map(this::crear).toList();
  }

  @Transactional
  public TareaRespuesta cambiarEstado(Long id, EstadoTarea estado) {
    var tarea = buscarPorId(id);
    tarea.moverA(estado); // al terminar la transacción, Hibernate guarda el cambio
    return TareaRespuesta.de(tarea);
  }

  @Transactional
  public void borrar(Long id) {
    tareas.delete(buscarPorId(id));
  }

  private Tarea buscarPorId(Long id) {
    return tareas.findById(id).orElseThrow(() -> new TareaNoEncontrada(id));
  }

  private Usuario responsable(String email) {
    if (email == null) return null;
    return usuarios.findByEmail(email).orElseThrow(() -> new UsuarioNoEncontrado(email));
  }
}
