// Los comandos que hablan con el repositorio compartido: clone, fetch, pull, push y remote.
import { leer } from './opciones';
import { Contexto, frenarPorConflictos, mezclarRama, rebasar } from './mezclas';
import { Commit } from './objetos';
import {
  antepasados,
  arbolDe,
  Carpeta,
  corto,
  DatosGit,
  esAntepasado,
  fallar,
  forzarA,
  gitNuevo,
  idActual,
  mover,
  necesitaGit,
  ramaActual,
  Remoto,
} from './repositorio';

const sinGit = (url: string) => url.replace(/\.git$/, '');

const buscarRemoto = (x: Contexto, url: string): Remoto =>
  x.remotos[sinGit(url)] ?? fallar(`remote: Repository not found.\nfatal: repository '${url}' not found`);

const urlDe = (g: DatosGit, nombre: string): string =>
  g.remotos[nombre] ??
  fallar(
    `fatal: '${nombre}' does not appear to be a git repository\nfatal: Could not read from remote repository.\n\n` +
      'Please make sure you have the correct access rights\nand the repository exists.',
  );

type ConObjetos = { objetos: Map<string, Commit> };

function copiar(de: ConObjetos, a: ConObjetos, id: string): void {
  for (const x of antepasados(de.objetos, id)) a.objetos.set(x, de.objetos.get(x)!);
}

/** Baja lo nuevo del remoto a las ramas origin/*. Devuelve lo que cuenta git fetch. */
function traer(g: DatosGit, r: Remoto, nombre: string, podar = false): string[] {
  const lineas: string[] = [];
  const ancho = Math.max(10, ...Object.keys(r.ramas).map((b) => b.length));
  if (podar) {
    for (const k of Object.keys(g.remotas)) {
      if (!k.startsWith(nombre + '/') || r.ramas[k.slice(nombre.length + 1)]) continue;
      delete g.remotas[k];
      lineas.push(` - [deleted]         ${'(none)'.padEnd(ancho)} -> ${k}`);
    }
  }
  for (const b of Object.keys(r.ramas).sort()) {
    const local = `${nombre}/${b}`;
    const viejo = g.remotas[local];
    const id = r.ramas[b];
    if (viejo === id) continue;
    copiar(r, g, id);
    g.remotas[local] = id;
    const flecha = `${b.padEnd(ancho)} -> ${local}`;
    if (!viejo) lineas.push(` * [new branch]      ${flecha}`);
    else if (esAntepasado(g, viejo, id)) lineas.push(`   ${corto(viejo)}..${corto(id)}  ${flecha}`);
    else lineas.push(` + ${corto(viejo)}...${corto(id)} ${flecha}  (forced update)`);
  }
  for (const t of Object.keys(r.tags).sort()) {
    if (g.tags[t]) continue;
    copiar(r, g, r.tags[t].commit);
    g.tags[t] = { ...r.tags[t] };
    lineas.push(` * [new tag]         ${t.padEnd(ancho)} -> ${t}`);
  }
  return lineas;
}

function decirTraido(x: Contexto, url: string, lineas: string[]): void {
  if (!lineas.length) return;
  x.decir(`From ${sinGit(url)}`);
  lineas.forEach(x.decir);
}

const DIVERGEN = [
  'hint: You have divergent branches and need to specify how to reconcile them.',
  'hint: You can do so by running one of the following commands sometime before',
  'hint: your next pull:',
  'hint:',
  'hint:   git config pull.rebase false  # merge',
  'hint:   git config pull.rebase true   # rebase',
  'hint:   git config pull.ff only       # fast-forward only',
  'hint:',
  'hint: You can replace "git config" with "git config --global" to set a default',
  'hint: preference for all repositories. You can also pass --rebase, --no-rebase,',
  'hint: or --ff-only on the command line to override the configured default per',
  'hint: invocation.',
  'fatal: Need to specify how to reconcile divergent branches.',
].join('\n');

const RECHAZOS: Record<string, string> = {
  'stale info': '',
  'fetch first':
    '\nhint: Updates were rejected because the remote contains work that you do not\n' +
    'hint: have locally. This is usually caused by another repository pushing to\n' +
    'hint: the same ref. If you want to integrate the remote changes, use\n' +
    "hint: 'git pull' before pushing again.\n" +
    "hint: See the 'Note about fast-forwards' in 'git push --help' for details.",
  'non-fast-forward':
    '\nhint: Updates were rejected because the tip of your current branch is behind\n' +
    'hint: its remote counterpart. If you want to integrate the remote changes,\n' +
    "hint: use 'git pull' before pushing again.\n" +
    "hint: See the 'Note about fast-forwards' in 'git push --help' for details.",
};

export const COMANDOS_REMOTOS: Record<string, (x: Contexto, args: string[]) => void> = {
  remote(x, args) {
    const o = leer('remote', args, '-v');
    const g = necesitaGit(x.carpeta);
    const [sub, nombre, url] = o.sueltos;
    if (!sub) {
      for (const [n, u] of Object.entries(g.remotos)) {
        if (!o.tiene('-v')) x.decir(n);
        else [`${n}\t${u} (fetch)`, `${n}\t${u} (push)`].forEach(x.decir);
      }
    } else if (sub === 'add' && nombre && url) {
      if (g.remotos[nombre]) fallar(`error: remote ${nombre} already exists.`);
      g.remotos[nombre] = url;
    } else if (sub === 'remove' || sub === 'rm') {
      if (!g.remotos[nombre]) fallar(`error: No such remote: '${nombre}'`);
      delete g.remotos[nombre];
      for (const r of Object.keys(g.remotas)) if (r.startsWith(nombre + '/')) delete g.remotas[r];
    } else fallar('laboratorio: probá con git remote -v, git remote add origin <url> o git remote remove origin.');
  },

  clone(x, args) {
    const [url, destino] = leer('clone', args, '').sueltos;
    if (!url) fallar('fatal: You must specify a repository to clone.');
    const nombre = destino ?? sinGit(url.replace(/\/$/, '').split('/').at(-1)!);
    x.decir(`Cloning into '${nombre}'...`);
    const r = buscarRemoto(x, url);
    const c: Carpeta = { archivos: {}, git: gitNuevo(x.config) };
    const g = c.git!;
    g.remotos['origin'] = url;
    traer(g, r, 'origin');
    const principal = r.ramas['main'] ? 'main' : Object.keys(r.ramas)[0];
    if (principal) {
      const id = r.ramas[principal];
      g.principalRemota = `origin/${principal}`;
      g.head = { rama: principal };
      g.sigue[principal] = `origin/${principal}`;
      mover(g, id, `clone: from ${url}`);
      forzarA(c, arbolDe(g, id));
    } else x.decir('warning: You appear to have cloned an empty repository.');
    x.crearCarpeta(nombre, c);
    x.decir('done.');
  },

  fetch(x, args) {
    const o = leer('fetch', args, '--all --prune -p');
    const g = necesitaGit(x.carpeta);
    const nombre = o.sueltos[0] ?? 'origin';
    const url = urlDe(g, nombre);
    decirTraido(x, url, traer(g, buscarRemoto(x, url), nombre, o.tiene('--prune', '-p')));
  },

  pull(x, args) {
    const o = leer('pull', args, '--rebase -r --no-rebase --ff-only --no-ff --no-edit');
    const g = necesitaGit(x.carpeta);
    const rama = ramaActual(g) ?? fallar('You are not currently on a branch.');
    if (g.enCurso?.tipo === 'merge') frenarPorConflictos(g, 'Pulling');
    const nombre = o.sueltos[0] ?? 'origin';
    const url = urlDe(g, nombre);
    decirTraido(x, url, traer(g, buscarRemoto(x, url), nombre));
    const cual =
      (o.sueltos[1] ? `${nombre}/${o.sueltos[1]}` : g.sigue[rama]) ??
      fallar(
        'There is no tracking information for the current branch.\n' +
          'Please specify which branch you want to merge with.\nSee git-pull(1) for details.\n\n' +
          '    git pull <remote> <branch>\n\n' +
          'If you wish to set tracking information for this branch you can do so with:\n\n' +
          `    git branch --set-upstream-to=origin/<branch> ${rama}\n`,
      );
    const corta = cual.split('/').slice(1).join('/');
    const otro = g.remotas[cual] ?? fallar(`fatal: couldn't find remote ref ${corta}`);
    const actual = idActual(g);
    const divergen = !!actual && !esAntepasado(g, actual, otro) && !esAntepasado(g, otro, actual);
    const pedido = g.config['pull.rebase'];
    const conRebase = o.tiene('--rebase', '-r') || (pedido === 'true' && !o.tiene('--no-rebase'));
    const eligio = o.tiene('--no-rebase', '--ff-only', '--no-ff') || pedido || g.config['pull.ff'];
    if (divergen && !conRebase && !eligio) fallar(DIVERGEN);
    if (conRebase && divergen) return rebasar(x, otro, otro, 'pull --rebase');
    if (conRebase && actual && otro !== actual && esAntepasado(g, otro, actual)) {
      return x.decir(`Current branch ${rama} is up to date.`);
    }
    const en = rama === 'main' || rama === 'master' ? '' : ` into ${rama}`;
    mezclarRama(x, otro, otro, `Merge branch '${corta}' of ${sinGit(url)}${en}`, {
      soloFf: o.tiene('--ff-only') || g.config['pull.ff'] === 'only',
      noFf: o.tiene('--no-ff'),
      pull: true,
    });
  },

  push(x, args) {
    const o = leer('push', args, '-u --set-upstream -f --force --force-with-lease --tags --delete -d');
    const g = necesitaGit(x.carpeta);
    const rama = ramaActual(g);
    const [remoto, ...refs] = o.sueltos;
    const nombre = remoto ?? 'origin';
    if (!remoto && !g.remotos[nombre]) {
      fallar(
        'fatal: No configured push destination.\nEither specify the URL from the command-line or configure a remote repository using\n\n' +
          '    git remote add <name> <url>\n\nand then push using the remote name\n\n    git push <name>\n',
      );
    }
    const url = urlDe(g, nombre);
    const r = buscarRemoto(x, url);

    if (o.tiene('--delete', '-d')) {
      for (const b of refs) {
        if (!r.ramas[b]) {
          fallar(`error: unable to delete '${b}': remote ref does not exist\nerror: failed to push some refs to '${url}'`);
        }
      }
      x.decir(`To ${url}`);
      for (const b of refs) {
        delete r.ramas[b];
        delete g.remotas[`${nombre}/${b}`];
        x.decir(` - [deleted]         ${b}`);
      }
      return;
    }

    const conU = o.tiene('-u', '--set-upstream');
    if (!refs.length && !o.tiene('--tags')) {
      if (!rama) return fallar('fatal: You are not currently on a branch.');
      if (!g.sigue[rama] && !conU) {
        fallar(
          `fatal: The current branch ${rama} has no upstream branch.\n` +
            'To push the current branch and set the remote as upstream, use\n\n' +
            `    git push --set-upstream ${nombre} ${rama}\n\n` +
            'To have this happen automatically for branches without a tracking\n' +
            "upstream, see 'push.autoSetupRemote' in 'git help config'.\n",
        );
      }
      refs.push(rama);
    }
    if (o.tiene('--tags')) refs.push(...Object.keys(g.tags).sort());

    const lineas: string[] = [];
    const pendientes: (() => void)[] = [];
    let rechazo: string | undefined;
    for (const ref of refs) {
      const [de, a = de] = ref.split(':').map((p) => (p === 'HEAD' && rama ? rama : p));
      const tag = g.tags[de];
      if (tag) {
        if (r.tags[de]?.id === tag.id) continue;
        lineas.push(` * [new tag]         ${de} -> ${de}`);
        pendientes.push(() => {
          copiar(g, r, tag.commit);
          r.tags[de] = { ...tag };
        });
        continue;
      }
      const id =
        g.ramas[de] ??
        fallar(`error: src refspec ${de} does not match any\nerror: failed to push some refs to '${url}'`);
      const alla = r.ramas[a];
      const local = `${nombre}/${a}`;
      if (!alla) lineas.push(` * [new branch]      ${de} -> ${a}`);
      else if (alla !== id) {
        const cuidando = o.tiene('--force-with-lease');
        const conocido = g.objetos.has(alla);
        if (conocido && esAntepasado(g, alla, id)) lineas.push(`   ${corto(alla)}..${corto(id)}  ${de} -> ${a}`);
        else if (o.tiene('-f', '--force') || (cuidando && g.remotas[local] === alla)) {
          lineas.push(` + ${corto(alla)}...${corto(id)} ${de} -> ${a} (forced update)`);
        } else {
          rechazo = cuidando ? 'stale info' : conocido ? 'non-fast-forward' : 'fetch first';
          lineas.push(` ! [rejected]        ${de} -> ${a} (${rechazo})`);
          continue;
        }
      }
      pendientes.push(() => {
        copiar(g, r, id);
        r.ramas[a] = g.remotas[local] = id;
        if (!conU) return;
        g.sigue[de] = local;
        x.decir(`branch '${de}' set up to track '${local}'.`);
      });
    }
    if (lineas.length) x.decir(`To ${url}`);
    lineas.forEach(x.decir);
    pendientes.forEach((hacer) => hacer());
    if (rechazo !== undefined) fallar(`error: failed to push some refs to '${url}'${RECHAZOS[rechazo]}`);
    if (!lineas.length) x.decir('Everything up-to-date');
  },
};
