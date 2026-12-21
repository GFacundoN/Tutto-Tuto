export interface Compartido {
  escenario: string;
  comandos: string[];
}

const MAX_COMANDOS = 200;

/** Los comandos en base64 apto para URL. Va después del #, que el navegador no manda al servidor. */
export function crearEnlace(c: Compartido): string {
  const bytes = new TextEncoder().encode(JSON.stringify([c.escenario, ...c.comandos.slice(0, MAX_COMANDOS)]));
  const texto = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return 'v1.' + btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Lee un enlace. Puede venir de cualquiera: si no tiene la forma esperada, se ignora. */
export function abrirEnlace(fragmento: string): Compartido | undefined {
  if (!fragmento.startsWith('v1.')) return undefined;
  try {
    const binario = atob(fragmento.slice(3).replace(/-/g, '+').replace(/_/g, '/'));
    const datos: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(binario, (c) => c.charCodeAt(0))));
    if (!Array.isArray(datos) || !datos.every((d) => typeof d === 'string')) return undefined;
    const [escenario, ...comandos] = datos as string[];
    // Una línea por comando: un salto de línea adentro sería otro comando escondido.
    if (!comandos.length || comandos.some((c) => c.includes('\n'))) return undefined;
    return { escenario, comandos: comandos.slice(0, MAX_COMANDOS) };
  } catch {
    return undefined;
  }
}
