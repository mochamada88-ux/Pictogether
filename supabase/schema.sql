-- ============================================================
-- Pictogether — Supabase Schema (Database + Storage + Realtime)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Tabel Party Rooms
create table if not exists public.party_rooms (
  id text primary key,
  code text unique not null,
  title text not null,
  pin text default '',
  mode text not null default 'instant' check (mode in ('instant', 'film_roll')),
  preset_id text not null default 'ccd2005',
  max_shots_per_user integer not null default 24,
  is_revealed boolean not null default true,
  drive_folder_id text,
  drive_folder_url text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days')
);

-- 2. Tabel Photos (Metadata)
create table if not exists public.photos (
  id text primary key,
  room_code text not null references public.party_rooms(code) on delete cascade,
  author text not null default 'Guest',
  filter_id text not null default 'ccd2005',
  storage_path text not null,
  public_url text not null,
  likes integer not null default 0,
  timestamp_label text not null,
  captured_at timestamptz not null default now()
);

create index if not exists idx_photos_room_code on public.photos(room_code, captured_at desc);

-- 3. Row Level Security (Guest Mode MVP — terbuka untuk peserta room)
alter table public.party_rooms enable row level security;
alter table public.photos enable row level security;

drop policy if exists "Allow public read rooms" on public.party_rooms;
create policy "Allow public read rooms" on public.party_rooms for select using (true);

drop policy if exists "Allow public insert rooms" on public.party_rooms;
create policy "Allow public insert rooms" on public.party_rooms for insert with check (true);

drop policy if exists "Allow public update rooms" on public.party_rooms;
create policy "Allow public update rooms" on public.party_rooms for update using (true);

drop policy if exists "Allow public read photos" on public.photos;
create policy "Allow public read photos" on public.photos for select using (true);

drop policy if exists "Allow public insert photos" on public.photos;
create policy "Allow public insert photos" on public.photos for insert with check (true);

drop policy if exists "Allow public update photos" on public.photos;
create policy "Allow public update photos" on public.photos for update using (true);

drop policy if exists "Allow public delete photos" on public.photos;
create policy "Allow public delete photos" on public.photos for delete using (true);

-- 4. Storage Bucket: pictogether-photos
insert into storage.buckets (id, name, public)
values ('pictogether-photos', 'pictogether-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public read pictogether photos" on storage.objects;
create policy "Public read pictogether photos"
  on storage.objects for select
  using (bucket_id = 'pictogether-photos');

drop policy if exists "Public upload pictogether photos" on storage.objects;
create policy "Public upload pictogether photos"
  on storage.objects for insert
  with check (bucket_id = 'pictogether-photos');

drop policy if exists "Public delete pictogether photos" on storage.objects;
create policy "Public delete pictogether photos"
  on storage.objects for delete
  using (bucket_id = 'pictogether-photos');

-- 5. Aktifkan Supabase Realtime untuk sinkronisasi foto instan antar HP (aman dijalankan ulang)
do $$
begin
  alter publication supabase_realtime add table public.photos;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.party_rooms;
exception when duplicate_object then null;
end $$;
