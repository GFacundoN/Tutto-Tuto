import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Catalogo } from '../core/contenido/catalogo';
import { Programas } from '../core/contenido/programas';
import { Roadmaps } from '../core/contenido/roadmaps';
import { TarjetaCurso } from '../core/contenido/tarjeta-curso';
import { CursoActual } from '../core/curso-actual';
import { AvanceGeneral } from '../core/progreso/avance-general';
import { ElegirCamino } from '../shared/elegir-camino/elegir-camino';
import { Tuto } from '../shared/tuto/tuto';

/** Página de un programa: los cursos en orden, para qué va cada uno y cuánto llevás. */
@Component({
  selector: 'app-programa-page',
  imports: [RouterLink, ElegirCamino, Tuto],
  templateUrl: './programa-page.html',
  styleUrl: './programa-page.css',
})
export class ProgramaPage {
  readonly programaId = input.required<string>();
  private readonly catalogo = inject(Catalogo);
  protected readonly programas = inject(Programas);
  private readonly general = inject(AvanceGeneral);
  private readonly roadmaps = inject(Roadmaps);

  protected readonly programa = computed(() => this.programas.lista().find((p) => p.id === this.programaId()));

  private readonly tarjetas = rxResource({
    params: () => this.programa(),
    stream: ({ params: p }) => this.catalogo.tarjetas(p.cursos),
  });
  protected readonly cursos = computed(() => (this.tarjetas.hasValue() ? this.tarjetas.value() : []));

  protected readonly lecciones = computed(() => this.cursos().reduce((t, c) => t + c.lecciones, 0));
  protected readonly hechas = computed(() => this.cursos().reduce((t, c) => t + c.completadas, 0));

  /** El primer curso sin terminar. */
  protected readonly actual = computed(() => this.cursos().find((c) => !this.estaTerminado(c)));

  /** Lo que llevás del recorrido de cada curso, que es menos que todas sus lecciones juntas. */
  protected readonly avance = computed(() =>
    this.cursos()
      .map((c) => this.general.curso(c.resumen.id))
      .reduce((t, a) => ({ hechas: t.hechas + a.hechas, total: t.total + a.total }), { hechas: 0, total: 0 }),
  );
  protected readonly terminado = computed(() => this.general.programaTerminado(this.programa()?.cursos ?? []));
  protected readonly caminos = computed(() => this.roadmaps.despuesDe(this.programaId()));

  protected estaTerminado(c: TarjetaCurso): boolean {
    return this.general.curso(c.resumen.id).terminado;
  }

  constructor() {
    inject(CursoActual).cursoId.set(null);
  }
}
