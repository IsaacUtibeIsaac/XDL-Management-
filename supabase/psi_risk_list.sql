create or replace function public.psi_risk_list(p_days integer default 7)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
  if not (is_platform_admin() or xdl_has_psi()) then
    raise exception 'PSI access only.';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(t) order by t.at desc) from (
    select * from psi_risk r
    where r.score >= 40 and r.at >= now() - make_interval(days => p_days)
    order by r.at desc limit 50) t), '[]'::jsonb);
end $$;
