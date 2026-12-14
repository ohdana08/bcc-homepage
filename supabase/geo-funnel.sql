-- Additive, business DB only. No financial values, contact details or questionnaire data.
create table public.geo_visits (
  id uuid primary key,
  channel text not null check (char_length(channel) between 1 and 24),
  medium text not null check (char_length(medium) <= 16),
  campaign text not null check (char_length(campaign) <= 32),
  content text not null check (char_length(content) <= 24),
  arrived_at timestamptz not null default now(),
  started_at timestamptz, finished_at timestamptz, audited_at timestamptz
);
create index geo_visit_time on public.geo_visits(arrived_at);
create table public.geo_applications (
  id uuid primary key,
  visit_id uuid not null references public.geo_visits(id),
  intent text not null check (intent in ('agency','education')),
  after_check boolean not null,
  reported_at timestamptz not null default now(),
  case_id uuid unique references public.proposal_cases(id) on delete set null,
  linked_at timestamptz, linked_by uuid
);
create index geo_application_visit on public.geo_applications(visit_id);
alter table public.geo_visits enable row level security;
alter table public.geo_applications enable row level security;
revoke all on public.geo_visits,public.geo_applications from public, anon, authenticated;
grant select,insert,update on public.geo_visits,public.geo_applications to service_role;

-- Each message is self-contained. Out-of-order delivery and retries do not move
-- attribution or double-count a visit, a completed check, or a reported 201.
create function public.geo_record(p_id uuid,p_channel text,p_medium text,p_campaign text,p_content text,
  p_step text,p_reference uuid,p_intent text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_step not in ('visit','start','finish','audit','submitted','submitted_after_check') then raise exception 'step'; end if;
  insert into public.geo_visits as v (id,channel,medium,campaign,content,started_at,finished_at,audited_at)
    values (p_id,p_channel,p_medium,p_campaign,p_content,
      case when p_step in ('start','finish','submitted_after_check') then now() end,
      case when p_step in ('finish','submitted_after_check') then now() end,
      case when p_step='audit' then now() end)
    on conflict(id) do update set
      started_at=coalesce(v.started_at,excluded.started_at),
      finished_at=coalesce(v.finished_at,excluded.finished_at),
      audited_at=coalesce(v.audited_at,excluded.audited_at)
    where (excluded.started_at is not null and v.started_at is null)
       or (excluded.finished_at is not null and v.finished_at is null)
       or (excluded.audited_at is not null and v.audited_at is null);
  if p_step in ('submitted','submitted_after_check') then
    insert into public.geo_applications(id,visit_id,intent,after_check) values(p_reference,p_id,p_intent,p_step='submitted_after_check')
      on conflict(id) do nothing;
  end if;
end $$;

-- Only the authenticated operator can confirm an attribution, one case per inquiry.
create function public.geo_link(p_reference uuid,p_expected uuid,p_case uuid,p_create text,p_admin uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  a public.geo_applications%rowtype;
  target uuid := p_case;
begin
  if not exists(select 1 from public.profiles where id=p_admin and is_admin is true)
    then return '{"error":"forbidden"}'; end if;
  select * into a from public.geo_applications where id=p_reference for update;
  if not found then return '{"error":"not_found"}'; end if;
  if a.case_id is distinct from p_expected then return '{"error":"conflict"}'; end if;
  if p_create is not null then
    if p_case is not null or a.case_id is not null or char_length(trim(p_create)) not between 1 and 100
      then return '{"error":"invalid"}'; end if;
    insert into public.proposal_cases(owner_id,institution_name,project_name,inquiry_date,inquiry_text,source)
    values(p_admin,trim(p_create),case a.intent when 'education' then 'GEO 교육' else 'GEO 진단·대행' end,
      (a.reported_at at time zone 'Asia/Seoul')::date,'GEO 상담 접수번호 '||a.id::text,'geo-check')
    returning id into target;
  elsif target is not null and not exists(select 1 from public.proposal_cases where id=target)
    then return '{"error":"not_found"}';
  end if;
  update public.geo_applications set case_id=target, linked_at=now(), linked_by=p_admin where id=a.id;
  return jsonb_build_object('case_id',target);
end $$;

-- Cohort: visit date in Korea. Later received amounts belong to the originating visit.
create function public.geo_report(p_from date,p_until date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with v as (
    select * from public.geo_visits where arrived_at >= (p_from::timestamp at time zone 'Asia/Seoul')
      and arrived_at < ((p_until+1)::timestamp at time zone 'Asia/Seoul')
  ), g as (
    select channel,medium,campaign,content,count(*) as visits,count(started_at) as starts,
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
revoke execute on function public.geo_record(uuid,text,text,text,text,text,uuid,text),
  public.geo_link(uuid,uuid,uuid,text,uuid), public.geo_report(date,date) from public,anon,authenticated;
grant execute on function public.geo_record(uuid,text,text,text,text,text,uuid,text),
  public.geo_link(uuid,uuid,uuid,text,uuid), public.geo_report(date,date) to service_role;
notify pgrst,'reload schema';
