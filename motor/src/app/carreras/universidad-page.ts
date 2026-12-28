import { Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { medirCarrera, NIVELES, nivelDe, ordenar, sinAcentos, TEMAS_TECNOLOGIA } from '../core/contenido/carreras';
import { CursoActual } from '../core/curso-actual';
import { Tuto } from '../shared/tuto/tuto';
import { DatosCarreras, universidadCompleta } from './datos-carreras';
import { EntrevistasTecnicas } from './entrevistas';
import { MosaicoUniversidades } from './mosaico-universidades';
import { TarjetaCarrera } from './tarjeta-carrera';

/** Una universidad con todas las carreras suyas que tenemos cargadas. */
@Component({
  selector: 'app-universidad-page',
  imports: [RouterLink, TarjetaCarrera, MosaicoUniversidades, EntrevistasTecnicas, Tuto],
  templateUrl: './universidad-page.html',
  styleUrl: './universidad-page.css',
})
export class UniversidadPage {
  /** De la dirección: /carreras/uade. */
  readonly universidadId = input.required<string>();

  protected readonly datos = inject(DatosCarreras);
  private readonly completa = universidadCompleta(this.universidadId);
  protected readonly uni = this.completa.uni;
  protected readonly cargando = this.completa.cargando;
  protected readonly error = this.completa.error;
  protected readonly carreras = this.completa.carreras;

  protected readonly texto = this.datos.texto;
  protected readonly nivel = this.datos.nivel;

  protected readonly niveles = computed(() =>
    NIVELES.filter((n) => this.carreras().some((c) => nivelDe(c.tipo).id === n.id)),
  );
  protected readonly encontradas = computed(() => {
    const palabras = sinAcentos(this.texto()).split(/\s+/);
    return this.carreras().filter((c) => {
      const donde = sinAcentos(c.titulo);
      return (this.nivel() === 'todos' || nivelDe(c.tipo).id === this.nivel()) && palabras.every((p) => donde.includes(p));
    });
  });

  /** Por nivel, y adentro primero las que más materias de tecnología tienen. */
  protected readonly grupos = computed(() => {
    const medidas = ordenar(this.encontradas().map((c) => medirCarrera(c, TEMAS_TECNOLOGIA, this.datos.lugar())), 'relacion');
    const deNivel = (id: string) => medidas.filter((m) => nivelDe(m.carrera.tipo).id === id);
    return ['grado', 'pregrado', 'posgrado']
      .map((id) => ({ nombre: NIVELES.find((n) => n.id === id)!.nombre, lista: deNivel(id) }))
      .filter((g) => g.lista.length);
  });

  constructor() {
    inject(CursoActual).cursoId.set(null);
    const titulo = inject(Title);
    effect(() => {
      const u = this.uni();
      // "Universidad Siglo 21" ya dice su sigla: no hace falta repetirla.
      if (u) titulo.setTitle(`Carreras de ${u.nombre}${u.nombre.includes(u.sigla) ? '' : ` (${u.sigla})`} | Tutto-Tuto`);
    });
  }
}
