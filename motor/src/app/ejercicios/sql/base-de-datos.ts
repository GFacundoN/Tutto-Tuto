import { inject, Injectable } from '@angular/core';
import { CursoActual } from '../../core/curso-actual';
import {
  ComprobacionSql,
  ConexionSql,
  corregirSql,
  ejecutarScript,
  reiniciar,
  ResultadoSentencia,
} from './sql';

/**
 * PostgreSQL de verdad dentro del navegador, con PGlite (PostgreSQL compilado a WebAssembly).
 * - Se descarga recién la primera vez que alguien ejecuta SQL (pesa unos 15 MB y queda en caché).
 * - Hay una sola base para toda la página; antes de cada corrida se vacía y se vuelve a cargar la del curso.
 * - Las corridas van en fila (una cola de promesas): dos clics seguidos no se pisan.
 */
@Injectable({ providedIn: 'root' })
export class BaseDeDatos {
  private readonly cursoActual = inject(CursoActual);
  private conexion?: Promise<ConexionSql>;
  private readonly bases = new Map<string, Promise<string>>();
  private cola: Promise<unknown> = Promise.resolve();

  /** Corre lo previo en silencio (ej.: los ejemplos anteriores de la lección) y devuelve el resultado del script. */
  ejecutar(script: string, previos: string[] = []): Promise<ResultadoSentencia[]> {
    return this.enFila(async (db, base) => {
      await reiniciar(db, base);
      for (const previo of previos) await ejecutarScript(db, previo);
      return ejecutarScript(db, script);
    });
  }

  corregir(datos: {
    preparacion?: string;
    solucion: string;
    escrito: string;
    comprobaciones: ComprobacionSql[];
    compararSalida?: boolean;
  }) {
    return this.enFila((db, base) => corregirSql(db, { base, ...datos }));
  }

  private enFila<T>(tarea: (db: ConexionSql, base: string) => Promise<T>): Promise<T> {
    const siguiente = this.cola.then(async () => tarea(await this.abrir(), await this.base()));
    // Si una corrida falla, la cola sigue funcionando para la próxima.
    this.cola = siguiente.catch(() => undefined);
    return siguiente;
  }

  private abrir(): Promise<ConexionSql> {
    this.conexion ??= (async () => {
      // Se importa desde una copia local (public/vendor/pglite) y no desde el bundle: PGlite busca sus
      // archivos .wasm y .data al lado de su propio módulo, y así quedan juntos.
      const url = new URL('vendor/pglite/index.js', document.baseURI).href;
      const { PGlite } = await import(/* @vite-ignore */ url);
      return (await PGlite.create()) as ConexionSql;
    })();
    // Si falló (sin conexión, por ejemplo), se olvida para que el próximo intento vuelva a probar.
    this.conexion.catch(() => (this.conexion = undefined));
    return this.conexion;
  }

  /** El script base del curso actual (tablas y datos de ejemplo), descargado una vez por curso. */
  private base(): Promise<string> {
    const curso = this.cursoActual.datos();
    if (!curso?.baseSql) return Promise.resolve('');
    const url = `contenido/${curso.id}/${curso.baseSql}`;
    if (!this.bases.has(url)) {
      const pedido = fetch(url).then((r) => {
        if (!r.ok) throw new Error(`No se pudo bajar ${url} (${r.status})`);
        return r.text();
      });
      pedido.catch(() => this.bases.delete(url));
      this.bases.set(url, pedido);
    }
    return this.bases.get(url)!;
  }
}
