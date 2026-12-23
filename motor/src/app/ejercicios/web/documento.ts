import { parse } from 'acorn';
import { ENTORNO } from './entorno';

/** Nombre de archivo → contenido. */
export type Archivos = Record<string, string>;

export interface OpcionesDocumento {
  /** Identifica al recuadro en los mensajes que manda. */
  id: string;
  /** Carpeta de donde salen las imágenes de la lección (dirección completa). */
  base: string;
  /** Expresiones de JavaScript que tienen que dar verdadero. */
  pruebas?: string[];
  /** Lo que ya había en el localStorage de práctica. */
  almacen?: Record<string, string>;
  /** Archivos tal como los escribió la persona, para las comprobaciones que miran el texto. */
  originales?: Archivos;
  /** El código salió de TypeScript: sus números de línea no son los del editor, así que no se muestran. */
  compilado?: boolean;
}

/** Un error de sintaxis, contado para quien está aprendiendo. */
export class ErrorDeSintaxis extends Error {}

interface Nodo {
  type: string;
  start: number;
  end: number;
  body?: Nodo;
  source?: Nodo & { value: string };
  [clave: string]: unknown;
}

const BUCLES = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement']);
const IMPORTA = new Set(['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression']);

/**
 * Prepara un archivo de JavaScript: avisa si no se puede leer, le pone un corte a cada bucle (para que
 * un while sin fin no cuelgue la pestaña) y apunta los import a los otros archivos del ejemplo.
 * No agrega líneas: así el número de línea de los errores coincide con lo que se ve en el editor.
 */
export function prepararJs(nombre: string, codigo: string, archivos: Archivos): string {
  let arbol: Nodo;
  try {
    arbol = parse(codigo, { ecmaVersion: 'latest', sourceType: 'module' }) as unknown as Nodo;
  } catch (e) {
    const { loc, message } = e as { loc?: { line: number }; message: string };
    throw new ErrorDeSintaxis(
      `Error de sintaxis en ${nombre}${loc ? `, línea ${loc.line}` : ''}: ${message.replace(/ \(\d+:\d+\)$/, '')}`,
    );
  }
  const cambios: { en: number; hasta: number; texto: string }[] = [];
  const recorrer = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(recorrer);
    if (!n || typeof n !== 'object' || typeof (n as Nodo).type !== 'string') return;
    const nodo = n as Nodo;
    if (BUCLES.has(nodo.type) && nodo.body) {
      const { type, start, end } = nodo.body;
      if (type === 'BlockStatement') cambios.push({ en: start + 1, hasta: start + 1, texto: '__bucle();' });
      else cambios.push({ en: start, hasta: start, texto: '{__bucle();' }, { en: end, hasta: end, texto: '}' });
    }
    if (IMPORTA.has(nodo.type) && typeof nodo.source?.value === 'string') {
      const destino = resolver(nodo.source.value, archivos);
      if (destino) cambios.push({ en: nodo.source.start, hasta: nodo.source.end, texto: `"@/${destino}"` });
    }
    Object.values(nodo).forEach(recorrer);
  };
  recorrer(arbol);
  return cambios
    .sort((a, b) => b.en - a.en)
    .reduce((t, c) => t.slice(0, c.en) + c.texto + t.slice(c.hasta), codigo);
}

/** './carrito', './carrito.js' y './carrito.ts' llevan a carrito.js. */
function resolver(ruta: string, archivos: Archivos): string | undefined {
  if (!ruta.startsWith('./')) return undefined;
  const nombre = ruta.slice(2).replace(/\.ts$/, '.js');
  return [nombre, `${nombre}.js`].find((n) => n in archivos);
}

const comoUrl = (js: string) => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(js);
/** Texto dentro de un <script>: ningún "<" puede cerrar la etiqueta. */
const enScript = (valor: unknown) => JSON.stringify(valor).replace(/</g, '\\u003c');

/** El archivo de JavaScript por el que arranca el ejemplo. */
export function principal(archivos: Archivos): string | undefined {
  const js = Object.keys(archivos).filter((n) => /\.[jt]s$/.test(n));
  const html = archivos['index.html'] ?? '';
  return js.find((n) => html.includes(`src="${n.replace(/\.ts$/, '.js')}"`)) ?? js.find((n) => /^(app|main|index)\./.test(n)) ?? js[0];
}

/**
 * Junta los archivos en una sola página para el recuadro. Un index.html completo (con <html>) enlaza sus
 * archivos como en la vida real; si es solo un fragmento, el CSS y el JavaScript se agregan solos.
 */
export function armarDocumento(archivos: Archivos, op: OpcionesDocumento): string {
  const entrada = principal(archivos);
  const js: Archivos = {};
  for (const [nombre, codigo] of Object.entries(archivos)) {
    if (!nombre.endsWith('.js')) continue;
    js[nombre] = prepararJs(nombre, codigo, archivos);
    // eval directo: las comprobaciones pueden usar las variables del módulo de la persona.
    if (op.pruebas && nombre === entrada) js[nombre] += '\n;window.__ver = (c) => eval(c);';
    if (nombre === entrada) js[nombre] += '\n;window.__fin = true;';
  }
  const imports = Object.fromEntries(Object.entries(js).map(([n, c]) => [`@/${n}`, comoUrl(c)]));
  const cfg = { id: op.id, archivos: op.originales ?? archivos, almacen: op.almacen ?? {}, pruebas: op.pruebas, js: !!entrada && entrada in js, sinLinea: !!op.compilado };

  let html = (archivos['index.html'] ?? '').replace(/^\s*<!doctype[^>]*>/i, '');
  const completo = /<html[\s>]/i.test(html);
  const estilo = (nombre: string) => `<style>${archivos[nombre].replace(/<\/style/gi, '<\\/style')}</style>`;
  html = html.replace(/<link\b[^>]*\bhref="([^"]+\.css)"[^>]*>/gi, (todo, n: string) => (n in archivos ? estilo(n) : todo));
  html = html.replace(/(<script\b[^>]*\bsrc=")([^"]+\.js)(")/gi, (todo, a: string, n: string, b: string) =>
    n in js ? a + comoUrl(js[n]) + b : todo,
  );
  const cabeza = [
    '<!doctype html>',
    `<script>window.__cfg=${enScript(cfg)};${ENTORNO}</script>`,
    `<base href="${op.base}">`,
    Object.keys(js).length ? `<script type="importmap">${enScript({ imports })}</script>` : '',
  ];
  if (completo) return cabeza.join('') + html;
  const estilos = Object.keys(archivos).filter((n) => n.endsWith('.css')).map(estilo);
  const arranque = entrada && entrada in js ? `<script type="module" src="${comoUrl(js[entrada])}"></script>` : '';
  // El script va en la cabeza: al ser un módulo corre igual cuando la página ya está lista,
  // y no queda como un elemento más del cuerpo (rompería :last-child y la cuenta de hijos).
  return [...cabeza, '<meta name="viewport" content="width=device-width">', ...estilos, arranque, '<body>', html].join('');
}
