/** contenido/buscador.json: lo arma scripts/copiar-contenido.mjs con las lecciones publicadas y los roadmaps (curso "roadmaps"). */
export interface LeccionBuscable {
  curso: string;
  nombreCurso: string;
  logo?: string;
  id: string;
  titulo: string;
  objetivo: string;
  minutos: number;
  /** Comandos, funciones y palabras clave que aparecen en la explicación. */
  claves: string;
}

/** Sin mayúsculas ni tildes: "transaccion" encuentra "Transacción". */
export const normalizar = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Todas las palabras tienen que estar; las que están en el título pesan más. */
export function buscar(lecciones: LeccionBuscable[], consulta: string, maximo = 8): LeccionBuscable[] {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  return lecciones
    .map((leccion) => {
      const campos: [string, number][] = [
        [normalizar(leccion.titulo), 8],
        [normalizar(leccion.nombreCurso), 4],
        [normalizar(leccion.objetivo), 3],
        [normalizar(leccion.claves), 2],
      ];
      const puntos = palabras.map((p) =>
        Math.max(
          ...campos.map(([texto, peso]) => {
            const i = texto.indexOf(p);
            if (i < 0) return 0;
            // Al principio de una palabra vale el doble que en el medio.
            return i === 0 || /[^a-z0-9]/.test(texto[i - 1]) ? peso * 2 : peso;
          }),
        ),
      );
      return { leccion, puntos: puntos.every((x) => x > 0) ? puntos.reduce((a, b) => a + b) : 0 };
    })
    .filter((r) => r.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, maximo)
    .map((r) => r.leccion);
}
