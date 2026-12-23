create or replace view public.psi_risk with (security_invoker = true) as
with s as (
  select p.at, p.email, p.app, p.net, p.new_device, p.new_network, g.country
  from psi_sessions p
  left join lateral psi_ip_info(p.ip::text) g on true
), f as (
  select s.*,
    s.country is not null
    and exists (select 1 from s o where o.email = s.email and o.at < s.at
                and o.country is not null)
    and not exists (select 1 from s o where o.email = s.email and o.at < s.at
                and o.country = s.country) as new_country,
    extract(hour from s.at at time zone 'Africa/Lagos') < 5 as odd_hour,
    (select count(distinct o.net) from psi_sessions o where o.email = s.email
      and o.at between s.at - interval '1 hour' and s.at) >= 3 as hopping
  from s
)
select at, email, app, country,
  coalesce(new_device, false)::int * 30 + coalesce(new_network, false)::int * 10
  + new_country::int * 40 + odd_hour::int * 15 + hopping::int * 20 as score,
  concat_ws(', ',
    case when new_device then 'new device' end,
    case when new_network then 'new network' end,
    case when new_country then 'new country' end,
    case when odd_hour then 'midnight to 5am' end,
    case when hopping then '3+ networks in an hour' end) as reasons
from f;

revoke all on public.psi_risk from anon, authenticated;
