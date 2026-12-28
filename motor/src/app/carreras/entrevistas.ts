import { Component, computed, inject, input } from '@angular/core';
import { porcentajeDeAprobados } from '../core/contenido/carreras';
import { DatosCarreras } from './datos-carreras';

/** Con un margen de hasta 30 puntos (15 para cada lado) el índice considera firme el dato. */
const MARGEN_FIRME = 30;

/** Cómo les fue en entrevistas técnicas a los programadores de una universidad, con su margen y su fuente. */
@Component({
  selector: 'app-entrevistas',
  template: `
    @if (datos.universidades()[sigla()]?.entrevistas; as e) {
      <section aria-labelledby="titulo-entrevistas">
        <h2 id="titulo-entrevistas">Cómo les va en entrevistas técnicas</h2>
        <div class="resultado">
          <strong>{{ porcentaje() }} %</strong>
          <p>
            Aprobaron {{ e.aprobados }} de los {{ e.evaluados }} programadores de {{ sigla() }} que evaluó Silver.dev
            para empresas de Estados Unidos.
            @if (e.contratados) {
              {{ e.contratados === 1 ? 'Contrataron a 1' : 'Contrataron a ' + e.contratados }}.
            }
          </p>
        </div>
        <div class="regla" aria-hidden="true">
          <span class="margen" [style.left.%]="e.desde" [style.width.%]="e.hasta - e.desde"></span>
          <span class="marca" [style.left.%]="porcentaje()"></span>
          <small>0 %</small><small>100 %</small>
        </div>
        <p>
          El valor real estaría entre {{ e.desde }} % y {{ e.hasta }} %.
          @if (e.hasta - e.desde > margenFirme) {
            Es un margen muy amplio porque evaluaron a poca gente: tomalo como una pista, no como una nota.
          }
          Está {{ puesto() }}.º entre las {{ datos.puestos().length }} universidades argentinas del índice.
        </p>
        <p class="tinta-suave">
          Es un dato de toda la universidad, no de una carrera, y mezcla a quienes se recibieron con quienes no.
          Sale del
          @if (datos.indice(); as i) {
            <a [href]="i.fuente" target="_blank" rel="noopener noreferrer">índice de {{ i.nombre }}<span class="solo-lectores"> (abre en otra pestaña)</span></a>, actualizado el {{ actualizado() }}.
          }
          De ahí tomamos solo las argentinas.
        </p>
      </section>
    }
  `,
  styles: `
    section {
      margin-top: 56px;
    }
    h2 {
      margin: 0 0 16px;
      font-size: clamp(1.6rem, 3.4vw, 2.1rem);
    }
    p {
      max-width: 75ch;
      margin: 0 0 12px;
    }
    .resultado {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 24px;
    }
    .resultado strong {
      font-size: clamp(2.4rem, 6vw, 3.4rem);
      letter-spacing: -0.03em;
      line-height: 1.1;
    }
    .resultado p {
      flex: 1 1 280px;
      margin: 0;
    }
    /* De 0 a 100: la franja es el margen y la marca, lo que midieron. */
    .regla {
      position: relative;
      display: flex;
      justify-content: space-between;
      max-width: 640px;
      margin: 20px 0 16px;
      padding-top: 22px;
      color: var(--tinta-suave);
    }
    .regla::before,
    .margen {
      content: '';
      position: absolute;
      top: 4px;
      left: 0;
      width: 100%;
      height: 12px;
      border-radius: 6px;
      background: var(--superficie-2);
    }
    .margen {
      background: color-mix(in oklab, var(--acento) 45%, var(--superficie-2));
    }
    .marca {
      position: absolute;
      top: 0;
      width: 4px;
      height: 20px;
      margin-left: -2px;
      border-radius: 2px;
      background: var(--tinta);
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
    }
  `,
})
export class EntrevistasTecnicas {
  readonly sigla = input.required<string>();
  protected readonly datos = inject(DatosCarreras);
  protected readonly margenFirme = MARGEN_FIRME;

  protected readonly porcentaje = computed(() => {
    const e = this.datos.universidades()[this.sigla()]?.entrevistas;
    return e ? Math.round(porcentajeDeAprobados(e)) : 0;
  });
  protected readonly puesto = computed(() => this.datos.puestos().indexOf(this.sigla()) + 1);
  protected readonly actualizado = computed(() => {
    const fecha = this.datos.indice()?.actualizado;
    return fecha ? new Date(fecha + 'T12:00').toLocaleDateString('es-AR', { dateStyle: 'long' }) : '';
  });
}
