// Cómo se escriben el precio, la duración y la cursada en la tarjeta y en el detalle.
import { Carrera, DuracionReal, Sede } from '../core/contenido/modelos';

export function anios(n: number): string {
  return n === 1 ? '1 año' : `${n.toLocaleString('es-AR')} años`;
}

/** Redondeado para abajo a miles: es "desde", no un presupuesto. */
export function precio({ costo }: Carrera): string {
  if (costo.tipo === 'gratuita') return 'Gratuita';
  if (costo.tipo === 'consultar') return 'Cuota a consultar';
  return `Desde $ ${(Math.floor(costo.monto / 1000) * 1000).toLocaleString('es-AR')} por mes`;
}

export const CURSADA = { presencial: 'Presencial', distancia: 'A distancia', ambas: 'Presencial o a distancia', consultar: 'A consultar' };

/** "Entre 7 y 10,7 años", o "Unos 11 años" si solo se publica el promedio. */
export function tiempoReal({ desde, hasta, promedio }: DuracionReal): string {
  if (!desde || !hasta) return `Unos ${anios(promedio)}`;
  return `Entre ${desde.toLocaleString('es-AR')} y ${anios(hasta)}`;
}

export function ciudad(sede: Sede): string {
  const aparte = sede.provincia !== 'CABA' && sede.provincia !== sede.ciudad;
  return aparte ? `${sede.ciudad}, ${sede.provincia}` : sede.ciudad;
}
