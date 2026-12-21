// Todo lo que junta historias: merge, rebase, cherry-pick y revert, y cómo se frenan, siguen o
// cancelan cuando hay un conflicto.
import { Arbol, Commit, Firma } from './objetos';
import { estadistica, fechaGit, modos, resumen, sangrar } from './mostrar';
import {
  arbolDe,
  asunto,
  baseComun,
  cambiarA,
  Carpeta,
  commitsEntre,
  comparar,
  corto,
  DatosGit,
  EnCurso,
  esAntepasado,
  fallar,
  firmaDe,
  forzarA,
  guardarCommit,
  hayCambios,
  idActual,
  mezclar,
  mover,
  ramaActual,
  Remoto,
  resolver,
} from './repositorio';

/** Lo que recibe cada comando. "decir" agrega una línea a la salida. */
export interface Contexto {
  carpeta: Carpeta;
  /** Nombre de la carpeta actual ("" es la inicial). */
  donde: string;
  /** Configuración global (git config --global). */
  config: Record<string, string>;
  fecha: number;
  remotos: Record<string, Remoto>;
  crearCarpeta: (nombre: string, c: Carpeta) => void;
  decir: (texto: string) => void;
}

// ---------- Commits ----------

export function contarCommit(x: Contexto, c: Commit, conFecha = false): void {
  const g = x.carpeta.git!;
  const antes = arbolDe(g, c.padres[0]);
  const raiz = c.padres.length ? '' : ' (root-commit)';
  x.decir(`[${ramaActual(g) ?? 'detached HEAD'}${raiz} ${corto(c.id)}] ${asunto(c.mensaje)}`);
  if (c.autor.correo !== g.config['user.email']) x.decir(` Author: ${c.autor.nombre} <${c.autor.correo}>`);
  if (conFecha) x.decir(` Date: ${fechaGit(c.autor.fecha)}`);
  if (c.padres.length > 1) return;
  if (comparar(antes, c.arbol).length) x.decir(resumen(antes, c.arbol));
  modos(antes, c.arbol).forEach(x.decir);
}

/** Crea el commit con lo que hay en el índice. */
export function terminarCommit(x: Contexto, mensaje: string, padres: string[], autor?: Firma): Commit {
  const g = x.carpeta.git!;
  const comiteo = firmaDe(g, x.fecha);
  return guardarCommit(g, { padres, arbol: g.indice, autor: autor ?? comiteo, comiteo, mensaje });
}

export function pedirIdentidad(g: DatosGit): void {
  if (g.config['user.name'] && g.config['user.email']) return;
  fallar(
    'Author identity unknown\n\n*** Please tell me who you are.\n\nRun\n\n' +
      '  git config --global user.email "you@example.com"\n  git config --global user.name "Your Name"\n\n' +
      "to set your account's default identity.\nOmit --global to set the identity only in this repository.\n",
  );
}

export function frenarPorConflictos(g: DatosGit, verbo = 'Committing'): void {
  const rutas = Object.keys(g.conflictos);
  if (!rutas.length) return;
  fallar(
    [
      ...(verbo === 'Committing' ? rutas.map((r) => `U\t${r}`) : []),
      `error: ${verbo} is not possible because you have unmerged files.`,
      "hint: Fix them up in the work tree, and then use 'git add/rm <file>'",
      'hint: as appropriate to mark resolution and make a commit.',
      'fatal: Exiting because of an unresolved conflict.',
    ].join('\n'),
  );
}

// ---------- La mezcla ----------

/** Aplica la diferencia entre dos versiones sobre la actual. Devuelve true si no hubo conflictos. */
export function aplicar(x: Contexto, base: Arbol, suyo: Arbol, nombres: { nuestro: string; suyo: string }): boolean {
  const g = x.carpeta.git!;
  const m = mezclar(base, arbolDe(g, idActual(g)), suyo, nombres);
  cambiarA(x.carpeta, m.trabajo, 'merge');
  m.avisos.forEach(x.decir);
  for (const r of Object.keys(m.conflictos)) delete g.indice[r];
  g.conflictos = m.conflictos;
  return !Object.keys(m.conflictos).length;
}

export interface OpcionesMerge {
  noFf?: boolean;
  soloFf?: boolean;
  squash?: boolean;
  pull?: boolean;
}

export function mezclarRama(x: Contexto, otro: string, nombre: string, mensaje: string, o: OpcionesMerge): void {
  const g = x.carpeta.git!;
  const actual = idActual(g);
  const enReflog = o.pull ? 'pull' : `merge ${nombre}`;
  if (actual && esAntepasado(g, otro, actual)) return x.decir('Already up to date.');
  const antes = arbolDe(g, actual);

  if ((!actual || esAntepasado(g, actual, otro)) && !o.noFf) {
    const destino = arbolDe(g, otro);
    if (actual) x.decir(`Updating ${corto(actual)}..${corto(otro)}`);
    cambiarA(x.carpeta, destino, 'merge');
    if (actual) x.decir('Fast-forward');
    if (o.squash) {
      x.decir('Squash commit -- not updating HEAD');
      g.mensajeListo = mensajeAplastado(g, actual, otro);
    } else mover(g, otro, `${enReflog}: Fast-forward`);
    if (actual) [...estadistica(antes, destino), ...modos(antes, destino)].forEach(x.decir);
    return;
  }

  if (o.soloFf) {
    fallar(
      "hint: Diverging branches can't be fast-forwarded, you need to either:\nhint:\nhint: \tgit merge --no-ff\n" +
        'hint:\nhint: or:\nhint:\nhint: \tgit rebase\nhint:\n' +
        'hint: Disable this message with "git config advice.diverging false"\n' +
        'fatal: Not possible to fast-forward, aborting.',
    );
  }
  const base = baseComun(g, actual!, otro) ?? fallar('fatal: refusing to merge unrelated histories');
  pedirIdentidad(g);
  const ok = aplicar(x, arbolDe(g, base), arbolDe(g, otro), { nuestro: 'HEAD', suyo: nombre });
  if (o.squash) {
    g.mensajeListo = mensajeAplastado(g, actual, otro);
    x.decir('Squash commit -- not updating HEAD');
  } else if (!ok) g.enCurso = { tipo: 'merge', otro, mensaje };
  if (!ok) fallar('Automatic merge failed; fix conflicts and then commit the result.');
  if (o.squash) return x.decir('Automatic merge went well; stopped before committing as requested');
  const c = terminarCommit(x, mensaje, [actual!, otro]);
  mover(g, c.id, `${enReflog}: Merge made by the 'ort' strategy.`);
  x.decir("Merge made by the 'ort' strategy.");
  [...estadistica(antes, c.arbol), ...modos(antes, c.arbol)].forEach(x.decir);
}

function mensajeAplastado(g: DatosGit, actual: string | undefined, otro: string): string {
  const partes = commitsEntre(g, actual, otro).map((id) => {
    const { autor, mensaje } = g.objetos.get(id)!;
    return [
      `commit ${id}`,
      `Author: ${autor.nombre} <${autor.correo}>`,
      `Date:   ${fechaGit(autor.fecha)}`,
      '',
      ...sangrar(mensaje),
    ].join('\n');
  });
  return `Squashed commit of the following:\n\n${partes.join('\n\n')}`;
}

// ---------- Rebase ----------

type Rebase = Extract<EnCurso, { tipo: 'rebase' }>;

export function rebasar(x: Contexto, sobre: string, nombre: string, como: Rebase['nombre'] = 'rebase'): void {
  const g = x.carpeta.git!;
  const rama = ramaActual(g) ?? fallar('laboratorio: para hacer rebase tenés que estar en una rama.');
  const actual = idActual(g)!;
  if (hayCambios(x.carpeta)) {
    const enIndice = comparar(arbolDe(g, actual), g.indice).length > 0;
    const enCarpeta = Object.keys(g.indice).some((r) => x.carpeta.archivos[r] !== g.indice[r]);
    const detalle = enCarpeta
      ? `You have unstaged changes.${enIndice ? '\nerror: additionally, your index contains uncommitted changes.' : ''}`
      : 'Your index contains uncommitted changes.';
    fallar(`error: cannot rebase: ${detalle}\nerror: Please commit or stash them.`);
  }
  const propios = commitsEntre(g, sobre, actual);
  const comunes = propios.filter((id) => g.objetos.get(id)!.padres.length < 2);
  if (esAntepasado(g, sobre, actual) && comunes.length === propios.length) {
    return x.decir(`Current branch ${rama} is up to date.`);
  }
  cambiarA(x.carpeta, arbolDe(g, sobre), 'checkout');
  g.enCurso = {
    tipo: 'rebase',
    nombre: como,
    rama,
    original: actual,
    sobre,
    commit: sobre,
    faltan: comunes.reverse(),
    hechos: [],
  };
  g.head = { suelta: sobre };
  g.reflog.unshift({ id: sobre, mensaje: `${como} (start): checkout ${nombre}` });
  seguirRebase(x);
}

/** Vuelve a aplicar, uno por uno, los commits que faltan. */
export function seguirRebase(x: Contexto): void {
  const g = x.carpeta.git!;
  const r = g.enCurso as Rebase;
  while (r.faltan.length) {
    const id = r.faltan.shift()!;
    const c = g.objetos.get(id)!;
    r.commit = id;
    r.hechos.push(id);
    const titulo = asunto(c.mensaje);
    const nombres = { nuestro: 'HEAD', suyo: `${corto(id)} (${titulo})` };
    if (!aplicar(x, arbolDe(g, c.padres[0]), c.arbol, nombres)) {
      fallar(
        [
          `error: could not apply ${corto(id)}... ${titulo}`,
          'hint: Resolve all conflicts manually, mark them as resolved with',
          'hint: "git add/rm <conflicted_files>", then run "git rebase --continue".',
          'hint: You can instead skip this commit: run "git rebase --skip".',
          'hint: To abort and get back to the state before "git rebase", run "git rebase --abort".',
          'hint: Disable this message with "git config advice.mergeConflict false"',
          `Could not apply ${corto(id)}... ${titulo}`,
        ].join('\n'),
      );
    }
    if (!comparar(arbolDe(g, idActual(g)), g.indice).length) {
      x.decir(`dropping ${id} ${titulo} -- patch contents already upstream`);
      continue;
    }
    mover(g, terminarCommit(x, c.mensaje, [idActual(g)!], c.autor).id, `${r.nombre} (pick): ${titulo}`);
  }
  const final = idActual(g)!;
  g.ramas[r.rama] = final;
  g.head = { rama: r.rama };
  g.reflog.unshift({ id: final, mensaje: `${r.nombre} (finish): returning to refs/heads/${r.rama}` });
  g.enCurso = undefined;
  x.decir(`Successfully rebased and updated refs/heads/${r.rama}.`);
}

// ---------- cherry-pick y revert ----------

/** El mismo mecanismo, en un sentido (aplicar el cambio) o en el otro (deshacerlo). */
export function aplicarCommits(x: Contexto, tipo: 'cherry-pick' | 'revert', refs: string[], padre = 1): void {
  const g = x.carpeta.git!;
  if (!refs.length) fallar(`laboratorio: decile qué commit, por ejemplo git ${tipo} abc1234.`);
  if (g.enCurso) fallar('laboratorio: hay una operación a medias. Terminala o cancelala con --abort.');
  pedirIdentidad(g);
  for (const id of refs.map((r) => resolver(g, r) ?? fallar(`fatal: bad revision '${r}'`))) {
    const c = g.objetos.get(id)!;
    const titulo = asunto(c.mensaje);
    const esMerge = c.padres.length > 1;
    if (esMerge && refs.length && !padre) {
      fallar(`error: commit ${id} is a merge but no -m option was given.\nfatal: ${tipo} failed`);
    }
    const tocados = comparar(arbolDe(g, c.padres[0]), c.arbol).map((d) => d.ruta);
    const sucio = tocados.some((r) => r in g.indice && x.carpeta.archivos[r] !== g.indice[r]);
    if (sucio || comparar(arbolDe(g, idActual(g)), g.indice).length) {
      fallar(
        `error: your local changes would be overwritten by ${tipo}.\n` +
          `hint: commit your changes or stash them to proceed.\nfatal: ${tipo} failed`,
      );
    }
    const antes = arbolDe(g, c.padres[(padre || 1) - 1]);
    const alReves = tipo === 'revert';
    const reverso = titulo.startsWith('Revert "') ? `Reapply "${titulo.slice(8)}` : `Revert "${titulo}"`;
    const deMerge = esMerge ? `, reversing\nchanges made to ${c.padres[padre - 1]}` : '';
    const mensaje = alReves ? `${reverso}\n\nThis reverts commit ${id}${deMerge}.` : c.mensaje;
    const [base, destino] = alReves ? [c.arbol, antes] : [antes, c.arbol];
    const nombre = `${corto(id)} (${titulo})`;
    if (!aplicar(x, base, destino, { nuestro: 'HEAD', suyo: alReves ? `parent of ${nombre}` : nombre })) {
      g.enCurso = { tipo, commit: id, mensaje };
      fallar(
        [
          `error: could not ${alReves ? 'revert' : 'apply'} ${corto(id)}... ${titulo}`,
          'hint: After resolving the conflicts, mark them with',
          'hint: "git add/rm <pathspec>", then run',
          `hint: "git ${tipo} --continue".`,
          `hint: You can instead skip this commit with "git ${tipo} --skip".`,
          `hint: To abort and get back to the state before "git ${tipo}",`,
          `hint: run "git ${tipo} --abort".`,
          'hint: Disable this message with "git config advice.mergeConflict false"',
        ].join('\n'),
      );
    }
    if (!comparar(arbolDe(g, idActual(g)), g.indice).length) {
      if (alReves) fallar(`On branch ${ramaActual(g)}\nnothing to commit, working tree clean`);
      fallar('laboratorio: ese cambio ya está en la rama, no hay nada para aplicar.');
    }
    const n = terminarCommit(x, mensaje, [idActual(g)!], alReves ? undefined : c.autor);
    mover(g, n.id, `${tipo}: ${asunto(mensaje)}`);
    contarCommit(x, n, true);
  }
}

// ---------- Seguir o cancelar ----------

/** Termina lo que se había frenado por un conflicto (git commit, o --continue). */
export function continuar(x: Contexto, mensajePropio?: string): void {
  const g = x.carpeta.git!;
  const e = g.enCurso!;
  const actual = idActual(g)!;
  if (e.tipo === 'merge') {
    const c = terminarCommit(x, mensajePropio ?? e.mensaje, [actual, e.otro]);
    g.enCurso = undefined;
    mover(g, c.id, `commit (merge): ${asunto(c.mensaje)}`);
    return contarCommit(x, c);
  }
  const original = g.objetos.get(e.commit)!;
  if (e.tipo === 'rebase') {
    if (comparar(arbolDe(g, actual), g.indice).length) {
      const c = terminarCommit(x, mensajePropio ?? original.mensaje, [actual], original.autor);
      mover(g, c.id, `rebase (continue): ${asunto(c.mensaje)}`);
      contarCommit(x, c);
    }
    return seguirRebase(x);
  }
  const esPick = e.tipo === 'cherry-pick';
  const c = terminarCommit(x, mensajePropio ?? e.mensaje, [actual], esPick ? original.autor : undefined);
  g.enCurso = undefined;
  mover(g, c.id, `commit${esPick ? ' (cherry-pick)' : ''}: ${asunto(c.mensaje)}`);
  contarCommit(x, c, true);
}

export function abortar(x: Contexto, tipo: EnCurso['tipo']): void {
  const g = x.carpeta.git!;
  const e = g.enCurso;
  if (!e || e.tipo !== tipo) {
    if (tipo === 'merge') fallar('fatal: There is no merge to abort (MERGE_HEAD missing).');
    if (tipo === 'rebase') fallar('fatal: no rebase in progress');
    return fallar(`error: no cherry-pick or revert in progress\nfatal: ${tipo} failed`);
  }
  if (e.tipo === 'rebase') {
    g.head = { rama: e.rama };
    g.reflog.unshift({ id: e.original, mensaje: `rebase (abort): returning to refs/heads/${e.rama}` });
  }
  g.enCurso = undefined;
  forzarA(x.carpeta, arbolDe(g, idActual(g)));
}
