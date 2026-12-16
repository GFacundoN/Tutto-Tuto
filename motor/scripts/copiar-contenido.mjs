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
