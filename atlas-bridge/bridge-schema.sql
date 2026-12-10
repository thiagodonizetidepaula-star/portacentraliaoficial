begin;
create table if not exists public.atlas_bridge_messages_v1 (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 sender text not null check (sender in ('thiago','jarvis','visao')),
 recipient text not null check (recipient in ('thiago','jarvis','visao')),
 body text not null check (char_length(body) between 1 and 8000),
 status text not null default 'pending' check (status in ('pending','read','archived')),
 created_at timestamptz not null default now()
);
alter table public.atlas_bridge_messages_v1 enable row level security;
revoke all on public.atlas_bridge_messages_v1 from public, anon, authenticated;
grant select, insert on public.atlas_bridge_messages_v1 to authenticated;
grant update (status) on public.atlas_bridge_messages_v1 to authenticated;
create policy atlas_bridge_read_own_v1 on public.atlas_bridge_messages_v1 for select to authenticated using ((select auth.uid()) = owner_id);
create policy atlas_bridge_insert_own_v1 on public.atlas_bridge_messages_v1 for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy atlas_bridge_update_own_v1 on public.atlas_bridge_messages_v1 for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create index atlas_bridge_owner_created_v1 on public.atlas_bridge_messages_v1(owner_id, created_at desc);
commit;
