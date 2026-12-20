-- ==============================================================================
--  bom_schema.sql - BOM norms derived from realized objects (1C cost report)
--  Supabase project ohnghdnixulnvrvcapgf.  RLS: admin only.
--  Data is NOT in this file: load it from admin-bom.html (Import).
-- ==============================================================================

create table if not exists public.bom_roles (
  role text primary key, label text not null, sort_order int not null default 100);

create table if not exists public.item_role (
  guid uuid primary key,
  item_name text not null,
  unit text,
  role text not null,
  unit_cost numeric(14,2), unit_cost_min numeric(14,2), unit_cost_max numeric(14,2),
  used_objects int, cost_total numeric(16,2),
  approved boolean not null default false,
  updated_at timestamptz not null default now());
create index if not exists item_role_role_idx on public.item_role(role);

create table if not exists public.bom_rules (
  id bigserial primary key,
  sys_type text not null, kw_from numeric not null, kw_to numeric not null,
  role text not null,
  basis text not null check (basis in ('per_kw','per_kwh','per_object')),
  qty numeric not null, qty_p25 numeric, qty_p75 numeric,
  n_objects int, coverage_pct int,
  approved boolean not null default false,
  unique (sys_type, kw_from, kw_to, role));

create table if not exists public.bom_role_positions (
  sys_type text not null, role text not null, guid uuid not null,
  used_on int, is_default boolean not null default false,
  primary key (sys_type, role, guid));

create table if not exists public.bom_fact (
  sys_type text not null, kw_from numeric not null, kw_to numeric not null,
  n_objects int not null, cost_per_kw numeric not null, cost_p25 numeric, cost_p75 numeric,
  primary key (sys_type, kw_from, kw_to));

alter table public.bom_roles enable row level security;
drop policy if exists bom_roles_admin on public.bom_roles;
create policy bom_roles_admin on public.bom_roles for all using (public.is_admin()) with check (public.is_admin());
alter table public.item_role enable row level security;
drop policy if exists item_role_admin on public.item_role;
create policy item_role_admin on public.item_role for all using (public.is_admin()) with check (public.is_admin());
alter table public.bom_rules enable row level security;
drop policy if exists bom_rules_admin on public.bom_rules;
create policy bom_rules_admin on public.bom_rules for all using (public.is_admin()) with check (public.is_admin());
alter table public.bom_role_positions enable row level security;
drop policy if exists bom_role_positions_admin on public.bom_role_positions;
create policy bom_role_positions_admin on public.bom_role_positions for all using (public.is_admin()) with check (public.is_admin());
alter table public.bom_fact enable row level security;
drop policy if exists bom_fact_admin on public.bom_fact;
create policy bom_fact_admin on public.bom_fact for all using (public.is_admin()) with check (public.is_admin());

-- done. Now open admin-bom.html as admin and import bom_data.json.
