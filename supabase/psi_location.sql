-- a bad or missing IP now returns nothing instead of breaking the report
create or replace function public.psi_ip_info(p_ip text)
returns table (country text, asn int, org text)
language plpgsql stable
set search_path = public
as $$
begin
  return query
  select r.country, r.asn, r.org
  from (
    select * from ip_ranges i
    where i.start_ip <= p_ip::inet
    order by i.start_ip desc
    limit 1
  ) r
  where r.end_ip >= p_ip::inet;
exception when invalid_text_representation then
  return;
end $$;

create or replace function public.psi_activity_report(p_days integer default 7)
returns jsonb
language plpgsql stable security definer
set search_path to 'public'
as $function$
declare
  d integer := greatest(least(coalesce(p_days, 7), 90), 1);
  since timestamptz;
begin
  if not (is_platform_admin() or xdl_has_psi()) then
    raise exception 'PSI is open to the CEO, Cybersecurity & PSI and Product & Engineering only.';
  end if;
  since := now() - make_interval(days => d);
  return jsonb_build_object(
    'days', d,
    'generated_at', now(),
    'apps', coalesce((select jsonb_agg(to_jsonb(t)) from (
      select s.app, count(*)::int as sessions, count(distinct s.email)::int as people,
             count(distinct s.ip)::int as ips,
             (count(*) filter (where s.new_device))::int as new_devices,
             (count(*) filter (where s.new_network))::int as new_networks
      from psi_sessions s where s.at >= since group by s.app) t), '[]'::jsonb),
    'latest', coalesce((select jsonb_agg(to_jsonb(t)) from (
      select s.app, max(s.at) as last_at from psi_sessions s group by s.app) t), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(to_jsonb(t)) from (
      select s.email, s.app, count(*)::int as sessions, count(distinct s.ip)::int as ips,
             count(distinct s.net)::int as networks, min(s.at) as first_at, max(s.at) as last_at,
             (count(*) filter (where s.new_device))::int as new_devices,
             (count(*) filter (where s.new_network))::int as new_networks
      from psi_sessions s where s.at >= since
      group by s.email, s.app order by max(s.at) desc limit 100) t), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(to_jsonb(t) order by t.at desc) from (
      select x.*, g.country, g.org
      from (
        select s.at, s.email, s.app, s.ip, s.net, left(s.ua, 160) as ua,
               s.new_device, s.new_network, coalesce(b.name, '') as business
        from psi_sessions s left join businesses b on b.id = s.business_id
        where s.at >= since order by s.at desc limit 100
      ) x
      left join lateral psi_ip_info(x.ip::text) g on true
    ) t), '[]'::jsonb)
  );
end $function$;
