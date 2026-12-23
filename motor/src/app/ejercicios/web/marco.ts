/** Lo que cuenta el recuadro mientras corre. */
export type Mensaje =
  | { tipo: 'consola'; nivel: 'log' | 'aviso' | 'error'; texto: string }
  | { tipo: 'falla'; texto: string }
  | { tipo: 'limpiar' }
  | { tipo: 'almacen'; datos: Record<string, string> }
  | { tipo: 'alto'; alto: number }
  | { tipo: 'resultados'; resultados: ResultadoPrueba[] }
  | { tipo: 'listo' };

export interface ResultadoPrueba {
  ok: boolean;
  detalle: string;
}

let contador = 0;
export const nuevoId = (): string => `marco-${++contador}`;

/**
 * Un iframe aislado: con sandbox y sin allow-same-origin, el código de la práctica no puede leer
 * nada de la app ni del progreso guardado.
 */
export function crearMarco(titulo: string): HTMLIFrameElement {
  const marco = document.createElement('iframe');
  marco.setAttribute('sandbox', 'allow-scripts allow-forms');
  marco.title = titulo;
  return marco;
}

/** Escucha los mensajes de un recuadro. Devuelve la función para dejar de escuchar. */
export function escuchar(id: string, alLlegar: (m: Mensaje) => void): () => void {
  const oir = (e: MessageEvent) => {
    if (e.data?.tutto === id) alLlegar(e.data as Mensaje);
  };
  addEventListener('message', oir);
  return () => removeEventListener('message', oir);
}

export interface Corrida {
  resultados: ResultadoPrueba[];
  fallas: string[];
  consola: string[];
}

/** Corre una página fuera de la vista y espera a que termine (para corregir y para validar el contenido). */
export function correrOculto(id: string, html: string, ancho: number): Promise<Corrida> {
  return new Promise((listo) => {
    const corrida: Corrida = { resultados: [], fallas: [], consola: [] };
    const marco = crearMarco('Corrección');
    marco.setAttribute('aria-hidden', 'true');
    marco.tabIndex = -1;
    // Transparente pero dentro de la pantalla: a los recuadros que quedan afuera, el navegador les frena
    // el dibujado y las medidas darían cero.
    marco.style.cssText = `position:fixed;left:0;top:0;width:${ancho}px;height:700px;border:0;color-scheme:light;opacity:0;pointer-events:none;z-index:-1`;
    const terminar = () => {
      clearTimeout(limite);
      dejar();
      marco.remove();
      listo(corrida);
    };
    const limite = setTimeout(() => {
      corrida.fallas.push('El programa tardó demasiado.');
      terminar();
    }, 12_000);
    const dejar = escuchar(id, (m) => {
      if (m.tipo === 'consola') corrida.consola.push(m.texto);
      if (m.tipo === 'falla') corrida.fallas.push(m.texto);
      if (m.tipo === 'resultados') corrida.resultados = m.resultados;
      if (m.tipo === 'listo') terminar();
    });
    marco.srcdoc = html;
    document.body.append(marco);
  });
}
