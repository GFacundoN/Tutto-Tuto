import type * as TS from 'typescript';
import type { Archivos } from './documento';

export interface ErrorDeTipos {
  archivo: string;
  linea: number;
  mensaje: string;
}
export interface Compilacion {
  /** Los archivos, con cada .ts convertido en su .js. */
  archivos: Archivos;
  errores: ErrorDeTipos[];
}

/**
 * El compilador de TypeScript de verdad, con los archivos en memoria. Es una función pura: la usan el
 * worker del navegador y el validador de contenido, que corre en Node.
 */
export function crearCompilador(ts: typeof TS, bibliotecas: Archivos): (archivos: Archivos) => Compilacion {
  const opciones: TS.CompilerOptions = {
    strict: true,
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    moduleDetection: ts.ModuleDetectionKind.Force,
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: [],
  };
  // Leer las definiciones del navegador es lo más lento: se hace una sola vez.
  const leidas = new Map<string, TS.SourceFile>();
  const biblioteca = (nombre: string) => {
    let archivo = leidas.get(nombre);
    if (!archivo && nombre in bibliotecas) {
      archivo = ts.createSourceFile(nombre, bibliotecas[nombre], ts.ScriptTarget.ES2023);
      leidas.set(nombre, archivo);
    }
    return archivo;
  };
  const corto = (ruta: string) => ruta.replace(/^\/(lib\/)?/, '');

  return (archivos) => {
    const salida: Archivos = {};
    for (const [n, texto] of Object.entries(archivos)) if (!n.endsWith('.ts')) salida[n] = texto;
    const raices = Object.keys(archivos).filter((n) => n.endsWith('.ts'));
    const programa = ts.createProgram(raices.map((n) => '/' + n), opciones, {
      getSourceFile: (ruta, version) =>
        ruta.startsWith('/lib/')
          ? biblioteca(corto(ruta))
          : corto(ruta) in archivos
            ? ts.createSourceFile(ruta, archivos[corto(ruta)], version)
            : undefined,
      getDefaultLibFileName: () => '/lib/lib.es2023.d.ts',
      getDefaultLibLocation: () => '/lib',
      writeFile: (ruta, texto) => (salida[corto(ruta)] = texto),
      getCurrentDirectory: () => '/',
      getCanonicalFileName: (n) => n,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
      fileExists: (ruta) => (ruta.startsWith('/lib/') ? corto(ruta) in bibliotecas : corto(ruta) in archivos),
      readFile: (ruta) => archivos[corto(ruta)],
    });
    const errores = ts.getPreEmitDiagnostics(programa).map((d) => ({
      archivo: d.file ? corto(d.file.fileName) : '',
      linea: d.file ? d.file.getLineAndCharacterOfPosition(d.start ?? 0).line + 1 : 0,
      mensaje: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
    }));
    programa.emit();
    return { archivos: salida, errores };
  };
}
