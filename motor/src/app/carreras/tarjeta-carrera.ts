import { Component, computed, input } from '@angular/core';
import { CarreraMedida } from '../core/contenido/carreras';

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

  protected readonly c = computed(() => this.medida().carrera);
  protected readonly costo = computed(() => {
    const costo = this.c().costo;
    if (costo.tipo === 'gratuita') return { valor: 'Gratuita', nota: costo.nota, fuente: costo.fuente };
    if (costo.tipo === 'consultar') return { valor: 'A consultar', nota: costo.nota, fuente: undefined };
    return {
      valor: `${PESOS.format(costo.monto)} por mes`,
      nota: [`Valor de ${costo.vigencia}.`, costo.nota].filter(Boolean).join(' '),
      fuente: costo.fuente,
    };
  });
  protected readonly modalidad = computed(
    () => ({ presencial: 'Presencial', distancia: 'A distancia', ambas: 'Presencial o a distancia' })[this.c().modalidad],
  );
  protected readonly km = computed(() => {
    const km = this.medida().km;
    if (km === null) return '';
    return km < 30 ? 'cerca tuyo' : `a unos ${(Math.round(km / 10) * 10).toLocaleString('es-AR')} km`;
  });

  protected anios(n: number): string {
    return `${n.toLocaleString('es-AR')} años`;
  }
}
