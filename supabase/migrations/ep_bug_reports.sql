-- Report a Bug (Dec 5 2026): insert-only from the site; nobody can read reports from the client.
create table if not exists public.ep_bug_reports (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  what text not null check (char_length(what) between 3 and 2000),
  expected text check (expected is null or char_length(expected) <= 1000),
  contact text check (contact is null or char_length(contact) <= 120),
  tab text check (tab is null or char_length(tab) <= 40),
  league text check (league is null or char_length(league) <= 20),
  diag jsonb check (diag is null or octet_length(diag::text) <= 20000),
  shots jsonb not null default '[]'::jsonb check (jsonb_typeof(shots) = 'array' and jsonb_array_length(shots) <= 3 and octet_length(shots::text) <= 2600000),
  status text not null default 'new'
);
alter table public.ep_bug_reports enable row level security;
create policy ep_bug_reports_insert on public.ep_bug_reports for insert to anon, authenticated with check (status = 'new' and at > now() - interval '5 minutes' and at < now() + interval '1 minute');
create or replace function public.ep_bug_reports_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.ep_bug_reports where at > now() - interval '10 minutes') >= 30 then
    raise exception 'too many reports right now, try again in a few minutes';
  end if;
  return new;
end $$;
revoke all on function public.ep_bug_reports_guard() from public, anon, authenticated;
create trigger ep_bug_reports_guard before insert on public.ep_bug_reports for each row execute function public.ep_bug_reports_guard();
grant insert on public.ep_bug_reports to anon, authenticated;
revoke select, update, delete on public.ep_bug_reports from anon, authenticated;
