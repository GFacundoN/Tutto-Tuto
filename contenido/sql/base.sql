-- Base de ejemplo del curso: la tienda "Mercadito".
-- Cada ejemplo y cada ejercicio arranca de esta base recién cargada: podés romper todo sin miedo.

create table clientes (
  id serial primary key,
  nombre text not null,
  email text not null unique,
  ciudad text
);

create table productos (
  id serial primary key,
  nombre text not null,
  categoria text not null,
  precio numeric(10, 2) not null check (precio > 0),
  stock int not null default 0 check (stock >= 0)
);

create table pedidos (
  id serial primary key,
  cliente_id int not null references clientes (id),
  fecha date not null default current_date,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'pagado', 'enviado', 'cancelado')),
  total numeric(10, 2) not null default 0
);

create table pedido_items (
  pedido_id int not null references pedidos (id) on delete cascade,
  producto_id int not null references productos (id),
  cantidad int not null check (cantidad > 0),
  precio_unitario numeric(10, 2) not null,
  primary key (pedido_id, producto_id)
);

insert into clientes (nombre, email, ciudad) values
  ('Ana Gómez', 'ana@mail.com', 'Córdoba'),
  ('Bruno Díaz', 'bruno@mail.com', 'Rosario'),
  ('Carla Ruiz', 'carla@mail.com', 'Córdoba'),
  ('Diego Paz', 'diego@mail.com', 'Mendoza'),
  ('Eva Luna', 'eva@mail.com', null);

insert into productos (nombre, categoria, precio, stock) values
  ('Yerba 1 kg', 'Almacén', 4500.00, 40),
  ('Café molido 500 g', 'Almacén', 7800.00, 12),
  ('Mate de calabaza', 'Bazar', 9500.00, 5),
  ('Bombilla de acero', 'Bazar', 3200.00, 0),
  ('Termo 1 L', 'Bazar', 28000.00, 8),
  ('Alfajores x 6', 'Golosinas', 5400.00, 30),
  ('Dulce de leche 400 g', 'Almacén', 3900.00, 25),
  ('Taza de cerámica', 'Bazar', 6100.00, 3);

insert into pedidos (cliente_id, fecha, estado, total) values
  (1, '2026-11-02', 'enviado', 18900.00),
  (2, '2026-11-05', 'pagado', 28000.00),
  (1, '2026-11-20', 'pendiente', 13500.00),
  (3, '2026-11-21', 'cancelado', 9500.00),
  (4, '2026-12-01', 'pagado', 16200.00);

insert into pedido_items (pedido_id, producto_id, cantidad, precio_unitario) values
  (1, 1, 2, 4500.00),
  (1, 7, 1, 3900.00),
  (1, 2, 1, 6000.00),
  (2, 5, 1, 28000.00),
  (3, 1, 3, 4500.00),
  (4, 3, 1, 9500.00),
  (5, 6, 3, 5400.00);
