import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Cuenta } from '../../core/cuenta/cuenta';

const NOMBRES: Record<string, string> = { google: 'Google', github: 'GitHub' };

/** Botón de la barra: "Ingresar" con los proveedores disponibles o, con sesión, la foto y "Salir". */
@Component({
  selector: 'app-menu-cuenta',
  imports: [RouterLink],
  templateUrl: './menu-cuenta.html',
  styleUrl: './menu-cuenta.css',
})
export class MenuCuenta {
  protected readonly cuenta = inject(Cuenta);
  protected readonly nombres = NOMBRES;
  protected readonly saliendo = signal(false);
  protected readonly errorAlSalir = signal(false);
  protected readonly fotoRota = signal(false);

  protected async salir(): Promise<void> {
    this.saliendo.set(true);
    this.errorAlSalir.set(false);
    try {
      await this.cuenta.salir();
    } catch {
      this.errorAlSalir.set(true);
      this.saliendo.set(false);
    }
  }
}
