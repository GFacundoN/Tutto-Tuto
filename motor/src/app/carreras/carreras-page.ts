import { ApplicationRef, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Filtros, filtrar, medirCarrera, NIVELES, nivelDe, Orden, ordenar, SIN_FILTROS, TEMAS_TECNOLOGIA } from '../core/contenido/carreras';
import { Roadmaps } from '../core/contenido/roadmaps';
import { CursoActual } from '../core/curso-actual';
import { Tuto } from '../shared/tuto/tuto';
import { DatosCarreras, TANDA } from './datos-carreras';
import { MosaicoUniversidades } from './mosaico-universidades';
import { TarjetaCarrera } from './tarjeta-carrera';

/** Buscador de carreras universitarias: filtros, orden y cuántas materias tienen que ver con un roadmap. */
@Component({
  selector: 'app-carreras-page',
  imports: [TarjetaCarrera, MosaicoUniversidades, Tuto],
  templateUrl: './carreras-page.html',
  styleUrl: './carreras-page.css',
})
export class CarrerasPage {
  /** Viene de ?roadmap=: así un enlace lleva directo a las carreras de ese camino. */
  readonly roadmap = input<string>();

  protected readonly datos = inject(DatosCarreras);
  protected readonly roadmaps = inject(Roadmaps);
  private readonly router = inject(Router);
  private readonly app = inject(ApplicationRef);

  protected readonly filtros = this.datos.filtros;
  protected readonly orden = this.datos.orden;
  protected readonly tanda = TANDA;
  protected readonly tope = this.datos.tope;

  /** El de la dirección; si no hay, el camino que elegiste. "todos" es la opción explícita de no elegir. */
  protected readonly elegido = computed(() => {
    const id = this.roadmap() ?? this.roadmaps.elegido()?.id;
    return this.roadmaps.lista().find((r) => r.id === id);
  });

  protected readonly resultados = computed(() => {
    const temas = this.elegido()?.temas ?? TEMAS_TECNOLOGIA;
    const medidas = filtrar(this.datos.carreras(), this.filtros(), this.datos.universidades()).map((c) => medirCarrera(c, temas, this.datos.lugar()));
    return ordenar(medidas, this.orden(), this.datos.universidades());
  });

  /** Al ordenar por cercanía, las que se cursan a distancia van en su propio grupo: no quedan ni cerca ni lejos. */
  protected readonly grupos = computed(() => {
    const todas = this.resultados().slice(0, this.tope());
    if (this.orden() !== 'cercania' || !this.datos.lugar()) return [{ titulo: '', lista: todas }];
    return [
      { titulo: `Desde ${this.datos.lugar()?.nombre}`, lista: todas.filter((m) => m.km !== null) },
      { titulo: 'Desde cualquier lugar, a distancia', lista: todas.filter((m) => m.km === null) },
    ].filter((g) => g.lista.length);
  });

  /** Los niveles y títulos que hay en la lista, para no ofrecer filtros que no traen nada. */
  protected readonly niveles = computed(() => {
    const hay = new Set(this.datos.carreras().map((c) => c.tipo));
    return NIVELES.map((n) => ({ ...n, tipos: n.tipos.filter((t) => hay.has(t.id)) })).filter((n) => n.tipos.length);
  });

  protected readonly hayPosgrados = computed(() =>
    this.resultados().some((m) => nivelDe(m.carrera.tipo).id === 'posgrado'),
  );

  protected readonly hayFiltros = computed(() => this.filtros() !== SIN_FILTROS);

  constructor() {
    inject(CursoActual).cursoId.set(null);
  }

  protected cambiar(cambio: Partial<Filtros>): void {
    this.animar(() => {
      this.filtros.update((f) => ({ ...f, ...cambio }));
      this.tope.set(TANDA);
    });
  }

  /** Sin animación: mientras escribís, las tarjetas no tienen que salir volando. */
  protected buscar(texto: string): void {
    this.filtros.update((f) => ({ ...f, texto }));
    this.tope.set(TANDA);
  }

  protected limpiar(): void {
    this.animar(() => this.filtros.set(SIN_FILTROS));
  }

  protected ordenarPor(orden: string): void {
    this.animar(() => this.orden.set(orden as Orden));
  }

  protected desde(lugar: string): void {
    this.animar(() => this.datos.elegirLugar(lugar));
  }

  protected compararCon(roadmap: string): void {
    void this.router.navigate([], { queryParams: { roadmap }, replaceUrl: true });
  }

  /**
   * View Transitions: el navegador saca una foto antes y otra después, y mueve cada tarjeta a su lugar
   * nuevo. app.tick() hace que Angular actualice la pantalla dentro de esa transición.
   */
  private animar(cambio: () => void): void {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return cambio();
    document.startViewTransition(() => {
      cambio();
      this.app.tick();
    });
  }
}
