// Los comandos de Git del laboratorio. Los mensajes son los del Git real (en inglés, como en tu PC):
// "npm run comparar-git" corre cada lección en los dos y compara las salidas.
import {
  abortar,
  aplicar,
  aplicarCommits,
  Contexto,
  contarCommit,
  continuar,
  frenarPorConflictos,
  mezclarRama,
  pedirIdentidad,
  rebasar,
  seguirRebase,
  terminarCommit,
} from './mezclas';
import { adornos, coincide, conDibujo, diffDe, estadistica, fechaGit, plural, textoCommit } from './mostrar';
import { Arbol, crearCommit, idTag } from './objetos';
import { leer } from './opciones';
import {
  antepasados,
  arbolDe,
  asunto,
  baseComun,
  cambiarA,
  Carpeta,
  commitsEntre,
  comparar,
  corto,
  DatosGit,
  esAntepasado,
  Estado,
  fallar,
  firmaDe,
  forzarA,
  gitNuevo,
  hayCambios,
  idActual,
  ignorado,
  mover,
  necesitaGit,
  ordenar,
  ramaActual,
  resolver,
  resolverOFallar,
  sinSeguimiento,
} from './repositorio';
import { COMANDOS_REMOTOS } from './sincronizar';

type Comando = (x: Contexto, args: string[]) => void;

// ---------- Crear y configurar ----------

const init: Comando = (x, args) => {
  const o = leer('init', args, '-q', '-b --initial-branch');
  const ya = !!x.carpeta.git;
  if (!ya) {
    x.carpeta.git = gitNuevo(x.config);
    x.carpeta.git.head = { rama: o.valor('-b', '--initial-branch') ?? 'main' };
  }
  const ruta = `/home/ana/${x.donde ? x.donde + '/' : ''}.git/`;
  if (!o.tiene('-q')) x.decir(`${ya ? 'Reinitialized existing' : 'Initialized empty'} Git repository in ${ruta}`);
};

const config: Comando = (x, args) => {
  const o = leer('config', args, '--global --local --list -l --get');
  const propia = x.carpeta.git?.config;
  if (o.tiene('--list', '-l')) {
    return Object.entries({ ...x.config, ...propia }).forEach(([k, v]) => x.decir(`${k}=${v}`));
  }
  const [clave, valor] = o.sueltos;
  if (!clave) fallar('laboratorio: probá con git config user.name "Tu nombre" o git config --list.');
  if (valor === undefined) return x.decir(propia?.[clave] ?? x.config[clave] ?? fallar(''));
  if (propia) propia[clave] = valor;
  if (!propia || o.tiene('--global')) x.config[clave] = valor;
};

// ---------- Estado ----------

/** Lo que hay en la carpeta de los archivos que Git ya sigue. */
const seguidosEnCarpeta = (c: Carpeta): Arbol =>
  Object.fromEntries(
    Object.keys(c.git!.indice)
      .filter((r) => r in c.archivos)
      .map((r) => [r, c.archivos[r]]),
  );

/** git status muestra "carpeta/" cuando nada de esa carpeta está en seguimiento. */
function agruparCarpetas(rutas: string[], g: DatosGit): string[] {
  const seguidas = [...Object.keys(g.indice), ...Object.keys(g.conflictos)];
  const grupo = (r: string) => {
    const partes = r.split('/');
    for (let i = 1; i < partes.length; i++) {
      const carpeta = partes.slice(0, i).join('/') + '/';
      if (!seguidas.some((s) => s.startsWith(carpeta))) return carpeta;
    }
    return r;
  };
  return [...new Set(rutas.map(grupo))];
}

function distancia(g: DatosGit, rama: string): { mas: number; menos: number; con: string } | undefined {
  const con = g.sigue[rama];
  if (!con || !g.remotas[con] || !g.ramas[rama]) return undefined;
  return {
    con,
    mas: commitsEntre(g, g.remotas[con], g.ramas[rama]).length,
    menos: commitsEntre(g, g.ramas[rama], g.remotas[con]).length,
  };
}

function contarDistancia(g: DatosGit): string[] {
  const rama = ramaActual(g);
  const d = rama ? distancia(g, rama) : undefined;
  if (!d) return [];
  if (!d.mas && !d.menos) return [`Your branch is up to date with '${d.con}'.`];
  if (!d.menos) {
    return [
      `Your branch is ahead of '${d.con}' by ${plural(d.mas, 'commit')}.`,
      '  (use "git push" to publish your local commits)',
    ];
  }
  if (!d.mas) {
    return [
      `Your branch is behind '${d.con}' by ${plural(d.menos, 'commit')}, and can be fast-forwarded.`,
      '  (use "git pull" to update your local branch)',
    ];
  }
  return [
    `Your branch and '${d.con}' have diverged,`,
    `and have ${d.mas} and ${d.menos} different commits each, respectively.`,
    '  (use "git pull" if you want to integrate the remote branch with yours)',
  ];
}

/** "HEAD detached at v1.0", o "from" si después se movió. */
function nombreSuelto(g: DatosGit, id: string): string {
  const salto = g.reflog.find((r) => r.mensaje.startsWith('checkout: moving from '));
  if (!salto) return `HEAD detached at ${corto(id)}`;
  const nombre = salto.mensaje.split(' to ').at(-1)!;
  const conocido = Object.hasOwn(g.tags, nombre) || Object.hasOwn(g.remotas, nombre);
  return `HEAD detached ${salto.id === id ? 'at' : 'from'} ${conocido ? nombre : corto(salto.id)}`;
}

const PALABRA: Record<Estado, string> = { A: 'new file:   ', M: 'modified:   ', D: 'deleted:    ' };

/** Qué pasó con un archivo en conflicto: las letras de status -s y el texto de status. */
function choque({ base, nuestro, suyo }: DatosGit['conflictos'][string]): [string, string] {
  if (nuestro === undefined) return ['DU', 'deleted by us:   '];
  if (suyo === undefined) return ['UD', 'deleted by them: '];
  if (base === undefined) return ['AA', 'both added:      '];
  return ['UU', 'both modified:   '];
}

function contarEnCurso(x: Contexto, g: DatosGit): void {
  const e = g.enCurso;
  const chocan = Object.keys(g.conflictos).length > 0;
  if (e?.tipo === 'merge') {
    if (chocan) {
      x.decir('You have unmerged paths.\n  (fix conflicts and run "git commit")');
      x.decir('  (use "git merge --abort" to abort the merge)\n');
    } else x.decir('All conflicts fixed but you are still merging.\n  (use "git commit" to conclude merge)\n');
  } else if (e?.tipo === 'rebase') {
    const fila = (id: string) => `   pick ${corto(id)} # ${asunto(g.objetos.get(id)!.mensaje)}`.replace(' # ', ' ');
    x.decir(`interactive rebase in progress; onto ${corto(e.sobre)}`);
    const n = e.hechos.length;
    x.decir(`Last command${n === 1 ? '' : 's'} done (${plural(n, 'command')} done):`);
    e.hechos.slice(-2).forEach((id) => x.decir(fila(id)));
    if (n > 2) x.decir('  (see more in file .git/rebase-merge/done)');
    const m = e.faltan.length;
    if (m) {
      x.decir(`Next command${m === 1 ? '' : 's'} to do (${plural(m, 'remaining command')}):`);
      e.faltan.slice(0, 2).forEach((id) => x.decir(fila(id)));
      x.decir('  (use "git rebase --edit-todo" to view and edit)');
    } else x.decir('No commands remaining.');
    x.decir(`You are currently rebasing branch '${e.rama}' on '${corto(e.sobre)}'.`);
    if (chocan) {
      x.decir('  (fix conflicts and then run "git rebase --continue")\n  (use "git rebase --skip" to skip this patch)');
      x.decir('  (use "git rebase --abort" to check out the original branch)\n');
    } else x.decir('  (all conflicts fixed: run "git rebase --continue")\n');
  } else if (e) {
    x.decir(`You are currently ${e.tipo === 'revert' ? 'reverting' : 'cherry-picking'} commit ${corto(e.commit)}.`);
    x.decir(`  (${chocan ? 'fix conflicts and' : 'all conflicts fixed:'} run "git ${e.tipo} --continue")`);
    x.decir(`  (use "git ${e.tipo} --skip" to skip this patch)`);
    x.decir(`  (use "git ${e.tipo} --abort" to cancel the ${e.tipo} operation)\n`);
  }
}

const status: Comando = (x, args) => {
  const o = leer('status', args, '-s --short');
  const g = necesitaGit(x.carpeta);
  const actual = idActual(g);
  const listos = comparar(arbolDe(g, actual), g.indice).filter((d) => !(d.ruta in g.conflictos));
  const sinListar = comparar(g.indice, seguidosEnCarpeta(x.carpeta));
  const nuevos = agruparCarpetas(sinSeguimiento(x.carpeta), g);
  const chocan = Object.keys(g.conflictos).sort();
  // A mitad de un merge o un cherry-pick, Git no sugiere cómo sacar cosas del índice.
  const pendiente = g.enCurso?.tipo === 'merge' || g.enCurso?.tipo === 'cherry-pick';

  if (o.tiene('-s', '--short')) {
    const letras = new Map<string, string>();
    listos.forEach((d) => letras.set(d.ruta, d.estado + ' '));
    sinListar.forEach((d) => letras.set(d.ruta, (letras.get(d.ruta)?.[0] ?? ' ') + d.estado));
    chocan.forEach((r) => letras.set(r, choque(g.conflictos[r])[0]));
    [...letras].sort(([a], [b]) => (a < b ? -1 : 1)).forEach(([r, l]) => x.decir(`${l} ${r}`));
    return nuevos.forEach((r) => x.decir(`?? ${r}`));
  }

  if (g.enCurso?.tipo !== 'rebase') {
    x.decir('suelta' in g.head ? nombreSuelto(g, g.head.suelta) : `On branch ${g.head.rama}`);
    const d = contarDistancia(g);
    d.forEach(x.decir);
    if (d.length) x.decir('');
  }
  contarEnCurso(x, g);
  if (!actual) x.decir('\nNo commits yet\n');

  if (listos.length) {
    x.decir('Changes to be committed:');
    if (!actual) x.decir('  (use "git rm --cached <file>..." to unstage)');
    else if (!pendiente) x.decir('  (use "git restore --staged <file>..." to unstage)');
    listos.forEach((d) => x.decir(`\t${PALABRA[d.estado]}${d.ruta}`));
    x.decir('');
  }
  if (chocan.length) {
    x.decir('Unmerged paths:');
    if (!pendiente) x.decir('  (use "git restore --staged <file>..." to unstage)');
    const borrado = chocan.some((r) => /D/.test(choque(g.conflictos[r])[0]));
    x.decir(`  (use "git add${borrado ? '/rm <file>..." as appropriate' : ' <file>..."'} to mark resolution)`);
    chocan.forEach((r) => x.decir(`\t${choque(g.conflictos[r])[1]}${r}`));
    x.decir('');
  }
  if (sinListar.length) {
    x.decir('Changes not staged for commit:');
    const borrado = sinListar.some((d) => d.estado === 'D');
    x.decir(`  (use "git add${borrado ? '/rm' : ''} <file>..." to update what will be committed)`);
    x.decir('  (use "git restore <file>..." to discard changes in working directory)');
    sinListar.forEach((d) => x.decir(`\t${PALABRA[d.estado]}${d.ruta}`));
    x.decir('');
  }
  if (nuevos.length) {
    x.decir('Untracked files:\n  (use "git add <file>..." to include in what will be committed)');
    nuevos.forEach((r) => x.decir(`\t${r}`));
    x.decir('');
  }
  if (listos.length || (g.enCurso?.tipo === 'merge' && !chocan.length)) return;
  if (sinListar.length || chocan.length) x.decir('no changes added to commit (use "git add" and/or "git commit -a")');
  else if (nuevos.length) x.decir('nothing added to commit but untracked files present (use "git add" to track)');
  else if (actual) x.decir('nothing to commit, working tree clean');
  else x.decir('nothing to commit (create/copy files and use "git add" to track)');
};

// ---------- Preparar y confirmar ----------

const add: Comando = (x, args) => {
  const o = leer('add', args, '-A --all -u');
  const g = necesitaGit(x.carpeta);
  const { archivos } = x.carpeta;
  const patrones = [...o.sueltos, ...(o.rutas ?? [])];
  if (!patrones.length && !o.tiene('-A', '--all', '-u')) {
    fallar(
      "Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?\n" +
        'hint: Disable this message with "git config advice.addEmptyPathspec false"',
    );
  }
  if (!patrones.length) patrones.push('.');
  const seguidos = new Set([...Object.keys(g.indice), ...Object.keys(g.conflictos)]);
  const todas = [...new Set([...Object.keys(archivos), ...seguidos])];
  const elegidas = patrones.map((p) => {
    const rutas = todas.filter((r) => coincide(p, r));
    if (!rutas.length && p !== '.') fallar(`fatal: pathspec '${p}' did not match any files`);
    if (rutas[0] === p && !seguidos.has(p) && ignorado(archivos, p)) {
      fallar(
        `The following paths are ignored by one of your .gitignore files:\n${p}\n` +
          'hint: Use -f if you really want to add them.\n' +
          'hint: Disable this message with "git config advice.addIgnoredFile false"',
      );
    }
    return rutas;
  });
  for (const r of elegidas.flat()) {
    if (!seguidos.has(r) && (o.tiene('-u') || ignorado(archivos, r))) continue;
    if (r in archivos) g.indice[r] = archivos[r];
    else delete g.indice[r];
    delete g.conflictos[r];
  }
};

const commit: Comando = (x, args) => {
  const o = leer('commit', args, '-a --all --amend --no-edit --allow-empty', '-m --message');
  const g = necesitaGit(x.carpeta);
  if (o.tiene('-a', '--all')) add(x, ['-u']);
  frenarPorConflictos(g);
  pedirIdentidad(g);
  const mensaje = o.valor('-m', '--message')?.trim();
  const actual = idActual(g);
  if (o.tiene('--amend')) {
    const viejo = actual ? g.objetos.get(actual)! : fallar('fatal: You have nothing to amend.');
    if (mensaje === undefined && !o.tiene('--no-edit')) {
      fallar('laboratorio: acá no se abre un editor. Agregá -m "mensaje nuevo", o --no-edit para dejar el mismo.');
    }
    const n = terminarCommit(x, mensaje ?? viejo.mensaje, viejo.padres, viejo.autor);
    mover(g, n.id, `commit (amend): ${asunto(n.mensaje)}`);
    return contarCommit(x, n, true);
  }
  if (g.enCurso?.tipo === 'rebase') fallar('laboratorio: estás en medio de un rebase. Seguí con git rebase --continue.');
  if (g.enCurso) return continuar(x, mensaje);
  if (!comparar(arbolDe(g, actual), g.indice).length && !o.tiene('--allow-empty')) {
    status(x, []);
    fallar('');
  }
  if (mensaje === '') fallar('Aborting commit due to empty commit message.');
  const texto =
    mensaje ??
    g.mensajeListo ??
    fallar('laboratorio: acá no se abre un editor. Escribí el mensaje con -m "tu mensaje".');
  const n = terminarCommit(x, texto, actual ? [actual] : []);
  g.mensajeListo = undefined;
  mover(g, n.id, `commit${actual ? '' : ' (initial)'}: ${asunto(texto)}`);
  contarCommit(x, n);
};

const rm: Comando = (x, args) => {
  const o = leer('rm', args, '--cached -r -f');
  const g = necesitaGit(x.carpeta);
  const { archivos } = x.carpeta;
  for (const p of [...o.sueltos, ...(o.rutas ?? [])]) {
    const lista = [...Object.keys(g.indice), ...Object.keys(g.conflictos)].filter((r) => coincide(p, r));
    if (!lista.length) fallar(`fatal: pathspec '${p}' did not match any files`);
    if (!lista.includes(p) && !o.tiene('-r') && !p.includes('*')) fallar(`fatal: not removing '${p}' recursively without -r`);
    for (const r of lista) {
      const distinto = r in g.indice && r in archivos && archivos[r] !== g.indice[r];
      if (distinto && !o.tiene('--cached', '-f')) {
        fallar(
          `error: the following file has local modifications:\n    ${r}\n` +
            '(use --cached to keep the file, or -f to force removal)',
        );
      }
      delete g.indice[r];
      delete g.conflictos[r];
      if (!o.tiene('--cached')) delete archivos[r];
      x.decir(`rm '${r}'`);
    }
  }
};

// ---------- Mirar ----------

const log: Comando = (x, args) => {
  const banderas = '--oneline --graph --all --decorate --stat -p --patch --merges --no-merges --reverse';
  const o = leer('log', args, banderas, '-n --max-count --author --grep');
  const g = necesitaGit(x.carpeta);
  const actual = idActual(g);
  const de = (id: string) => g.objetos.get(id)!;
  let puntas: string[] = [];
  const fuera = new Set<string>();
  for (const s of o.sueltos) {
    const [desde, hasta] = s.includes('..') ? s.split('..') : [undefined, s];
    if (desde !== undefined) antepasados(g.objetos, resolverOFallar(g, desde || 'HEAD')).forEach((y) => fuera.add(y));
    puntas.push(resolverOFallar(g, hasta || 'HEAD'));
  }
  if (o.tiene('--all')) {
    const tags = Object.values(g.tags).map((t) => t.commit);
    puntas = [...Object.values(g.ramas), ...Object.values(g.remotas), ...tags, ...(actual ? [actual] : [])];
  } else if (!puntas.length) {
    puntas = [actual ?? fallar(`fatal: your current branch '${ramaActual(g)}' does not have any commits yet`)];
  }
  const cambiosDe = (id: string) => comparar(arbolDe(g, de(id).padres[0]), de(id).arbol);
  const autor = o.valor('--author');
  const texto = o.valor('--grep');
  let lista = ordenar(g.objetos, [...new Set(puntas)], o.tiene('--graph')).filter(
    (id) =>
      !fuera.has(id) &&
      (!o.rutas?.length || cambiosDe(id).some((d) => o.rutas!.some((r) => coincide(r, d.ruta)))) &&
      (!autor || `${de(id).autor.nombre} <${de(id).autor.correo}>`.includes(autor)) &&
      (!texto || de(id).mensaje.includes(texto)) &&
      (!o.tiene('--merges') || de(id).padres.length > 1) &&
      (!o.tiene('--no-merges') || de(id).padres.length < 2),
  );
  const tope = o.valor('-n', '--max-count');
  if (tope !== undefined) lista = lista.slice(0, Number(tope));
  if (o.tiene('--reverse')) lista.reverse();

  const ads = adornos(g);
  const unaLinea = o.tiene('--oneline');
  const escribir = (id: string) => {
    const t = textoCommit(g, id, unaLinea, ads);
    if (de(id).padres.length > 1) return t;
    const antes = arbolDe(g, de(id).padres[0]);
    const espacio = unaLinea ? [] : [''];
    if (o.tiene('--stat')) t.push(...espacio, ...estadistica(antes, de(id).arbol));
    if (o.tiene('-p', '--patch')) t.push(...espacio, ...diffDe(antes, de(id).arbol, o.rutas));
    return t;
  };
  if (o.tiene('--graph')) return conDibujo(g, lista, escribir).forEach(x.decir);
  lista.forEach((id, i) => {
    if (i && !unaLinea) x.decir('');
    escribir(id).forEach(x.decir);
  });
};

const show: Comando = (x, args) => {
  const o = leer('show', args, '--stat --oneline');
  const g = necesitaGit(x.carpeta);
  const ref = o.sueltos[0] ?? 'HEAD';
  if (ref.includes(':')) {
    const [r, ruta] = ref.split(':');
    const contenido = arbolDe(g, resolverOFallar(g, r || 'HEAD'))[ruta];
    if (contenido === undefined) fallar(`fatal: path '${ruta}' does not exist in '${r}'`);
    return x.decir(contenido.replace(/\n$/, ''));
  }
  const id = resolverOFallar(g, ref);
  const c = g.objetos.get(id)!;
  const tag = Object.hasOwn(g.tags, ref) ? g.tags[ref] : undefined;
  if (tag?.anotado) {
    const { quien, mensaje } = tag.anotado;
    x.decir(`tag ${ref}\nTagger: ${quien.nombre} <${quien.correo}>\nDate:   ${fechaGit(quien.fecha)}\n\n${mensaje}\n`);
  }
  textoCommit(g, id, o.tiene('--oneline'), adornos(g)).forEach(x.decir);
  if (c.padres.length > 1) return;
  if (!o.tiene('--oneline')) x.decir('');
  const antes = arbolDe(g, c.padres[0]);
  (o.tiene('--stat') ? estadistica(antes, c.arbol) : diffDe(antes, c.arbol)).forEach(x.decir);
};

const diff: Comando = (x, args) => {
  const o = leer('diff', args, '--staged --cached --stat --name-only');
  const g = necesitaGit(x.carpeta);
  const refs: string[] = [];
  const rutas = [...(o.rutas ?? [])];
  for (const s of o.sueltos) {
    if (/\w?\.{2,3}\w/.test(s) && !(s in x.carpeta.archivos)) refs.push(...s.split(/\.{2,3}/).map((p) => p || 'HEAD'));
    else if (rutas.length === (o.rutas?.length ?? 0) && resolver(g, s)) refs.push(s);
    else if ([...Object.keys(g.indice), ...Object.keys(x.carpeta.archivos)].some((r) => coincide(s, r))) rutas.push(s);
    else resolverOFallar(g, s);
  }
  let antes = g.indice;
  let despues = seguidosEnCarpeta(x.carpeta);
  if (o.tiene('--staged', '--cached')) [antes, despues] = [arbolDe(g, idActual(g)), g.indice];
  else if (refs.length) {
    let primero = resolverOFallar(g, refs[0]);
    if (refs[1]) {
      const segundo = resolverOFallar(g, refs[1]);
      if (o.sueltos.some((s) => s.includes('...'))) primero = baseComun(g, primero, segundo) ?? primero;
      despues = arbolDe(g, segundo);
    }
    antes = arbolDe(g, primero);
  }
  Object.keys(g.conflictos).forEach((r) => x.decir(`* Unmerged path ${r}`));
  if (rutas.length) {
    const elegidas = (a: Arbol): Arbol => Object.fromEntries(Object.entries(a).filter(([r]) => rutas.some((p) => coincide(p, r))));
    [antes, despues] = [elegidas(antes), elegidas(despues)];
  }
  if (o.tiene('--name-only')) return comparar(antes, despues).forEach((d) => x.decir(d.ruta));
  (o.tiene('--stat') ? estadistica(antes, despues) : diffDe(antes, despues)).forEach(x.decir);
};

const reflog: Comando = (x, args) => {
  leer('reflog', args, '');
  const g = necesitaGit(x.carpeta);
  const ads = adornos(g);
  g.reflog.forEach((r, i) => {
    const ad = ads.has(r.id) ? ` (${ads.get(r.id)!.join(', ')})` : '';
    x.decir(`${corto(r.id)}${ad} HEAD@{${i}}: ${r.mensaje}`);
  });
};

// ---------- Ramas ----------

function crearRama(x: Contexto, nombre: string, desde = 'HEAD'): void {
  const g = x.carpeta.git!;
  if (!/^[\p{L}\d_][\p{L}\d_./-]*$/u.test(nombre)) fallar(`fatal: '${nombre}' is not a valid branch name`);
  g.ramas[nombre] = resolver(g, desde) ?? fallar(`fatal: not a valid object name: '${desde}'`);
  if (!g.remotas[desde]) return;
  g.sigue[nombre] = desde;
  x.decir(`branch '${nombre}' set up to track '${desde}'.`);
}

const anterior = (g: DatosGit) =>
  g.reflog.map((r) => r.mensaje.match(/^checkout: moving from (\S+) to /)?.[1]).find(Boolean);

/** Al irse de un HEAD suelto, avisa si quedan commits sin ninguna rama. */
function avisarSueltos(x: Contexto, g: DatosGit, suelta: string): void {
  const tags = Object.values(g.tags).map((t) => t.commit);
  const puntas = [...Object.values(g.ramas), ...Object.values(g.remotas), ...tags];
  const quedan = commitsEntre(g, undefined, suelta).filter((c) => !puntas.some((p) => esAntepasado(g, c, p)));
  if (!quedan.length) return x.decir(`Previous HEAD position was ${corto(suelta)} ${asunto(g.objetos.get(suelta)!.mensaje)}`);
  x.decir(`Warning: you are leaving ${plural(quedan.length, 'commit')} behind, not connected to\nany of your branches:\n`);
  quedan.slice(0, 4).forEach((c) => x.decir(`  ${corto(c)} ${asunto(g.objetos.get(c)!.mensaje)}`));
  x.decir(
    `\nIf you want to keep ${quedan.length === 1 ? 'it' : 'them'} by creating a new branch, this may be a good time\n` +
      `to do so with:\n\n git branch <new-branch-name> ${corto(quedan[0])}\n`,
  );
}

/** Cambia de rama. Con "desde" la crea antes ("" es desde donde estás). */
function irARama(x: Contexto, nombre: string, desde?: string): void {
  const g = x.carpeta.git!;
  if (g.enCurso) {
    const que = { merge: 'merging', rebase: 'rebasing', 'cherry-pick': 'cherry-picking', revert: 'reverting' }[g.enCurso.tipo];
    fallar(`fatal: cannot switch branch while ${que}\nConsider "git ${g.enCurso.tipo} --quit" or "git worktree add".`);
  }
  if (nombre === ramaActual(g) && desde === undefined) {
    comparar(arbolDe(g, idActual(g)), seguidosEnCarpeta(x.carpeta)).forEach((d) => x.decir(`${d.estado}\t${d.ruta}`));
    x.decir(`Already on '${nombre}'`);
    return contarDistancia(g).forEach(x.decir);
  }
  const actual = idActual(g);
  if (!actual && !desde) {
    g.head = { rama: nombre };
    return x.decir(`Switched to a new branch '${nombre}'`);
  }
  const nueva = desde !== undefined || !g.ramas[nombre];
  const origen = desde === undefined ? `origin/${nombre}` : desde || 'HEAD';
  const id = nueva ? (resolver(g, origen) ?? fallar(`fatal: invalid reference: ${origen}`)) : g.ramas[nombre];
  const llevados = comparar(arbolDe(g, actual), seguidosEnCarpeta(x.carpeta));
  cambiarA(x.carpeta, arbolDe(g, id), 'checkout');
  if (desde !== '') llevados.forEach((d) => x.decir(`${d.estado}\t${d.ruta}`));
  if (nueva) crearRama(x, nombre, origen);
  if ('suelta' in g.head && g.head.suelta !== id) avisarSueltos(x, g, g.head.suelta);
  g.reflog.unshift({ id, mensaje: `checkout: moving from ${ramaActual(g) ?? actual} to ${nombre}` });
  g.head = { rama: nombre };
  x.decir(`Switched to ${nueva ? 'a new ' : ''}branch '${nombre}'`);
  if (!nueva) contarDistancia(g).forEach(x.decir);
}

const AVISO_SUELTO = `You are in 'detached HEAD' state. You can look around, make experimental
changes and commit them, and you can discard any commits you make in this
state without impacting any branches by switching back to a branch.

If you want to create a new branch to retain commits you create, you may
do so (now or later) by using -c with the switch command. Example:

  git switch -c <new-branch-name>

Or undo this operation with:

  git switch -

Turn off this advice by setting config variable advice.detachedHead to false
`;

/** Va a un commit sin rama (HEAD suelto). */
function soltar(x: Contexto, ref: string, conAviso = false): void {
  const g = x.carpeta.git!;
  const id = resolverOFallar(g, ref);
  const venia = ramaActual(g) ?? idActual(g);
  cambiarA(x.carpeta, arbolDe(g, id), 'checkout');
  if ('suelta' in g.head) {
    if (g.head.suelta !== id) avisarSueltos(x, g, g.head.suelta);
  } else if (conAviso) x.decir(`Note: switching to '${ref}'.\n\n${AVISO_SUELTO}`);
  g.head = { suelta: id };
  g.reflog.unshift({ id, mensaje: `checkout: moving from ${venia} to ${ref}` });
  x.decir(`HEAD is now at ${corto(id)} ${asunto(g.objetos.get(id)!.mensaje)}`);
}

const branch: Comando = (x, args) => {
  const o = leer(
    'branch',
    args,
    '-a --all -r --list -v -vv -d -D --delete -m -M --show-current --merged --no-merged',
    '-u --set-upstream-to',
  );
  const g = necesitaGit(x.carpeta);
  const rama = ramaActual(g);
  if (o.tiene('--show-current')) return rama ? x.decir(rama) : undefined;
  const seguir = o.valor('-u', '--set-upstream-to');
  if (seguir) {
    const cual = o.sueltos[0] ?? rama!;
    g.sigue[cual] = seguir;
    return x.decir(`branch '${cual}' set up to track '${seguir}'.`);
  }

  if (o.tiene('-d', '-D', '--delete')) {
    for (const r of o.sueltos) {
      if (!g.ramas[r]) fallar(`error: branch '${r}' not found`);
      if (r === rama) {
        fallar(`error: cannot delete branch '${r}' used by worktree at '/home/ana${x.donde ? '/' + x.donde : ''}'`);
      }
      const contra = g.remotas[g.sigue[r]] ?? idActual(g)!;
      if (!o.tiene('-D') && !esAntepasado(g, g.ramas[r], contra)) {
        fallar(
          `error: the branch '${r}' is not fully merged\nhint: If you are sure you want to delete it, run 'git branch -D ${r}'\n` +
            'hint: Disable this message with "git config advice.forceDeleteBranch false"',
        );
      }
      x.decir(`Deleted branch ${r} (was ${corto(g.ramas[r])}).`);
      delete g.ramas[r];
      delete g.sigue[r];
    }
    return;
  }

  if (o.tiene('-m', '-M')) {
    const [vieja, otra] = o.sueltos.length > 1 ? o.sueltos : [rama!, o.sueltos[0]];
    if (g.ramas[otra] && !o.tiene('-M')) fallar(`fatal: a branch named '${otra}' already exists`);
    if (vieja === otra) return;
    for (const mapa of [g.ramas, g.sigue]) {
      if (!mapa[vieja]) continue;
      mapa[otra] = mapa[vieja];
      delete mapa[vieja];
    }
    if (vieja === rama) g.head = { rama: otra };
    return;
  }

  const filtra = o.tiene('--merged', '--no-merged');
  if (o.sueltos.length && !filtra) {
    const [nombre, desde] = o.sueltos;
    if (g.ramas[nombre]) fallar(`fatal: a branch named '${nombre}' already exists`);
    if (!desde && !idActual(g)) fallar(`fatal: not a valid object name: '${rama}'`);
    return crearRama(x, nombre, desde);
  }

  const contra = filtra ? resolverOFallar(g, o.sueltos[0] ?? 'HEAD') : undefined;
  const nombres = Object.keys(g.ramas)
    .sort()
    .filter((r) => !contra || esAntepasado(g, g.ramas[r], contra) === o.tiene('--merged'));
  const filas: { marca: string; nombre: string; id?: string }[] = [];
  if ('suelta' in g.head && !o.tiene('-r')) {
    filas.push({ marca: '* ', nombre: `(${nombreSuelto(g, g.head.suelta)})`, id: g.head.suelta });
  }
  if (!o.tiene('-r')) nombres.forEach((r) => filas.push({ marca: r === rama ? '* ' : '  ', nombre: r, id: g.ramas[r] }));
  if (o.tiene('-a', '--all', '-r')) {
    const prefijo = o.tiene('-r') ? '' : 'remotes/';
    if (g.principalRemota) filas.push({ marca: '  ', nombre: `${prefijo}origin/HEAD -> ${g.principalRemota}` });
    Object.keys(g.remotas)
      .sort()
      .forEach((r) => filas.push({ marca: '  ', nombre: prefijo + r, id: g.remotas[r] }));
  }
  if (!o.tiene('-v', '-vv')) return filas.forEach((f) => x.decir(f.marca + f.nombre));
  const ancho = Math.max(...filas.map((f) => f.nombre.split(' -> ')[0].length));
  for (const f of filas) {
    if (!f.id) {
      x.decir(f.marca + f.nombre);
      continue;
    }
    const d = distancia(g, f.nombre);
    const cuanto = d ? [d.mas && `ahead ${d.mas}`, d.menos && `behind ${d.menos}`].filter(Boolean).join(', ') : '';
    const partes = [d && o.tiene('-vv') ? d.con : '', cuanto].filter(Boolean).join(': ');
    x.decir(`${f.marca}${f.nombre.padEnd(ancho)} ${corto(f.id)} ${partes ? `[${partes}] ` : ''}${asunto(g.objetos.get(f.id)!.mensaje)}`);
  }
};

const cambiarRama: Comando = (x, args) => {
  const o = leer('switch', args, '--detach -d', '-c --create');
  const g = necesitaGit(x.carpeta);
  const nueva = o.valor('-c', '--create');
  if (nueva !== undefined) {
    if (g.ramas[nueva]) fallar(`fatal: a branch named '${nueva}' already exists`);
    return irARama(x, nueva, o.sueltos[0] ?? '');
  }
  let destino = o.sueltos[0] ?? fallar('fatal: missing branch or commit argument');
  if (destino === '-') destino = anterior(g) ?? fallar('fatal: invalid reference: @{-1}');
  if (o.tiene('--detach', '-d')) return soltar(x, destino);
  if (g.ramas[destino] || g.remotas[`origin/${destino}`]) return irARama(x, destino);
  if (!resolver(g, destino)) fallar(`fatal: invalid reference: ${destino}`);
  const que = g.tags[destino] ? 'tag' : g.remotas[destino] ? 'remote branch' : 'commit';
  fallar(
    `fatal: a branch is expected, got ${que} '${destino}'\n` +
      'hint: If you want to detach HEAD at the commit, try again with the --detach option.',
  );
};

const checkout: Comando = (x, args) => {
  const o = leer('checkout', args, '', '-b');
  const g = necesitaGit(x.carpeta);
  const nueva = o.valor('-b');
  if (nueva !== undefined) {
    if (g.ramas[nueva]) fallar(`fatal: a branch named '${nueva}' already exists`);
    return irARama(x, nueva, o.sueltos[0] ?? '');
  }
  if (o.rutas) {
    const desde = o.sueltos[0] ? ['--staged', '--worktree', `--source=${o.sueltos[0]}`] : [];
    return restore(x, [...desde, ...o.rutas]);
  }
  let destino = o.sueltos[0] ?? fallar('laboratorio: decile a qué rama ir, por ejemplo git checkout main.');
  if (destino === '-') destino = anterior(g) ?? '-';
  if (g.ramas[destino] || g.remotas[`origin/${destino}`]) return irARama(x, destino);
  if (resolver(g, destino)) return soltar(x, destino, true);
  const tocados = Object.keys(g.indice).filter((r) => coincide(destino, r));
  if (!tocados.length) fallar(`error: pathspec '${destino}' did not match any file(s) known to git`);
  const n = tocados.filter((r) => x.carpeta.archivos[r] !== g.indice[r]).length;
  restore(x, [destino]);
  x.decir(`Updated ${plural(n, 'path')} from the index`);
};

// ---------- Deshacer ----------

const restore: Comando = (x, args) => {
  const o = leer('restore', args, '--staged -S --worktree -W --ours --theirs', '--source -s');
  const g = necesitaGit(x.carpeta);
  const { archivos } = x.carpeta;
  const rutas = [...o.sueltos, ...(o.rutas ?? [])];
  if (!rutas.length) fallar('fatal: you must specify path(s) to restore');
  const enIndice = o.tiene('--staged', '-S');
  const enCarpeta = !enIndice || o.tiene('--worktree', '-W');
  const ref = o.valor('--source', '-s') ?? (enIndice ? 'HEAD' : undefined);
  const origen = ref ? arbolDe(g, resolverOFallar(g, ref)) : g.indice;
  for (const p of rutas) {
    const conocidas = new Set([...Object.keys(origen), ...Object.keys(g.indice), ...Object.keys(g.conflictos)]);
    const lista = [...conocidas].filter((r) => coincide(p, r));
    if (!lista.length) fallar(`error: pathspec '${p}' did not match any file(s) known to git`);
    for (const r of lista) {
      const lados = g.conflictos[r];
      if (lados && !enIndice) {
        if (!o.tiene('--ours', '--theirs')) fallar(`error: path '${r}' is unmerged`);
        archivos[r] = (o.tiene('--ours') ? lados.nuestro : lados.suyo) ?? '';
        continue;
      }
      if (enIndice) {
        delete g.conflictos[r];
        if (r in origen) g.indice[r] = origen[r];
        else delete g.indice[r];
      }
      if (!enCarpeta) continue;
      if (r in origen) archivos[r] = origen[r];
      else delete archivos[r];
    }
  }
};

function decirSinListar(x: Contexto): void {
  const { indice } = x.carpeta.git!;
  const cambios = comparar(indice, seguidosEnCarpeta(x.carpeta));
  if (!cambios.length) return;
  x.decir('Unstaged changes after reset:');
  cambios.forEach((d) => x.decir(`${d.estado}\t${d.ruta}`));
}

const reset: Comando = (x, args) => {
  const o = leer('reset', args, '--soft --mixed --hard');
  const g = necesitaGit(x.carpeta);
  const ref = o.sueltos[0] ?? 'HEAD';
  const rutas = o.rutas ?? (resolver(g, ref) ? [] : o.sueltos.filter((s) => Object.keys(g.indice).some((r) => coincide(s, r))));
  if (rutas.length) {
    restore(x, ['--staged', ...rutas]);
    return decirSinListar(x);
  }
  const id = resolverOFallar(g, ref);
  if (o.tiene('--hard')) forzarA(x.carpeta, arbolDe(g, id));
  else if (!o.tiene('--soft')) {
    g.indice = { ...arbolDe(g, id) };
    g.conflictos = {};
  }
  if (!o.tiene('--soft') && g.enCurso?.tipo !== 'rebase') g.enCurso = undefined;
  mover(g, id, `reset: moving to ${ref}`);
  if (o.tiene('--hard')) x.decir(`HEAD is now at ${corto(id)} ${asunto(g.objetos.get(id)!.mensaje)}`);
  else if (!o.tiene('--soft')) decirSinListar(x);
};

/** cherry-pick y revert comparten --continue y --abort. */
const deCommits =
  (tipo: 'cherry-pick' | 'revert'): Comando =>
  (x, args) => {
    const o = leer(tipo, args, '--continue --abort --no-edit', '-m');
    const g = necesitaGit(x.carpeta);
    if (o.tiene('--abort')) return abortar(x, tipo);
    if (o.tiene('--continue')) {
      frenarPorConflictos(g);
      if (g.enCurso?.tipo !== tipo) fallar(`error: no cherry-pick or revert in progress\nfatal: ${tipo} failed`);
      return continuar(x);
    }
    aplicarCommits(x, tipo, o.sueltos, Number(o.valor('-m') ?? 0));
  };

// ---------- Juntar ----------

const merge: Comando = (x, args) => {
  const o = leer('merge', args, '--no-ff --ff-only --squash --abort --continue --no-edit', '-m');
  const g = necesitaGit(x.carpeta);
  if (o.tiene('--abort')) return abortar(x, 'merge');
  if (o.tiene('--continue')) {
    if (g.enCurso?.tipo !== 'merge') fallar('fatal: There is no merge in progress (MERGE_HEAD missing).');
    frenarPorConflictos(g);
    return continuar(x);
  }
  if (g.enCurso?.tipo === 'merge') {
    frenarPorConflictos(g, 'Merging');
    fallar('fatal: You have not concluded your merge (MERGE_HEAD exists).\nPlease, commit your changes before you merge.');
  }
  const en = ramaActual(g);
  const nombre = o.sueltos[0] ?? g.sigue[en ?? ''] ?? fallar('fatal: No remote for the current branch.');
  const otro = resolver(g, nombre) ?? fallar(`merge: ${nombre} - not something we can merge`);
  const que = g.ramas[nombre] ? 'branch' : g.remotas[nombre] ? 'remote-tracking branch' : g.tags[nombre] ? 'tag' : 'commit';
  const donde = en === 'main' || en === 'master' ? '' : ` into ${en ?? 'HEAD'}`;
  mezclarRama(x, otro, nombre, o.valor('-m') ?? `Merge ${que} '${nombre}'${donde}`, {
    noFf: o.tiene('--no-ff'),
    soloFf: o.tiene('--ff-only'),
    squash: o.tiene('--squash'),
  });
};

const rebase: Comando = (x, args) => {
  const o = leer('rebase', args, '--continue --abort --skip');
  const g = necesitaGit(x.carpeta);
  if (o.tiene('--abort')) return abortar(x, 'rebase');
  if (o.tiene('--continue', '--skip')) {
    if (g.enCurso?.tipo !== 'rebase') fallar('fatal: no rebase in progress');
    if (o.tiene('--skip')) {
      forzarA(x.carpeta, arbolDe(g, idActual(g)));
      return seguirRebase(x);
    }
    const chocan = Object.keys(g.conflictos);
    if (chocan.length) {
      fallar(
        `${chocan.map((r) => `${r}: needs merge`).join('\n')}\n` +
          'You must edit all merge conflicts and then\nmark them as resolved using git add',
      );
    }
    return continuar(x);
  }
  if (g.enCurso) fallar('laboratorio: hay una operación a medias. Terminala o cancelala con --abort.');
  const nombre =
    o.sueltos[0] ??
    g.sigue[ramaActual(g) ?? ''] ??
    fallar('laboratorio: decile sobre qué rama, por ejemplo git rebase main.');
  if (o.sueltos[1]) irARama(x, o.sueltos[1]);
  rebasar(x, resolver(g, nombre) ?? fallar(`fatal: invalid upstream '${nombre}'`), nombre);
};

// ---------- Guardar aparte y marcar ----------

function guardarAparte(x: Contexto, args: string[]): void {
  const o = leer('stash', args, '-u --include-untracked', '-m --message');
  const c = x.carpeta;
  const g = c.git!;
  const actual = idActual(g) ?? fallar('You do not have the initial commit yet');
  const nuevos = o.tiene('-u', '--include-untracked') ? sinSeguimiento(c) : [];
  if (!hayCambios(c) && !nuevos.length) return x.decir('No local changes to save');
  const donde = ramaActual(g) ?? '(no branch)';
  const detalle = `${donde}: ${corto(actual)} ${asunto(g.objetos.get(actual)!.mensaje)}`;
  const propio = o.valor('-m', '--message');
  const mensaje = propio ? `On ${donde}: ${propio}` : `WIP on ${detalle}`;
  // Un stash son commits comunes que ninguna rama nombra: uno con el índice y otro con la carpeta.
  const quien = firmaDe(g, x.fecha);
  const hacer = (arbol: Arbol, padres: string[], texto: string, salto = '\n') =>
    crearCommit({ arbol, padres, autor: quien, comiteo: quien, mensaje: texto }, salto).id;
  const trabajo = seguidosEnCarpeta(c);
  const aparte = Object.fromEntries(nuevos.map((r) => [r, c.archivos[r]]));
  const padres = [actual, hacer(g.indice, [actual], `index on ${detalle}`)];
  if (nuevos.length) padres.push(hacer(aparte, [], `untracked files on ${detalle}`));
  g.guardados.unshift({ id: hacer(trabajo, padres, mensaje, ''), padre: actual, trabajo, sinSeguimiento: aparte, mensaje });
  nuevos.forEach((r) => delete c.archivos[r]);
  forzarA(c, arbolDe(g, actual));
  x.decir(`Saved working directory and index state ${mensaje}`);
}

const stash: Comando = (x, args) => {
  const [sub, ...resto] = args.length && !args[0].startsWith('-') ? args : ['push', ...args];
  const g = necesitaGit(x.carpeta);
  if (sub === 'push') return guardarAparte(x, resto);
  if (sub === 'list') return g.guardados.forEach((s, i) => x.decir(`stash@{${i}}: ${s.mensaje}`));
  if (sub === 'clear') {
    g.guardados = [];
    return;
  }
  if (!['pop', 'apply', 'drop', 'show'].includes(sub)) {
    fallar(`laboratorio: "git stash ${sub}" no está acá. Probá push, list, show, pop, apply, drop o clear.`);
  }
  const cual = resto.find((a) => !a.startsWith('-'));
  const n = Number((cual ?? '0').replace(/^stash@\{(\d+)\}$/, '$1'));
  const s = g.guardados[n] ?? fallar(g.guardados.length ? `error: stash@{${n}} is not a valid reference` : 'No stash entries found.');
  const antes = arbolDe(g, s.padre);
  const tirar = () => {
    g.guardados.splice(n, 1);
    x.decir(`Dropped ${cual ?? `refs/stash@{${n}}`} (${s.id})`);
  };
  if (sub === 'show') return (resto.includes('-p') ? diffDe(antes, s.trabajo) : estadistica(antes, s.trabajo)).forEach(x.decir);
  if (sub === 'drop') return tirar();

  const indice = { ...g.indice };
  const ok = aplicar(x, antes, s.trabajo, { nuestro: 'Updated upstream', suyo: 'Stashed changes' });
  // Lo recuperado vuelve sin preparar, salvo los archivos nuevos: igual que en Git.
  if (ok) for (const { ruta, estado } of comparar(indice, g.indice)) if (estado !== 'A') g.indice[ruta] = indice[ruta];
  if (!comparar(antes, s.trabajo).length) x.decir('Already up to date.');
  Object.assign(x.carpeta.archivos, s.sinSeguimiento);
  status(x, []);
  if (!ok) fallar('The stash entry is kept in case you need it again.');
  if (sub === 'pop') tirar();
};

const tag: Comando = (x, args) => {
  const o = leer('tag', args, '-a -d -l --list', '-m');
  const g = necesitaGit(x.carpeta);
  const [nombre, ref] = o.sueltos;
  if (!nombre || o.tiene('-l', '--list')) return Object.keys(g.tags).sort().forEach((t) => x.decir(t));
  if (o.tiene('-d')) {
    const t = g.tags[nombre] ?? fallar(`error: tag '${nombre}' not found.`);
    delete g.tags[nombre];
    return x.decir(`Deleted tag '${nombre}' (was ${corto(t.id)})`);
  }
  if (g.tags[nombre]) fallar(`fatal: tag '${nombre}' already exists`);
  const cual = resolverOFallar(g, ref ?? 'HEAD');
  const mensaje = o.valor('-m');
  if (o.tiene('-a') && !mensaje) fallar('laboratorio: un tag anotado lleva mensaje. Agregá -m "mensaje".');
  const quien = firmaDe(g, x.fecha);
  g.tags[nombre] = mensaje
    ? { commit: cual, id: idTag(nombre, cual, quien, mensaje), anotado: { mensaje, quien } }
    : { commit: cual, id: cual };
};

export const COMANDOS: Record<string, Comando> = {
  init,
  config,
  status,
  add,
  commit,
  rm,
  log,
  show,
  diff,
  reflog,
  branch,
  switch: cambiarRama,
  checkout,
  restore,
  reset,
  revert: deCommits('revert'),
  'cherry-pick': deCommits('cherry-pick'),
  merge,
  rebase,
  stash,
  tag,
  ...COMANDOS_REMOTOS,
};
