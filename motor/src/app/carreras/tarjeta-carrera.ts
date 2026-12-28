import { Component, computed, inject, input } from '@angular/core';
import { CarreraMedida, nivelDe } from '../core/contenido/carreras';
import { DatosCarreras } from './datos-carreras';

const PESOS = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

/** Una carrera con lo que hace falta para compararla: costo, distancia, duración y materias que tienen que ver. */
@Component({
  selector: 'app-tarjeta-carrera',
  templateUrl: './tarjeta-carrera.html',
  styleUrl: './tarjeta-carrera.css',
})
export class TarjetaCarrera {
  readonly medida = input.required<CarreraMedida>();
  /** El roadmap con el que se compara. Sin roadmap, se compara con todos los temas. */
  readonly con = input<string>();

  private readonly datos = inject(DatosCarreras);

  protected readonly c = computed(() => this.medida().carrera);
  protected readonly uni = computed(() => this.datos.universidades()[this.c().sigla]);
  protected readonly nivel = computed(() => {
    const { nombre, tipos } = nivelDe(this.c().tipo);
    return { nombre, titulo: tipos.find((t) => t.id === this.c().tipo)!.nombre };
  });
  protected readonly costo = computed(() => {
    const costo = this.c().costo;
    if (costo.tipo === 'gratuita') return { valor: 'Gratuita', nota: costo.nota, fuente: costo.fuente };
    if (costo.tipo === 'consultar') return { valor: 'A consultar', nota: costo.nota, fuente: undefined };
    return {
      // Redondeado para abajo y con "desde": es una referencia para comparar, no un presupuesto.
      valor: `Desde ${PESOS.format(Math.floor(costo.monto / 1000) * 1000)} por mes`,
      nota: [`Valor de ${costo.vigencia}.`, costo.nota].filter(Boolean).join(' '),
      fuente: costo.fuente,
    };
  });
  protected readonly modalidad = computed(
    () => ({ presencial: 'Presencial', distancia: 'A distancia', ambas: 'Presencial o a distancia', consultar: 'A consultar' })[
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
