import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { EjercicioSql } from '../../core/contenido/modelos';
import { Pistas } from '../pistas/pistas';
import { pistasTrasFallo, ResultadoEjercicio } from '../resultado';
import { BaseDeDatos } from './base-de-datos';
import { ConsolaSql } from './consola-sql';

/**
 * Ejercicio de SQL: se escribe en un editor, se puede ejecutar cuantas veces haga falta, y
 * "Comprobar" compara el resultado con el de la solución (no el texto: vale cualquier SQL que llegue
 * al mismo estado de la base).
 */
@Component({
  selector: 'app-ejercicio-sql',
  imports: [ConsolaSql, Pistas],
  template: `
    <!-- [(codigo)]: two-way binding con el model() de la consola. -->
    <app-consola-sql [(codigo)]="codigo" titulo="tu-solucion.sql" [previos]="previos()" />

    @if (!completo()) {
      <div class="fila-acciones">
        <button
          type="button"
          class="boton boton-principal"
          (click)="comprobar()"
          [disabled]="corrigiendo()"
        >
          {{ corrigiendo() ? 'Comprobando…' : 'Comprobar' }}
        </button>
      </div>
    }

    <div class="veredicto" aria-live="polite">
      @if (completo()) {
        <span class="ok">{{
          ejercicio().compararSalida && !ejercicio().comprobaciones.length
            ? 'Bien. La consulta devuelve exactamente lo esperado.'
            : 'Bien. La base quedó exactamente como tenía que quedar.'
        }}</span>
      } @else if (fallas().length) {
        <span class="mal">Todavía no:</span>
        <ul class="fallas">
          @for (f of fallas(); track f) {
            <li>{{ f }}</li>
          }
        </ul>
      }
    </div>

    <app-pistas
      [pistas]="ejercicio().pistas"
      [(reveladas)]="reveladas"
      [resuelto]="completo()"
      (verSolucion)="mostrarSolucion()"
    />
  `,
  styleUrl: '../ejercicio.css',
  styles: `
    .fallas {
      margin: 6px 0 0;
      padding-left: 20px;
      font-weight: 500;
    }
  `,
})
export class EjercicioSqlComponente {
  readonly ejercicio = input.required<EjercicioSql>();
  readonly resuelto = output<ResultadoEjercicio>();

  private readonly base = inject(BaseDeDatos);
  // Al cambiar de ejercicio, el editor vuelve a su código inicial.
  protected readonly codigo = linkedSignal(() => this.ejercicio().inicial);
  protected readonly previos = linkedSignal(() =>
    this.ejercicio().preparacion ? [this.ejercicio().preparacion!] : [],
  );
  protected readonly fallas = signal<string[]>([]);
  protected readonly corrigiendo = signal(false);
  protected readonly completo = signal(false);
  protected readonly reveladas = signal(0);
  private readonly fallos = signal(0);
  private usoAyuda = false;

  protected async comprobar(): Promise<void> {
    const ej = this.ejercicio();
    this.corrigiendo.set(true);
    try {
      const resultado = await this.base.corregir({
        preparacion: ej.preparacion,
        solucion: ej.solucion,
        escrito: this.codigo(),
        comprobaciones: ej.comprobaciones,
        compararSalida: ej.compararSalida,
      });
      const mal = resultado.filter((r) => !r.ok).map((r) => r.mensaje);
      this.fallas.set(mal);
      if (!mal.length) this.terminar();
      else {
        this.fallos.update((f) => f + 1);
        this.reveladas.set(pistasTrasFallo(this.reveladas(), this.fallos(), ej.pistas.length));
      }
    } catch {
      this.fallas.set([
        'No se pudo cargar PostgreSQL en el navegador. Revisá la conexión y probá de nuevo.',
      ]);
    } finally {
      this.corrigiendo.set(false);
    }
  }

  protected mostrarSolucion(): void {
    this.usoAyuda = true;
    this.codigo.set(this.ejercicio().solucion);
    this.fallas.set([]);
    this.terminar();
  }

  private terminar(): void {
    if (this.completo()) return;
    this.completo.set(true);
    this.resuelto.emit({ sinAyuda: !this.usoAyuda && this.reveladas() === 0 });
  }
}
