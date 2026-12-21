// Compara el laboratorio de Git (src/app/ejercicios/git) con el Git instalado: corre los mismos comandos
// en los dos, con las mismas fechas, y exige la misma salida (hashes incluidos).
//   npm run comparar-git            los guiones de scripts/guiones-git.txt y todas las lecciones
//   npm run comparar-git -- merge   solo los que tengan "merge" en el nombre
import { build } from 'esbuild';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ruta = (r) => fileURLToPath(new URL(r, import.meta.url));
const { outputFiles } = await build({
  entryPoints: [ruta('../src/app/ejercicios/git/terminal.ts')],
  bundle: true,
  format: 'esm',
  write: false,
});
const { mundoNuevo, ejecutar, lineasDe, INICIO, URL_EQUIPO } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64')
);

// ---- Qué se compara ----
const guiones = readFileSync(ruta('guiones-git.txt'), 'utf8')
  .replace(/\r/g, '')
  .split(/^=== /m)
  .slice(1)
  .map((t) => ({ nombre: t.slice(0, t.indexOf('\n')).trim(), guion: t.slice(t.indexOf('\n')) }));
const lecciones = ruta('../../contenido/git-equipo/lecciones');
for (const f of existsSync(lecciones) ? readdirSync(lecciones) : []) {
  const l = JSON.parse(readFileSync(join(lecciones, f), 'utf8'));
  const ejemplos = l.explicacion.filter((b) => b.ejecutable).map((b) => `${b.preparacion ?? ''}\n${b.codigo}`);
  if (ejemplos.length) guiones.push({ nombre: `${l.id} (ejemplos)`, guion: ejemplos.join('\n') });
  if (l.ejercicio.tipo === 'git') {
    guiones.push({ nombre: `${l.id} (ejercicio)`, guion: `${l.ejercicio.preparacion ?? ''}\n${l.ejercicio.solucion}` });
  }
}
const filtro = process.argv[2] ?? '';
const elegidos = guiones.filter((g) => g.nombre.includes(filtro));

// ---- El Git de verdad ----
const temporal = mkdtempSync(join(tmpdir(), 'tutto-git-')).replace(/\\/g, '/');
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';

function enGitReal(n, pasos) {
  const base = `${temporal}/${n}`;
  mkdirSync(`${base}/ana`, { recursive: true });
  mkdirSync(`${base}/beto`);
  for (const [quien, nombre] of [['ana', 'Ana'], ['beto', 'Beto']]) {
    writeFileSync(
      `${base}/${quien}.cfg`,
      `[user]\n\tname = ${nombre}\n\temail = ${quien}@mercadito.dev\n[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n` +
        `\teditor = true\n[log]\n\tdecorate = short\n[url "${base}/remoto.git"]\n\tinsteadOf = ${URL_EQUIPO}\n`,
    );
  }
  const guion = [
    `export GIT_CONFIG_NOSYSTEM=1 LC_ALL=C.UTF-8 GIT_TERMINAL_PROMPT=0`,
    `git init -q --bare -b main '${base}/remoto.git'`,
    `D_ana='${base}/ana'; D_beto='${base}/beto'`,
    ...pasos.map(({ quien, linea, fecha }) =>
      [
        `export GIT_CONFIG_GLOBAL='${base}/${quien}.cfg' GIT_AUTHOR_DATE='${fecha} -0300' GIT_COMMITTER_DATE='${fecha} -0300'`,
        `cd "$D_${quien}"`,
        `{ ${linea}\n} 2>&1`,
        `printf '\\002%s\\001' $?`,
        `D_${quien}="$PWD"`,
      ].join('\n'),
    ),
  ].join('\n');
  writeFileSync(`${base}/guion.sh`, guion);
  return new Promise((ok) => {
    execFile(bash, [`${base}/guion.sh`], { encoding: 'utf8', timeout: 60000, maxBuffer: 1e7 }, (e, salida) => {
      const partes = salida.split('\x01').slice(0, -1);
      ok(partes.map((p) => ({ salida: p.slice(0, p.lastIndexOf('\x02')), error: !p.endsWith('\x020') })));
    });
  });
}

/** Diferencias que no importan: rutas de esta PC, barras de progreso y espacios al final. */
const limpiar = (texto, n) =>
  texto
    .replaceAll(`${temporal}/${n}/remoto.git`, URL_EQUIPO)
    .replaceAll(`${temporal}/${n}/remoto`, URL_EQUIPO.replace(/\.git$/, ''))
    .replace(/(\/[a-z]|[A-Z]:)?\/[^\s']*?\/\d+\/(ana|beto)(?=[/'\s]|$)/gi, '/home/ana')
    .replaceAll('/home/beto', '/home/ana')
    .replaceAll('\x1b[K', '')
    .split('\n')
    .map((l) => l.split('\r').filter((x) => x.trim()).at(-1) ?? '')
    .map((l) => l.replace(/^Rebasing \(\d+\/\d+\)/, '').replace(/^\S*guion\.sh: line \d+: /, 'bash: ').trimEnd())
    .join('\n')
    .trim();

async function comparar({ nombre, guion }, n) {
  const m = mundoNuevo();
  const pasos = lineasDe(guion).map((completa) => {
    const [, quien = 'ana', linea] = completa.match(/^(?:@(\w+)\s+)?(.*)$/);
    const mio = ejecutar(m, completa);
    return { quien, linea, completa, mio, fecha: INICIO + m.tics * 60 };
  });
  const real = await enGitReal(n, pasos);
  const fallas = [];
  pasos.forEach((p, i) => {
    let suyo = limpiar(real[i]?.salida ?? '(no llegó a correr)', n);
    if (/^ls\b/.test(p.linea)) suyo = suyo.split('\n').filter((x) => !/^\.{1,2}$/.test(x)).join('  ');
    const mio = limpiar(p.mio.salida, n);
    // Acá Git no escribe en una terminal, así que stdout y stderr pueden llegar en otro orden.
    const ordenadas = (t) => t.split('\n').sort().join('\n');
    if (ordenadas(mio) !== ordenadas(suyo) || p.mio.error !== real[i]?.error) {
      fallas.push(`  $ ${p.completa}\n--- laboratorio${p.mio.error ? ' (error)' : ''}\n${mio}\n--- git${real[i]?.error ? ' (error)' : ''}\n${suyo}\n`);
    }
  });
  return { nombre, pasos: pasos.length, fallas };
}

let comandos = 0;
let mal = 0;
const cola = elegidos.map((g, n) => [g, n]);
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let t; (t = cola.shift()); ) {
      const r = await comparar(...t);
      comandos += r.pasos;
      if (!r.fallas.length) continue;
      mal += r.fallas.length;
      console.log(`\n##### ${r.nombre}: ${r.fallas.length} de ${r.pasos} distintos\n${r.fallas.slice(0, 4).join('\n')}`);
    }
  }),
);
// En Windows el antivirus puede tener abierto algún archivo: si no se puede borrar, queda en la carpeta temporal.
try {
  rmSync(temporal, { recursive: true, force: true, maxRetries: 5 });
} catch {}
console.log(`\n${elegidos.length} guiones, ${comandos} comandos, ${mal} con salida distinta a la de Git.`);
process.exit(mal ? 1 : 0);
