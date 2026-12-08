-- Plugg: databas och behörigheter i Supabase.
-- Körs en gång i Supabase → SQL Editor.
--
-- Regler:
--   * Alla inloggade får läsa materialet.
--   * Bara admin (de som finns i tabellen admins) får lägga till, ändra och ta bort.
-- Reglerna (Row Level Security) gäller i databasen och kan inte kringgås från webbläsaren.

-- Vilka användare som är admin.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.admins enable row level security;

-- Var och en får se om just hen själv är admin (sidan visar då adminpanelen).
drop policy if exists "Se sin egen adminrad" on public.admins;
create policy "Se sin egen adminrad" on public.admins
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Hjälpfunktion som reglerna använder. security definer så att den kan läsa admins-tabellen.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Allt material: prov, flashcards, instuderingsfrågor och klickfrågor.
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  collection text not null check (collection in ('events', 'flashcards', 'studyQuestions', 'quizQuestions')),
  subject text not null check (subject in ('so', 'matte', 'engelska', 'no', 'svenska')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 20000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.items enable row level security;

drop policy if exists "Inloggade läser material" on public.items;
create policy "Inloggade läser material" on public.items
  for select to authenticated
  using (true);

drop policy if exists "Admin lägger till material" on public.items;
create policy "Admin lägger till material" on public.items
  for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Admin ändrar material" on public.items;
create policy "Admin ändrar material" on public.items
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admin tar bort material" on public.items;
create policy "Admin tar bort material" on public.items
  for delete to authenticated
  using ((select public.is_admin()));

-- Nya Supabase-projekt ger inte tabellerna några rättigheter automatiskt.
-- Inloggade får grundrättigheter här. Reglerna ovan avgör sedan vad var och en faktiskt får göra.
-- Den som inte är inloggad (anon) får ingenting.
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.items to authenticated;

-- ------------------------------------------------------------------
-- Gör dig själv till admin (kör EFTER att du har skapat ditt konto på sidan).
-- Byt ut adressen mot den e-post du registrerade dig med:
--
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'din.adress@exempel.se';
