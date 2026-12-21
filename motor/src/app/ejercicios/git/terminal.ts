// La terminal del laboratorio: entiende git y lo mínimo de una consola para trabajar con archivos.
import { COMANDOS } from './comandos';
import { Arbol } from './objetos';
import { Carpeta, ErrorGit, Remoto } from './repositorio';

/** La computadora de una persona del equipo. */
export interface Equipo {
  nombre: string;
  carpetas: Record<string, Carpeta>;
  /** Carpetas creadas con mkdir (Git no guarda carpetas vacías, pero ls las muestra). */
  creadas: string[];
  donde: string;
  config: Record<string, string>;
}

export interface Mundo {
  /** "ana" es quien hace el curso; "beto", alguien más del equipo. */
  equipos: Record<string, Equipo>;
  remotos: Record<string, Remoto>;
  /** El reloj avanza un minuto por comando: así una lección da siempre los mismos hashes. */
  tics: number;
}

export interface Resultado {
  salida: string;
  error: boolean;
}

export const URL_EQUIPO = 'https://github.com/mercadito/tienda.git';
/** 21 de diciembre de 2026, 10:00 en Argentina. */
export const INICIO = Date.UTC(2026, 11, 21, 13) / 1000;

const equipo = (nombre: string, correo: string): Equipo => ({
  nombre,
  carpetas: { '': { archivos: {} } },
  creadas: [],
  donde: '',
  config: { 'user.name': nombre, 'user.email': correo },
});

export function mundoNuevo(): Mundo {
  return {
    equipos: { ana: equipo('Ana', 'ana@mercadito.dev'), beto: equipo('Beto', 'beto@mercadito.dev') },
    remotos: { [URL_EQUIPO.replace(/\.git$/, '')]: { objetos: new Map(), ramas: {}, tags: {} } },
    tics: 0,
  };
}

export const carpetaDe = (m: Mundo, quien = 'ana'): Carpeta => m.equipos[quien].carpetas[m.equipos[quien].donde];

/** Los operadores (>, >>, &&) se marcan con \0 para distinguirlos de los mismos signos entre comillas. */
const MARCA = '\0';

/** Separa en palabras respetando comillas. Devuelve null si una comilla quedó sin cerrar. */
export function palabras(linea: string): string[] | null {
  const salida: string[] = [];
  let actual = '';
  let hay = false;
  let comilla = '';
  const cortar = () => {
    if (hay || actual) salida.push(actual);
    actual = '';
    hay = false;
  };
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (comilla) {
      if (c === comilla) comilla = '';
      else if (c === '\\' && comilla === '"' && '"\\$`'.includes(linea[i + 1])) actual += linea[++i];
      else actual += c;
    } else if (c === '"' || c === "'") {
      comilla = c;
      hay = true;
    } else if (/\s/.test(c)) cortar();
    else if (c === '#' && !actual && !hay) break;
    else if (c === '>' || (c === '&' && linea[i + 1] === '&')) {
      cortar();
      const doble = linea[i + 1] === c;
      if (doble) i++;
      salida.push(MARCA + (doble ? c + c : c));
    } else actual += c;
  }
  if (comilla) return null;
  cortar();
  return salida;
}

/**
 * Corre una línea. "@beto git push" la corre en la computadora de Beto: así las lecciones simulan
 * a alguien que trabaja al mismo tiempo.
 */
export function ejecutar(m: Mundo, linea: string): Resultado {
  const otro = linea.match(/^@(\w+)\s+(.*)$/);
  const quien = otro ? otro[1] : 'ana';
  if (!Object.hasOwn(m.equipos, quien)) return mal(`laboratorio: en el equipo no hay nadie que se llame ${quien}.`);
  const partes = palabras(otro ? otro[2] : linea);
  if (!partes) return mal('laboratorio: te falta cerrar una comilla.');
  const salida: string[] = [];
  let grupo: string[] = [];
  for (const p of [...partes, MARCA + '&&']) {
    if (p !== MARCA + '&&') {
      grupo.push(p);
      continue;
    }
    if (!grupo.length) continue;
    m.tics++;
    const r = correr(m, m.equipos[quien], grupo);
    if (r.salida) salida.push(r.salida);
    if (r.error) return mal(salida.join('\n'));
    grupo = [];
  }
  return bien(salida.join('\n'));
}

/** Las líneas que se ejecutan de un guion (sin comentarios ni líneas vacías). */
export const lineasDe = (guion: string): string[] =>
  guion
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

export const ejecutarTodo = (m: Mundo, guion: string): Resultado[] => lineasDe(guion).map((l) => ejecutar(m, l));

const mal = (salida: string): Resultado => ({ salida, error: true });
const bien = (salida = ''): Resultado => ({ salida, error: false });

function correr(m: Mundo, e: Equipo, partes: string[]): Resultado {
  const flecha = partes.findIndex((p) => p.startsWith(MARCA + '>'));
  const destino = flecha >= 0 ? partes[flecha + 1] : undefined;
  if (flecha >= 0 && !destino) return mal("bash: syntax error near unexpected token `newline'");
  const [comando, ...args] = flecha >= 0 ? [...partes.slice(0, flecha), ...partes.slice(flecha + 2)] : partes;
  const c = e.carpetas[e.donde];
  const r = comando === 'git' ? correrGit(m, e, args) : correrConsola(e, c, comando, args);
  if (!destino || r.error) return r;
  const padre = destino.split('/').slice(0, -1).join('/');
  if (padre && !existeCarpeta(e, c, padre)) return mal(`bash: ${destino}: No such file or directory`);
  const texto = r.salida || comando === 'echo' ? r.salida + '\n' : '';
  c.archivos[destino] = (partes[flecha].endsWith('>>') ? (c.archivos[destino] ?? '') : '') + texto;
  return bien();
}

const existeCarpeta = (e: Equipo, c: Carpeta, ruta: string) =>
  e.creadas.includes(`${e.donde}/${ruta}`) || Object.keys(c.archivos).some((a) => a.startsWith(ruta + '/'));

function correrGit(m: Mundo, e: Equipo, [sub, ...resto]: string[]): Resultado {
  if (!sub) return mal('laboratorio: después de git va un comando, por ejemplo git status.');
  if (sub === '--version' || sub === 'version') return bien('git version 2.46.0');
  if (!Object.hasOwn(COMANDOS, sub)) {
    const hay = Object.keys(COMANDOS).sort().join(', ');
    return mal(`laboratorio: "git ${sub}" no está en el laboratorio.\nComandos disponibles: ${hay}.`);
  }
  const salida: string[] = [];
  try {
    COMANDOS[sub](
      {
        carpeta: e.carpetas[e.donde],
        donde: e.donde,
        config: e.config,
        fecha: INICIO + m.tics * 60,
        remotos: m.remotos,
        crearCarpeta: (nombre, c) => {
          const ya = e.carpetas[nombre];
          if (ya && (ya.git || Object.keys(ya.archivos).length)) {
            throw new ErrorGit(`fatal: destination path '${nombre}' already exists and is not an empty directory.`);
          }
          e.carpetas[nombre] = c;
        },
        decir: (t) => salida.push(t),
      },
      resto,
    );
    return bien(salida.join('\n'));
  } catch (err) {
    // Un ErrorGit es un mensaje para la persona; cualquier otro es un error nuestro y tiene que verse.
    if (!(err instanceof ErrorGit)) throw err;
    if (err.message) salida.push(err.message);
    return mal(salida.join('\n'));
  }
}

const AYUDA = `Podés usar git y estos comandos de consola:
  ls                   qué archivos hay
  cat archivo          mostrar un archivo
  echo "texto" > a     escribir un archivo (>> agrega al final)
  mkdir, cd, pwd       carpetas
  rm, mv, cp, touch    archivos
  clear                limpiar la pantalla`;

function correrConsola(e: Equipo, c: Carpeta, comando: string, args: string[]): Resultado {
  const a = c.archivos;
  const sueltos = args.filter((x) => !x.startsWith('-'));
  switch (comando) {
    case 'echo':
      return bien(args.join(' '));
    case 'pwd':
      return bien(`/home/${e.nombre.toLowerCase()}${e.donde ? '/' + e.donde : ''}`);
    case 'ls':
      return bien(listar(e, c, sueltos[0], args.some((x) => /^-\w*a/.test(x))));
    case 'cat': {
      const no = sueltos.find((r) => !(r in a));
      if (no) return mal(`cat: ${no}: No such file or directory`);
      return bien(sueltos.map((r) => a[r]).join('').replace(/\n$/, ''));
    }
    case 'touch':
      sueltos.forEach((r) => (a[r] ??= ''));
      return bien();
    case 'mkdir':
      for (const r of sueltos) {
        e.creadas.push(`${e.donde}/${r}`);
        // Una carpeta de la raíz puede ser otro proyecto (mkdir tienda, cd tienda).
        if (!e.donde && !c.git) e.carpetas[r] ??= { archivos: {} };
      }
      return bien();
    case 'cd': {
      const destino = (sueltos[0] ?? '').replace(/\/$/, '');
      if (destino === '' || destino === '~' || destino === '..') e.donde = '';
      else if (!e.donde && Object.hasOwn(e.carpetas, destino)) e.donde = destino;
      else if (destino !== '.') return mal(`bash: cd: ${destino}: No such file or directory`);
      return bien();
    }
    case 'rm': {
      const recursivo = args.some((x) => /^-\w*r/.test(x));
      for (const r of sueltos) {
        const dentro = Object.keys(a).filter((x) => x.startsWith(r + '/'));
        if (r === '.git' && recursivo) c.git = undefined;
        else if (r in a) delete a[r];
        else if (recursivo && dentro.length) dentro.forEach((x) => delete a[x]);
        else return mal(`rm: cannot remove '${r}': No such file or directory`);
      }
      return bien();
    }
    case 'mv':
    case 'cp': {
      const [de, hasta] = sueltos;
      if (!hasta || !(de in a)) return mal(`${comando}: cannot stat '${de}': No such file or directory`);
      a[hasta] = a[de];
      if (comando === 'mv') delete a[de];
      return bien();
    }
    case 'help':
    case 'ayuda':
      return bien(AYUDA);
    default:
      return mal(`bash: ${comando}: command not found`);
  }
}

function listar(e: Equipo, c: Carpeta, de: string | undefined, ocultos: boolean): string {
  const prefijo = de && de !== '.' ? de.replace(/\/$/, '') + '/' : '';
  const rutas: Arbol = c.archivos;
  const nombres = new Set(
    Object.keys(rutas)
      .filter((r) => r.startsWith(prefijo))
      .map((r) => r.slice(prefijo.length).split('/')[0]),
  );
  if (!prefijo) {
    const aca = e.creadas.filter((v) => v.startsWith(e.donde + '/'));
    aca.forEach((v) => nombres.add(v.slice(e.donde.length + 1).split('/')[0]));
    if (!e.donde) Object.keys(e.carpetas).forEach((n) => n && nombres.add(n));
    if (c.git) nombres.add('.git');
  }
  return [...nombres]
    .filter((n) => ocultos || !n.startsWith('.'))
    .sort((x, y) => x.localeCompare(y))
    .join('  ');
}
