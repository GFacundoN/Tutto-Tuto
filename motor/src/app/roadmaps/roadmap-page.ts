import { Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Roadmaps } from '../core/contenido/roadmaps';
import { CursoActual } from '../core/curso-actual';
import { CarrerasAfines } from '../carreras/carreras-afines';
import { IconoRoadmap } from '../shared/icono-roadmap/icono-roadmap';
import { Tuto } from '../shared/tuto/tuto';

/** Un camino completo: los pasos con tu avance, cómo es el trabajo y qué carreras tienen que ver. */
@Component({
  selector: 'app-roadmap-page',
  imports: [RouterLink, IconoRoadmap, Tuto, CarrerasAfines],
  templateUrl: './roadmap-page.html',
  styleUrl: './roadmap-page.css',
})
export class RoadmapPage {
  readonly roadmapId = input.required<string>();
  protected readonly roadmaps = inject(Roadmaps);

  protected readonly roadmap = computed(() => this.roadmaps.lista().find((r) => r.id === this.roadmapId()));
  protected readonly camino = computed(() => {
    const r = this.roadmap();
    return r && this.roadmaps.camino(r);
  });
  protected readonly esMio = computed(() => this.roadmaps.elegido()?.id === this.roadmapId());
  protected readonly etiqueta = { terminado: 'Terminado', empezado: 'En curso', disponible: 'Disponible', pronto: 'Todavía no está' };

  constructor() {
    inject(CursoActual).cursoId.set(null);
    const titulo = inject(Title);
    effect(() => {
      const r = this.roadmap();
      if (r) titulo.setTitle(`Roadmap de ${r.titulo} | Tutto-Tuto`);
    });
  }
}
