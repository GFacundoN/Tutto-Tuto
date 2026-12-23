/**
 * Teclado de los editores de código: Tab inserta dos espacios en vez de salir (Shift+Tab, o Escape y
 * después Tab, sí sale) y Control+Enter ejecuta.
 */
export function alTeclearEnEditor(evento: KeyboardEvent, alCambiar: (texto: string) => void, ejecutar: () => void): void {
  const area = evento.target as HTMLTextAreaElement;
  if (evento.key === 'Escape') {
    area.dataset['salir'] = '1';
    return;
  }
  if (evento.key === 'Enter' && (evento.ctrlKey || evento.metaKey)) {
    evento.preventDefault();
    ejecutar();
    return;
  }
  if (evento.key !== 'Tab' || evento.shiftKey || area.readOnly || area.dataset['salir']) {
    delete area.dataset['salir'];
    return;
  }
  evento.preventDefault();
  const { selectionStart: a, selectionEnd: b, value } = area;
  area.value = value.slice(0, a) + '  ' + value.slice(b);
  area.selectionStart = area.selectionEnd = a + 2;
  alCambiar(area.value);
}
