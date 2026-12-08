-- Plugg: bara godkända kompisar kommer åt materialet.
-- Körs EFTER setup.sql, i Supabase → SQL Editor.
--
-- Vem som helst kan skapa ett konto, men bara medlemmar (och admin) får läsa materialet.
-- Admin godkänner medlemmar i adminpanelen på sidan.

create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  approved_at timestamptz not null default now()
);

alter table public.members enable row level security;

-- Läsa sin egen rad (eller alla, om man är admin). Ändringar görs bara via set_member nedan.
drop policy if exists "Se sin egen medlemsrad" on public.members;
create policy "Se sin egen medlemsrad" on public.members
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

grant select on public.members to authenticated;

-- Är den inloggade godkänd? Admin räknas alltid som godkänd.
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.members where user_id = (select auth.uid()))
      or exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- Materialet: bara medlemmar får läsa (ersätter regeln från setup.sql).
drop policy if exists "Inloggade läser material" on public.items;
drop policy if exists "Medlemmar läser material" on public.items;
create policy "Medlemmar läser material" on public.items
  for select to authenticated
  using ((select public.is_member()));

-- Lista alla konton (bara för admin), så att admin kan se vem som väntar på godkännande.
create or replace function public.list_users()
returns table (id uuid, email text, name text, created_at timestamptz, member boolean, admin boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Bara admin får se kontona' using errcode = '42501';
  end if;
  return query
    select u.id,
           u.email::text,
           coalesce(u.raw_user_meta_data ->> 'name', '')::text,
           u.created_at,
           exists (select 1 from public.members m where m.user_id = u.id),
           exists (select 1 from public.admins a where a.user_id = u.id)
    from auth.users u
    order by u.created_at;
end;
$$;

-- Godkänn eller ta bort en medlem (bara för admin).
create or replace function public.set_member(target uuid, approved boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Bara admin får godkänna medlemmar' using errcode = '42501';
  end if;
  if approved then
    insert into public.members (user_id) values (target) on conflict do nothing;
  else
    delete from public.members where user_id = target;
  end if;
end;
$$;

revoke execute on function public.list_users() from public, anon;
revoke execute on function public.set_member(uuid, boolean) from public, anon;
grant execute on function public.list_users() to authenticated;
grant execute on function public.set_member(uuid, boolean) to authenticated;
