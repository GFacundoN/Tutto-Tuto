import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Catalogo } from '../core/contenido/catalogo';
import { Programas } from '../core/contenido/programas';
import { Roadmaps } from '../core/contenido/roadmaps';
import { TarjetaCurso } from '../core/contenido/tarjeta-curso';
import { CursoActual } from '../core/curso-actual';
import { AvanceGeneral } from '../core/progreso/avance-general';
import { IconoRoadmap } from '../shared/icono-roadmap/icono-roadmap';
import { IlustracionHero } from '../shared/ilustraciones/ilustracion-hero';
import { Tuto } from '../shared/tuto/tuto';
import { Hero3d } from './hero-3d/hero-3d';
import { PanelesModulos } from './paneles-modulos/paneles-modulos';
import { RecorridoLeccion } from './recorrido-leccion/recorrido-leccion';

/**
 * Home: todos los cursos de contenido/cursos.json.
 * Para cada curso disponible carga su curso.json (recorridos, lecciones y tu avance guardado
 * en este navegador). Los "próximamente" se muestran solo con los datos del índice.
 */
@Component({
  selector: 'app-catalogo-page',
  imports: [RouterLink, IconoRoadmap, Tuto, IlustracionHero, Hero3d, PanelesModulos, RecorridoLeccion],
  templateUrl: './catalogo-page.html',
  styleUrl: './catalogo-page.css',
})
export class CatalogoPage {
  private readonly catalogo = inject(Catalogo);

  // rxResource: convierte un Observable en un signal con value(), isLoading() y error().
  protected readonly cursos = rxResource({ stream: () => this.catalogo.tarjetas() });
  protected readonly programas = inject(Programas).lista;
  protected readonly roadmaps = inject(Roadmaps);
  protected readonly avance = inject(AvanceGeneral);

  protected readonly lista = computed(() => (this.cursos.hasValue() ? this.cursos.value() : []));
  protected readonly disponibles = computed(() => this.lista().filter((c) => c.disponible).length);
  protected readonly totalLecciones = computed(() => this.lista().reduce((t, c) => t + c.lecciones, 0));

  protected tarjetasDe(ids: string[]): TarjetaCurso[] {
    return ids.flatMap((id) => this.lista().find((c) => c.resumen.id === id) ?? []);
  }

  protected irACursos(): void {
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('seccion-cursos')?.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth' });
  }

  constructor() {
    // En el home no hay curso activo: el encabezado no muestra racha ni XP.
    inject(CursoActual).cursoId.set(null);
  }
}

