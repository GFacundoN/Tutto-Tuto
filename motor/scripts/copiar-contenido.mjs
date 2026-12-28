// Copia ../contenido a public/contenido, porque Angular CLI solo sirve assets
// que estén dentro del workspace (motor/). Así el contenido vive aparte del motor.
// Además, si un curso tiene una carpeta plantilla-proyecto/, la empaqueta en
// plantilla-proyecto.json (los archivos base del proyecto que se abre en StackBlitz).
//   node scripts/copiar-contenido.mjs            -> copia una vez
//   node scripts/copiar-contenido.mjs --watch    -> copia y vuelve a copiar al guardar cambios
//   node scripts/copiar-contenido.mjs --watch -- ng serve   -> además corre ese comando (lo usa npm start)
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, watch, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const origen = fileURLToPath(new URL('../../contenido', import.meta.url));
const destino = fileURLToPath(new URL('../public/contenido', import.meta.url));

function empaquetar(carpeta) {
  const archivos = {};
  (function recorrer(dir) {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else archivos[relative(carpeta, ruta).split(sep).join('/')] = readFileSync(ruta, 'utf8');
    }
  })(carpeta);
  return archivos;
}

function copiar() {
  rmSync(destino, { recursive: true, force: true });
  cpSync(origen, destino, {
    recursive: true,
    filter: (ruta) => !ruta.split(sep).includes('plantilla-proyecto'),
  });
  for (const curso of readdirSync(origen)) {
    const plantilla = join(origen, curso, 'plantilla-proyecto');
    if (existsSync(plantilla)) {
      writeFileSync(join(destino, curso, 'plantilla-proyecto.json'), JSON.stringify(empaquetar(plantilla)));
    }
  }
  armarBuscador();
}

/** Junta título, objetivo y palabras clave de cada lección publicada, para el buscador del encabezado. */
function armarBuscador() {
  const leer = (ruta) => JSON.parse(readFileSync(join(origen, ruta), 'utf8'));
  const cursos = leer('cursos.json').filter((c) => c.estado !== 'proximamente');
  const indice = cursos.flatMap((c) => {
    const ids = new Set(leer(`${c.id}/curso.json`).versiones.flatMap((v) => v.niveles.flatMap((n) => n.lecciones)));
    return [...ids].map((id) => {
      const l = leer(`${c.id}/lecciones/${id}.json`);
      const textos = l.explicacion.flatMap((b) => [b.md, ...(b.items ?? [])]).filter(Boolean).join(' ');
      const claves = new Set([...textos.matchAll(/`([^`]{2,40})`|\*\*([^*]{2,40})\*\*/g)].map((m) => m[1] ?? m[2]));
      return { curso: c.id, nombreCurso: c.titulo, logo: c.logo, id, titulo: l.titulo, objetivo: l.objetivo, minutos: l.minutos, claves: [...claves].join(' ') };
    });
  });
  // Los roadmaps también se encuentran: por su nombre, por los puestos y por lo que se aprende en cada uno.
  const roadmaps = leer('roadmaps.json').roadmaps.map((r) => ({
    curso: 'roadmaps',
    nombreCurso: 'Roadmap',
    id: r.id,
    titulo: r.titulo,
    objetivo: r.gancho,
    minutos: 0,
    claves: [...r.puestos, ...r.etapas.flatMap((e) => e.pasos.map((p) => p.titulo)).filter(Boolean)].join(' '),
  }));
  writeFileSync(join(destino, 'buscador.json'), JSON.stringify([...roadmaps, ...indice]));
}

copiar();
console.log('Contenido copiado a public/contenido');

// PostgreSQL para el navegador (PGlite): se sirve desde public/vendor/pglite y se carga recién cuando
// una lección ejecuta SQL. Se copian solo los archivos que usa en tiempo de ejecución (sin mapas ni extensiones).
const pglite = fileURLToPath(new URL('../node_modules/@electric-sql/pglite/dist', import.meta.url));
const vendor = fileURLToPath(new URL('../public/vendor/pglite', import.meta.url));
if (existsSync(pglite)) {
  rmSync(vendor, { recursive: true, force: true });
  cpSync(pglite, vendor, {
    recursive: true,
    filter: (ruta) => ruta === pglite || /\.(js|wasm|data)$/.test(ruta) && !ruta.slice(pglite.length + 1).includes(sep),
  });
}

// El compilador de TypeScript para el navegador, para el curso de TypeScript. También se carga recién al usarlo.
// Es el mismo paquete que compila esta app, achicado, más las definiciones de JavaScript y del navegador.
const carpetaTs = fileURLToPath(new URL('../node_modules/typescript', import.meta.url));
const vendorTs = fileURLToPath(new URL('../public/vendor/typescript', import.meta.url));
if (existsSync(carpetaTs)) {
  const { version } = JSON.parse(readFileSync(join(carpetaTs, 'package.json'), 'utf8'));
  const marca = join(vendorTs, 'version.txt');
  // Achicarlo tarda: se hace solo cuando cambia la versión.
  if (!existsSync(marca) || readFileSync(marca, 'utf8') !== version) {
    const { build } = await import('esbuild');
    await build({
      stdin: { contents: "import ts from 'typescript'; export default ts;", resolveDir: carpetaTs },
      bundle: true,
      minify: true,
      format: 'esm',
      platform: 'node',
      // Solo se usa el compilador en memoria: los módulos de Node nunca se llegan a pedir.
      banner: { js: 'const require = () => ({});' },
      logLevel: 'error',
      outfile: join(vendorTs, 'typescript.js'),
    });
    const libs = {};
    for (const n of readdirSync(join(carpetaTs, 'lib'))) {
      if (!/^lib\.(es\d+|dom|decorators)(\.\w+)*\.d\.ts$/.test(n) || n.includes('.full.')) continue;
      libs[n] = readFileSync(join(carpetaTs, 'lib', n), 'utf8').replace(/\/\*[^]*?\*\//g, '');
    }
    writeFileSync(join(vendorTs, 'bibliotecas.json'), JSON.stringify(libs));
    writeFileSync(marca, version);
  }
}

if (process.argv.includes('--watch')) {
  let espera;
  watch(origen, { recursive: true }, () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      copiar();
      console.log('Contenido actualizado');
    }, 150);
  });
}

// Lo que viene después de -- se ejecuta como comando (ej. ng serve), en paralelo con el watch.
const separador = process.argv.indexOf('--');
if (separador !== -1) {
  const [comando, ...args] = process.argv.slice(separador + 1);
  const hijo = spawn(comando, args, { stdio: 'inherit', shell: true });
  hijo.on('exit', (codigo) => process.exit(codigo ?? 0));
}
