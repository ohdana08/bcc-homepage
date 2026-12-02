create table public.classroom_a_drafts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 draft jsonb not null check(jsonb_typeof(draft)='object'),
 version uuid not null
);
alter table public.classroom_a_drafts enable row level security;
revoke all on public.classroom_a_drafts from public, anon, authenticated;
grant select,insert,update on public.classroom_a_drafts to authenticated;
create policy own_research_draft on public.classroom_a_drafts for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
