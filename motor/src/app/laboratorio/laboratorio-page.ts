import { Location } from '@angular/common';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { CursoActual } from '../core/curso-actual';
import { LaboratorioGit } from '../ejercicios/git/laboratorio-git';
import { TextoMdPipe } from '../shared/texto-md.pipe';
import { abrirEnlace, crearEnlace } from './compartir';
import { ESCENARIOS } from './escenarios';

/**
 * El laboratorio de Git suelto, sin curso: se elige una situación, se prueba lo que haga falta y se
 * puede compartir la secuencia con un enlace. Los comandos viajan en el enlace mismo, después del #:
 * no pasan por ningún servidor.
 */
@Component({
  selector: 'app-laboratorio-page',
  imports: [LaboratorioGit, RouterLink, TextoMdPipe],
  templateUrl: './laboratorio-page.html',
  styleUrl: './laboratorio-page.css',
})
export class LaboratorioPage {
  private readonly laboratorio = viewChild.required(LaboratorioGit);
  private readonly router = inject(Router);
  private readonly ubicacion = inject(Location);
  private readonly fragmento = toSignal(inject(ActivatedRoute).fragment, { initialValue: null });

  protected readonly escenarios = ESCENARIOS;
  protected readonly compartido = computed(() => abrirEnlace(this.fragmento() ?? ''));
  private readonly elegido = signal('vacio');
  protected readonly escenario = computed(() => {
    const id = this.compartido()?.escenario ?? this.elegido();
    return ESCENARIOS.find((e) => e.id === id) ?? ESCENARIOS[0];
  });
  protected readonly previos = computed(() => [this.escenario().preparacion]);
  protected readonly guion = computed(() => this.compartido()?.comandos.join('\n') ?? '');
  protected readonly aviso = signal('');

  constructor() {
    inject(CursoActual).cursoId.set(null);
  }

  protected elegir(id: string): void {
    this.aviso.set('');
    this.elegido.set(id);
    if (this.fragmento()) this.router.navigate(['/laboratorio']);
  }

  protected async compartir(): Promise<void> {
    const comandos = this.laboratorio().historial().map((h) => h.comando);
    if (!comandos.length) return this.aviso.set('Corré algún comando primero: el enlace guarda lo que hiciste.');
    const ruta = this.ubicacion.prepareExternalUrl('/laboratorio');
    const enlace = `${location.origin}${ruta}#${crearEnlace({ escenario: this.escenario().id, comandos })}`;
    try {
      await navigator.clipboard.writeText(enlace);
      this.aviso.set('Enlace copiado. Quien lo abra puede repetir tus comandos paso a paso.');
    } catch {
      // Sin permiso para el portapapeles (o sin HTTPS): se muestra para copiarlo a mano.
      this.aviso.set(enlace);
    }
  }
}
