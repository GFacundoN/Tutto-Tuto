// Después de compilar, escribe una página HTML por pantalla (dist/…/angular/leccion/signals.html, etc.).
// Todas arrancan la misma app; lo que cambia es el título, la descripción y la imagen que ven los buscadores
// y las vistas previas de WhatsApp, LinkedIn o Slack. Además, así un enlace directo a una lección funciona en
// GitHub Pages, que no sabe redirigir las rutas de una app de una sola página.
//
//   SITIO=https://usuario.github.io/repo/ node scripts/armar-paginas.mjs
//
// Sin SITIO no se escriben las direcciones completas (canonical, og:url, og:image) ni el sitemap.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const salida = fileURLToPath(new URL('../dist/motor/browser', import.meta.url));
const contenido = fileURLToPath(new URL('../../contenido', import.meta.url));
const sitio = process.env.SITIO ? process.env.SITIO.replace(/\/*$/, '/') : '';
const base = readFileSync(join(salida, 'index.html'), 'utf8');
const leer = (ruta) => JSON.parse(readFileSync(join(contenido, ruta), 'utf8'));

const escapar = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** El texto de las lecciones sin las marcas de markdown. */
const plano = (md) => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '');

function reemplazar(html, buscado, nuevo) {
  if (!buscado.test(html)) throw new Error(`index.html no tiene ${buscado}`);
  return html.replace(buscado, () => nuevo);
}

function escribir(ruta, { titulo, descripcion, imagen = 'compartir/tutto-tuto.png', cuerpo = '', indexar = true }) {
  const t = escapar(titulo);
  const d = escapar(plano(descripcion));
  const etiquetas = [
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Tutto-Tuto">`,
    `<meta property="og:locale" content="es_AR">`,
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    ...(sitio
      ? [
          `<link rel="canonical" href="${sitio}${ruta}">`,
          `<meta property="og:url" content="${sitio}${ruta}">`,
          `<meta property="og:image" content="${sitio}${imagen}">`,
          `<meta property="og:image:width" content="1200">`,
          `<meta property="og:image:height" content="630">`,
          `<meta name="twitter:card" content="summary_large_image">`,
        ]
      : []),
    ...(indexar ? [] : [`<meta name="robots" content="noindex">`]),
  ];
  let html = reemplazar(base, /<title>[^<]*<\/title>/, `<title>${t}</title>`);
  html = reemplazar(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${d}">\n  ${etiquetas.join('\n  ')}`);
  html = reemplazar(
    html,
    /<noscript id="sin-js">[\s\S]*?<\/noscript>/,
    `<noscript id="sin-js"><h1>${t}</h1><p>${d}</p>${cuerpo}<p>Para practicar necesitás activar JavaScript.</p></noscript>`,
  );
  const archivo = join(salida, ruta ? `${ruta}.html` : 'index.html');
  mkdirSync(dirname(archivo), { recursive: true });
  writeFileSync(archivo, html);
  if (indexar) indexadas.push(ruta);
}

const indexadas = [];
const enlace = (ruta, texto) => `<li><a href="${ruta}">${escapar(texto)}</a></li>`;
const cursos = leer('cursos.json').filter((c) => c.estado !== 'proximamente');

escribir('', {
  titulo: 'Tutto-Tuto: cursos de programación interactivos y gratis',
  descripcion: `Aprendé ${cursos.map((c) => c.titulo).join(', ')} en lecciones de 10 minutos: explicación corta, video, ejercicio que se corrige solo y quiz. En español y sin registrarte.`,
  cuerpo: `<ul>${cursos.map((c) => enlace(c.id, c.titulo)).join('')}</ul>`,
});
for (const p of leer('programas.json')) {
  const propia = `compartir/${p.id}.png`;
  escribir(`programa/${p.id}`, {
    titulo: `${p.titulo}: programa interactivo y gratis | Tutto-Tuto`,
    descripcion: p.descripcion,
    imagen: existsSync(join(salida, propia)) ? propia : undefined,
    cuerpo: `<ol>${p.cursos.map((id) => enlace(id, cursos.find((c) => c.id === id).titulo)).join('')}</ol>`,
  });
}
const { roadmaps } = leer('roadmaps.json');
escribir('roadmaps', {
  titulo: 'Roadmaps de programación: qué aprender para cada trabajo | Tutto-Tuto',
  descripcion: `Caminos paso a paso para ser ${roadmaps.map((r) => r.puestos[0].toLowerCase()).slice(0, 5).join(', ')} y más. Con cursos gratis en español y un test para elegir.`,
  cuerpo: `<ul>${roadmaps.map((r) => enlace(`roadmaps/${r.id}`, r.titulo)).join('')}</ul>`,
});
for (const r of roadmaps) {
  escribir(`roadmaps/${r.id}`, {
    titulo: `Roadmap de ${r.titulo}: qué aprender y en qué orden | Tutto-Tuto`,
    descripcion: `${r.gancho} ${r.descripcion}`,
    cuerpo: `<ol>${r.etapas
      .flatMap((e) => e.pasos)
      .map((p) => {
        const curso = cursos.find((c) => c.id === p.id);
        return curso ? enlace(curso.id, curso.titulo) : `<li>${escapar(p.titulo)}</li>`;
      })
      .join('')}</ol>`,
  });
}
const { carreras, universidades } = leer('carreras.json');
escribir('carreras', {
  titulo: 'Carreras de programación y tecnología en universidades argentinas | Tutto-Tuto',
  descripcion:
    'Compará carreras de informática, programación, inteligencia artificial, ciberseguridad y videojuegos por precio, cercanía, duración y materias relacionadas.',
  cuerpo: `<ul>${carreras.map((c) => `<li>${escapar(`${c.titulo}, ${c.universidad}`)}</li>`).join('')}</ul>`,
});
for (const [sigla, u] of Object.entries(universidades)) {
  // Las mismas reglas que rutaDeUniversidad() y rutaDeCarrera() en la app.
  const ruta = `carreras/${sigla.toLowerCase().replace(/ /g, '-')}`;
  const suyas = [...carreras.filter((c) => c.sigla === sigla), ...(u.otras ? leer(`${ruta}.json`).carreras : [])];
  const rutaDe = (c) => `${ruta}/${c.id.slice(c.id.indexOf('-') + 1)}`;
  escribir(ruta, {
    titulo: `Carreras${u.otras ? '' : ' de tecnología'} en ${u.nombre}${u.nombre.includes(sigla) ? '' : ` (${sigla})`} | Tutto-Tuto`,
    descripcion: `${suyas.map((c) => c.titulo).slice(0, 4).join(', ')}${suyas.length > 4 ? ' y más' : ''}: duración, costo, modalidad y materias del plan oficial.`,
    cuerpo: `<ul>${suyas.map((c) => enlace(rutaDe(c), c.titulo)).join('')}</ul>`,
  });
  for (const c of suyas) {
    escribir(rutaDe(c), {
      titulo: `${c.titulo} en ${sigla}: plan de estudios | Tutto-Tuto`,
      descripcion: `${c.titulo} en ${u.nombre}: ${c.materias.length ? `las ${c.materias.length} materias del plan, ` : ''}duración, costo y modalidad.`,
      cuerpo: `<ul>${c.materias.map(([m]) => `<li>${escapar(m)}</li>`).join('')}</ul>`,
    });
  }
}
escribir('logros', { titulo: 'Tus logros | Tutto-Tuto', descripcion: 'Los logros que ganaste aprendiendo.', indexar: false });
escribir('laboratorio', {
  titulo: 'Laboratorio de Git: probá comandos y mirá el historial en vivo',
  descripcion:
    'Una terminal de Git en el navegador que dibuja las ramas y los commits mientras escribís. Con escenarios de conflictos, rebase y trabajo en equipo, y sin instalar nada.',
});
escribir('privacidad', { titulo: 'Privacidad | Tutto-Tuto', descripcion: 'Qué datos guarda Tutto-Tuto y cómo borrarlos.', indexar: false });
escribir('404', { titulo: 'Tutto-Tuto', descripcion: 'Cursos de programación interactivos y gratis.', indexar: false });

for (const resumen of cursos) {
  const curso = leer(`${resumen.id}/curso.json`);
  const propia = `compartir/${resumen.id}.png`;
  const imagen = existsSync(join(salida, propia)) ? propia : undefined;
  const lecciones = [...new Set(curso.versiones.flatMap((v) => v.niveles.flatMap((n) => n.lecciones)))].map((id) =>
    leer(`${resumen.id}/lecciones/${id}.json`),
  );
  escribir(resumen.id, {
    titulo: `Curso de ${curso.titulo} interactivo y gratis | Tutto-Tuto`,
    descripcion: curso.descripcion,
    imagen,
    cuerpo: `<ol>${lecciones.map((l) => enlace(`${resumen.id}/leccion/${l.id}`, l.titulo)).join('')}</ol>`,
  });
  escribir(`${resumen.id}/referencia`, {
    titulo: `Hoja de referencia de ${curso.titulo} | Tutto-Tuto`,
    descripcion: `Lo que más se usa de ${curso.versionHerramienta ?? curso.titulo}, en una sola página para consultar o imprimir.`,
    imagen,
  });
  for (const [ruta, nombre] of [['empezar', 'Elegí cómo aprender'], ['instalacion', 'Instalación'], ['repaso', 'Repaso rápido'], ['proyecto', 'Proyecto final']]) {
    escribir(`${resumen.id}/${ruta}`, { titulo: `${nombre} | ${curso.titulo}`, descripcion: curso.descripcion, imagen, indexar: false });
  }
  for (const l of lecciones) {
    escribir(`${resumen.id}/leccion/${l.id}`, {
      titulo: `${l.titulo} | ${curso.titulo}`,
      descripcion: `Aprendé a ${l.objetivo}`,
      imagen,
      cuerpo: l.explicacion
        .map((b) => (b.codigo ? `<pre>${escapar(b.codigo)}</pre>` : b.md ? `<p>${escapar(plano(b.md))}</p>` : ''))
        .join(''),
    });
  }
}

if (sitio) {
  const urls = indexadas.map((r) => `  <url><loc>${sitio}${r}</loc></url>`).join('\n');
  writeFileSync(
    join(salida, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
  writeFileSync(join(salida, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${sitio}sitemap.xml\n`);
}
console.log(`${indexadas.length} páginas para buscadores${sitio ? ` en ${sitio}` : ' (sin SITIO: no hay sitemap)'}`);
