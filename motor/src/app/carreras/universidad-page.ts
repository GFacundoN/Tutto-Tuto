import { Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { medirCarrera, NIVELES, nivelDe, ordenar, rutaDeUniversidad, TEMAS_TECNOLOGIA } from '../core/contenido/carreras';
import { Roadmaps } from '../core/contenido/roadmaps';
import { CursoActual } from '../core/curso-actual';
import { Tuto } from '../shared/tuto/tuto';
import { DatosCarreras } from './datos-carreras';
import { MosaicoUniversidades } from './mosaico-universidades';
import { TarjetaCarrera } from './tarjeta-carrera';

/** Una universidad con todas las carreras suyas que tenemos cargadas. */
@Component({
  selector: 'app-universidad-page',
  imports: [RouterLink, TarjetaCarrera, MosaicoUniversidades, Tuto],
  templateUrl: './universidad-page.html',
  styleUrl: './universidad-page.css',
})
export class UniversidadPage {
  /** De la dirección: /carreras/uade. */
  readonly universidadId = input.required<string>();

  protected readonly datos = inject(DatosCarreras);
  protected readonly roadmap = inject(Roadmaps).elegido;

  protected readonly uni = computed(() => {
    const buscada = Object.entries(this.datos.universidades()).find(
      ([sigla]) => rutaDeUniversidad(sigla) === this.universidadId().toLowerCase(),
    );
    return buscada && { sigla: buscada[0], ...buscada[1] };
  });
  protected readonly carreras = computed(() => this.datos.carreras().filter((c) => c.sigla === this.uni()?.sigla));

  protected readonly grupos = computed(() => {
    const temas = this.roadmap()?.temas ?? TEMAS_TECNOLOGIA;
    const medidas = ordenar(this.carreras().map((c) => medirCarrera(c, temas, this.datos.lugar())), 'relacion');
    return NIVELES.map((n) => ({ ...n, lista: medidas.filter((m) => nivelDe(m.carrera.tipo).id === n.id) }))
      .filter((n) => n.lista.length)
      // Primero grado, que es lo que busca la mayoría; el posgrado pide un título previo.
      .sort((a, b) => ORDEN.indexOf(a.id) - ORDEN.indexOf(b.id));
  });

  constructor() {
    inject(CursoActual).cursoId.set(null);
    const titulo = inject(Title);
    effect(() => {
      const u = this.uni();
      // "Universidad Siglo 21" ya dice su sigla: no hace falta repetirla.
      if (u) titulo.setTitle(`Carreras de tecnología en ${u.nombre}${u.nombre.includes(u.sigla) ? '' : ` (${u.sigla})`} | Tutto-Tuto`);
    });
  }
}

const ORDEN = ['grado', 'pregrado', 'posgrado'];
