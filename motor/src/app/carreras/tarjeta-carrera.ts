import { booleanAttribute, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarreraMedida, porcentajeDeAprobados, rutaDeCarrera, rutaDeUniversidad } from '../core/contenido/carreras';
import { DatosCarreras } from './datos-carreras';
import { anios, ciudad, CURSADA, precio } from './textos';

/** Una carrera con lo justo para compararla. Toda la tarjeta lleva a su detalle, con el plan de estudios. */
@Component({
  selector: 'app-tarjeta-carrera',
  imports: [RouterLink],
  templateUrl: './tarjeta-carrera.html',
  styleUrl: './tarjeta-carrera.css',
  host: { '[style.--uni]': 'uni()?.color' },
})
export class TarjetaCarrera {
  readonly medida = input.required<CarreraMedida>();
  /** Con qué se comparan las materias: el nombre del roadmap, o nada para "tecnología". */
  readonly con = input<string>();
  /** En la página de una universidad el logo ya está arriba. El nombre va siempre. */
  readonly sinLogo = input(false, { transform: booleanAttribute });

  private readonly datos = inject(DatosCarreras);
  protected readonly c = computed(() => this.medida().carrera);
  protected readonly uni = computed(() => this.datos.universidades()[this.c().sigla]);
  protected readonly foto = computed(() => this.datos.fotos()[this.c().foto ?? '']);
  protected readonly ruta = computed(() => ['/carreras', rutaDeUniversidad(this.c().sigla), rutaDeCarrera(this.c())]);

  protected readonly cursada = computed(() => {
    const { modalidad, anios: cuantos } = this.c();
    return modalidad === 'consultar' ? anios(cuantos) : `${anios(cuantos)}, ${CURSADA[modalidad].toLowerCase()}`;
  });
  protected readonly donde = computed(() => {
    if (this.c().modalidad === 'distancia') return '';
    const { km, sede } = this.medida();
    const mas = this.c().otrasSedes?.length;
    const lejos = km === null ? '' : `, a ${Math.max(1, Math.round(km)).toLocaleString('es-AR')} km`;
    return ciudad(sede) + lejos + (mas ? ` y ${mas} ${mas === 1 ? 'sede' : 'sedes'} más` : '');
  });
  /** Es de la universidad entera: por eso la tarjeta dice de cuántas personas sale. */
  protected readonly entrevistas = computed(() => {
    const e = this.uni()?.entrevistas;
    return e && { ...e, porcentaje: Math.round(porcentajeDeAprobados(e)) };
  });
  protected readonly precio = precio;
}
