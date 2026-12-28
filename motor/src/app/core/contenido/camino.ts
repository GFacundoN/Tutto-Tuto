// Un roadmap con tu avance, como función pura y testeable.
import type { AvanceCurso } from '../progreso/avance';
import type { CursoResumen, Programa, Roadmap } from './modelos';

export interface PasoCamino {
  id: string;
  titulo: string;
  porque: string;
  logo?: string;
  /** pronto: todavía no hay un curso para este paso. */
  estado: 'terminado' | 'empezado' | 'disponible' | 'pronto';
  hechas: number;
  total: number;
  mientras?: { titulo: string; url: string };
}

export interface Camino {
  etapas: { titulo: string; pasos: PasoCamino[] }[];
  /** El primer curso publicado sin terminar. */
  siguiente?: PasoCamino;
  /** Cursos publicados, terminados y pasos que todavía no tienen curso. */
  cursos: number;
  terminados: number;
  pronto: number;
  /** De 0 a 100, sobre las lecciones que se pueden hacer hoy. */
  porcentaje: number;
}

export function armarCamino(
  roadmap: Roadmap,
  programa: Programa | undefined,
  cursos: Map<string, CursoResumen>,
  avance: (id: string) => AvanceCurso,
): Camino {
  const base = programa
    ? [{ titulo: programa.titulo, pasos: programa.cursos.map((id, i) => ({ id, porque: programa.pasos[i] })) }]
    : [];
  const etapas = [...base, ...roadmap.etapas].map((etapa) => ({
    titulo: etapa.titulo,
    pasos: etapa.pasos.map((paso: Roadmap['etapas'][number]['pasos'][number]): PasoCamino => {
      const curso = cursos.get(paso.id);
      const comun = { id: paso.id, titulo: curso?.titulo ?? paso.titulo ?? paso.id, porque: paso.porque };
      if (!curso) return { ...comun, estado: 'pronto', hechas: 0, total: 0, mientras: paso.mientras };
      const { hechas, total, terminado } = avance(paso.id);
      return { ...comun, logo: curso.logo, hechas, total, estado: terminado ? 'terminado' : hechas ? 'empezado' : 'disponible' };
    }),
  }));

  const pasos = etapas.flatMap((e) => e.pasos);
  const publicados = pasos.filter((p) => p.estado !== 'pronto');
  const total = publicados.reduce((t, p) => t + p.total, 0);
  return {
    etapas,
    siguiente: publicados.find((p) => p.estado !== 'terminado'),
    cursos: publicados.length,
    terminados: publicados.filter((p) => p.estado === 'terminado').length,
    pronto: pasos.length - publicados.length,
    porcentaje: total ? Math.round((publicados.reduce((t, p) => t + p.hechas, 0) / total) * 100) : 0,
  };
}

/** Los tres caminos con más puntos según las respuestas del cuestionario. A igual puntaje, el orden de la lista. */
export function recomendar(ids: string[], respuestas: string[][]): string[] {
  const puntos = (id: string) => respuestas.filter((suma) => suma.includes(id)).length;
  return ids
    .filter((id) => puntos(id) > 0)
    .sort((a, b) => puntos(b) - puntos(a))
    .slice(0, 3);
}
