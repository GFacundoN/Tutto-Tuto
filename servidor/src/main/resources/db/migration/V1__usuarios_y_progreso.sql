-- Un usuario es una cuenta de Google o de GitHub. No se guarda el correo: no hace falta para nada.
create table usuarios (
  id bigint generated always as identity primary key,
  proveedor text not null,
  id_externo text not null,
  nombre text not null,
  avatar text,
  creado_en timestamptz not null default now(),
  ultimo_ingreso timestamptz not null default now(),
  unique (proveedor, id_externo)
);

-- El progreso de cada curso viaja entero, como lo guarda el navegador. La versión sube en cada
-- guardado y evita que un dispositivo pise lo que otro guardó mientras tanto.
create table progresos (
  usuario_id bigint not null references usuarios on delete cascade,
  curso_id text not null,
  datos jsonb not null,
  version bigint not null default 1,
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, curso_id)
);
