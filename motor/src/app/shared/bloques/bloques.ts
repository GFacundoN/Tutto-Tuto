import { Component, computed, inject, input } from '@angular/core';
import { CursoActual } from '../../core/curso-actual';
import { Bloque } from '../../core/contenido/modelos';
import { TextoMdPipe } from '../texto-md.pipe';
import { CodigoCopiable } from '../codigo-copiable/codigo-copiable';
import { LaboratorioGit } from '../../ejercicios/git/laboratorio-git';
import { LaboratorioWeb } from '../../ejercicios/web/laboratorio-web';
import { ConsolaSql } from '../../ejercicios/sql/consola-sql';

const TITULO_NOTA: Record<string, string> = {
  version: 'Cambió entre versiones',
  'error-comun': 'Error común',
  comparacion: 'Si venís de React',
  dato: 'Para tener en cuenta',
};

/** Lenguajes que corren en el laboratorio web y el nombre de archivo que llevan si el bloque no dice otro. */
const ARCHIVO_WEB: Record<string, string> = {
  html: 'index.html',
  css: 'estilos.css',
  javascript: 'app.js',
  typescript: 'app.ts',
};

/** Dibuja una lista de bloques de contenido (texto, código, notas, listas, comandos). */
@Component({
  selector: 'app-bloques',
  imports: [TextoMdPipe, CodigoCopiable, ConsolaSql, LaboratorioGit, LaboratorioWeb],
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

  /** Ejemplos de HTML, CSS, JavaScript y TypeScript: el archivo del bloque más los que lo acompañan. */
  protected readonly web = computed(() =>
    this.bloques().map((b) => {
      if (b.tipo !== 'codigo' || !b.ejecutable || !(b.lenguaje in ARCHIVO_WEB)) return null;
      const nombre = b.archivo ?? ARCHIVO_WEB[b.lenguaje];
      return { nombre, archivos: { [nombre]: b.codigo, ...b.acompanan } };
    }),
  );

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
