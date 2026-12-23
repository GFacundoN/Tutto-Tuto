// Corre los ejemplos y ejercicios de HTML, CSS, JavaScript y TypeScript en un navegador de verdad (Chrome o
// Edge sin ventana), con el mismo código de corrección que usa la app. Hace falta un navegador porque lo
// que se corrige es lo que se ve: tamaños, colores, pantallas angostas, clics.
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../src/app/ejercicios/web', import.meta.url));
const contenido = fileURLToPath(new URL('../../contenido', import.meta.url));

const CANDIDATOS = [
  process.env.NAVEGADOR,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  `${process.env.PROGRAMFILES}/Google/Chrome/Application/chrome.exe`,
  `${process.env['PROGRAMFILES(X86)']}/Microsoft/Edge/Application/msedge.exe`,
];

const ARNES = `
import { armarDocumento } from './documento';
import { correrOculto, nuevoId } from './marco';
import { corregirWeb } from './correccion';
const mandar = (ruta, datos) => fetch(ruta, { method: 'POST', body: JSON.stringify(datos) }).then((r) => r.json());
const compilar = (lotes) => mandar('/compilar', lotes);
async function hacer({ ejercicio, escrito, archivos }) {
  const base = location.origin + '/archivos/';
  try {
    if (ejercicio) return { mal: await corregirWeb(ejercicio, escrito, base, compilar) };
    let listos = archivos, errores = [];
    if (Object.keys(archivos).some((n) => n.endsWith('.ts'))) [{ archivos: listos, errores }] = await compilar([archivos]);
    const id = nuevoId();
    const { fallas, consola } = await correrOculto(id, armarDocumento(listos, { id, base, compilado: listos !== archivos }), 900);
    return { consola, fallas: [...errores.map((e) => e.archivo + ':' + e.linea + ' ' + e.mensaje), ...fallas] };
  } catch (e) { return { mal: [String(e.message)], fallas: [String(e.message)], consola: [] }; }
}
const tareas = await fetch('/tareas').then((r) => r.json());
const resultados = [];
let i = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (i < tareas.length) { const n = i++; resultados[n] = await hacer(tareas[n]); } }));
await mandar('/resultados', resultados);
`;

/** tareas: { archivos } para un ejemplo o { ejercicio, escrito } para un ejercicio. */
export async function correrEnNavegador(tareas) {
  const programa = CANDIDATOS.find((c) => c && existsSync(c));
  if (!programa) return null;
  const { outputFiles } = await build({
    stdin: { contents: ARNES, resolveDir: web, loader: 'ts' },
    bundle: true,
    format: 'esm',
    write: false,
  });
  let compilar;
  const abrirCompilador = async () => {
    const ts = (await import('typescript')).default;
    const salida = await build({ entryPoints: [join(web, 'tipos.ts')], bundle: true, format: 'esm', write: false });
    const { crearCompilador } = await import('data:text/javascript;base64,' + Buffer.from(salida.outputFiles[0].text).toString('base64'));
    const lib = fileURLToPath(new URL('../node_modules/typescript/lib', import.meta.url));
    return crearCompilador(ts, Object.fromEntries(readdirSync(lib).filter((n) => /^lib\..*\.d\.ts$/.test(n)).map((n) => [n, readFileSync(join(lib, n), 'utf8')])));
  };
  const faltan = new Set();
  let terminar;
  const resultado = new Promise((ok) => (terminar = ok));
  const servidor = createServer(async (pedido, respuesta) => {
    const responder = (cuerpo, tipo = 'application/json') => respuesta.writeHead(200, { 'Content-Type': tipo + '; charset=utf-8' }).end(cuerpo);
    const leer = async () => {
      const partes = [];
      for await (const p of pedido) partes.push(p);
      return JSON.parse(Buffer.concat(partes).toString('utf8'));
    };
    if (pedido.url === '/') return responder('<!doctype html><script type="module" src="/arnes.js"></script>', 'text/html');
    if (pedido.url === '/arnes.js') return responder(outputFiles[0].text, 'text/javascript');
    if (pedido.url === '/tareas') return responder(JSON.stringify(tareas));
    if (pedido.url === '/compilar') {
      compilar ??= abrirCompilador();
      return responder(JSON.stringify((await leer()).map(await compilar)));
    }
    if (pedido.url === '/resultados') {
      terminar(await leer());
      return responder('{}');
    }
    const ruta = join(contenido, normalize(decodeURIComponent(pedido.url.split('?')[0])));
    if (ruta.startsWith(contenido) && existsSync(ruta)) return responder(readFileSync(ruta), ruta.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream');
    if (pedido.url !== '/favicon.ico') faltan.add(pedido.url);
    respuesta.writeHead(404).end();
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const perfil = mkdtempSync(join(tmpdir(), 'tutto-navegador-'));
  const proceso = spawn(
    programa,
    ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--disable-extensions', '--window-size=1280,900', `--user-data-dir=${perfil}`, `http://127.0.0.1:${servidor.address().port}/`],
    { stdio: 'ignore' },
  );
  const cierre = new Promise((ok) => proceso.on('exit', ok));
  const limite = setTimeout(() => terminar(null), 180_000);
  const resultados = await resultado;
  clearTimeout(limite);
  proceso.kill();
  servidor.close();
  servidor.closeAllConnections();
  await cierre;
  try {
    rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // En Windows el navegador puede tardar en soltar los archivos: es una carpeta temporal.
  }
  if (!resultados) throw new Error('El navegador no terminó de correr los ejercicios');
  return { resultados, faltan: [...faltan] };
}
