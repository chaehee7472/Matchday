-- 매치데이 계정 연동용 테이블·사진 보관함
-- Supabase 대시보드 > SQL Editor > New query 에 통째로 붙여 넣고 Run 하세요.
-- 여러 번 실행해도 괜찮아요.

-- 1) 경기 기록 (한 줄 = 기록 하나)
create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb,
  updated_at timestamptz not null,
  deleted boolean not null default false,
  primary key (user_id, id)
);

-- 2) 응원팀 설정·내가 뽑은 선수 같은 작은 데이터
create table if not exists public.user_kv (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null,
  primary key (user_id, key)
);

alter table public.records enable row level security;
alter table public.user_kv enable row level security;

grant select, insert, update, delete on public.records to authenticated;
grant select, insert, update, delete on public.user_kv to authenticated;

-- 내 데이터만 보고 쓸 수 있게
drop policy if exists "records: 내 것만" on public.records;
create policy "records: 내 것만" on public.records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_kv: 내 것만" on public.user_kv;
create policy "user_kv: 내 것만" on public.user_kv
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3) 사진 보관함 (비공개). 파일 경로: <내 사용자 id>/<사진 id>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "photos: 내 폴더만 보기" on storage.objects;
create policy "photos: 내 폴더만 보기" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "photos: 내 폴더에 올리기" on storage.objects;
create policy "photos: 내 폴더에 올리기" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "photos: 내 폴더 고치기" on storage.objects;
create policy "photos: 내 폴더 고치기" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "photos: 내 폴더에서 지우기" on storage.objects;
create policy "photos: 내 폴더에서 지우기" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
