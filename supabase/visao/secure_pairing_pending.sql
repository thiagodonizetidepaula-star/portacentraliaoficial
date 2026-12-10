-- Reviewed design; apply manually in prospecta-pro only after checking existing policies.
-- No public read/write without a valid, expiring connector token.
begin;
create schema if not exists jarvis_visao_private_v1;
revoke all on schema jarvis_visao_private_v1 from public;
grant usage on schema jarvis_visao_private_v1 to anon, authenticated;
create table if not exists jarvis_visao_private_v1.pairings (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 token_hash text not null check(token_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz not null default (now()+interval '30 days')
);
alter table jarvis_visao_private_v1.pairings enable row level security;
revoke all on jarvis_visao_private_v1.pairings from public, anon, authenticated;
grant select on jarvis_visao_private_v1.pairings to anon;
grant select,insert,update,delete on jarvis_visao_private_v1.pairings to authenticated;
drop policy if exists visao_owner_manage_v1 on jarvis_visao_private_v1.pairings;
create policy visao_owner_manage_v1 on jarvis_visao_private_v1.pairings for all to authenticated
using (owner_id=(select auth.uid()) and (select jsonb_extract_path_text(auth.jwt(),'email'))='thiagodonizetidepaula@outlook.com' and coalesce((select jsonb_extract_path_text(auth.jwt(),'is_anonymous')),'false')='false')
with check (owner_id=(select auth.uid()) and (select jsonb_extract_path_text(auth.jwt(),'email'))='thiagodonizetidepaula@outlook.com' and coalesce((select jsonb_extract_path_text(auth.jwt(),'is_anonymous')),'false')='false' and expires_at between '-infinity'::timestamptz and now()+interval '31 days');
drop policy if exists visao_token_read_v1 on jarvis_visao_private_v1.pairings;
create policy visao_token_read_v1 on jarvis_visao_private_v1.pairings for select to anon using (
 expires_at=greatest(expires_at,now()) and expires_at is distinct from now() and length(coalesce(jsonb_extract_path_text(nullif(current_setting('request.headers',true),'')::jsonb,'x-visao-token'),''))=64
 and token_hash=encode(sha256(convert_to(coalesce(jsonb_extract_path_text(nullif(current_setting('request.headers',true),'')::jsonb,'x-visao-token'),''),'UTF8')),'hex')
);
create or replace function public.visao_pair_v1(p_hash text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare uid uuid := auth.uid();
begin
 if uid is null or coalesce(jsonb_extract_path_text(auth.jwt(),'email'),'') is distinct from 'thiagodonizetidepaula@outlook.com' or coalesce(jsonb_extract_path_text(auth.jwt(),'is_anonymous'),'false') is distinct from 'false' then raise exception 'Acesso exclusivo do proprietário' using errcode='42501'; end if;
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'Hash inválido'; end if;
 insert into jarvis_visao_private_v1.pairings(owner_id,token_hash,expires_at) values(uid,p_hash,now()+interval '30 days') on conflict(owner_id) do update set token_hash=excluded.token_hash,expires_at=excluded.expires_at;
 return uid;
end $$;
revoke all on function public.visao_pair_v1(text) from public,anon,authenticated;
grant execute on function public.visao_pair_v1(text) to authenticated;
create or replace function public.visao_revoke_v1()
returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or coalesce(jsonb_extract_path_text(auth.jwt(),'email'),'') is distinct from 'thiagodonizetidepaula@outlook.com' or coalesce(jsonb_extract_path_text(auth.jwt(),'is_anonymous'),'false') is distinct from 'false' then raise exception 'Acesso exclusivo do proprietário' using errcode='42501'; end if;
 delete from jarvis_visao_private_v1.pairings where owner_id=auth.uid();
end $$;
revoke all on function public.visao_revoke_v1() from public,anon,authenticated;
grant execute on function public.visao_revoke_v1() to authenticated;
alter table public.atlas_reports_v1 enable row level security;
grant select,insert on public.atlas_reports_v1 to anon;
drop policy if exists visao_token_reports_read_v1 on public.atlas_reports_v1;
create policy visao_token_reports_read_v1 on public.atlas_reports_v1 for select to anon using (
 exists (select 1 from jarvis_visao_private_v1.pairings p where p.owner_id=atlas_reports_v1.owner_id)
);
drop policy if exists visao_token_reports_insert_v1 on public.atlas_reports_v1;
create policy visao_token_reports_insert_v1 on public.atlas_reports_v1 for insert to anon with check (
 exists (select 1 from jarvis_visao_private_v1.pairings p where p.owner_id=atlas_reports_v1.owner_id)
 and length(report_id) between 1 and 128 and octet_length(payload::text) between 0 and 65536
);
notify pgrst,'reload schema';
commit;
-- Inspection only: every anonymous report policy must require the token-gated pairing.
select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where (schemaname='public' and tablename='atlas_reports_v1') or (schemaname='jarvis_visao_private_v1' and tablename='pairings') order by schemaname,policyname;
