import { httpResource } from '@angular/common/http';
import { computed, Injectable } from '@angular/core';
import { CursoResumen, Programa } from './modelos';

/** Qué lugar ocupa un curso dentro de un programa. */
export interface LugarEnPrograma {
  programa: Programa;
  numero: number;
  siguiente?: { id: string; titulo: string };
}

/** Programas: varios cursos pensados para hacerse en orden, aunque cada uno se puede hacer solo. */
@Injectable({ providedIn: 'root' })
export class Programas {
  private readonly recurso = httpResource<Programa[]>(() => 'contenido/programas.json');
  private readonly indice = httpResource<CursoResumen[]>(() => 'contenido/cursos.json');

  readonly cargando = this.recurso.isLoading;
  readonly lista = computed(() => (this.recurso.hasValue() ? this.recurso.value() : []));
  private readonly titulos = computed(
    () => new Map((this.indice.hasValue() ? this.indice.value() : []).map((c) => [c.id, c.titulo])),
  );

  /** undefined si el curso no es parte de ningún programa. */
  lugarDe(cursoId: string): LugarEnPrograma | undefined {
    const programa = this.lista().find((p) => p.cursos.includes(cursoId));
    if (!programa) return undefined;
    const i = programa.cursos.indexOf(cursoId);
    const id = programa.cursos[i + 1] ?? programa.despues;
    return { programa, numero: i + 1, siguiente: id ? { id, titulo: this.titulos().get(id) ?? id } : undefined };
  }
}
