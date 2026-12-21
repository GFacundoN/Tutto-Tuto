package com.equipo.tareas.configuracion;

import com.equipo.tareas.tarea.Tarea;
import com.equipo.tareas.tarea.TareaRepository;
import com.equipo.tareas.usuario.Rol;
import com.equipo.tareas.usuario.Usuario;
import com.equipo.tareas.usuario.UsuarioRepository;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Dos personas y tres tareas para probar. En producción no se carga nada. */
@Component
@Profile("!prod")
public class DatosDeEjemplo implements ApplicationRunner {

  private final UsuarioRepository usuarios;
  private final TareaRepository tareas;
  private final PasswordEncoder codificador;

  public DatosDeEjemplo(UsuarioRepository usuarios, TareaRepository tareas, PasswordEncoder codificador) {
    this.usuarios = usuarios;
    this.tareas = tareas;
    this.codificador = codificador;
  }

  @Override
  public void run(ApplicationArguments argumentos) {
    if (usuarios.count() > 0) return;
    var ana = usuarios.save(new Usuario("Ana Gómez", "ana@equipo.com", codificador.encode("clave123"), Rol.ADMIN));
    var beto = usuarios.save(new Usuario("Beto Ruiz", "beto@equipo.com", codificador.encode("clave123"), Rol.MIEMBRO));
    tareas.saveAll(List.of(
        new Tarea("Configurar el proxy", "Que el front llegue a la API", ana),
        new Tarea("Dockerizar el front", null, beto),
        new Tarea("Escribir el README", null, null)));
  }
}
