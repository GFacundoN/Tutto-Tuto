package com.equipo.tareas.tarea;

import jakarta.validation.constraints.NotNull;

public record CambiarEstado(@NotNull(message = "Falta el estado") EstadoTarea estado) {}
