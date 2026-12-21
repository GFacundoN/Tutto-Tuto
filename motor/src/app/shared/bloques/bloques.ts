import { Component, computed, inject, input } from '@angular/core';
import { CursoActual } from '../../core/curso-actual';
import { Bloque } from '../../core/contenido/modelos';
import { TextoMdPipe } from '../texto-md.pipe';
import { CodigoCopiable } from '../codigo-copiable/codigo-copiable';
import { LaboratorioGit } from '../../ejercicios/git/laboratorio-git';
import { ConsolaSql } from '../../ejercicios/sql/consola-sql';

const TITULO_NOTA: Record<string, string> = {
  version: 'Cambió entre versiones',
  'error-comun': 'Error común',
  comparacion: 'Si venís de React',
  dato: 'Para tener en cuenta',
};

/** Dibuja una lista de bloques de contenido (texto, código, notas, listas, comandos). */
@Component({
  selector: 'app-bloques',
  imports: [TextoMdPipe, CodigoCopiable, ConsolaSql, LaboratorioGit],
  templateUrl: './bloques.html',
  styleUrl: './bloques.css',
})
export class Bloques {
  // input(): una propiedad que recibe datos del componente padre: <app-bloques [bloques]="…" />.
  // .required = es obligatorio pasarla (error de compilación si falta).
  // En código viejo vas a ver el decorador @Input() en su lugar.
  readonly bloques = input.required<Bloque[]>();
  // Cada curso compara con lo que su público ya conoce (React, Java…): el título lo define el curso.
  private readonly curso = inject(CursoActual);
  protected readonly tituloNota = computed<Record<string, string>>(() => ({
    ...TITULO_NOTA,
    comparacion: this.curso.datos()?.tituloComparacion ?? TITULO_NOTA['comparacion'],
  }));

  /**
   * Para cada bloque, el código ejecutable que vino antes: un ejemplo puede usar la tabla que creó el
   * anterior, como en una libreta (notebook). Se calcula una sola vez por lista de bloques.
   */
  protected readonly previos = computed(() => {
    const acumulado: string[] = [];
    return this.bloques().map((b) => {
      const antes = [...acumulado];
      if (b.tipo !== 'codigo' || !b.ejecutable) return antes;
      if (b.preparacion) antes.push(b.preparacion);
      acumulado.splice(0, acumulado.length, ...antes, b.codigo);
      return antes;
    });
  });
}
