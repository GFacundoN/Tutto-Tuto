import { dividirSentencias } from './sql';

describe('dividirSentencias', () => {
  it('corta por punto y coma', () => {
    expect(dividirSentencias('select 1; select 2;')).toEqual(['select 1', 'select 2']);
  });

  it('no corta adentro de un texto ni de un comentario', () => {
    expect(
      dividirSentencias("insert into t values ('a;b'); -- fin; nada\nselect 'it''s';"),
    ).toEqual(["insert into t values ('a;b')", "select 'it''s'"]);
  });

  it('respeta el cuerpo de una función entre $$', () => {
    const sql = `create function f() returns int language plpgsql as $$
begin
  perform 1;
  return 2;
end $$;
select f();`;
    const partes = dividirSentencias(sql);
    expect(partes).toHaveLength(2);
    expect(partes[0]).toContain('return 2;');
    expect(partes[1]).toBe('select f()');
  });

  it('respeta las etiquetas $cuerpo$ y los comentarios de bloque', () => {
    expect(dividirSentencias('/* a; b */ do $cuerpo$ begin null; end $cuerpo$; commit')).toEqual([
      'do $cuerpo$ begin null; end $cuerpo$',
      'commit',
    ]);
  });
});
