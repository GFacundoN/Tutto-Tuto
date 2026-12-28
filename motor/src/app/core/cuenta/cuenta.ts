import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { ENTORNO } from '../../../entorno';
import { borrar, claveDe, cursosGuardados, guardar, leer } from '../almacenamiento';
import { CursoActual } from '../curso-actual';
import { PROGRESO_VACIO, Progreso } from '../progreso/progreso';
import { conciliar, DatosCurso, Guardado, huella, Marca } from './fusion';

export interface Usuario {
  id: number;
  proveedor: string;
  nombre: string;
  avatar: string | null;
}

interface Sesion {
  usuario: Usuario | null;
  proveedores: string[];
}

/** De quién es el progreso que hay en este navegador y hasta dónde está sincronizado cada curso. */
interface Dueno {
  usuarioId: number;
  marcas: Record<string, Marca>;
}

const CLAVE_DUENO = claveDe('cuenta');
const CLAVE_VOLVER = claveDe('volver');
const HUELLA_VACIA = huella({ progreso: PROGRESO_VACIO, preferencias: null });

/** Pausa antes de subir, para juntar varios cambios seguidos en un solo pedido. */
const ESPERA_MS = 1500;

/**
 * La cuenta es opcional: el progreso siempre se guarda primero en este navegador (la app anda igual
 * sin conexión o sin ingresar) y, si hay sesión, se copia a la cuenta.
 */
@Injectable({ providedIn: 'root' })
export class Cuenta {
  private readonly http = inject(HttpClient);
  private readonly cursoActual = inject(CursoActual);
  private readonly progreso = inject(Progreso);

  readonly disponible = ENTORNO.cuentas;
  readonly usuario = signal<Usuario | null>(null);
  readonly proveedores = signal<string[]>([]);
  readonly falloIngreso = signal(false);
  /** true si hay cambios que todavía no llegaron a la cuenta porque falló la conexión. */
  readonly sinSubir = signal(false);

  private espera?: ReturnType<typeof setTimeout>;
  /** Las subidas van de a una: dos a la vez del mismo curso chocarían entre sí. */
  private cola: Promise<void> = Promise.resolve();

  constructor() {
    if (!this.disponible) return;
    effect(() => {
      // Leer los signals alcanza para que el effect corra en cada cambio.
      this.cursoActual.cursoId();
      this.cursoActual.preferencias();
      this.progreso.estado();
      if (!this.usuario()) return;
      clearTimeout(this.espera);
      this.espera = setTimeout(() => void this.subirTodo(), ESPERA_MS);
    });
    // Al cerrar la pestaña o cambiar de app no se espera la pausa.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void this.subirTodo();
    });
    addEventListener('online', () => void this.subirTodo());
  }

  /** Corre antes de mostrar la app: así las pantallas ya leen el progreso de la cuenta. */
  async iniciar(): Promise<void> {
    if (!this.disponible) return;
    this.volverDelIngreso();
    try {
      const sesion = await this.pedir<Sesion>('api/sesion');
      this.proveedores.set(sesion.proveedores);
      if (!sesion.usuario) return;
      const remotos = await this.pedir<Record<string, Guardado>>('api/progreso');
      this.adoptar(sesion.usuario.id);
      this.olvidarMarcas(Object.keys(remotos));
      for (const [cursoId, remoto] of Object.entries(remotos)) this.recibir(cursoId, remoto);
      this.usuario.set(sesion.usuario);
      void this.subirTodo();
    } catch {
      // Sin servidor o sin conexión: se sigue con lo que hay en este navegador.
    }
  }

  /** El ingreso sale de la app hacia Google o GitHub. Se anota la pantalla actual para volver a ella. */
  recordarPantalla(): void {
    try {
      sessionStorage.setItem(CLAVE_VOLVER, location.pathname + location.hash);
    } catch {
      // Sin almacenamiento: vuelve al inicio.
    }
  }

  /** Cierra la sesión y limpia este navegador, por si es compartido. Falla si queda algo sin subir. */
  async salir(): Promise<void> {
    await this.subirTodo();
    if (this.sinSubir()) throw new Error('Hay progreso sin subir');
    await firstValueFrom(this.http.post('api/salir', null));
    this.usuario.set(null);
    this.limpiarNavegador();
    this.recargar();
  }

  /** Borra la cuenta del servidor. El progreso queda en este navegador, ya sin cuenta. */
  async borrarCuenta(): Promise<void> {
    await firstValueFrom(this.http.delete('api/cuenta'));
    this.usuario.set(null);
    borrar(CLAVE_DUENO);
    this.recargar();
  }

  private recargar(): void {
    // Recargar y no solo navegar: todos los signals vuelven a leer desde cero.
    location.assign(document.baseURI);
  }

  private volverDelIngreso(): void {
    this.falloIngreso.set(new URLSearchParams(location.search).get('ingreso') === 'error');
    let destino: string | null = null;
    try {
      destino = sessionStorage.getItem(CLAVE_VOLVER);
      sessionStorage.removeItem(CLAVE_VOLVER);
    } catch {
      // Sin almacenamiento: queda en la pantalla que esté.
    }
    // El servidor siempre devuelve al inicio. Con otra pantalla en la URL no se vuelve: la persona abrió
    // un enlace o recargó.
    const enInicio = location.pathname === new URL(document.baseURI).pathname;
    if (enInicio && destino?.startsWith(location.pathname)) history.replaceState(null, '', destino);
    else if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  }

  /** Si lo guardado acá es de otra cuenta, se descarta: no se mezcla el progreso de dos personas. */
  private adoptar(usuarioId: number): void {
    const dueno = leer<Dueno | null>(CLAVE_DUENO, null);
    if (dueno?.usuarioId === usuarioId) return;
    if (dueno) this.limpiarNavegador();
    guardar(CLAVE_DUENO, { usuarioId, marcas: {} } satisfies Dueno);
  }

  /** Un curso que ya no está en el servidor se vuelve a subir como nuevo. */
  private olvidarMarcas(cursoIds: string[]): void {
    const dueno = leer<Dueno | null>(CLAVE_DUENO, null);
    if (!dueno) return;
    const marcas = Object.fromEntries(Object.entries(dueno.marcas).filter(([id]) => cursoIds.includes(id)));
    guardar(CLAVE_DUENO, { ...dueno, marcas });
  }

  private limpiarNavegador(): void {
    clearTimeout(this.espera);
    for (const cursoId of cursosGuardados()) {
      borrar(claveDe(cursoId, 'progreso'));
      borrar(claveDe(cursoId, 'preferencias'));
    }
    borrar(claveDe('ultimo-curso'));
    borrar(claveDe('roadmap'));
    borrar(claveDe('lugar'));
    borrar(CLAVE_DUENO);
  }

  private recibir(cursoId: string, remoto: Guardado): void {
    const datos = conciliar(this.leerLocal(cursoId), remoto, this.marcas()[cursoId]);
    this.escribirLocal(cursoId, datos);
    this.marcar(cursoId, { version: remoto.version, huella: huella(remoto.datos) });
  }

  private subirTodo(): Promise<void> {
    clearTimeout(this.espera);
    this.cola = this.cola.then(async () => {
      if (!this.usuario()) return;
      try {
        for (const cursoId of cursosGuardados()) await this.subir(cursoId);
        this.sinSubir.set(false);
      } catch (error) {
        this.sinSubir.set(true);
        // La sesión venció o la cuenta se borró: vuelve a aparecer "Ingresar". Lo local no se toca.
        if (error instanceof HttpErrorResponse && error.status === 401) this.usuario.set(null);
      }
    });
    return this.cola;
  }

  private async subir(cursoId: string): Promise<void> {
    for (let intento = 0; ; intento++) {
      const datos = this.leerLocal(cursoId);
      const marca = this.marcas()[cursoId];
      const actual = huella(datos);
      if (actual === (marca?.huella ?? HUELLA_VACIA)) return;
      try {
        const { version } = await firstValueFrom(
          // keepalive: el pedido termina aunque se cierre la pestaña.
          this.http.put<{ version: number }>(
            `api/progreso/${cursoId}`,
            { datos, version: marca?.version ?? 0 },
            { keepalive: true },
          ),
        );
        this.marcar(cursoId, { version, huella: actual });
        return;
      } catch (error) {
        const conflicto = error instanceof HttpErrorResponse && error.status === 409;
        if (!conflicto || intento === 3) throw error;
        // Otro dispositivo guardó antes: se junta con lo suyo y se vuelve a intentar.
        this.recibir(cursoId, error.error as Guardado);
      }
    }
  }

  private leerLocal(cursoId: string): DatosCurso {
    if (cursoId === this.cursoActual.cursoId()) {
      return { progreso: this.progreso.estado(), preferencias: this.cursoActual.preferencias() };
    }
    return {
      progreso: { ...PROGRESO_VACIO, ...leer(claveDe(cursoId, 'progreso'), {}) },
      preferencias: leer(claveDe(cursoId, 'preferencias'), null),
    };
  }

  private escribirLocal(cursoId: string, datos: DatosCurso): void {
    guardar(claveDe(cursoId, 'progreso'), datos.progreso);
    if (datos.preferencias) guardar(claveDe(cursoId, 'preferencias'), datos.preferencias);
    if (cursoId === this.cursoActual.cursoId()) {
      this.progreso.estado.set(datos.progreso);
      this.cursoActual.preferencias.set(datos.preferencias);
    }
  }

  private marcas(): Record<string, Marca> {
    return leer<Dueno | null>(CLAVE_DUENO, null)?.marcas ?? {};
  }

  private marcar(cursoId: string, marca: Marca): void {
    const dueno = leer<Dueno | null>(CLAVE_DUENO, null);
    if (dueno) guardar(CLAVE_DUENO, { ...dueno, marcas: { ...dueno.marcas, [cursoId]: marca } });
  }

  /** Con tope de tiempo: un servidor lento no puede dejar la app en blanco. */
  private pedir<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(url).pipe(timeout(4000)));
  }
}
