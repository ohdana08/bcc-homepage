-- Additive. Source signals never modify a contract or authorize a payment.
create table public.bcc_ai_visits (
 id uuid primary key, arrived_at timestamptz not null default now(),
 provider text not null check(provider in ('chatgpt','gemini','claude','perplexity','copilot','deepseek','grok')),
 evidence text not null check(evidence in ('utm','referrer','both','agent'))
);
create index bcc_ai_arrival on public.bcc_ai_visits(arrived_at);
create table public.bcc_ai_links (
 kind text not null check(kind in ('lead','tool')), ref text not null,
 case_id uuid unique not null references public.proposal_cases(id) on delete cascade,
 linked_by uuid not null, linked_at timestamptz not null default now(), primary key(kind,ref)
);
alter table public.bcc_ai_links enable row level security;
alter table public.bcc_ai_visits enable row level security;
revoke all on public.bcc_ai_visits, public.bcc_ai_links from public,anon,authenticated;
grant select,insert on public.bcc_ai_visits to service_role;
grant select,insert,delete on public.bcc_ai_links to service_role;

create function public.bcc_ai_link(p_kind text,p_ref text,p_case uuid,p_expected uuid,p_admin uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select from public.profiles where id=p_admin and is_admin) then return '{"error":"forbidden"}';end if;
 if p_case is null then
   delete from public.bcc_ai_links where kind=p_kind and ref=p_ref and case_id=p_expected;
   if not found then return '{"error":"conflict"}'; end if;
 else
   if p_expected is not null or not (
     (p_kind='lead' and exists(select from public.leads where id::text=p_ref and source like '%ai_provider=%'))
     or (p_kind='tool' and exists(select from public.tool_leads where id::text=p_ref and source ? 'ai_provider'))
   ) then return '{"error":"invalid"}';end if;
   perform 1 from public.proposal_cases where id=p_case for update;
   if not found or exists(select from public.lecture_requests where case_id=p_case)
     or exists(select from public.geo_applications where case_id=p_case) then return '{"error":"conflict"}'; end if;
   insert into public.bcc_ai_links(kind,ref,case_id,linked_by) values(p_kind,p_ref,p_case,p_admin);
 end if;
 return '{"ok":true}';
end $$;

create function public.bcc_ai_report(p_from date,p_until date)
returns jsonb language sql stable security invoker set search_path='' as $$
with bounds as (select p_from::timestamp at time zone 'Asia/Seoul' lo,(p_until+1)::timestamp at time zone 'Asia/Seoul' hi),
inputs(kind,ref,at_time,provider,evidence,visit,reported,auto_case,geo_ref) as (
 select 'lecture',receipt::text,created_at,payload#>>'{ai,provider}',payload#>>'{ai,evidence}',payload#>>'{ai,visit}',
 case when payload->>'discovery_source' in ('ChatGPT','Claude','Gemini','Grok','Perplexity','Copilot','DeepSeek','생성형 AI 검색 (ChatGPT·Gemini 등)','지인·기관 추천','네이버 검색','네이버 블로그','카카오톡','구글 등 기타 검색','SNS·유튜브','이전 강의·행사','기타','기억나지 않음') then payload->>'discovery_source' end,
 case_id,null::text from public.lecture_requests
 union all
 select 'lead',l.id::text,l.created_at,
 substring('&'||l.source from '&ai_provider=([a-z]+)(&|$)'),substring('&'||l.source from '&ai_evidence=([a-z]+)(&|$)'),
 substring('&'||l.source from '&ai_visit=([a-f0-9-]{36})(&|$)'),null,g.case_id,g.id::text
 from public.leads l left join public.geo_applications g on g.id::text=substring('&'||l.source from '&ref=([a-f0-9-]{36})(&|$)')
 where l.source like '%ai_provider=%'
 union all
 select 'tool',id::text,created_at,source->>'ai_provider',source->>'ai_evidence',source->>'ai_visit',null,null,null from public.tool_leads where source ? 'ai_provider'
), matched as (
 select i.*,coalesce(i.auto_case,b.case_id) case_id,b.case_id manual,
 (v.id is not null) observed
 from inputs i cross join bounds
 left join public.bcc_ai_links b on b.kind=i.kind and b.ref=i.ref
 left join public.bcc_ai_visits v on v.id::text=i.visit and v.provider=i.provider and v.evidence=i.evidence
 where i.at_time>=lo and i.at_time<hi
 and (i.provider is not null or i.reported in ('ChatGPT','Claude','Gemini','Grok','Perplexity','Copilot','DeepSeek','생성형 AI 검색 (ChatGPT·Gemini 등)'))
), summary as (
 select provider,count(*) visits from public.bcc_ai_visits,bounds where arrived_at>=lo and arrived_at<hi group by provider
)
select jsonb_build_object('visits',coalesce((select jsonb_agg(s) from summary s),'[]'),
 'applications',coalesce((select jsonb_agg(jsonb_build_object('kind',m.kind,'ref',m.ref,'at',m.at_time,
 'provider',m.provider,'evidence',m.evidence,'observed',m.observed,'reported',m.reported,'geo',m.geo_ref,'manual',m.manual,
 'case_id',m.case_id,'status',c.status,'duplicate',m.case_id is not null and (
 (m.kind!='lecture' and exists(select from public.lecture_requests where case_id=m.case_id)) or
 (m.manual is not null and exists(select from public.geo_applications where case_id=m.case_id)) or
 (m.kind!='lecture' and (select count(*) from matched d where d.case_id=m.case_id)>1))) order by m.at_time desc)
 from matched m left join public.proposal_cases c on c.id=m.case_id),'[]'));
$$;
revoke execute on function public.bcc_ai_report(date,date),public.bcc_ai_link(text,text,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.bcc_ai_report(date,date),public.bcc_ai_link(text,text,uuid,uuid,uuid) to service_role;
notify pgrst,'reload schema';
