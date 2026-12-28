-- First site arrival per anonymous visit. No contact data or money.
create table public.geo_landings (
  id uuid primary key,
  channel text not null check(char_length(channel) between 1 and 24),
  medium text not null check(medium ~ '^[ptcu]:' and char_length(medium)<=16),
  campaign text not null check(char_length(campaign)<=32),
  content text not null check(char_length(content)<=24),
  arrived_at timestamptz not null default now()
);
create index geo_landing_time on public.geo_landings(arrived_at);
alter table public.geo_landings enable row level security;
revoke all on public.geo_landings from public,anon,authenticated;
grant select,insert on public.geo_landings to service_role;
create function public.geo_landing(p_id uuid,p_channel text,p_medium text,p_campaign text,p_content text)
returns void language sql security invoker set search_path='' as $$
  insert into public.geo_landings(id,channel,medium,campaign,content)
  values(p_id,p_channel,p_medium,p_campaign,p_content) on conflict(id) do nothing;
$$;

-- Keep historical and unmatched checks visible without inventing homepage visits.
create function public.geo_channel_report(p_from date,p_until date)
returns jsonb language sql stable security invoker set search_path='' as $$
 with v as (
  select coalesce(l.id,g.id) id,coalesce(l.channel,g.channel) channel,
    coalesce(l.medium,g.medium) medium,coalesce(l.campaign,g.campaign) campaign,
    coalesce(l.content,g.content) content,l.id landing,g.id geo,g.started_at,g.finished_at,g.audited_at
  from public.geo_landings l full join public.geo_visits g on l.id=g.id
  where coalesce(l.arrived_at,g.arrived_at) >= (p_from::timestamp at time zone 'Asia/Seoul')
    and coalesce(l.arrived_at,g.arrived_at) < ((p_until+1)::timestamp at time zone 'Asia/Seoul')
 ), g as (
    select channel,medium,campaign,content,count(landing) as landings,count(geo) filter(where landing is not null) as matched,count(geo) as visits,count(started_at) as starts,
      count(finished_at) as finishes,count(audited_at) as audits,
      count(*) filter(where finished_at is not null and exists (
        select 1 from public.geo_applications a where a.visit_id=v.id and a.after_check
      )) as converted
    from v group by channel,medium,campaign,content
  ), apps as (
    select a.id,a.intent,a.reported_at,a.case_id,v.channel,v.medium,v.campaign,v.content,
      a.after_check,c.institution_name,c.project_name,c.status
    from v join public.geo_applications a on a.visit_id=v.id
    left join public.proposal_cases c on c.id=a.case_id
    order by a.reported_at desc,a.id
  )
  select jsonb_build_object('groups',coalesce((select jsonb_agg(g) from g),'[]'),
    'applications',coalesce((select jsonb_agg(apps order by reported_at desc,id) from apps),'[]'));
$$;
revoke execute on function public.geo_landing(uuid,text,text,text,text),public.geo_channel_report(date,date) from public,anon,authenticated;
grant execute on function public.geo_landing(uuid,text,text,text,text),public.geo_channel_report(date,date) to service_role;
notify pgrst,'reload schema';
