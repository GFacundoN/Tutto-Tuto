import { httpResource } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { borrar, claveDe, guardar, leer } from '../almacenamiento';
import { AvanceGeneral } from '../progreso/avance-general';
import { armarCamino, Camino } from './camino';
import { PreguntaRoadmap, Roadmap } from './modelos';
import { Programas } from './programas';

/** Los roadmaps y cuál elegiste. La elección se guarda en este navegador. */
@Injectable({ providedIn: 'root' })
export class Roadmaps {
  private readonly programas = inject(Programas);
  private readonly avance = inject(AvanceGeneral);

  private readonly recurso = httpResource<{ roadmaps: Roadmap[]; preguntas: PreguntaRoadmap[] }>(
    () => 'contenido/roadmaps.json',
  );
  readonly cargando = this.recurso.isLoading;
  readonly error = this.recurso.error;
  readonly lista = computed(() => (this.recurso.hasValue() ? this.recurso.value().roadmaps : []));
  readonly preguntas = computed(() => (this.recurso.hasValue() ? this.recurso.value().preguntas : []));

  private readonly elegidoId = signal(leer<string | null>(claveDe('roadmap'), null));
  readonly elegido = computed(() => this.lista().find((r) => r.id === this.elegidoId()));

  elegir(id: string): void {
    this.elegidoId.set(id);
    guardar(claveDe('roadmap'), id);
  }

  dejar(): void {
    this.elegidoId.set(null);
    borrar(claveDe('roadmap'));
  }

  /** Los que empiezan con ese programa: los que se ofrecen al terminarlo. */
  despuesDe(programaId: string): Roadmap[] {
    return this.lista().filter((r) => r.programa === programaId);
  }

  camino(roadmap: Roadmap): Camino {
    const programa = this.programas.lista().find((p) => p.id === roadmap.programa);
    return armarCamino(roadmap, programa, this.avance.resumenes(), (id) => this.avance.curso(id));
  }
}
