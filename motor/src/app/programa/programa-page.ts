import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Catalogo } from '../core/contenido/catalogo';
import { Programas } from '../core/contenido/programas';
import { CursoActual } from '../core/curso-actual';

/** Página de un programa: los cursos en orden, para qué va cada uno y cuánto llevás. */
@Component({
  selector: 'app-programa-page',
  imports: [RouterLink],
  templateUrl: './programa-page.html',
  styleUrl: './programa-page.css',
})
export class ProgramaPage {
  readonly programaId = input.required<string>();
  private readonly catalogo = inject(Catalogo);
  protected readonly programas = inject(Programas);

  protected readonly programa = computed(() => this.programas.lista().find((p) => p.id === this.programaId()));

  private readonly tarjetas = rxResource({
    params: () => this.programa(),
    stream: ({ params: p }) => this.catalogo.tarjetas([...p.cursos, ...(p.despues ? [p.despues] : [])]),
  });
  private readonly todas = computed(() => (this.tarjetas.hasValue() ? this.tarjetas.value() : []));

  protected readonly cursos = computed(() => this.todas().slice(0, this.programa()?.cursos.length ?? 0));
  protected readonly despues = computed(() => this.todas()[this.programa()?.cursos.length ?? 0]);

  protected readonly lecciones = computed(() => this.cursos().reduce((t, c) => t + c.lecciones, 0));
  protected readonly hechas = computed(() => this.cursos().reduce((t, c) => t + c.completadas, 0));

  /** El primer curso sin terminar. */
  protected readonly actual = computed(() => this.cursos().find((c) => c.completadas < c.lecciones));

  constructor() {
    inject(CursoActual).cursoId.set(null);
  }
}
