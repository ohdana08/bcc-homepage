create table public.classroom_student_notes (
 user_id uuid not null references auth.users(id) on delete cascade,
 course text not null check(length(course) between 1 and 64),
 field text not null check(length(field) between 1 and 240),
 value text not null check(octet_length(value)<=1048576),
 primary key(user_id,course,field)
);
alter table public.classroom_student_notes enable row level security;
revoke all on public.classroom_student_notes from public, anon, authenticated;
grant select,insert,update on public.classroom_student_notes to authenticated;
create policy own_classroom_notes on public.classroom_student_notes for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
