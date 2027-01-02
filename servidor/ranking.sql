-- Ranking global de UNDERTUNING. Pegar una vez en Supabase > SQL Editor > Run.
-- Nadie lee ni escribe las tablas directamente: solo existen las funciones de abajo.
-- Cada teléfono guarda una clave secreta al azar; aquí solo queda su huella (sha-256). Sin correo ni datos personales.

create table if not exists public.jugadores (
  huella text primary key, nombre text not null, coche text, creado timestamptz not null default now(), visto timestamptz not null default now(), ultimo_envio timestamptz
);
create table if not exists public.tiempos (
  tramo text not null, huella text not null references public.jugadores on delete cascade, ms integer not null check (ms between 20000 and 900000), coche text, fecha timestamptz not null default now(), intentos integer not null default 1, primary key (tramo, huella)
);
create index if not exists tiempos_orden on public.tiempos (tramo, ms, fecha);
alter table public.jugadores enable row level security;
alter table public.tiempos enable row level security;
revoke all on public.jugadores, public.tiempos from public, anon, authenticated;

create or replace function public.ut_huella(clave text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to('ut:' || clave, 'UTF8')), 'hex') $$;
create or replace function public.ut_nombre(n text) returns text language sql immutable set search_path = '' as $$ select coalesce(nullif(left(trim(regexp_replace(coalesce(n, ''), '[^[:alnum:] _.\-]', '', 'g')), 14), ''), 'Sin nombre') $$;
create or replace function public.ut_valida(clave text) returns void language plpgsql immutable set search_path = '' as $$ begin if clave is null or length(clave) < 20 or length(clave) > 80 then raise exception 'clave no válida'; end if; end $$;

-- Presencia: cuántos han entrado y cuántos están ahora.
create or replace function public.visita(p_clave text, p_nombre text, p_coche text) returns json language plpgsql security definer set search_path = '' as $$
begin
  perform public.ut_valida(p_clave);
  insert into public.jugadores (huella, nombre, coche) values (public.ut_huella(p_clave), public.ut_nombre(p_nombre), left(p_coche, 24))
  on conflict (huella) do update set nombre = excluded.nombre, coche = excluded.coche, visto = now();
  return (select json_build_object('total', count(*), 'ahora', count(*) filter (where visto > now() - interval '150 seconds')) from public.jugadores);
end $$;

-- Tabla de un tramo: los mejores y, si no entras, tú con quienes te rodean.
create or replace function public.tabla_tramo(p_tramo text, p_clave text, p_n integer default 20) returns json language sql stable security definer set search_path = '' as $$
  with o as (select row_number() over (order by t.ms, t.fecha) as puesto, j.nombre, t.ms, t.coche, t.huella = public.ut_huella(coalesce(p_clave, '')) as yo from public.tiempos t join public.jugadores j using (huella) where t.tramo = p_tramo),
  m as (select puesto from o where yo)
  select json_build_object('total', (select count(*) from o), 'filas', coalesce((select json_agg(json_build_object('puesto', puesto, 'nombre', nombre, 'ms', ms, 'coche', coche, 'yo', yo) order by puesto) from o where puesto <= least(greatest(p_n, 1), 50) or puesto between (select puesto from m) - 2 and (select puesto from m) + 1), '[]'::json))
$$;

-- Guarda solo si mejora. Topes de sensatez: un envío cada 15 s y un tiempo mínimo por tramo.
create or replace function public.manda_tiempo(p_clave text, p_nombre text, p_tramo text, p_ms integer, p_coche text) returns json language plpgsql security definer set search_path = '' as $$
declare h text := public.ut_huella(p_clave); ult timestamptz; minimo integer;
begin
  perform public.ut_valida(p_clave);
  if p_tramo !~ '^(libre-(nudo|puente|ciudad|costa|sierra)|dia-[0-9]{4}-[0-9]{2}-[0-9]{2})$' then raise exception 'tramo no válido'; end if;
  if p_tramo like 'dia-%' and abs((now() at time zone 'America/Mexico_City')::date - substr(p_tramo, 5)::date) > 1 then raise exception 'ese tramo ya cerró'; end if;
  minimo := case p_tramo when 'libre-puente' then 130000 when 'libre-ciudad' then 80000 when 'libre-nudo' then 55000 when 'libre-costa' then 62000 when 'libre-sierra' then 110000 else 40000 end;
  if p_ms is null or p_ms < minimo or p_ms > 900000 then raise exception 'tiempo no válido'; end if;
  insert into public.jugadores (huella, nombre, coche) values (h, public.ut_nombre(p_nombre), left(p_coche, 24)) on conflict (huella) do update set nombre = excluded.nombre, coche = excluded.coche, visto = now();
  select ultimo_envio into ult from public.jugadores where huella = h for update;
  if ult is not null and ult > now() - interval '15 seconds' then raise exception 'demasiado seguido'; end if;
  update public.jugadores set ultimo_envio = now() where huella = h;
  insert into public.tiempos as t (tramo, huella, ms, coche) values (p_tramo, h, p_ms, left(p_coche, 24))
  on conflict (tramo, huella) do update set intentos = t.intentos + 1, fecha = case when excluded.ms < t.ms then now() else t.fecha end, coche = case when excluded.ms < t.ms then excluded.coche else t.coche end, ms = least(t.ms, excluded.ms);
  return public.tabla_tramo(p_tramo, p_clave, 1);
end $$;

-- Top global: 1000 puntos al mejor de cada pista y a los demás en proporción a su tiempo. Máximo 2000.
create or replace function public.tabla_general(p_clave text, p_n integer default 20) returns json language sql stable security definer set search_path = '' as $$
  with b as (select tramo, min(ms) as m from public.tiempos where tramo in ('libre-nudo', 'libre-puente', 'libre-ciudad', 'libre-costa', 'libre-sierra') group by tramo),
  p as (select t.huella, round(sum(1000.0 * power(b.m::numeric / t.ms, 3)))::integer as puntos, max(t.fecha) as f from public.tiempos t join b using (tramo) group by t.huella),
  o as (select row_number() over (order by p.puntos desc, p.f) as puesto, j.nombre, p.puntos, j.coche, p.huella = public.ut_huella(coalesce(p_clave, '')) as yo from p join public.jugadores j using (huella)),
  m as (select puesto from o where yo)
  select json_build_object('total', (select count(*) from o), 'filas', coalesce((select json_agg(json_build_object('puesto', puesto, 'nombre', nombre, 'puntos', puntos, 'coche', coche, 'yo', yo) order by puesto) from o where puesto <= least(greatest(p_n, 1), 50) or puesto between (select puesto from m) - 2 and (select puesto from m) + 1), '[]'::json))
$$;

revoke all on function public.ut_huella(text), public.ut_nombre(text), public.ut_valida(text), public.visita(text, text, text), public.tabla_tramo(text, text, integer), public.manda_tiempo(text, text, text, integer, text), public.tabla_general(text, integer) from public;
grant execute on function public.visita(text, text, text), public.tabla_tramo(text, text, integer), public.manda_tiempo(text, text, text, integer, text), public.tabla_general(text, integer) to anon, authenticated;
