-- 매치데이: 앱을 닫아도 오는 경기 알림(웹 푸시)
-- Supabase 대시보드 > SQL Editor > New query 에 통째로 붙여 넣고 Run 하세요.
-- 여러 번 실행해도 괜찮아요. (schema.sql을 먼저 실행해 둔 프로젝트 기준)

-- 0) 5분마다 깨우는 시계(pg_cron)와 바깥 주소를 부르는 도구(pg_net)
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1) 보낼 알림 (한 줄 = 한 기기의 한 경기 알림 하나)
create table if not exists public.push_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null,
  subscription jsonb not null,
  kind text not null check (kind in ('lineup', 'kickoff')),
  event_key text not null,
  match jsonb not null,
  kickoff timestamptz not null,
  notify_at timestamptz not null,
  token uuid not null default gen_random_uuid(),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (endpoint, kind, event_key)
);

create index if not exists push_alerts_due on public.push_alerts (notify_at) where sent_at is null;

alter table public.push_alerts enable row level security;
grant select, insert, update, delete on public.push_alerts to authenticated;

drop policy if exists "push_alerts: 내 것만" on public.push_alerts;
create policy "push_alerts: 내 것만" on public.push_alerts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2) 알림 보내는 서버(/api/push)가 번호+비밀표로 내용을 받아 가는 함수
create or replace function public.push_job(p_id uuid, p_token uuid)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'subscription', subscription,
    'kind', kind,
    'match', match,
    'kickoff', kickoff
  )
  from public.push_alerts
  where id = p_id and token = p_token and sent_at is null
$$;

-- 3) 보냈다고 표시. 그 기기가 구독을 끊었으면(p_gone) 그 기기 알림을 모두 지워요.
create or replace function public.push_done(p_id uuid, p_token uuid, p_gone boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_endpoint text;
begin
  select endpoint into v_endpoint from public.push_alerts where id = p_id and token = p_token;
  if v_endpoint is null then
    return;
  end if;
  if p_gone then
    delete from public.push_alerts where endpoint = v_endpoint;
  else
    update public.push_alerts set sent_at = now() where id = p_id;
  end if;
end;
$$;

revoke all on function public.push_job(uuid, uuid) from public;
revoke all on function public.push_done(uuid, uuid, boolean) from public;
grant execute on function public.push_job(uuid, uuid) to anon, authenticated;
grant execute on function public.push_done(uuid, uuid, boolean) to anon, authenticated;

-- 4) 5분마다: 보낼 때가 된 알림을 /api/push 에 넘기고, 이틀 지난 알림은 정리해요.
--    배포 주소가 바뀌면 아래 주소만 고쳐서 다시 실행하세요.
select cron.unschedule('matchday-push')
where exists (select 1 from cron.job where jobname = 'matchday-push');

select cron.schedule(
  'matchday-push',
  '*/5 * * * *',
  $job$
    select net.http_post(
      url := 'https://matchday-zeta-five.vercel.app/api/push',
      body := jsonb_build_object('id', id, 'token', token),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 20000
    )
    from public.push_alerts
    where sent_at is null
      and notify_at <= now()
      and kickoff > now() - interval '30 minutes';

    delete from public.push_alerts where kickoff < now() - interval '2 days';
  $job$
);
