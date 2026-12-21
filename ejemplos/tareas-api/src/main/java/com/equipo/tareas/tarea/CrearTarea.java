package com.equipo.tareas.tarea;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CrearTarea(
    @NotBlank(message = "El título es obligatorio")
    @Size(max = 80, message = "Hasta 80 caracteres")
    String titulo,

    @Size(max = 500, message = "Hasta 500 caracteres")
    String descripcion,

    @Email(message = "Tiene que ser un email")
    String responsable) {}
