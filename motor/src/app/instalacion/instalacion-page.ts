import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CursoActual } from '../core/curso-actual';
import { Bloques } from '../shared/bloques/bloques';

/** Guía de instalación para el camino local. */
@Component({
  selector: 'app-instalacion-page',
  imports: [RouterLink, Bloques],
  template: `
    <div class="contenedor">
      @if (curso(); as curso) {
        <h1>Instalación en tu PC</h1>
        <p class="tinta-suave">Para el camino local de {{ curso.titulo }} ({{ curso.versionHerramienta }}).</p>
        <app-bloques [bloques]="curso.instalacion" />
        <a class="boton boton-principal" [routerLink]="['/', cursoId()]">Volver al recorrido</a>
      } @else if (cursoActual.curso.error()) {
        <h1>No encontré este curso</h1>
        <a class="boton boton-principal" routerLink="/">Ver los cursos</a>
      } @else {
        <p class="tinta-suave" role="status">Cargando…</p>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding-top: 32px;
    }
  `,
})
export class InstalacionPage {
  readonly cursoId = input.required<string>();
  protected readonly cursoActual = inject(CursoActual);
  protected readonly curso = this.cursoActual.datos;
}
