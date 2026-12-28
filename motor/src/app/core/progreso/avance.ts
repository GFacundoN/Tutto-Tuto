// Cuánto llevás, mirando todos los cursos juntos, como funciones puras y testeables.
import { fechaLocal } from './calculos';
import type { EstadoProgreso } from './progreso';

/** El progreso de todos los cursos en un momento dado: cursoId -> lo guardado. */
export type Foto = Record<string, EstadoProgreso>;

/** Las lecciones de cada recorrido de un curso. */
export type Recorridos = string[][];

export interface AvanceCurso {
  hechas: number;
  total: number;
  terminado: boolean;
}

/**
 * Un curso está terminado cuando se completó UNO de sus recorridos. No se cuentan todas las lecciones
 * juntas: cada recorrido tiene algunas propias, y nadie hace los dos.
 */
export function avanceCurso(recorridos: Recorridos, estado?: EstadoProgreso): AvanceCurso {
  let mejor: AvanceCurso = { hechas: 0, total: recorridos[0]?.length ?? 0, terminado: false };
  for (const lecciones of recorridos) {
    const hechas = lecciones.filter((id) => estado?.completadas[id]).length;
    const terminado = lecciones.length > 0 && hechas === lecciones.length;
    if (hechas / lecciones.length > mejor.hechas / mejor.total) mejor = { hechas, total: lecciones.length, terminado };
  }
  return mejor;
}

/** La racha más larga que se logró, aunque ya se haya cortado. */
export function mejorRacha(dias: string[]): number {
  let mejor = 0;
  let actual = 0;
  let esperado = '';
  for (const dia of [...new Set(dias)].sort()) {
    actual = dia === esperado ? actual + 1 : 1;
    mejor = Math.max(mejor, actual);
    const [a, m, d] = dia.split('-').map(Number);
    esperado = fechaLocal(new Date(a, m - 1, d + 1));
  }
  return mejor;
}

export interface Medidas {
  lecciones: number;
  xp: number;
  racha: number;
  empezados: number;
  terminados: number;
  programas: number;
}

export function medir(foto: Foto, cursos: Record<string, Recorridos>, programas: string[][]): Medidas {
  const estados = Object.values(foto);
  const terminado = (id: string) => avanceCurso(cursos[id] ?? [], foto[id]).terminado;
  return {
    lecciones: estados.reduce((t, e) => t + Object.keys(e.completadas).length, 0),
    xp: estados.reduce((t, e) => t + e.xp, 0),
    racha: mejorRacha(estados.flatMap((e) => e.diasActivos)),
    empezados: estados.filter((e) => Object.keys(e.completadas).length > 0).length,
    terminados: Object.keys(cursos).filter(terminado).length,
    programas: programas.filter((p) => p.length > 0 && p.every(terminado)).length,
  };
}

export interface Logro {
  id: string;
  titulo: string;
  /** Qué hay que hacer para ganarlo. */
  como: string;
  mide: keyof Medidas;
  meta: number;
}

/** No se guardan aparte: salen del progreso, así que valen también para lo que ya hiciste. */
export const LOGROS: Logro[] = [
  { id: 'cascaron', titulo: 'Rompiste el cascarón', como: 'Completá tu primera lección', mide: 'lecciones', meta: 1 },
  { id: 'vuelo', titulo: 'Primer vuelo', como: 'Completá 10 lecciones', mide: 'lecciones', meta: 10 },
  { id: 'altura', titulo: 'Tomaste altura', como: 'Completá 50 lecciones', mide: 'lecciones', meta: 50 },
  { id: 'selva', titulo: 'Conocés la selva', como: 'Completá 100 lecciones', mide: 'lecciones', meta: 100 },
  { id: 'tres-dias', titulo: 'Tres al hilo', como: 'Practicá 3 días seguidos', mide: 'racha', meta: 3 },
  { id: 'semana', titulo: 'Semana completa', como: 'Practicá 7 días seguidos', mide: 'racha', meta: 7 },
  { id: 'mes', titulo: 'Ya es un hábito', como: 'Practicá 30 días seguidos', mide: 'racha', meta: 30 },
  { id: 'curioso', titulo: 'Pico curioso', como: 'Empezá 3 cursos distintos', mide: 'empezados', meta: 3 },
  { id: 'curso', titulo: 'De punta a punta', como: 'Terminá un curso', mide: 'terminados', meta: 1 },
  { id: 'tres-cursos', titulo: 'Bandada propia', como: 'Terminá 3 cursos', mide: 'terminados', meta: 3 },
  { id: 'programa', titulo: 'Base sólida', como: 'Terminá los cuatro cursos de Desarrollo web', mide: 'programas', meta: 1 },
  { id: 'mil', titulo: 'Mil puntos', como: 'Juntá 1000 XP', mide: 'xp', meta: 1000 },
];

/** Los que no estaban antes y ahora sí. */
export function logrosNuevos(antes: Medidas, ahora: Medidas): Logro[] {
  return LOGROS.filter((l) => antes[l.mide] < l.meta && ahora[l.mide] >= l.meta);
}
