-- Panel de administración: pagos, plazos, pausa, papelera e historial. Solo agrega; no cambia filas existentes.
alter table public.minas add column if not exists suspension text check (suspension in ('pausa','papelera')),
  add column if not exists suspendida timestamptz, add column if not exists plan_previo text;

create table if not exists public.pagos(
  id bigint generated always as identity primary key, creado timestamptz not null default now(),
  mina_id uuid references public.minas(id) on delete set null, mina text not null,
  fecha date not null, monto numeric(10,2) not null check (monto > 0 and monto <= 100000),
  metodo text not null check (metodo in ('paypal','hotmart','transferencia','efectivo','otro')),
  ref text check (char_length(ref) <= 80), plan text not null check (plan in ('basico','pro')), hasta date not null,
  nota text check (char_length(nota) <= 300), antes jsonb not null default '{}', anulado timestamptz);
create index if not exists pagos_mina on public.pagos(mina_id);
create unique index if not exists pagos_ref on public.pagos(metodo, lower(ref)) where anulado is null and ref is not null;
create table if not exists public.admin_historial(
  id bigint generated always as identity primary key, creado timestamptz not null default now(), por uuid,
  mina_id uuid, mina text, accion text not null, detalle text);
create index if not exists admin_historial_creado on public.admin_historial(creado desc);
alter table public.pagos enable row level security;
alter table public.admin_historial enable row level security;
revoke all on public.pagos, public.admin_historial from anon, authenticated;

create or replace function public.admin_anota(p_id uuid, p_accion text, p_detalle text) returns void
language sql security definer set search_path to '' as $f$
  insert into public.admin_historial(por, mina_id, mina, accion, detalle)
  values (auth.uid(), p_id, (select nombre from public.minas where id = p_id), p_accion, left(p_detalle,300)) $f$;

create or replace function public.admin_mina(p_mina uuid) returns public.minas
language plpgsql security definer set search_path to '' as $f$
declare m public.minas;
begin
  if not public.es_admin_global() then raise exception 'No autorizado'; end if;
  select * into m from public.minas where id = p_mina for update;
  if m.id is null then raise exception 'Esa mina ya no existe'; end if;
  return m;
end $f$;

create or replace function public.admin_panel() returns jsonb
language plpgsql stable security definer set search_path to '' as $f$
begin
  if not public.es_admin_global() then raise exception 'No autorizado'; end if;
  return jsonb_build_object(
   'minas', coalesce((select jsonb_agg(to_jsonb(m) || jsonb_build_object(
      'propia', exists(select 1 from public.admins a where a.user_id = m.owner),
      'docs', (select count(*) from public.docs d where d.mina_id = m.id),
      'ultimo', (select max(d.updated_at) from public.docs d where d.mina_id = m.id),
      'regs7', (select coalesce(sum(u.regs),0) from public.uso u where u.mina_id = m.id and u.fecha > current_date - 7),
      'gente', (select coalesce(jsonb_agg(jsonb_build_object('nombre',b.nombre,'email',b.email,'rol',b.rol,'unido',b.unido,'duena',b.user_id = m.owner,
                 'visto',(select max(u.fecha) from public.uso u where u.mina_id = m.id and u.user_id = b.user_id)) order by b.unido),'[]') from public.miembros b where b.mina_id = m.id)
      ) order by m.creado desc) from public.minas m),'[]'),
   'pagos', coalesce((select jsonb_agg(to_jsonb(p) - 'antes' order by p.fecha desc, p.id desc) from public.pagos p),'[]'),
   'historial', coalesce((select jsonb_agg(to_jsonb(h) - 'por') from (select * from public.admin_historial order by id desc limit 200) h),'[]'),
   'opiniones', coalesce((select jsonb_agg(jsonb_build_object('creado',f.creado,'nota',f.nota,'texto',f.texto,'vista',f.vista,'mina',(select nombre from public.minas where id = f.mina_id))) from (select * from public.feedback order by creado desc limit 100) f),'[]'));
end $f$;

create or replace function public.admin_plan(p_mina uuid, p_plan text, p_fin date, p_nota text default null) returns void
language plpgsql security definer set search_path to '' as $f$
begin
  perform public.admin_mina(p_mina);
  if p_plan is null or p_plan not in ('trial','basico','pro','baja') then raise exception 'Plan no válido'; end if;
  if p_plan in ('basico','pro') and p_fin is null then raise exception 'Falta la fecha'; end if;
  update public.minas set plan = p_plan, plan_fin = (p_fin + time '23:59:59') at time zone 'America/Guayaquil', nota = coalesce(p_nota, nota),
    suspension = null, suspendida = null, plan_previo = null where id = p_mina;
  perform public.admin_anota(p_mina, 'Plan sin pago', p_plan || coalesce(' hasta ' || p_fin, ''));
end $f$;

create or replace function public.admin_plazo(p_mina uuid, p_fin date) returns void
language plpgsql security definer set search_path to '' as $f$
declare m public.minas; f timestamptz := (p_fin + time '23:59:59') at time zone 'America/Guayaquil';
begin
  m := public.admin_mina(p_mina);
  if m.suspension is not null then raise exception 'Reactiva la mina antes de cambiar el plazo'; end if;
  if p_fin is null or p_fin < current_date - 1 or p_fin > current_date + 4000 then raise exception 'Fecha no válida'; end if;
  if m.plan in ('basico','pro') then update public.minas set plan_fin = f where id = p_mina;
  elsif m.plan = 'trial' then update public.minas set trial_fin = f, pro_fin = f where id = p_mina;
  else raise exception 'Reactiva la mina antes de cambiar el plazo'; end if;
  perform public.admin_anota(p_mina, 'Plazo', 'del ' || coalesce(((case when m.plan = 'trial' then m.trial_fin else m.plan_fin end) at time zone 'America/Guayaquil')::date::text,'—') || ' al ' || p_fin);
end $f$;

create or replace function public.admin_suspender(p_mina uuid, p_tipo text) returns void
language plpgsql security definer set search_path to '' as $f$
declare m public.minas;
begin
  m := public.admin_mina(p_mina);
  if p_tipo is null or p_tipo not in ('pausa','papelera') then raise exception 'Acción no válida'; end if;
  if exists(select 1 from public.admins where user_id = m.owner) then raise exception 'Es tu propia mina: no se puede pausar ni eliminar desde aquí'; end if;
  update public.minas set suspension = p_tipo, suspendida = coalesce(m.suspendida, now()),
    plan_previo = case when m.suspension is null then m.plan else m.plan_previo end, plan = 'baja' where id = p_mina;
  perform public.admin_anota(p_mina, case p_tipo when 'pausa' then 'Pausa' else 'A la papelera' end, null);
end $f$;

create or replace function public.admin_reactivar(p_mina uuid, p_devolver boolean) returns void
language plpgsql security definer set search_path to '' as $f$
declare m public.minas; t interval;
begin
  m := public.admin_mina(p_mina);
  if m.plan <> 'baja' then raise exception 'La mina ya está activa'; end if;
  t := case when p_devolver and m.suspendida is not null then make_interval(days => floor(extract(epoch from now() - m.suspendida)/86400)::int) else interval '0' end; -- días completos
  update public.minas set plan = case when m.plan_previo in ('basico','pro','trial') then m.plan_previo else 'trial' end,
    trial_fin = case when trial_fin > m.suspendida then trial_fin + t else trial_fin end,
    pro_fin = case when pro_fin > m.suspendida then pro_fin + t else pro_fin end,
    plan_fin = case when plan_fin > m.suspendida then plan_fin + t else plan_fin end,
    suspension = null, suspendida = null, plan_previo = null where id = p_mina;
  perform public.admin_anota(p_mina, 'Reactivada', case when t > interval '0' then 'devuelve ' || extract(day from t) || ' días' end);
end $f$;

create or replace function public.admin_pago(p_mina uuid, p_plan text, p_monto numeric, p_metodo text, p_ref text, p_fecha date, p_hasta date, p_nota text) returns void
language plpgsql security definer set search_path to '' as $f$
declare m public.minas;
begin
  m := public.admin_mina(p_mina);
  if p_fecha is null or p_fecha > current_date + 1 then raise exception 'La fecha del pago no puede ser futura'; end if;
  if p_hasta is null or p_hasta < p_fecha or p_hasta > current_date + 4000 then raise exception 'La fecha de cobertura no es válida'; end if;
  begin
    insert into public.pagos(mina_id, mina, fecha, monto, metodo, ref, plan, hasta, nota, antes)
    values (p_mina, m.nombre, p_fecha, p_monto, p_metodo, nullif(trim(p_ref),''), p_plan, p_hasta, nullif(trim(p_nota),''),
      jsonb_build_object('plan',m.plan,'plan_fin',m.plan_fin,'suspension',m.suspension,'suspendida',m.suspendida,'plan_previo',m.plan_previo));
  exception when unique_violation then raise exception 'Ya registraste un pago con esa referencia'; end;
  update public.minas set plan = p_plan, plan_fin = (p_hasta + time '23:59:59') at time zone 'America/Guayaquil', suspension = null, suspendida = null, plan_previo = null where id = p_mina;
  perform public.admin_anota(p_mina, 'Pago', 'USD ' || p_monto || ' · ' || p_metodo || ' · ' || p_plan || ' hasta ' || p_hasta);
end $f$;

create or replace function public.admin_anular_pago(p_pago bigint) returns boolean
language plpgsql security definer set search_path to '' as $f$
declare p public.pagos; m public.minas; r boolean := false;
begin
  if not public.es_admin_global() then raise exception 'No autorizado'; end if;
  select * into p from public.pagos where id = p_pago for update;
  if p.id is null or p.anulado is not null then raise exception 'Ese pago no existe o ya está anulado'; end if;
  update public.pagos set anulado = now() where id = p_pago;
  if p.mina_id is not null then
    m := public.admin_mina(p.mina_id);
    -- el plan solo vuelve atrás si nada lo cambió después de este pago
    if m.plan = p.plan and m.plan_fin = (p.hasta + time '23:59:59') at time zone 'America/Guayaquil'
       and not exists(select 1 from public.pagos x where x.mina_id = p.mina_id and x.id > p.id and x.anulado is null) then
      update public.minas set plan = p.antes->>'plan', plan_fin = (p.antes->>'plan_fin')::timestamptz, suspension = p.antes->>'suspension',
        suspendida = (p.antes->>'suspendida')::timestamptz, plan_previo = p.antes->>'plan_previo' where id = p.mina_id;
      r := true;
    end if;
  end if;
  insert into public.admin_historial(por, mina_id, mina, accion, detalle) values (auth.uid(), p.mina_id, p.mina, 'Pago anulado', 'USD ' || p.monto || case when r then ' · el plan volvió al anterior' else ' · el plan no cambió' end);
  return r;
end $f$;

create or replace function public.admin_nota(p_mina uuid, p_nota text) returns void
language plpgsql security definer set search_path to '' as $f$
begin
  perform public.admin_mina(p_mina);
  update public.minas set nota = nullif(trim(p_nota),'') where id = p_mina;
end $f$;

create or replace function public.admin_eliminar(p_mina uuid, p_nombre text) returns void
language plpgsql security definer set search_path to '' as $f$
declare m public.minas; n bigint;
begin
  m := public.admin_mina(p_mina);
  if m.suspension is distinct from 'papelera' then raise exception 'Primero envíala a la papelera'; end if;
  if exists(select 1 from public.admins where user_id = m.owner) then raise exception 'Es tu propia mina: no se puede eliminar desde aquí'; end if;
  if trim(coalesce(p_nombre,'')) <> trim(m.nombre) then raise exception 'El nombre no coincide'; end if;
  select count(*) into n from public.docs where mina_id = p_mina;
  perform public.admin_anota(p_mina, 'Eliminada', n || ' registros');
  delete from public.minas where id = p_mina;
end $f$;

revoke all on function public.admin_anota(uuid,text,text), public.admin_mina(uuid) from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['admin_panel()','admin_plan(uuid,text,date,text)','admin_plazo(uuid,date)','admin_suspender(uuid,text)','admin_reactivar(uuid,boolean)',
    'admin_pago(uuid,text,numeric,text,text,date,date,text)','admin_anular_pago(bigint)','admin_nota(uuid,text)','admin_eliminar(uuid,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop; end $$;
