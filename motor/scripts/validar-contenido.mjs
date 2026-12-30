// Valida el contenido de todos los cursos ANTES de publicarlo:
// - que el índice apunte a lecciones que existen,
// - que cada quiz tenga al menos una respuesta correcta y explicación en cada opción,
// - y lo más importante: que la corrección automática APRUEBE la solución y
//   NO APRUEBE el punto de partida (si no, el ejercicio se "resuelve" sin hacer nada).
// Usa la misma lógica de corrección que la app (src/app/ejercicios/validacion.ts).
//   npm run validar-contenido
import { build } from 'esbuild';
import { correrEnNavegador } from './navegador.mjs';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../../contenido', import.meta.url));
const validacionTs = fileURLToPath(new URL('../src/app/ejercicios/validacion.ts', import.meta.url));

// Compilamos validacion.ts al vuelo para usar exactamente el mismo código que la app.
const { outputFiles } = await build({ entryPoints: [validacionTs], bundle: true, format: 'esm', write: false });
const { validarHuecos, validarOrden, verificarArchivos, validarComando } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64')
);

// Lo mismo para SQL: el validador corre cada ejemplo y cada ejercicio en PostgreSQL (PGlite) en Node.
const sqlTs = fileURLToPath(new URL('../src/app/ejercicios/sql/sql.ts', import.meta.url));
const { outputFiles: salidaSql } = await build({ entryPoints: [sqlTs], bundle: true, format: 'esm', write: false });
const { ejecutarScript, reiniciar, corregirSql } = await import(
  'data:text/javascript;base64,' + Buffer.from(salidaSql[0].text).toString('base64')
);
// Y para Git: cada ejemplo y cada ejercicio corre en el laboratorio.
const gitTs = fileURLToPath(new URL('../src/app/ejercicios/git/correccion.ts', import.meta.url));
const { outputFiles: salidaGit } = await build({ entryPoints: [gitTs], bundle: true, format: 'esm', write: false });
const { corregirGit, fallasDe, preparar } = await import(
  'data:text/javascript;base64,' + Buffer.from(salidaGit[0].text).toString('base64')
);
let postgres;
async function abrirPostgres() {
  if (!postgres) {
    const { PGlite } = await import('@electric-sql/pglite');
    postgres = await PGlite.create();
  }
  return postgres;
}
/** Revisiones de SQL pendientes: se corren al final, todas en la misma base (se reinicia entre cada una). */
const revisionesSql = [];

/** Ejemplos y ejercicios de HTML, CSS, JavaScript y TypeScript: se corren todos juntos en un navegador. */
const revisionesWeb = [];
const ARCHIVO_WEB = { html: 'index.html', css: 'estilos.css', javascript: 'app.js', typescript: 'app.ts' };

const errores = [];
const avisos = [];
const error = (donde, msg) => errores.push(`${donde}: ${msg}`);

function leerJson(ruta) {
  try {
    return JSON.parse(readFileSync(ruta, 'utf8'));
  } catch (e) {
    error(relative(raiz, ruta), `JSON inválido (${e.message})`);
    return null;
  }
}

function leerCarpeta(carpeta) {
  const archivos = {};
  if (!existsSync(carpeta)) return archivos;
  (function recorrer(dir) {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else archivos[relative(carpeta, ruta).split(sep).join('/')] = readFileSync(ruta, 'utf8');
    }
  })(carpeta);
  return archivos;
}

// Los ejemplos de estos cursos salen de un proyecto real, que compila y tiene tests.
const PROYECTOS = { 'java-spring': fileURLToPath(new URL('../../ejemplos/tareas-api', import.meta.url)) };

const leidos = new Map();
/** Lee el proyecto una sola vez, sin la carpeta donde compila Maven. */
function leerCarpetaDeCodigo(carpeta) {
  if (!leidos.has(carpeta)) {
    leidos.set(carpeta, { ...leerCarpeta(join(carpeta, 'src')), 'pom.xml': readFileSync(join(carpeta, 'pom.xml'), 'utf8') });
  }
  return leidos.get(carpeta);
}

const lineasUtiles = (codigo) =>
  codigo
    .split('\n')
    .map((l) => l.replace(/\s*\/\/ .*$/, '').trim())
    .filter(Boolean);

/** Cada línea del ejemplo tiene que estar, en el mismo orden, en un archivo del proyecto con ese nombre. */
function validarContraProyecto(donde, bloques, proyecto) {
  for (const b of bloques) {
    if (b.tipo !== 'codigo' || !/\.(java|properties|sql|xml)$/.test(b.archivo ?? '')) continue;
    const candidatos = Object.entries(proyecto).filter(([ruta]) => ruta.split('/').at(-1) === b.archivo);
    if (!candidatos.length) error(donde, `el proyecto de ejemplo no tiene ${b.archivo}`);
    else if (!candidatos.some(([, texto]) => contieneEnOrden(lineasUtiles(texto), lineasUtiles(b.codigo)))) {
      error(donde, `el ejemplo de ${b.archivo} no coincide con el proyecto: ${lineasUtiles(b.codigo)[0]}`);
    }
  }
}
function contieneEnOrden(lineas, buscadas) {
  let i = 0;
  for (const l of lineas) if (l === buscadas[i]) i++;
  return i === buscadas.length;
}

function validarBloques(donde, bloques) {
  if (!Array.isArray(bloques) || bloques.length === 0) return error(donde, 'no tiene bloques');
  for (const b of bloques) {
    if (!['texto', 'codigo', 'nota', 'lista', 'comando'].includes(b.tipo)) error(donde, `bloque de tipo desconocido "${b.tipo}"`);
    for (const md of [b.md, ...(b.items ?? [])].filter(Boolean)) {
      for (const [, url] of md.matchAll(/\]\((\S+?)\)/g)) {
        if (!url.startsWith('https://')) error(donde, `enlace que no es https: ${url}`);
      }
    }
  }
}

function validarQuiz(donde, quiz) {
  if (!Array.isArray(quiz) || quiz.length < 2 || quiz.length > 4) error(donde, `el quiz debe tener 2 a 4 preguntas (tiene ${quiz?.length})`);
  quiz?.forEach((p, i) => {
    const d = `${donde} pregunta ${i + 1}`;
    if (!p.opciones?.some((o) => o.correcta)) error(d, 'ninguna opción es correcta');
    if (p.opciones?.length < 2) error(d, 'necesita al menos 2 opciones');
    if (p.opciones?.some((o) => !o.explicacion?.trim())) error(d, 'hay opciones sin explicación');
    if (new Set(p.opciones?.map((o) => o.texto)).size !== p.opciones?.length) error(d, 'hay opciones repetidas');
  });
}

function validarEjercicio(donde, ej, plantilla) {
  if (!ej.enunciado?.trim()) error(donde, 'ejercicio sin enunciado');
  if (!Array.isArray(ej.pistas) || ej.pistas.length < 2) error(donde, 'el ejercicio necesita al menos 2 pistas');
  if (ej.local) validarBloques(`${donde} (local)`, ej.local.pasos);

  if (ej.tipo === 'completar') {
    const marcas = [...ej.plantilla.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
    if (marcas.length !== ej.huecos.length || !marcas.every((n, i) => n === i)) {
      error(donde, `la plantilla tiene huecos ${marcas.join(',')} pero hay ${ej.huecos.length} definidos (deben ser 0..n en orden)`);
    }
    const ok = validarHuecos(ej.huecos, ej.huecos.map((h) => h.respuestas[0]));
    if (!ok.every(Boolean)) error(donde, 'la primera respuesta de algún hueco no se acepta');
    if (validarHuecos(ej.huecos, ej.huecos.map(() => '')).some(Boolean)) error(donde, 'un hueco vacío se acepta');
  } else if (ej.tipo === 'ordenar') {
    if (ej.lineas.length < 3) error(donde, 'ordenar necesita al menos 3 líneas');
    if (!validarOrden(ej.lineas, ej.lineas)) error(donde, 'el orden correcto no se acepta');
    if (validarOrden(ej.lineas, [...ej.lineas].reverse())) error(donde, 'el orden invertido se acepta');
  } else if (ej.tipo === 'proyecto') {
    for (const v of ej.verificaciones) {
      try {
        new RegExp(v.patron, 'm');
      } catch (e) {
        error(donde, `regex inválida "${v.patron}"`);
      }
    }
    const inicio = { ...plantilla, ...ej.archivos };
    const final = { ...inicio, ...ej.solucion };
    const conSolucion = verificarArchivos(ej.verificaciones, final);
    conSolucion.forEach((r, i) => !r.ok && error(donde, `la solución NO pasa: "${ej.verificaciones[i].mensaje}"`));
    if (verificarArchivos(ej.verificaciones, inicio).every((r) => r.ok)) error(donde, 'el punto de partida ya aprueba el ejercicio');
    for (const archivo of ej.abrirArchivo.split(',')) {
      if (!(archivo in inicio)) error(donde, `abrirArchivo apunta a "${archivo}", que no existe en el proyecto`);
    }
    if (Object.keys(plantilla).length === 0) error(donde, 'ejercicio de proyecto pero el curso no tiene plantilla-proyecto/');
  } else if (ej.tipo === 'sql') {
    if (!ej.solucion?.trim() || !Array.isArray(ej.comprobaciones)) error(donde, 'ejercicio de SQL sin solución o sin comprobaciones');
    if (!ej.comprobaciones?.length && !ej.compararSalida) error(donde, 'ejercicio de SQL que no compara nada');
    revisionesSql.push({ donde, ejercicio: ej });
  } else if (ej.tipo === 'git') {
    if (!ej.solucion?.trim()) return error(donde, 'ejercicio de Git sin solución');
    const terminado = preparar(`${ej.preparacion ?? ''}\n${ej.solucion}`);
    corregirGit(terminado, ej).forEach((m) => error(donde, `la solución no aprueba: "${m}"`));
    if (!corregirGit(preparar(ej.preparacion), ej).length) error(donde, 'el punto de partida ya aprueba el ejercicio');
    revisarGit(`${donde} (preparación)`, ej.preparacion ?? '');
    revisarGit(`${donde} (solución)`, ej.solucion, ej.preparacion);
  } else if (ej.tipo === 'web') {
    if (!ej.comprobaciones?.length) return error(donde, 'ejercicio web sin comprobaciones');
    for (const n of Object.keys(ej.solucion)) if (!(n in ej.archivos)) error(donde, `la solución cambia ${n}, que no está en el ejercicio`);
    for (const c of ej.comprobaciones) if (!!c.prueba === !!c.tipos) error(donde, `la comprobación "${c.mensaje}" necesita prueba o tipos`);
    revisionesWeb.push({ donde, espera: 'aprueba', tarea: { ejercicio: ej, escrito: { ...ej.archivos, ...ej.solucion } } });
    revisionesWeb.push({ donde, espera: 'no aprueba', tarea: { ejercicio: ej, escrito: ej.archivos } });
  } else if (ej.tipo === 'terminal') {
    // Cada solución tiene que aprobar su propio paso, y un paso no puede resolverse con el comando de otro
    // (si dos pasos aceptan lo mismo se avisa: puede ser a propósito, como repetir docker ps).
    if (!Array.isArray(ej.pasos) || ej.pasos.length === 0) error(donde, 'terminal sin pasos');
    ej.pasos?.forEach((paso, i) => {
      const d = `${donde} paso ${i + 1}`;
      if (!paso.consigna?.trim()) error(d, 'sin consigna');
      if (!paso.soluciones?.length) return error(d, 'sin soluciones');
      for (const sol of paso.soluciones) if (!validarComando(paso.soluciones, sol).ok) error(d, `la solución "${sol}" no se acepta`);
      if (validarComando(paso.soluciones, '').ok) error(d, 'un comando vacío se acepta');
      ej.pasos.forEach((otro, j) => {
        if (j !== i && otro.soluciones?.some((sol) => validarComando(paso.soluciones, sol).ok)) {
          avisos.push(`${d}: acepta la solución del paso ${j + 1} (¿es a propósito?)`);
        }
      });
    });
  } else {
    error(donde, `tipo de ejercicio desconocido "${ej.tipo}"`);
  }
}

/** Los comandos que terminan en error tienen que ser a propósito: un conflicto o un push rechazado. */
function revisarGit(donde, guion, previo = '', aProposito = false) {
  const fallas = fallasDe(guion, previo).filter((f) => !/CONFLICT|\[rejected\]/.test(f.salida));
  if (!aProposito || fallas.some((f) => /^laboratorio:|command not found/.test(f.salida))) {
    fallas.forEach((f) => error(donde, `"${f.linea}" falla: ${f.salida.split('\n')[0]}`));
  }
}

function validarLeccion(cursoId, id, plantilla, versiones) {
  const ruta = join(raiz, cursoId, 'lecciones', `${id}.json`);
  const donde = `${cursoId}/${id}`;
  if (!existsSync(ruta)) return error(donde, 'el índice la nombra pero no existe el archivo');
  const l = leerJson(ruta);
  if (!l) return;
  if (l.id !== id) error(donde, `el id interno es "${l.id}"`);
  for (const campo of ['titulo', 'minutos', 'objetivo', 'explicacion', 'recursos', 'ejercicio', 'quiz']) {
    if (l[campo] === undefined) error(donde, `falta "${campo}"`);
  }
  if (l.minutos < 5 || l.minutos > 15) avisos.push(`${donde}: dura ${l.minutos} min (el objetivo es 5 a 15)`);
  validarBloques(donde, l.explicacion);
  if (PROYECTOS[cursoId]) validarContraProyecto(donde, l.explicacion, leerCarpetaDeCodigo(PROYECTOS[cursoId]));
  validarQuiz(donde, l.quiz);
  validarEjercicio(donde, l.ejercicio, plantilla);
  const ejecutables = l.explicacion.filter((b) => b.tipo === 'codigo' && b.ejecutable && b.lenguaje === 'sql');
  l.explicacion
    .filter((b) => b.tipo === 'codigo' && b.ejecutable && b.lenguaje in ARCHIVO_WEB)
    .forEach((b, i) =>
      revisionesWeb.push({
        donde: `${donde} ejemplo ${i + 1}`,
        espera: b.conErrores ? 'falla' : 'corre',
        tarea: { archivos: { [b.archivo ?? ARCHIVO_WEB[b.lenguaje]]: b.codigo, ...b.acompanan } },
      }),
    );
  let previo = '';
  l.explicacion
    .filter((b) => b.ejecutable && b.lenguaje === 'git')
    .forEach((b, i) => {
      if (b.preparacion) {
        revisarGit(`${donde} preparación del ejemplo ${i + 1}`, b.preparacion, previo);
        previo += b.preparacion + '\n';
      }
      revisarGit(`${donde} ejemplo ${i + 1}`, b.codigo, previo, b.conErrores);
      previo += b.codigo + '\n';
    });
  if (ejecutables.length) revisionesSql.push({ donde, bloques: ejecutables });
  const v = l.recursos?.video;
  if (v && (!/^[\w-]{11}$/.test(v.id) || !(v.fin > v.inicio))) error(donde, 'video con id o tramo inválido');
  if (!v && !l.recursos?.docs?.length) error(donde, 'no tiene ni video ni documentación');
  for (const d of l.recursos?.docs ?? []) if (!d.url.startsWith('https://')) error(donde, `doc sin https: ${d.url}`);
  for (const [versionId, variante] of Object.entries(l.variantes ?? {})) {
    if (!versiones.includes(versionId)) error(donde, `variante para versión inexistente "${versionId}"`);
    if (variante.explicacion) validarBloques(`${donde} (${versionId})`, variante.explicacion);
    if (variante.quiz) validarQuiz(`${donde} (${versionId})`, variante.quiz);
    if (variante.ejercicio) validarEjercicio(`${donde} (${versionId})`, variante.ejercicio, plantilla);
  }
  for (const b of l.explicacion) {
    for (const vId of b.soloVersiones ?? []) if (!versiones.includes(vId)) error(donde, `soloVersiones con versión inexistente "${vId}"`);
  }
}

const indice = leerJson(join(raiz, 'cursos.json')) ?? [];

for (const p of leerJson(join(raiz, 'programas.json')) ?? []) {
  const donde = `programa ${p.id}`;
  for (const id of p.cursos) {
    if (!indice.some((c) => c.id === id && c.estado === 'disponible')) error(donde, `el curso "${id}" no está disponible en cursos.json`);
  }
  if (p.pasos?.length !== p.cursos.length) error(donde, 'hace falta un paso por cada curso');
  if (!p.titulo || !p.descripcion || !p.logros?.length) error(donde, 'falta título, descripción o logros');
}

// Roadmaps: cada paso es un curso publicado o, si todavía no está, dice cómo se llama y por dónde ir avanzando.
const TEMAS = ['web', 'programacion', 'datos', 'ia', 'infra', 'seguridad', 'software', 'diseno', 'movil', 'juegos', 'matematica'];
const idsPrograma = new Set((leerJson(join(raiz, 'programas.json')) ?? []).map((p) => p.id));
const { roadmaps = [], preguntas = [] } = leerJson(join(raiz, 'roadmaps.json')) ?? {};
const idsRoadmap = new Set(roadmaps.map((r) => r.id));
if (idsRoadmap.size !== roadmaps.length) error('roadmaps.json', 'hay ids repetidos');
for (const r of roadmaps) {
  const donde = `roadmap ${r.id}`;
  const { archivo, autor, licencia, fuente } = r.foto ?? {};
  if (!archivo || !existsSync(join(raiz, archivo))) error(donde, 'falta la foto en contenido/roadmaps/');
  if (!autor || !licencia || !fuente?.startsWith('https://')) error(donde, 'la foto necesita autor, licencia y fuente');
  for (const campo of ['titulo', 'gancho', 'descripcion', 'color']) if (!r[campo]) error(donde, `falta ${campo}`);
  for (const campo of ['puestos', 'vaConVos', 'construis', 'dia', 'temas', 'etapas']) if (!r[campo]?.length) error(donde, `falta ${campo}`);
  if (r.programa && !idsPrograma.has(r.programa)) error(donde, `no existe el programa "${r.programa}"`);
  for (const t of r.temas ?? []) if (!TEMAS.includes(t)) error(donde, `tema desconocido "${t}"`);
  const vistos = new Set();
  for (const p of (r.etapas ?? []).flatMap((e) => e.pasos)) {
    if (vistos.has(p.id)) error(donde, `el paso "${p.id}" está dos veces`);
    vistos.add(p.id);
    if (!p.porque) error(donde, `el paso "${p.id}" no dice para qué sirve`);
    const publicado = indice.some((c) => c.id === p.id && c.estado !== 'proximamente');
    if (!publicado && (!p.titulo || !p.mientras?.url?.startsWith('https://'))) {
      error(donde, `"${p.id}" no es un curso publicado: necesita titulo y mientras.url`);
    }
  }
}
for (const p of preguntas) {
  for (const o of p.opciones) for (const id of o.suma) if (!idsRoadmap.has(id)) error('roadmaps.json', `la respuesta "${o.texto}" suma a "${id}", que no existe`);
}

// Carreras: sin fuente oficial no se publica, y un costo sin dato se marca como tal.
const { carreras = [], lugares = [], universidades = {}, fotos = {}, revisado, indice: indiceEntrevistas } = leerJson(join(raiz, 'carreras.json')) ?? {};
if (!/^\d{4}-\d{2}-\d{2}$/.test(revisado ?? '')) error('carreras.json', 'falta la fecha de revisión');
const enArgentina = ({ lat, lon }) => lat < -21 && lat > -56 && lon < -53 && lon > -74;
for (const l of lugares) if (!enArgentina(l)) error('carreras.json', `el lugar "${l.nombre}" no cae en Argentina`);
for (const [id, f] of Object.entries(fotos)) {
  if (!existsSync(join(raiz, f.archivo)) || !f.autor || !f.licencia || !f.fuente?.startsWith('https://')) error('carreras.json', `la foto "${id}" necesita archivo, autor, licencia y fuente`);
}
if (!indiceEntrevistas?.nombre || !indiceEntrevistas.fuente?.startsWith('https://') || !/^\d{4}-\d{2}-\d{2}$/.test(indiceEntrevistas.actualizado ?? '')) {
  error('carreras.json', 'el índice de entrevistas necesita nombre, fuente y fecha');
}
// El id sin la universidad es la dirección del detalle.
if (new Set(carreras.map((c) => c.id)).size !== carreras.length) error('carreras.json', 'hay ids repetidos');
if (new Set(carreras.map((c) => c.sigla + c.id.slice(c.id.indexOf('-')))).size !== carreras.length) error('carreras.json', 'dos carreras tienen la misma dirección');
for (const [sigla, u] of Object.entries(universidades)) {
  if (!u.nombre || !u.web?.startsWith('https://')) error('carreras.json', `a ${sigla} le falta el nombre o la página oficial`);
  if (!/^[a-z0-9 ]+$/i.test(sigla)) error('carreras.json', `la sigla "${sigla}" arma la dirección de su página: solo letras, números y espacios`);
  // Sin logo se muestra la sigla: pasa cuando el sitio de la universidad no nos deja bajarlo.
  if ((u.logo && !existsSync(join(raiz, u.logo))) || !/^#[0-9a-f]{6}$/.test(u.color ?? '')) error('carreras.json', `el logo de ${sigla} no existe o le falta el color`);
  const e = u.entrevistas;
  if (e && !(e.evaluados >= 10 && e.aprobados <= e.evaluados && e.desde <= e.hasta && e.hasta <= 100 && e.contratados >= 0)) {
    error('carreras.json', `los datos de entrevistas de ${sigla} no cierran`);
  }
  if (!carreras.some((c) => c.sigla === sigla)) error('carreras.json', `${sigla} no tiene ninguna carrera`);
}
for (const c of carreras) {
  const donde = `carrera ${c.id}`;
  const posgrado = ['especializacion', 'maestria', 'doctorado', 'postitulo'].includes(c.tipo);
  if (!posgrado && !['tecnicatura', 'analista', 'corta', 'licenciatura', 'ingenieria', 'profesional'].includes(c.tipo)) error(donde, `tipo de título desconocido "${c.tipo}"`);
  if (!universidades[c.sigla]) error(donde, `falta ${c.sigla} en "universidades"`);
  if (/^https:\/\/[^/]+\/?$/.test(c.web ?? '')) error(donde, 'el enlace tiene que ir a la carrera, no a la portada de la universidad');
  for (const campo of ['titulo', 'universidad', 'sigla', 'anios']) if (!c[campo]) error(donde, `falta ${campo}`);
  for (const url of [c.web, c.plan?.fuente]) if (!url?.startsWith('https://')) error(donde, 'falta la página oficial o el plan');
  if (!['publica', 'privada'].includes(c.gestion)) error(donde, 'gestion tiene que ser publica o privada');
  if (!['presencial', 'distancia', 'ambas', 'consultar'].includes(c.modalidad)) error(donde, 'modalidad desconocida');
  if (!c.sede || [c.sede, ...(c.otrasSedes ?? [])].some((s) => !s.ciudad || !enArgentina(s))) error(donde, 'una sede no cae en Argentina');
  const r = c.real;
  if (r && !(r.fuente?.startsWith('https://') && r.detalle && (r.desde ?? r.promedio) <= r.promedio && r.promedio <= (r.hasta ?? r.promedio))) {
    error(donde, 'la duración real necesita fuente, detalle y un promedio dentro del rango');
  }
  const { tipo, monto, vigencia, fuente, nota } = c.costo ?? {};
  if (tipo === 'consultar' ? !nota : !['gratuita', 'mensual'].includes(tipo) || !fuente?.startsWith('https://')) error(donde, 'el costo necesita fuente o, si no hay dato, una nota');
  if (tipo === 'mensual' && !(monto > 0 && vigencia)) error(donde, 'la cuota necesita monto y de cuándo es');
  const nombres = (c.materias ?? []).map(([nombre]) => nombre);
  // Sin materias, el detalle dice que todavía no las cargamos. Con unas pocas parecería que el plan es ese.
  if (nombres.length && nombres.length < (posgrado ? 3 : 5)) error(donde, 'el plan está incompleto: van todas las materias o ninguna');
  if (!/^[a-z0-9]+-[a-z0-9-]+$/.test(c.id)) error(donde, 'el id arma la dirección: universidad-carrera, sin acentos ni espacios');
  if (c.foto && !fotos[c.foto]) error(donde, `la foto "${c.foto}" no está en "fotos"`);
  const etapas = c.plan?.etapas;
  if (etapas && etapas.reduce((n, e) => n + e[2], 0) !== nombres.length) error(donde, 'las etapas del plan no suman la cantidad de materias');
  // El año 0 junta lo que el plan pide sin ubicarlo en un año (inglés, práctica, tesis): va último y nunca solo.
  const orden = etapas?.map(([anio]) => anio || 8);
  if (etapas?.some(([anio, cuatri], i) => anio < 0 || anio > 7 || cuatri < 0 || cuatri > 3 || (i ? orden[i] < orden[i - 1] : !anio))) error(donde, 'las etapas del plan están desordenadas');
  if (new Set(nombres).size !== nombres.length) error(donde, 'hay materias repetidas');
  for (const t of (c.materias ?? []).flatMap(([, ...temas]) => temas)) if (!TEMAS.includes(t)) error(donde, `tema desconocido "${t}"`);
}
const basesSql = new Map();
for (const { id: cursoId, logo, estado } of indice) {
  if (logo && !existsSync(join(raiz, logo))) error(cursoId, `el logo "${logo}" no existe en contenido/`);
  // Los cursos anunciados todavía no tienen curso.json ni lecciones.
  if (estado === 'proximamente') continue;
  const curso = leerJson(join(raiz, cursoId, 'curso.json'));
  if (!curso) continue;
  // El logo de curso.json lo usa la barra superior: la ruta es relativa a contenido/, como en cursos.json.
  if (curso.logo && !existsSync(join(raiz, curso.logo))) error(cursoId, `el logo de curso.json "${curso.logo}" no existe en contenido/`);
  if (curso.baseSql) {
    const rutaBase = join(raiz, cursoId, curso.baseSql);
    if (existsSync(rutaBase)) basesSql.set(cursoId, readFileSync(rutaBase, 'utf8'));
    else error(cursoId, `no existe la base SQL "${curso.baseSql}"`);
  }
  const plantilla = leerCarpeta(join(raiz, cursoId, 'plantilla-proyecto'));
  const versiones = curso.versiones.map((v) => v.id);
  const todas = new Set(curso.versiones.flatMap((v) => v.niveles.flatMap((n) => n.lecciones)));
  for (const v of curso.versiones) {
    const ids = v.niveles.flatMap((n) => n.lecciones);
    if (new Set(ids).size !== ids.length) error(`${cursoId}/${v.id}`, 'hay lecciones repetidas en el recorrido');
  }
  for (const id of todas) validarLeccion(cursoId, id, plantilla, versiones);
  for (const c of curso.proyectoFinal.criterios) {
    if (c.leccion && !todas.has(c.leccion)) error(`${cursoId}/proyecto`, `el criterio "${c.id}" apunta a la lección inexistente "${c.leccion}"`);
  }
  validarBloques(`${cursoId}/instalacion`, curso.instalacion);
  const sobrantes = readdirSync(join(raiz, cursoId, 'lecciones')).map((f) => f.replace(/\.json$/, '')).filter((f) => !todas.has(f));
  if (sobrantes.length) avisos.push(`${cursoId}: lecciones que ningún recorrido usa: ${sobrantes.join(', ')}`);
  console.log(`${cursoId}: ${todas.size} lecciones revisadas`);
}

// ---- SQL: cada ejemplo ejecutable corre sin errores (salvo los marcados conErrores) y cada
// ejercicio aprueba con su solución y NO aprueba con el código inicial. ----
if (revisionesSql.length) {
  const db = await abrirPostgres();
  for (const r of revisionesSql) {
    const base = basesSql.get(r.donde.split('/')[0]) ?? '';
    if (r.bloques) {
      for (let i = 0; i < r.bloques.length; i++) {
        await reiniciar(db, base);
        for (const previo of r.bloques.slice(0, i)) await ejecutarScript(db, previo.codigo);
        const resultado = await ejecutarScript(db, r.bloques[i].codigo);
        const fallas = resultado.filter((x) => x.error);
        const d = `${r.donde} ejemplo SQL ${i + 1}`;
        if (fallas.length && !r.bloques[i].conErrores) error(d, `falla: ${fallas[0].error} (en: ${fallas[0].sentencia.slice(0, 60)})`);
        if (!fallas.length && r.bloques[i].conErrores) error(d, 'está marcado conErrores pero no falla');
      }
    } else {
      const ej = r.ejercicio;
      await reiniciar(db, base);
      if (ej.preparacion) {
        const prep = (await ejecutarScript(db, ej.preparacion)).find((x) => x.error);
        if (prep) error(r.donde, `la preparación falla: ${prep.error}`);
      }
      // Un error en la solución es un descuido, salvo que la propia solución se recupere después
      // (un ROLLBACK TO SAVEPOINT más adelante, como en los ejercicios de savepoints).
      const pasos = await ejecutarScript(db, ej.solucion);
      const i = pasos.findIndex((x) => x.error);
      if (i >= 0 && !pasos.slice(i + 1).some((x) => /^rollback\s+to\b/i.test(x.sentencia))) {
        error(r.donde, `la solución falla: ${pasos[i].error}`);
      }
      for (const c of ej.comprobaciones) {
        const [res] = await ejecutarScript(db, c.consulta);
        if (res?.error) error(r.donde, `la comprobación "${c.mensaje}" falla: ${res.error}`);
      }
      const datos = {
        base,
        preparacion: ej.preparacion,
        solucion: ej.solucion,
        comprobaciones: ej.comprobaciones,
        compararSalida: ej.compararSalida,
      };
      // La solución contra sí misma tiene que aprobar: atrapa comprobaciones que dependen de now(),
      // random() o de un orden de filas que no está fijado.
      const consigo = await corregirSql(db, { ...datos, escrito: ej.solucion });
      consigo.forEach((x) => !x.ok && error(r.donde, `la solución no aprueba contra sí misma: "${x.mensaje}"`));
      const conInicial = await corregirSql(db, { ...datos, escrito: ej.inicial });
      if (conInicial.every((x) => x.ok)) error(r.donde, 'el código inicial ya aprueba el ejercicio');
    }
  }
  console.log(`SQL: ${revisionesSql.length} revisiones corridas en PostgreSQL`);
}

// ---- Web: cada ejemplo corre sin errores (salvo los marcados conErrores), y cada ejercicio aprueba con
// su solución y NO aprueba como viene. ----
if (revisionesWeb.length) {
  const corrida = await correrEnNavegador(revisionesWeb.map((r) => r.tarea));
  if (!corrida) {
    const falta = 'no encontré Chrome ni Edge para correr los ejercicios web (poné la ruta en la variable NAVEGADOR)';
    if (process.env.CI) error('web', falta);
    else avisos.push(falta);
  } else {
    corrida.faltan.forEach((url) => error('web', `un ejemplo pide un archivo que no existe: ${url}`));
    revisionesWeb.forEach(({ donde, espera }, i) => {
      const { mal, fallas } = corrida.resultados[i];
      if (espera === 'aprueba') mal.forEach((m) => error(donde, `la solución no aprueba: "${m}"`));
      if (espera === 'no aprueba' && !mal.length) error(donde, 'el punto de partida ya aprueba el ejercicio');
      if (espera === 'corre') fallas.forEach((f) => error(donde, `falla: ${f}`));
      if (espera === 'falla' && !fallas.length) error(donde, 'está marcado conErrores pero no falla');
    });
    // Con --salidas se ve lo que escribe cada ejemplo en la consola, para revisarlo a mano.
    if (process.argv.includes('--salidas')) {
      revisionesWeb.forEach(({ donde }, i) => corrida.resultados[i].consola?.length && console.log(`-- ${donde}\n${corrida.resultados[i].consola.join('\n')}`));
    }
    console.log(`Web: ${revisionesWeb.length} revisiones corridas en el navegador`);
  }
}

avisos.forEach((a) => console.warn('AVISO  ' + a));
errores.forEach((e) => console.error('ERROR  ' + e));
if (errores.length) {
  console.error(`\n${errores.length} error(es) en el contenido.`);
  process.exit(1);
}
console.log('Contenido OK.');
