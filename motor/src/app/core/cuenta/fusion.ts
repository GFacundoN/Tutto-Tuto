// Reglas para juntar el progreso de este navegador con el de la cuenta, como funciones puras y testeables.
import type { Preferencias } from '../curso-actual';
import type { EstadoProgreso } from '../progreso/progreso';

/** Todo lo que se sincroniza de un curso. */
export interface DatosCurso {
  progreso: EstadoProgreso;
  preferencias: Preferencias | null;
}

/** Lo que hay en el servidor. La versión sube en cada guardado. */
export interface Guardado {
  datos: DatosCurso;
  version: number;
}

/** Último punto en que este navegador y la cuenta tuvieron lo mismo. */
export interface Marca {
  version: number;
  huella: string;
}

/** Texto que identifica unos datos, sin importar el orden de las claves (PostgreSQL las reordena). */
export function huella(datos: DatosCurso): string {
  return JSON.stringify(datos, (_, valor: unknown) =>
    valor && typeof valor === 'object' && !Array.isArray(valor)
      ? Object.fromEntries(Object.entries(valor).sort(([a], [b]) => (a < b ? -1 : 1)))
      : valor,
  );
}

/**
 * Junta dos progresos sin perder lecciones: sirve para cuando los dos cambiaron por separado.
 * El XP no se puede sumar (una parte es la misma en los dos lados), así que queda el mayor.
 */
export function fusionar(local: DatosCurso, remoto: DatosCurso): DatosCurso {
  const a = local.progreso;
  const b = remoto.progreso;

  const completadas = { ...b.completadas };
  for (const [id, fecha] of Object.entries(a.completadas)) {
    if (!completadas[id] || fecha < completadas[id]) completadas[id] = fecha;
  }

  const repaso = { ...b.repaso };
  for (const [clave, estado] of Object.entries(a.repaso)) {
    const otro = repaso[clave];
    // Gana lo último que se respondió; si fue el mismo día, la caja más baja (se repasa antes).
    const gana = !otro || estado.ultima > otro.ultima || (estado.ultima === otro.ultima && estado.caja < otro.caja);
    if (gana) repaso[clave] = estado;
  }

  const proyecto = { ...b.proyecto };
  for (const [id, hecho] of Object.entries(a.proyecto)) proyecto[id] = hecho || !!proyecto[id];

  return {
    progreso: {
      completadas,
      xp: Math.max(a.xp, b.xp),
      diasActivos: [...new Set([...a.diasActivos, ...b.diasActivos])].sort(),
      repaso,
      ultimoRepaso: [a.ultimoRepaso, b.ultimoRepaso].filter((d) => d !== null).sort().at(-1) ?? null,
      proyecto,
    },
    preferencias: remoto.preferencias ?? local.preferencias,
  };
}

/** Decide con qué datos se queda este navegador. Después, lo que difiera del servidor se sube. */
export function conciliar(local: DatosCurso, remoto: Guardado, marca: Marca | undefined): DatosCurso {
  // Acá no cambió nada desde la última vez: vale lo de la cuenta.
  if (marca?.huella === huella(local)) return remoto.datos;
  // Cambió solo acá.
  if (marca?.version === remoto.version) return local;
  // Cambiaron los dos, o es la primera vez que se ingresa en este navegador.
  return fusionar(local, remoto.datos);
}
