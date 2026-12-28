import { Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { DEMORA_NACIONAL, duracionEstimada, materiasRelacionadas, masAfines, nivelDe, planPorAnio, rutaDeCarrera, TEMAS_TECNOLOGIA } from '../core/contenido/carreras';
import { Roadmaps } from '../core/contenido/roadmaps';
import { CursoActual } from '../core/curso-actual';
import { Tuto } from '../shared/tuto/tuto';
import { DatosCarreras, universidadCompleta } from './datos-carreras';
import { EntrevistasTecnicas } from './entrevistas';
import { TarjetaCarrera } from './tarjeta-carrera';
import { anios, ciudad, CURSADA, precio, tiempoReal } from './textos';

const ORDINALES = ['', 'Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo'];

/** El detalle de una carrera: lo práctico arriba y el plan de estudios completo abajo. */
@Component({
  selector: 'app-carrera-page',
  imports: [RouterLink, TarjetaCarrera, EntrevistasTecnicas, Tuto],
  templateUrl: './carrera-page.html',
  styleUrl: './carrera-page.css',
})
export class CarreraPage {
  /** De la dirección: /carreras/uade/licenciatura-en-marketing. */
  readonly universidadId = input.required<string>();
  readonly carreraId = input.required<string>();

  private readonly datos = inject(DatosCarreras);
  private readonly completa = universidadCompleta(this.universidadId);
  protected readonly uni = this.completa.uni;
  protected readonly cargando = this.completa.cargando;
  protected readonly error = this.completa.error;
  protected readonly roadmap = inject(Roadmaps).elegido;

  protected readonly c = computed(() => this.completa.carreras().find((c) => rutaDeCarrera(c) === this.carreraId()));
  protected readonly foto = computed(() => this.datos.fotos()[this.c()?.foto ?? '']);
  protected readonly plan = computed(() => {
    const c = this.c();
    return c ? planPorAnio(c) : [];
  });
  private readonly temas = computed(() => this.roadmap()?.temas ?? TEMAS_TECNOLOGIA);
  protected readonly relacionadas = computed(() => {
    const c = this.c();
    return new Set(c ? materiasRelacionadas(c, this.temas()) : []);
  });

  /** Lo que tardarían en promedio, si no hay un dato propio de la carrera. */
  protected readonly estimada = computed(() => {
    const c = this.c();
    return c && !c.real ? duracionEstimada(c) : null;
  });
  protected readonly demora = computed(() => {
    const c = this.c();
    const nivel = c && nivelDe(c.tipo).id;
    return nivel && nivel !== 'posgrado' ? DEMORA_NACIONAL[nivel].toLocaleString('es-AR') : '';
  });
  protected readonly fuenteDemora = DEMORA_NACIONAL.fuente;

  /** Tres más de la misma universidad: las que más se parecen a tu camino. */
  protected readonly otras = computed(() => {
    const c = this.c();
    if (!c) return [];
    const resto = this.completa.carreras().filter((o) => o.id !== c.id);
    return masAfines(resto, this.temas(), this.datos.lugar()).slice(0, 3);
  });

  protected readonly revisado = this.datos.revisado;
  protected readonly anios = anios;
  protected readonly precio = precio;
  protected readonly ciudad = ciudad;
  protected readonly tiempoReal = tiempoReal;
  protected readonly cursada = CURSADA;
  protected readonly ordinales = ORDINALES;

  constructor() {
    inject(CursoActual).cursoId.set(null);
    const titulo = inject(Title);
    effect(() => {
      const c = this.c();
      if (c) titulo.setTitle(`${c.titulo} en ${c.sigla}: ${c.materias.length ? 'plan de estudios' : 'duración y costo'} | Tutto-Tuto`);
    });
  }
}
