/// <reference lib="webworker" />
import { crearCompilador } from './tipos';

// TypeScript pesa: corre en un worker para que la página no se trabe mientras revisa los tipos.
let compilador: Promise<ReturnType<typeof crearCompilador>> | undefined;

addEventListener('message', async ({ data }: MessageEvent) => {
  try {
    compilador ??= Promise.all([
      import(/* @vite-ignore */ `${data.vendor}typescript.js`),
      fetch(`${data.vendor}bibliotecas.json`).then((r) => r.json()),
    ]).then(([m, libs]) => crearCompilador(m.default, libs));
    const compilar = await compilador;
    postMessage({ id: data.id, resultados: data.lotes.map(compilar) });
  } catch (e) {
    compilador = undefined;
    postMessage({ id: data.id, error: String(e) });
  }
});
