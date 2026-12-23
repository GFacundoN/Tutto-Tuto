// Escena 3D del home con Three.js puro (sin Angular): los logos oficiales de los cursos, en relieve,
// flotando dispersos en el aire entre partículas de luz, como en una atmósfera. Al pasar el mouse
// por uno, se agranda un poco; con un clic se entra al curso.
// Se importa con import() dinámico desde el componente: así Three.js queda en un chunk aparte que
// solo se descarga en el home y después de dibujar la página.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Shape,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

/** Lo que la escena necesita saber de cada curso: uno por logo. */
export interface LogoCurso {
  /** Texto del SVG del logo (ya descargado por el componente). */
  svg: string;
  disponible: boolean;
}

/** Colores del tema del sitio: la luz de contorno, las partículas y los cursos que todavía no están. */
export interface Paleta {
  acento: string;
  apagado: string;
}

export interface OpcionesEscena {
  /** El canvas es más grande que su caja (para que los logos no se corten al girar)... */
  canvas: HTMLCanvasElement;
  /** ...por eso los eventos del puntero se escuchan en la caja, que es lo que se ve como "el hero". */
  superficie: HTMLElement;
  logos: LogoCurso[];
  paleta: Paleta;
  movimientoReducido: boolean;
  /** El logo bajo el puntero (o null) y su posición en pantalla, para mostrar la etiqueta. */
  alResaltar: (indice: number | null, x: number, y: number) => void;
  /** Clic en un logo. */
  alElegir: (indice: number) => void;
}

export interface EscenaHero {
  cambiarPaleta(paleta: Paleta): void;
  reanudar(): void;
  pausar(): void;
  destruir(): void;
}

/** Tamaño de cada logo (su lado más largo), en unidades de la escena. */
const TAMANO = 1.2;

/** Cuánto sobresale el canvas de la caja donde se puede apuntar (el 132% de hero-3d.css). */
const SOBRANTE = 1.32;
/** Lugar libre que se busca dejar entre dos logos. */
const AIRE = 0.4;

/**
 * Desde dónde parte cada logo: a otra altura, a otra distancia del centro y a 137,5° del anterior (el
 * ángulo áureo nunca se repite, así que no se arman columnas). Después separar() les da aire.
 */
function lugar(i: number, total: number): Vector3 {
  const angulo = i * Math.PI * (3 - Math.sqrt(5));
  const radio = [2.2, 1.3, 1.8][i % 3];
  const alto = total > 1 ? 1.75 - (i * 3.5) / (total - 1) : 0;
  return new Vector3(Math.sin(angulo) * radio, alto, Math.cos(angulo) * radio);
}

export function crearEscena(op: OpcionesEscena): EscenaHero {
  const renderer = new WebGLRenderer({ canvas: op.canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  // Más de 2x de densidad no se nota y multiplica el trabajo de la GPU.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;

  const escena = new Scene();
  // Reflejos de "estudio" generados por código: no se descarga ningún archivo HDR.
  const pmrem = new PMREMGenerator(renderer);
  const ambiente = new RoomEnvironment();
  escena.environment = pmrem.fromScene(ambiente, 0.04).texture;
  escena.environmentIntensity = 0.75;
  ambiente.dispose();

  // Luz principal arriba a la izquierda, y una de contorno con el color de acento del sitio desde atrás:
  // le da al relieve el mismo brillo índigo que los focos de luz del fondo de la página.
  const principal = new DirectionalLight('#ffffff', 1.6);
  principal.position.set(-3, 4, 5);
  const contorno = new DirectionalLight(op.paleta.acento, 3);
  contorno.position.set(2, 1.5, -4);
  escena.add(principal, contorno);

  const camara = new PerspectiveCamera(32, 1, 0.1, 50);
  camara.position.set(0, 0, 11);

  // El giro de la "atmósfera": las partículas van adentro y los logos lo siguen desde separar().
  const mundo = new Group();
  escena.add(mundo);

  // Con más de seis cursos los logos se achican: la superficie que ocupan entre todos no cambia.
  const escala = Math.min(1, Math.sqrt(5 / op.logos.length));

  const piezas = op.logos.map((logo, i) => {
    const pieza = crearLogo(logo, op.paleta);
    const base = lugar(i, op.logos.length);
    pieza.position.copy(base);
    pieza.userData['indice'] = i;
    pieza.userData['base'] = base;
    pieza.userData['foco'] = 0;
    pieza.userData['giro'] = (i % 2 ? 1 : -1) * (0.25 + (i % 3) * 0.1);
    escena.add(pieza);
    return pieza;
  });
  /** Dónde está cada logo y cuánto se corrió para no taparse con otro, medido como se ve en pantalla. */
  const vistas = piezas.map(() => ({ lugar: new Vector3(), x: 0, y: 0, radio: 0, corrimiento: new Vector2() }));

  // ---- Partículas: polvo de luz del color de acento, a distintas profundidades ----
  const cantidad = 220;
  const posiciones = new Float32Array(cantidad * 3);
  for (let i = 0; i < cantidad; i++) {
    posiciones.set([(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, -Math.random() * 6 + 1.5], i * 3);
  }
  const geoPolvo = new BufferGeometry();
  geoPolvo.setAttribute('position', new BufferAttribute(posiciones, 3));
  const matPolvo = new PointsMaterial({
    color: op.paleta.acento,
    size: 0.09,
    map: texturaPunto(),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const polvo = new Points(geoPolvo, matPolvo);
  mundo.add(polvo);

  // Partículas enanas: muchas, chiquitas y tenues, en una caja más grande. Se mueven más lento que el
  // resto: esa diferencia de velocidad es la que da sensación de profundidad, como polvo en el aire.
  const cantidadEnanas = 700;
  const posEnanas = new Float32Array(cantidadEnanas * 3);
  for (let i = 0; i < cantidadEnanas; i++) {
    posEnanas.set([(Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, -Math.random() * 9 + 2.5], i * 3);
  }
  const geoEnanas = new BufferGeometry();
  geoEnanas.setAttribute('position', new BufferAttribute(posEnanas, 3));
  const matEnanas = new PointsMaterial({
    color: op.paleta.acento,
    size: 0.028,
    map: matPolvo.map,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const enanas = new Points(geoEnanas, matEnanas);
  mundo.add(enanas);

  // ---- Interacción ----
  // Arrastrar gira toda la atmósfera (con inercia al soltar); pasar el mouse por un logo lo agranda;
  // un clic sin arrastrar lo elige; además el puntero inclina apenas la escena (parallax).
  const raycaster = new Raycaster();
  const puntero = new Vector2(2, 2);
  const inclinacion = new Vector2();
  const parallax = new Vector2();
  let resaltado = -1;
  let arrastrando = false;
  let movio = 0;
  let ultimoX = 0;
  let ultimoY = 0;
  let giroY = 0;
  let giroX = 0;
  let velocidadY = 0;
  let velocidadX = 0;

  const canvas = op.canvas;
  const superficie = op.superficie;
  const alBajar = (e: PointerEvent) => {
    arrastrando = true;
    movio = 0;
    ultimoX = e.clientX;
    ultimoY = e.clientY;
    apuntar(e); // al tocar con el dedo no hay un movimiento previo
    superficie.setPointerCapture(e.pointerId);
    superficie.style.cursor = 'grabbing';
  };
  const apuntar = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  const alMover = (e: PointerEvent) => {
    apuntar(e);
    inclinacion.copy(puntero);
    if (arrastrando) {
      const dx = e.clientX - ultimoX;
      const dy = e.clientY - ultimoY;
      movio += Math.abs(dx) + Math.abs(dy);
      velocidadY = dx * 0.006;
      velocidadX = dy * 0.004;
      giroY += velocidadY;
      giroX = limitar(giroX + velocidadX, -0.45, 0.45);
      ultimoX = e.clientX;
      ultimoY = e.clientY;
    }
    pedirCuadro();
  };
  const alSoltar = (e: PointerEvent) => {
    if (!arrastrando) return;
    arrastrando = false;
    if (superficie.hasPointerCapture(e.pointerId)) superficie.releasePointerCapture(e.pointerId);
    // Casi sin movimiento = fue un clic: abre el curso que estaba bajo el puntero.
    if (movio < 6) {
      velocidadY = velocidadX = 0;
      const i = tocado();
      if (i >= 0) op.alElegir(i);
    }
    resaltado = -2; // fuerza a recalcular el cursor en el próximo cuadro
    pedirCuadro();
  };
  const alSalir = () => {
    if (arrastrando) return;
    puntero.set(2, 2);
    inclinacion.set(0, 0);
    pedirCuadro();
  };
  superficie.addEventListener('pointerdown', alBajar);
  superficie.addEventListener('pointermove', alMover);
  superficie.addEventListener('pointerup', alSoltar);
  superficie.addEventListener('pointercancel', alSoltar);
  superficie.addEventListener('pointerleave', alSalir);

  /**
   * Ubica cada logo según el giro y los hace esquivarse: los que quedan muy cerca en pantalla se empujan
   * de a poco, y cuando dejan de estorbarse vuelven a su lugar. Así, gire como gire la escena, ninguno
   * tapa a otro y todos quedan adentro de la caja. Devuelve cuánto se movió el que más se corrió.
   */
  function separar(t: number | null): number {
    const distancia = camara.position.z;
    const medioAlto = (Math.tan((camara.fov * Math.PI) / 360) * distancia) / SOBRANTE;
    const medioAncho = medioAlto * camara.aspect;
    const antes = vistas.map((v) => v.corrimiento.clone());

    vistas.forEach((v, i) => {
      v.lugar.copy(piezas[i].userData['base'] as Vector3);
      if (t !== null) {
        // Flotan: cada uno con su ritmo, como suspendidos en el aire.
        v.lugar.x += Math.cos(t * 0.5 + i * 1.3) * 0.06;
        v.lugar.y += Math.sin(t * 0.7 + i * 1.9) * 0.12;
      }
      v.lugar.applyEuler(mundo.rotation);
      const cerca = distancia / (distancia - v.lugar.z); // lo cercano se ve más grande y más afuera
      v.radio = TAMANO * escala * 0.55 * cerca;
      v.corrimiento.multiplyScalar(0.97);
      v.x = v.lugar.x * cerca + v.corrimiento.x;
      v.y = v.lugar.y * cerca + v.corrimiento.y;
    });

    for (let i = 0; i < vistas.length; i++) {
      for (let j = 0; j < i; j++) {
        const [a, b] = [vistas[i], vistas[j]];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const falta = a.radio + b.radio + AIRE - d;
        if (falta <= 0) continue;
        const empuje = (falta * 0.12) / d;
        a.x += dx * empuje;
        a.y += dy * empuje;
        b.x -= dx * empuje;
        b.y -= dy * empuje;
      }
    }

    let mayor = 0;
    vistas.forEach((v, i) => {
      const topeX = medioAncho - v.radio;
      const topeY = medioAlto - v.radio;
      v.x += (limitar(v.x, -topeX, topeX) - v.x) * 0.15;
      v.y += (limitar(v.y, -topeY, topeY) - v.y) * 0.15;
      const cerca = distancia / (distancia - v.lugar.z);
      v.corrimiento.set(v.x - v.lugar.x * cerca, v.y - v.lugar.y * cerca);
      mayor = Math.max(mayor, v.corrimiento.distanceTo(antes[i]));
    });
    return mayor;
  }

  /** Qué logo está bajo el puntero (o -1). */
  function tocado(): number {
    raycaster.setFromCamera(puntero, camara);
    const toque = raycaster.intersectObjects(piezas, true)[0];
    if (!toque) return -1;
    let o = toque.object;
    while (o.parent && o.userData['indice'] === undefined) o = o.parent;
    return o.userData['indice'] as number;
  }

  // ---- Tamaño: el canvas sigue al contenedor ----
  const ajustar = () => {
    const { clientWidth: ancho, clientHeight: alto } = canvas;
    if (!ancho || !alto) return;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    // En pantallas angostas alejamos la cámara para que entren todos.
    camara.position.z = ancho / alto < 0.9 ? 14 : 11;
    camara.updateProjectionMatrix();
    pedirCuadro();
  };
  const observador = new ResizeObserver(ajustar);
  observador.observe(canvas);

  // ---- Bucle de dibujo: solo corre mientras está en pantalla ----
  let activa = false;
  let idCuadro = 0;
  const inicio = performance.now();
  const proyectada = new Vector3();

  function pedirCuadro() {
    if (activa && !idCuadro) idCuadro = requestAnimationFrame(cuadro);
  }

  function cuadro(ahora: number) {
    idCuadro = 0;
    const t = (ahora - inicio) / 1000;
    const quieto = op.movimientoReducido;
    let animando = false;

    // Mientras se arrastra no se resalta nada: el foco está en girar.
    const nuevo = arrastrando ? -1 : tocado();
    if (nuevo !== resaltado) {
      resaltado = nuevo;
      if (!arrastrando) superficie.style.cursor = nuevo >= 0 && op.logos[nuevo].disponible ? 'pointer' : 'grab';
    }

    // Giro de la atmósfera: inercia después de soltar y, en reposo, una vuelta muy lenta.
    if (!arrastrando) {
      velocidadY *= 0.94;
      velocidadX *= 0.9;
      // Con el mouse sobre un logo la vuelta se frena: así no se escapa mientras le apuntás.
      giroY += velocidadY + (quieto || resaltado >= 0 ? 0 : 0.0012);
      giroX = limitar(giroX + velocidadX, -0.45, 0.45);
      // Al soltar, la inclinación vertical vuelve despacio a su lugar.
      if (Math.abs(velocidadX) < 0.0005) giroX *= 0.97;
      if (Math.abs(velocidadY) > 0.0002 || Math.abs(giroX) > 0.001) animando = true;
    }
    parallax.x += (inclinacion.x * 0.12 - parallax.x) * 0.05;
    parallax.y += (-inclinacion.y * 0.08 - parallax.y) * 0.05;
    mundo.rotation.y = giroY + parallax.x;
    mundo.rotation.x = giroX + parallax.y;
    if (separar(quieto ? null : t) > 0.0005) animando = true;

    piezas.forEach((pieza, i) => {
      const { lugar: p, x, y } = vistas[i];
      // foco va de 0 a 1 con una transición suave (ease-out por interpolación), sin librerías.
      const objetivo = i === resaltado ? 1 : 0;
      const foco = (pieza.userData['foco'] as number) + (objetivo - (pieza.userData['foco'] as number)) * 0.14;
      pieza.userData['foco'] = foco;
      if (Math.abs(objetivo - foco) > 0.002) animando = true;

      // De la pantalla al espacio: se deshace la perspectiva a la profundidad del logo.
      const cerca = camara.position.z / (camara.position.z - p.z);
      pieza.position.set(x / cerca, y / cerca, p.z + foco * 0.35);
      pieza.scale.setScalar(escala * (1 + foco * 0.18));
      // Aunque la atmósfera gire, cada logo te sigue mirando de frente, con un balanceo propio;
      // el resaltado se endereza del todo.
      const giro = quieto ? (pieza.userData['giro'] as number) : Math.sin(t * 0.35 + i) * 0.45;
      pieza.rotation.y = giro * (1 - foco);
      pieza.rotation.x = quieto ? 0 : Math.sin(t * 0.45 + i * 2.1) * 0.12 * (1 - foco);
    });

    if (!quieto) {
      polvo.rotation.y = t * 0.02;
      polvo.position.y = Math.sin(t * 0.3) * 0.1;
      // Las enanas van más lento y en otra dirección: parallax entre capas.
      enanas.rotation.y = -t * 0.008;
      enanas.position.y = Math.sin(t * 0.18 + 1) * 0.06;
    }
    if (Math.abs(inclinacion.x * 0.12 - parallax.x) > 0.0005) animando = true;

    renderer.render(escena, camara);

    if (resaltado >= 0) {
      const p = piezas[resaltado];
      proyectada.set(0, TAMANO * 0.62, 0).applyMatrix4(p.matrixWorld).project(camara);
      // Coordenadas relativas a la caja (el canvas está corrido hacia afuera de ella).
      op.alResaltar(
        resaltado,
        canvas.offsetLeft + ((proyectada.x + 1) / 2) * canvas.clientWidth,
        canvas.offsetTop + ((1 - proyectada.y) / 2) * canvas.clientHeight,
      );
    } else {
      op.alResaltar(null, 0, 0);
    }

    // Con movimiento reducido, cuando no queda nada por animar deja de dibujar hasta el próximo evento.
    if (!quieto || animando) pedirCuadro();
  }

  ajustar();
  // Los primeros pasos se dan sin dibujar: al aparecer, los logos ya están separados.
  for (let i = 0; i < 200; i++) separar(null);

  return {
    cambiarPaleta(paleta: Paleta) {
      contorno.color.set(paleta.acento);
      matPolvo.color.set(paleta.acento);
      matEnanas.color.set(paleta.acento);
      piezas.forEach((pieza, i) => {
        if (op.logos[i].disponible) return;
        pieza.traverse((o) => {
          if (o instanceof Mesh) (o.material as MeshPhysicalMaterial).color.set(paleta.apagado);
        });
      });
      pedirCuadro();
    },
    reanudar() {
      if (activa) return;
      activa = true;
      pedirCuadro();
    },
    pausar() {
      activa = false;
      cancelAnimationFrame(idCuadro);
      idCuadro = 0;
    },
    destruir() {
      this.pausar();
      observador.disconnect();
      superficie.removeEventListener('pointerdown', alBajar);
      superficie.removeEventListener('pointermove', alMover);
      superficie.removeEventListener('pointerup', alSoltar);
      superficie.removeEventListener('pointercancel', alSoltar);
      superficie.removeEventListener('pointerleave', alSalir);
      // La GPU no libera sola: hay que descartar geometrías, materiales y texturas.
      escena.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as Material).dispose();
        }
      });
      geoPolvo.dispose();
      geoEnanas.dispose();
      matEnanas.dispose();
      matPolvo.map?.dispose();
      matPolvo.dispose();
      escena.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

function limitar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

/** Un punto redondo y difuso para las partículas (sin textura, serían cuadrados). */
function texturaPunto(): CanvasTexture {
  const lado = 64;
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = lado;
  const ctx = lienzo.getContext('2d')!;
  const g = ctx.createRadialGradient(lado / 2, lado / 2, 0, lado / 2, lado / 2, lado / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, lado, lado);
  return new CanvasTexture(lienzo);
}

interface Degrade {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  paradas: { offset: number; color: Color }[];
  /** Si algún tramo es transparente, es un brillo dibujado encima del logo. */
  transparente: boolean;
}

/**
 * Convierte el SVG de un logo en un objeto 3D: cada trazo se extruye (se le da profundidad) con un
 * borde redondeado (bevel). Respeta los colores del SVG, incluidos los degradés como el de Angular.
 */
function crearLogo(logo: LogoCurso, paleta: Paleta): Group {
  const datos = new SVGLoader().parse(logo.svg);
  const degrades = leerDegrades(datos.xml as unknown as Document);

  // 1) Los trazos con relleno, como formas 2D.
  const trazos: { formas: Shape[]; color: string; degrade?: Degrade }[] = [];
  for (const trazo of datos.paths) {
    const relleno = (trazo.userData?.['style'] as { fill?: string } | undefined)?.fill ?? '#000';
    if (relleno === 'none') continue;
    const id = relleno.match(/url\(#(.+)\)/)?.[1];
    const degrade = id ? degrades.get(id) : undefined;
    // El brillo semitransparente de encima lo reemplaza la luz de la escena.
    if (id && (!degrade || degrade.transparente)) continue;
    const formas = SVGLoader.createShapes(trazo);
    if (formas.length) trazos.push({ formas, color: relleno, degrade });
  }

  // 2) La caja de todo el logo: los SVG vienen en escalas distintas (24×24, 223×236…).
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const { formas } of trazos) {
    for (const forma of formas) {
      for (const p of forma.getPoints()) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  const lado = Math.max(maxX - minX, maxY - minY) || 1;
  const escala = TAMANO / lado;

  // 3) Extrusión proporcional al tamaño, centrada y dada vuelta (en SVG el eje Y va hacia abajo).
  const grupo = new Group();
  for (const { formas, color, degrade } of trazos) {
    const geo = new ExtrudeGeometry(formas, {
      depth: lado * 0.1,
      bevelEnabled: true,
      bevelThickness: lado * 0.025,
      bevelSize: lado * 0.012,
      bevelSegments: 4,
      curveSegments: 14,
    });
    if (degrade && logo.disponible) pintarDegrade(geo, degrade);
    geo.translate(-(minX + maxX) / 2, -(minY + maxY) / 2, -lado * 0.05);
    geo.rotateX(Math.PI); // una rotación (no un espejo): así las normales siguen bien orientadas
    geo.scale(escala, escala, escala);

    const material = new MeshPhysicalMaterial({
      color: logo.disponible ? (degrade ? '#ffffff' : color) : paleta.apagado,
      vertexColors: !!degrade && logo.disponible,
      roughness: logo.disponible ? 0.3 : 0.65,
      metalness: 0.05,
      clearcoat: logo.disponible ? 0.8 : 0,
      clearcoatRoughness: 0.25,
    });
    grupo.add(new Mesh(geo, material));
  }

  // 4) Una placa invisible del tamaño del logo: los huecos y los trazos finos también se pueden apuntar.
  // Con material.visible = false no se dibuja, pero el raycaster la encuentra igual.
  const margen = TAMANO * 0.12;
  const placa = new PlaneGeometry((maxX - minX) * escala + margen, (maxY - minY) * escala + margen);
  grupo.add(new Mesh(placa, new MeshBasicMaterial({ visible: false })));
  return grupo;
}

/** Lee los linearGradient del SVG (en coordenadas del dibujo, userSpaceOnUse). */
function leerDegrades(xml: Document): Map<string, Degrade> {
  const mapa = new Map<string, Degrade>();
  xml.querySelectorAll('linearGradient').forEach((g) => {
    const n = (a: string) => parseFloat(g.getAttribute(a) ?? '0');
    const paradas = [...g.querySelectorAll('stop')].map((s) => ({
      offset: parseFloat(s.getAttribute('offset') ?? '0'),
      color: new Color(s.getAttribute('stop-color') ?? '#000'),
      opacidad: parseFloat(s.getAttribute('stop-opacity') ?? '1'),
    }));
    mapa.set(g.id, {
      x1: n('x1'),
      y1: n('y1'),
      x2: n('x2'),
      y2: n('y2'),
      paradas,
      transparente: paradas.some((p) => p.opacidad < 1),
    });
  });
  return mapa;
}

/** Colorea cada vértice según su posición a lo largo del degradé (antes de mover la geometría). */
function pintarDegrade(geo: ExtrudeGeometry, d: Degrade) {
  const pos = geo.getAttribute('position');
  const colores = new Float32Array(pos.count * 3);
  const dx = d.x2 - d.x1;
  const dy = d.y2 - d.y1;
  const largo = dx * dx + dy * dy || 1;
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, ((pos.getX(i) - d.x1) * dx + (pos.getY(i) - d.y1) * dy) / largo));
    let j = 0;
    while (j < d.paradas.length - 2 && t > d.paradas[j + 1].offset) j++;
    const a = d.paradas[j];
    const b = d.paradas[Math.min(j + 1, d.paradas.length - 1)];
    const tramo = b.offset - a.offset || 1;
    c.copy(a.color).lerp(b.color, Math.min(1, Math.max(0, (t - a.offset) / tramo)));
    colores.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new BufferAttribute(colores, 3));
}
