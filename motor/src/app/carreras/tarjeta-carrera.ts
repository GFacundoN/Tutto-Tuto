import { booleanAttribute, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarreraMedida, rutaDeUniversidad } from '../core/contenido/carreras';
import { DatosCarreras } from './datos-carreras';

const PESOS = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

/** Una carrera con lo que hace falta para compararla: costo, distancia, duración y materias que tienen que ver. */
@Component({
  selector: 'app-tarjeta-carrera',
  imports: [RouterLink],
  templateUrl: './tarjeta-carrera.html',
  styleUrl: './tarjeta-carrera.css',
  host: { '[class.renglon]': 'renglon()', '[style.--uni]': 'uni()?.color' },
})
export class TarjetaCarrera {
  readonly medida = input.required<CarreraMedida>();
  /** El roadmap con el que se compara. Sin roadmap, se compara con todos los temas. */
  readonly con = input<string>();
  /** En la página de una universidad va como renglón, sin repetir el logo. */
  readonly renglon = input(false, { transform: booleanAttribute });

  private readonly datos = inject(DatosCarreras);

  protected readonly c = computed(() => this.medida().carrera);
  protected readonly uni = computed(() => this.datos.universidades()[this.c().sigla]);
  protected readonly ruta = computed(() => ['/carreras', rutaDeUniversidad(this.c().sigla)]);
  /** "Ingeniería en" va chico e "Informática" grande: es lo que distingue a una carrera de otra. */
  protected readonly titulo = computed(() => {
    const partes = /^(.+? en) (.+)$/.exec(this.c().titulo);
    return partes ? { antes: partes[1], tema: partes[2] } : { antes: '', tema: this.c().titulo };
  });
  /** El plan, materia por materia y en orden: true si tiene que ver. */
  protected readonly plan = computed(() => {
    const relacionadas = new Set(this.medida().relacionadas);
    return this.c().materias.map(([nombre]) => relacionadas.has(nombre));
  });
  protected readonly costo = computed(() => {
    const costo = this.c().costo;
    if (costo.tipo === 'gratuita') return { valor: 'Gratuita', cuando: '', nota: costo.nota, fuente: costo.fuente };
    if (costo.tipo === 'consultar') return { valor: 'Cuota a consultar', cuando: '', nota: costo.nota, fuente: undefined };
    return {
      // Redondeado para abajo y con "desde": es una referencia para comparar, no un presupuesto.
      valor: `Desde ${PESOS.format(Math.floor(costo.monto / 1000) * 1000)} por mes`,
      cuando: `Valor de ${costo.vigencia}`,
      nota: costo.nota,
      fuente: costo.fuente,
    };
  });
  protected readonly modalidad = computed(
    () => ({ presencial: 'presencial', distancia: 'a distancia', ambas: 'presencial o a distancia', consultar: '' })[
        this.c().modalidad
      ],
  );
  protected readonly km = computed(() => {
    const km = this.medida().km;
    if (km === null) return '';
    return km < 30 ? 'cerca tuyo' : `a unos ${(Math.round(km / 10) * 10).toLocaleString('es-AR')} km`;
  });

  protected anios(n: number): string {
    return `${n.toLocaleString('es-AR')} ${n === 1 ? 'año' : 'años'}`;
  }
}
