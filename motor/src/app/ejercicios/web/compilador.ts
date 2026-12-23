import { Injectable } from '@angular/core';
import { Archivos } from './documento';
import { Compilacion } from './tipos';

/**
 * El compilador de TypeScript, corriendo en un worker. Se descarga recién la primera vez que alguien
 * ejecuta TypeScript (alrededor de 1 MB comprimido) y queda en caché.
 */
@Injectable({ providedIn: 'root' })
export class CompiladorTs {
  private worker?: Worker;
  private pedidos = 0;
  private readonly esperando = new Map<number, { ok: (r: Compilacion[]) => void; mal: (e: Error) => void }>();

  /** Compila varios grupos de archivos de una vez. */
  readonly compilar = (lotes: Archivos[]): Promise<Compilacion[]> => {
    this.worker ??= this.abrir();
    const id = ++this.pedidos;
    return new Promise((ok, mal) => {
      this.esperando.set(id, { ok, mal });
      this.worker!.postMessage({ id, lotes, vendor: new URL('vendor/typescript/', document.baseURI).href });
    });
  };

  private abrir(): Worker {
    const worker = new Worker(new URL('./tipos.worker', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => {
      const pedido = this.esperando.get(data.id);
      this.esperando.delete(data.id);
      if (data.error) pedido?.mal(new Error(data.error));
      else pedido?.ok(data.resultados);
    });
    worker.addEventListener('error', () => {
      this.esperando.forEach((p) => p.mal(new Error('No se pudo cargar TypeScript')));
      this.esperando.clear();
      this.worker = undefined;
    });
    return worker;
  }
}
