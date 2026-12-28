import { HttpInterceptorFn } from '@angular/common/http';

/**
 * Interceptor: pasa por acá cada pedido HTTP antes de salir.
 * El contenido se publica junto con el código. Si el navegador usa un JSON guardado de la versión anterior,
 * el código nuevo no encuentra lo que espera. Con "no-cache" pregunta siempre si cambió, y si no cambió
 * el servidor contesta 304 y no se vuelve a descargar.
 */
export const contenidoAlDia: HttpInterceptorFn = (pedido, seguir) =>
  seguir(pedido.url.startsWith('contenido/') ? pedido.clone({ cache: 'no-cache' }) : pedido);
