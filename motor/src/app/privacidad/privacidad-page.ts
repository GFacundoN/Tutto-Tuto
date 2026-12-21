import { Component, inject, signal } from '@angular/core';
import { Cuenta } from '../core/cuenta/cuenta';
import { CursoActual } from '../core/curso-actual';

@Component({
  selector: 'app-privacidad-page',
  templateUrl: './privacidad-page.html',
  styleUrl: './privacidad-page.css',
})
export class PrivacidadPage {
  protected readonly cuenta = inject(Cuenta);
  protected readonly confirmando = signal(false);
  protected readonly borrando = signal(false);
  protected readonly error = signal(false);

  constructor() {
    inject(CursoActual).cursoId.set(null);
  }

  protected async borrar(): Promise<void> {
    this.borrando.set(true);
    this.error.set(false);
    try {
      await this.cuenta.borrarCuenta();
    } catch {
      this.error.set(true);
      this.borrando.set(false);
    }
  }
}
