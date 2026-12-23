create table if not exists public.psi_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text, ip text, action text, table_name text, row_id text,
  changed text[]
);
alter table public.psi_events enable row level security;
revoke all on public.psi_events from anon, authenticated;

create or replace function public.psi_log_change()
returns trigger language plpgsql security definer
set search_path = public
as $$
declare o jsonb; n jsonb;
begin
  begin
    if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
    if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
    insert into psi_events (actor, ip, action, table_name, row_id, changed)
    values (
      coalesce(auth.jwt() ->> 'email', session_user),
      nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for',
      tg_op, tg_table_name, coalesce(n, o) ->> 'id',
      case when tg_op = 'UPDATE' then array(
        select key from jsonb_each(n) where value is distinct from o -> key) end
    );
  exception when others then
    raise warning 'PSI log failed: %', sqlerrm;  -- never block a sale
  end;
  return null;
end $$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public'
    and tablename not in ('psi_events', 'psi_sessions', 'ip_ranges')
  loop
    execute format('drop trigger if exists psi_audit on public.%I', t);
    execute format('create trigger psi_audit after insert or update or delete
      on public.%I for each row execute function public.psi_log_change()', t);
  end loop;
end $$;
