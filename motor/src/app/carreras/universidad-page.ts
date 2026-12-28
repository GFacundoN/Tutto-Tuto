import { Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { CarreraMedida, medirCarrera, NIVELES, nivelDe, ordenar, sinAcentos, TEMAS_TECNOLOGIA } from '../core/contenido/carreras';
import { CursoActual } from '../core/curso-actual';
import { Tuto } from '../shared/tuto/tuto';
import { DatosCarreras, universidadCompleta } from './datos-carreras';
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
      const donde = sinAcentos(`${c.titulo} ${c.area ?? ''}`);
      return (this.nivel() === 'todos' || nivelDe(c.tipo).id === this.nivel()) && palabras.every((p) => donde.includes(p));
    });
  });

  /** Por área si la universidad tiene muchas; si no, por nivel. Lo de tecnología va primero. */
  protected readonly grupos = computed(() => {
    const medidas = ordenar(this.encontradas().map((c) => medirCarrera(c, TEMAS_TECNOLOGIA, this.datos.lugar())), 'relacion');
    const grupos = new Map<string, CarreraMedida[]>();
    for (const m of medidas) {
      const nombre = m.carrera.area ?? nivelDe(m.carrera.tipo).nombre;
      grupos.set(nombre, [...(grupos.get(nombre) ?? []), m]);
    }
    return [...grupos]
      .map(([nombre, lista]) => ({ nombre, lista }))
      .sort((a, b) => lugarDe(a.nombre) - lugarDe(b.nombre) || a.nombre.localeCompare(b.nombre, 'es'));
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

const PRIMERO = ['Tecnología', 'Grado', 'Pregrado', 'Posgrado'];
function lugarDe(grupo: string): number {
  const i = PRIMERO.indexOf(grupo);
  return i < 0 ? PRIMERO.length : i;
}
