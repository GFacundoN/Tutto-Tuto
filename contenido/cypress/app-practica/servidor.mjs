// App de práctica del curso de Cypress: un servidor chico, sin dependencias.
// Sirve la página y una API de tareas que guarda todo en memoria (al reiniciarlo, vuelve a empezar).
//   npm start  →  http://localhost:3000   (ana@equipo.com / clave123)
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const PUERTO = 3000;
const USUARIO = { email: 'ana@equipo.com', clave: 'clave123', nombre: 'Ana' };
const TOKEN = 'token-de-ana';
const INICIALES = [
  { id: 1, titulo: 'Revisar el PR de login', prioridad: 'alta', hecha: false },
  { id: 2, titulo: 'Actualizar el README', prioridad: 'baja', hecha: true },
  { id: 3, titulo: 'Corregir el filtro de turnos', prioridad: 'media', hecha: false },
];

let tareas = structuredClone(INICIALES);
let proximoId = 4;

const leerCuerpo = async (req) => {
  let texto = '';
  for await (const parte of req) texto += parte;
  return texto ? JSON.parse(texto) : {};
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const json = (estado, datos) => {
    res.writeHead(estado, { 'Content-Type': 'application/json' });
    res.end(datos === undefined ? '' : JSON.stringify(datos));
  };

  try {
    if (pathname === '/api/login' && req.method === 'POST') {
      const { email, clave } = await leerCuerpo(req);
      const ok = email === USUARIO.email && clave === USUARIO.clave;
      return ok ? json(200, { token: TOKEN, nombre: USUARIO.nombre }) : json(401, { mensaje: 'Email o clave incorrectos' });
    }

    // Solo para tests: deja los datos como al principio. Una app real no tiene esto en producción.
    if (pathname === '/api/test/reiniciar' && req.method === 'POST') {
      tareas = structuredClone(INICIALES);
      proximoId = 4;
      return json(200, tareas);
    }

    if (pathname.startsWith('/api/tareas')) {
      if (req.headers.authorization !== `Bearer ${TOKEN}`) return json(401, { mensaje: 'Falta iniciar sesión' });
      const id = Number(pathname.split('/')[3]);
      if (req.method === 'GET') return json(200, tareas);
      if (req.method === 'POST') {
        const { titulo, prioridad = 'media' } = await leerCuerpo(req);
        if (!titulo || titulo.trim().length < 3) return json(400, { mensaje: 'El título necesita al menos 3 letras' });
        const nueva = { id: proximoId++, titulo: titulo.trim(), prioridad, hecha: false };
        tareas.push(nueva);
        return json(201, nueva);
      }
      const tarea = tareas.find((t) => t.id === id);
      if (!tarea) return json(404, { mensaje: 'No existe esa tarea' });
      if (req.method === 'PATCH') return json(200, Object.assign(tarea, await leerCuerpo(req)));
      if (req.method === 'DELETE') {
        tareas = tareas.filter((t) => t.id !== id);
        return json(204);
      }
    }

    if (pathname.startsWith('/api/')) return json(404, { mensaje: 'No existe esa ruta' });

    // Cualquier otra ruta devuelve la página: el JavaScript decide si muestra el login o las tareas.
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(await readFile(new URL('./index.html', import.meta.url)));
  } catch (error) {
    json(500, { mensaje: error.message });
  }
}).listen(PUERTO, () => console.log(`App de práctica en http://localhost:${PUERTO}`));
