import { httpResource } from '@angular/common/http';
import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { claveDe, leer } from './core/almacenamiento';
import { CursoResumen } from './core/contenido/modelos';
import { Programas } from './core/contenido/programas';
import { Roadmaps } from './core/contenido/roadmaps';
import { Cuenta } from './core/cuenta/cuenta';
import { CursoActual } from './core/curso-actual';
import { Progreso } from './core/progreso/progreso';
import { Buscador } from './shared/buscador/buscador';
import { Logo } from './shared/logo/logo';
import { MenuCuenta } from './shared/menu-cuenta/menu-cuenta';
import { SelectorTema } from './shared/selector-tema/selector-tema';

// @Component: convierte una clase en un componente (una pieza de interfaz).
// - selector: la etiqueta HTML con la que se usa (<app-root> está en index.html).
// - imports: los componentes/directivas que usa su template. Desde Angular 19 todos
//   los componentes son "standalone" por defecto: no hace falta un NgModule.
// - templateUrl / styleUrl: el HTML y el CSS del componente (el CSS queda encapsulado:
//   no afecta a otros componentes).
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Buscador, Logo, MenuCuenta, SelectorTema],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly cursoActual = inject(CursoActual);
  protected readonly progreso = inject(Progreso);
  protected readonly cuenta = inject(Cuenta);
  protected readonly programas = inject(Programas).lista;
  protected readonly roadmaps = inject(Roadmaps);
  private readonly router = inject(Router);

  // "protected": el template puede leerlo, pero no queda expuesto como API pública de la clase.
  protected readonly curso = computed(() => (this.cursoActual.cursoId() ? this.cursoActual.datos() : undefined));

  /** Último curso visitado (para "Seguir aprendiendo" desde el home). */
  protected readonly ultimoCurso = signal(leer<string | null>(claveDe('ultimo-curso'), null));

  /** Próxima lección del recorrido elegido, o null si ya terminó todas. */
  protected readonly proxima = computed(() => {
    const hechas = this.progreso.completadas();
    return this.cursoActual.ordenLecciones().find((id) => !hechas.has(id)) ?? null;
  });

  protected readonly avance = computed(() => {
    const orden = this.cursoActual.ordenLecciones();
    const hechas = orden.filter((id) => this.progreso.completadas().has(id)).length;
    return { hechas, total: orden.length, porcentaje: orden.length ? Math.round((hechas / orden.length) * 100) : 0 };
  });

  private readonly menu = viewChild.required<ElementRef<HTMLElement>>('menu');

  /** Índice de cursos para el menú y el footer. httpResource: una petición GET expuesta como signal. */
  private readonly indice = httpResource<CursoResumen[]>(() => 'contenido/cursos.json');
  protected readonly indiceCursos = computed(() => (this.indice.hasValue() ? this.indice.value() : []));

  constructor() {
    effect(() => {
      const id = this.cursoActual.cursoId();
      if (id) this.ultimoCurso.set(id);
    });
    // Al navegar a otra pantalla, el menú se cierra solo.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menu().nativeElement.hidePopover());
  }

  protected saltarAlContenido(): void {
    document.getElementById('contenido-principal')?.focus();
  }

  protected volverArriba(): void {
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducir ? 'auto' : 'smooth' });
    document.getElementById('contenido-principal')?.focus({ preventScroll: true });
  }

  /**
   * Links a secciones del home: se navega al home si hace falta y después se hace scroll.
   */
  protected async irASeccion(id: string): Promise<void> {
    this.menu().nativeElement.hidePopover();
    if (this.router.url !== '/') await this.router.navigate(['/']);
    requestAnimationFrame(() => {
      const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.getElementById(id)?.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'start' });
    });
  }
}
