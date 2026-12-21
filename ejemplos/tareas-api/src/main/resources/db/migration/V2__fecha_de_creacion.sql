alter table tareas add column creada timestamp default current_timestamp not null;

create index tareas_por_estado on tareas (estado);
