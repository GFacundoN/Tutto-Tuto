package com.equipo.tareas.configuracion;

import com.equipo.tareas.tarea.EstadoTarea;
import org.springframework.context.annotation.Configuration;
import org.springframework.format.FormatterRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class ConfiguracionWeb implements WebMvcConfigurer {

  @Override
  public void addFormatters(FormatterRegistry registro) {
    registro.addConverter(String.class, EstadoTarea.class, EstadoTarea::desde);
  }
}
