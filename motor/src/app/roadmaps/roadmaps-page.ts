import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Roadmap } from '../core/contenido/modelos';
import { Roadmaps } from '../core/contenido/roadmaps';
import { CursoActual } from '../core/curso-actual';
import { IconoRoadmap } from '../shared/icono-roadmap/icono-roadmap';
import { TestCamino } from './test-camino/test-camino';

/** Todos los caminos, un test para quien no sabe cuál y el que ya elegiste, si hay uno. */
@Component({
  selector: 'app-roadmaps-page',
  imports: [RouterLink, IconoRoadmap, TestCamino],
  templateUrl: './roadmaps-page.html',
  styleUrl: './roadmaps-page.css',
})
export class RoadmapsPage {
  protected readonly roadmaps = inject(Roadmaps);

  protected readonly grupos = computed(() => {
    const conAvance = (r: Roadmap) => ({ r, camino: this.roadmaps.camino(r) });
    const lista = this.roadmaps.lista();
    return [
      {
        titulo: 'Arrancan con la base web',
        texto: 'Los cuatro primeros cursos son los mismos: HTML, CSS, JavaScript y TypeScript. Empezás hoy y elegís después.',
        lista: lista.filter((r) => r.programa).map(conAvance),
      },
      {
        titulo: 'Van por su cuenta',
        texto: 'Tienen su propio comienzo y no hace falta saber desarrollo web.',
        lista: lista.filter((r) => !r.programa).map(conAvance),
      },
    ];
  });

  protected readonly elegido = computed(() => {
    const r = this.roadmaps.elegido();
    return r && { r, camino: this.roadmaps.camino(r) };
  });

  constructor() {
    inject(CursoActual).cursoId.set(null);
  }
}
