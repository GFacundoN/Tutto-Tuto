// Tipos del contenido de un curso. Son el "contrato" entre los JSON de contenido/
// y el motor: si un curso nuevo respeta estos tipos, el motor lo muestra sin cambios.

/** Entrada del índice general contenido/cursos.json */
export interface CursoResumen {
  id: string;
  titulo: string;
  descripcion: string;
  /** Color de marca del curso (hex): tiñe el fondo del logo en el catálogo. */
  color: string;
  /** Logo del curso, ruta relativa a contenido/ (ej. "angular/logo.svg"). */
  logo?: string;
  /** "proximamente": se anuncia en el home pero todavía no tiene curso.json. Por defecto, disponible. */
  estado?: 'disponible' | 'proximamente';
  /** Parte del stack que cubre, ej. "Frontend". */
  area?: string;
  /** Herramientas o conceptos principales (chips). */
  usas?: string[];
  /** Lo que vas a poder hacer al terminarlo, en frases cortas. */
  logros?: string[];
}

/** Entrada de contenido/programas.json: varios cursos que se recomiendan en un orden. */
export interface Programa {
  id: string;
  titulo: string;
  descripcion: string;
  /** Ids de curso, en orden. Cada uno se puede hacer también por separado. */
  cursos: string[];
  /** Por qué cada curso va en ese lugar, uno por curso. */
  pasos: string[];
  /** Lo que vas a poder hacer al terminar el programa. */
  logros: string[];
}

/** Áreas que comparten los roadmaps y las materias de las carreras: así se sabe cuánto tienen que ver. */
export type Tema =
  | 'web'
  | 'programacion'
  | 'datos'
  | 'ia'
  | 'infra'
  | 'seguridad'
  | 'software'
  | 'diseno'
  | 'movil'
  | 'juegos'
  | 'matematica';

/**
 * Un paso de un roadmap. Si el id es el de un curso publicado, se muestra con tu avance; si no, sale
 * como "todavía no está" con un recurso oficial. Al publicar un curso con ese id, el paso se enciende solo.
 */
export interface PasoRoadmap {
  id: string;
  /** Solo hace falta si todavía no hay un curso con ese id. */
  titulo?: string;
  porque: string;
  mientras?: { titulo: string; url: string };
}

/** Entrada de contenido/roadmaps.json: un camino completo hasta un trabajo. */
export interface Roadmap {
  id: string;
  titulo: string;
  gancho: string;
  descripcion: string;
  /** Color de la luz de su página. */
  color: string;
  /** Una foto real, de uso libre, con quién la sacó y de dónde salió. */
  foto: { archivo: string; autor: string; licencia: string; fuente: string };
  /** Programa que se hace primero. Al terminarlo se ofrece elegir entre los roadmaps que lo comparten. */
  programa?: string;
  puestos: string[];
  vaConVos: string[];
  construis: string[];
  dia: string[];
  temas: Tema[];
  etapas: { titulo: string; pasos: PasoRoadmap[] }[];
}

export interface PreguntaRoadmap {
  pregunta: string;
  /** suma: los roadmaps que ganan un punto con esa respuesta. */
  opciones: { texto: string; suma: string[] }[];
}

export type Costo =
  | { tipo: 'gratuita'; fuente: string; nota?: string }
  | { tipo: 'mensual'; monto: number; vigencia: string; fuente: string; nota?: string }
  | { tipo: 'consultar'; nota: string };

export interface Lugar {
  nombre: string;
  lat: number;
  lon: number;
}

export type TipoTitulo =
  | 'tecnicatura'
  | 'analista'
  | 'corta'
  | 'licenciatura'
  | 'ingenieria'
  | 'profesional'
  | 'especializacion'
  | 'maestria'
  | 'doctorado'
  | 'postitulo';

/** Cómo se ve cada universidad en su tarjeta. La clave en carreras.json es la sigla. */
export interface Universidad {
  nombre: string;
  /** La portada de su sitio oficial. */
  web: string;
  /** El oficial. Si falta, se muestra la sigla. */
  logo?: string;
  /** Elegido por nosotros para distinguir las tarjetas: lleva texto blanco encima. */
  color: string;
  /** El logo es blanco: va directo sobre el color, sin placa. */
  logoClaro?: boolean;
  /** Cómo les fue a sus programadores en entrevistas técnicas, según el índice de Silver.dev. */
  entrevistas?: Entrevistas;
}

/** Los datos son de toda la universidad, no de una carrera. "desde" y "hasta" son el margen del 95 %, en porcentaje. */
export interface Entrevistas {
  evaluados: number;
  aprobados: number;
  desde: number;
  hasta: number;
  contratados: number;
}

/** De dónde salen los datos de entrevistas. */
export interface Indice {
  nombre: string;
  fuente: string;
  actualizado: string;
}

export interface Sede {
  ciudad: string;
  provincia: string;
  lat: number;
  lon: number;
}

/** Cuánto tardaron de verdad quienes se recibieron, en años. Solo si la universidad o un estudio lo publica. */
export interface DuracionReal {
  promedio: number;
  /** El rango: qué abarca lo explica "detalle". */
  desde?: number;
  hasta?: number;
  detalle: string;
  fuente: string;
}

/** Entrada de contenido/carreras.json. Todo sale de la página oficial de cada universidad. */
export interface Carrera {
  id: string;
  titulo: string;
  tipo: TipoTitulo;
  /** Clave de "fotos" en carreras.json. */
  foto?: string;
  universidad: string;
  sigla: string;
  gestion: 'publica' | 'privada';
  modalidad: 'presencial' | 'distancia' | 'ambas' | 'consultar';
  /** Lo que dice el plan. */
  anios: number;
  real?: DuracionReal;
  /** Es un ciclo de complementación: hay que tener un título previo. */
  ciclo?: boolean;
  intermedio?: { titulo: string; anios: number | null };
  sede: Sede;
  /** Las otras ciudades donde se cursa. */
  otrasSedes?: Sede[];
  costo: Costo;
  /** La página de esta carrera, no la portada de la universidad. */
  web: string;
  /** etapas: [año, cuatrimestre (0 si es anual o no se aclara), cuántas materias], en el orden de "materias". El año 0 va al final: requisitos que el plan no ubica en ninguno. */
  plan: { anio?: number; fuente: string; etapas?: [number, number, number][] };
  nota?: string;
  /** Todas las materias del plan: el nombre y, después, las áreas que toca. Vacío si todavía no lo cargamos. */
  materias: [string, ...Tema[]][];
}

/** contenido/<curso>/curso.json */
export interface Curso extends CursoResumen {
  /** Versión de la herramienta que se enseña, ej. "Angular 22". */
  versionHerramienta: string;
  versiones: VersionCurso[];
  /** Guía de instalación para el camino local. */
  instalacion: Bloque[];
  proyectoFinal: ProyectoFinal;
  referencia: SeccionReferencia[];
  /** JSON con los archivos base del proyecto StackBlitz (ruta relativa a la carpeta del curso). */
  plantillaProyecto?: string;
  /**
   * Cursos de SQL: script (relativo a la carpeta del curso) que crea las tablas y datos de ejemplo.
   * Cada bloque ejecutable y cada ejercicio de SQL arranca de una base recién cargada con él.
   */
  baseSql?: string;
  /** Título de las notas de comparación ("Si venís de Java"). Si falta: "Si venís de React". */
  tituloComparacion?: string;
  /** Cómo se practica en cada camino (texto de la pantalla de bienvenida). Si falta, se usa el de Angular. */
  caminos?: { navegador: string; local: string };
}

/** Un mismo curso puede tener recorridos distintos (ej. "en una semana" y "desde cero"). */
export interface VersionCurso {
  id: string;
  titulo: string;
  descripcion: string;
  niveles: Nivel[];
}

export interface Nivel {
  id: string;
  titulo: string;
  descripcion: string;
  /** Sugerencia de calendario, ej. "Día 1". Opcional. */
  dia?: string;
  /** Ids de lección, en orden. Cada id es un archivo lecciones/<id>.json */
  lecciones: string[];
}

/** contenido/<curso>/lecciones/<id>.json */
export interface Leccion {
  id: string;
  titulo: string;
  minutos: number;
  /** Termina la frase "Al terminar vas a poder…" */
  objetivo: string;
  explicacion: Bloque[];
  recursos: Recursos;
  ejercicio: Ejercicio;
  quiz: PreguntaQuiz[];
  /** Reemplazos por versión: permite explicar distinto a un principiante sin duplicar la lección. */
  variantes?: Record<string, Partial<Pick<Leccion, 'objetivo' | 'explicacion' | 'ejercicio' | 'quiz'>>>;
}

export type Bloque = (
  | { tipo: 'texto'; md: string }
  | {
      tipo: 'codigo';
      lenguaje: string;
      codigo: string;
      archivo?: string;
      /**
       * Se puede ejecutar en el navegador. Con lenguaje "sql", contra PostgreSQL; con lenguaje "git",
       * cada línea es un comando del laboratorio de Git ("@beto git push" lo corre otra persona); con
       * "html", "css", "javascript" o "typescript", en un recuadro aislado con vista previa y consola.
       */
      ejecutable?: boolean;
      /** Solo Git: comandos que corren antes del ejemplo sin mostrarse (dejan el repositorio listo). */
      preparacion?: string;
      /** Solo web: los otros archivos del ejemplo (ej. el HTML que acompaña a un CSS). */
      acompanan?: Record<string, string>;
      /** El ejemplo muestra un error a propósito (el validador lo acepta). */
      conErrores?: boolean;
    }
  | { tipo: 'nota'; variante: 'version' | 'error-comun' | 'comparacion' | 'dato'; md: string }
  | { tipo: 'lista'; items: string[]; ordenada?: boolean }
  | { tipo: 'comando'; comando: string; salida?: string }
) & {
  /** Si se indica, el bloque solo se muestra en esas versiones (ej. comparaciones con React). */
  soloVersiones?: string[];
};

export interface Recursos {
  video?: Video;
  docs: Enlace[];
}

export interface Video {
  /** Id de YouTube (11 caracteres). */
  id: string;
  titulo: string;
  canal: string;
  /** Segundos donde empieza y termina el tramo útil. */
  inicio: number;
  fin: number;
  idioma: 'es' | 'en';
}

export interface Enlace {
  titulo: string;
  url: string;
}

export interface PreguntaQuiz {
  pregunta: string;
  codigo?: string;
  opciones: OpcionQuiz[];
}

export interface OpcionQuiz {
  texto: string;
  correcta: boolean;
  /** Por qué esta opción está bien o mal. */
  explicacion: string;
}

// ---------- Ejercicios ----------

interface EjercicioBase {
  enunciado: string;
  /** Pistas progresivas: se muestran de a una antes de la solución. */
  pistas: string[];
  /** Cómo hacer el mismo ejercicio en tu PC (camino local). */
  local?: PracticaLocal;
}

/** Completar huecos en un fragmento de código. En la plantilla, cada hueco es {{0}}, {{1}}, … */
export interface EjercicioCompletar extends EjercicioBase {
  tipo: 'completar';
  lenguaje: string;
  archivo?: string;
  plantilla: string;
  huecos: Hueco[];
}

export interface Hueco {
  /** Respuestas aceptadas (se comparan normalizando espacios y comillas). */
  respuestas: string[];
  /** Ancho sugerido del campo, en caracteres. */
  ancho?: number;
}

/** Ordenar líneas de código o pasos. */
export interface EjercicioOrdenar extends EjercicioBase {
  tipo: 'ordenar';
  lenguaje: string;
  /** Líneas en el orden correcto (el motor las mezcla). */
  lineas: string[];
}

/** Proyecto Angular real dentro de StackBlitz, validado leyendo los archivos. */
export interface EjercicioProyecto extends EjercicioBase {
  tipo: 'proyecto';
  /** Archivos que se agregan o pisan sobre la plantilla base del curso. */
  archivos: Record<string, string>;
  abrirArchivo: string;
  verificaciones: Verificacion[];
  /** Archivos con la solución (se muestran al final de las pistas). */
  solucion: Record<string, string>;
}

/**
 * Terminal simulada: la persona escribe comandos (ej. de Docker) y el motor los corrige sin
 * ejecutarlos. Se resuelve paso a paso; al acertar cada paso se muestra su salida simulada.
 * La corrección acepta variantes equivalentes: opciones en cualquier orden, forma corta o
 * larga (-d / --detach), opciones juntas (-it) y la forma larga del comando (docker container run).
 */
export interface EjercicioTerminal extends EjercicioBase {
  tipo: 'terminal';
  pasos: PasoTerminal[];
}

export interface PasoTerminal {
  /** Qué hay que lograr con este comando (markdown corto). */
  consigna: string;
  /** Comandos que resuelven el paso. El primero es el que se muestra como solución. */
  soluciones: string[];
  /** Lo que "responde" la terminal cuando el comando es correcto. */
  salida?: string;
}

/**
 * SQL que se ejecuta de verdad (PostgreSQL en el navegador, con PGlite). Se corrige comparando
 * resultados: cada comprobación es una consulta que tiene que devolver lo mismo que con la solución.
 */
export interface EjercicioSql extends EjercicioBase {
  tipo: 'sql';
  /** SQL que corre antes, sobre la base del curso (tablas o datos propios del ejercicio). */
  preparacion?: string;
  /** Lo que aparece escrito en el editor al empezar. */
  inicial: string;
  solucion: string;
  /** Consultas cuyo resultado tiene que coincidir con el de la solución (puede estar vacío si compararSalida). */
  comprobaciones: { consulta: string; mensaje: string }[];
  /** Ejercicios de SELECT: se compara además lo que devuelve la última consulta del script. */
  compararSalida?: boolean;
}

/**
 * Git que se ejecuta en el laboratorio (src/app/ejercicios/git). Se corrige comparando el repositorio
 * con el que deja la solución: ramas, forma del historial y contenido, no los mensajes ni los hashes.
 */
export interface EjercicioGit extends EjercicioBase {
  tipo: 'git';
  /** Comandos que corren antes, sin mostrarse. */
  preparacion?: string;
  solucion: string;
}

/**
 * HTML, CSS, JavaScript o TypeScript que corren de verdad en un recuadro aislado (src/app/ejercicios/web).
 * Se corrige por lo que hace la página, no por cómo está escrita.
 */
export interface EjercicioWeb extends EjercicioBase {
  tipo: 'web';
  /** Archivos con los que se empieza. El orden es el de las pestañas. */
  archivos: Record<string, string>;
  /** Solo los archivos que cambian. */
  solucion: Record<string, string>;
  /** Archivos que se ven pero no se editan. */
  soloLectura?: string[];
  comprobaciones: ComprobacionWeb[];
}

export interface ComprobacionWeb {
  /**
   * Expresión de JavaScript que tiene que dar verdadero dentro de la página. Ve las variables del
   * programa y además: buscar, todos, css, caja, clic, cargar, enviar, tecla, esperar, salida y archivos.
   */
  prueba?: string;
  /** TypeScript: renglón que se agrega al código. Tiene que compilar (o no, si falla es true). */
  tipos?: string;
  falla?: boolean;
  /** Ancho de pantalla en el que se prueba (px). Por defecto, 900. */
  ancho?: number;
  mensaje: string;
}

export type Ejercicio =
  | EjercicioCompletar
  | EjercicioOrdenar
  | EjercicioProyecto
  | EjercicioTerminal
  | EjercicioSql
  | EjercicioGit
  | EjercicioWeb;

export interface Verificacion {
  archivo: string;
  /** Expresión regular que se busca en el archivo (sin comentarios). */
  patron: string;
  /** false = el patrón NO tiene que aparecer. Por defecto true. */
  debeCoincidir?: boolean;
  /** Qué se le dice a la persona si la verificación falla. */
  mensaje: string;
}

export interface PracticaLocal {
  pasos: Bloque[];
  /** Lo que tendrías que ver si salió bien. */
  resultadoEsperado: string;
}

// ---------- Proyecto final y referencia ----------

export interface ProyectoFinal {
  titulo: string;
  descripcion: Bloque[];
  criterios: CriterioProyecto[];
}

export interface CriterioProyecto {
  id: string;
  texto: string;
  /** Lección donde se aprende, para repasar. */
  leccion?: string;
  /** Si se indica, el criterio solo aplica a esas versiones. */
  versiones?: string[];
}

export interface SeccionReferencia {
  titulo: string;
  items: { titulo: string; codigo: string; nota?: string }[];
}
