package dev.gfacundon.tuttotuto.progreso;

import tools.jackson.databind.JsonNode;

/** El progreso de un curso y el número de versión con el que se guardó (0: todavía no existe). */
record ProgresoGuardado(JsonNode datos, long version) {
}
