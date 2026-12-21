import { fallar } from './repositorio';

export interface Opciones {
  tiene: (...nombres: string[]) => boolean;
  valor: (...nombres: string[]) => string | undefined;
  /** Los argumentos que no son opciones. */
  sueltos: string[];
  /** Lo que viene después de "--". */
  rutas?: string[];
}

/**
 * Separa opciones y argumentos. "conValor" son las opciones a las que les sigue un valor (-m "mensaje").
 * Una opción que el laboratorio no tiene se avisa: nunca se ignora en silencio.
 */
export function leer(comando: string, args: string[], banderas: string, conValor = ''): Opciones {
  const validas = new Set(banderas.split(' '));
  const valores = new Set(conValor.split(' ').filter(Boolean));
  const puestas = new Map<string, string>();
  const sueltos: string[] = [];
  let rutas: string[] | undefined;
  // -am es lo mismo que -a -m.
  const lista = args.flatMap((a) =>
    /^-[a-zA-Z]{2,}$/.test(a) && !validas.has(a) ? [...a.slice(1)].map((l) => '-' + l) : [a],
  );
  for (let i = 0; i < lista.length; i++) {
    const a = lista[i];
    if (a === '--') {
      rutas = lista.slice(i + 1);
      break;
    }
    if (!a.startsWith('-') || a === '-') {
      sueltos.push(a);
      continue;
    }
    const igual = a.startsWith('--') ? a.indexOf('=') : -1;
    const nombre = igual > 0 ? a.slice(0, igual) : a;
    if (valores.has(nombre)) {
      const v = igual > 0 ? a.slice(igual + 1) : lista[++i];
      if (v === undefined) fallar(`error: switch \`${nombre.replace(/^-+/, '')}' requires a value`);
      puestas.set(nombre, puestas.has(nombre) ? `${puestas.get(nombre)}\n\n${v}` : v);
    } else if (/^-\d+$/.test(a) && valores.has('-n')) puestas.set('-n', a.slice(1));
    else if (validas.has(nombre)) puestas.set(nombre, '');
    else {
      fallar(`laboratorio: acá "git ${comando}" no tiene la opción ${a}. En tu PC, git ${comando} -h las muestra todas.`);
    }
  }
  return {
    tiene: (...n) => n.some((x) => puestas.has(x)),
    valor: (...n) => n.map((x) => puestas.get(x)).find((x) => x !== undefined),
    sueltos,
    rutas,
  };
}
