import { HttpRequest, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { contenidoAlDia } from './contenido-al-dia';

function cacheDe(url: string): string | undefined {
  let cache: string | undefined;
  contenidoAlDia(new HttpRequest('GET', url), (pedido) => {
    cache = pedido.cache;
    return of(new HttpResponse());
  });
  return cache;
}

describe('contenidoAlDia', () => {
  it('le pregunta al servidor si el contenido cambió, en vez de usar el guardado', () => {
    expect(cacheDe('contenido/carreras.json')).toBe('no-cache');
  });
  it('no toca los pedidos a la API', () => {
    expect(cacheDe('api/progreso')).toBeUndefined();
  });
});
