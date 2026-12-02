-- Children status enum. Values in English; the UI translates the labels.
create type public.child_status as enum ('active', 'archived');

-- Rooms of a daycare. One daycare has many rooms.
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  daycare_id uuid not null references public.daycares (id),
  name text not null,
  created_at timestamptz not null default now()
);

create index rooms_daycare_id_idx on public.rooms (daycare_id);

-- Enrolled children. One room has many children.
create table public.children (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id),
  full_name text not null,
  birth_date date not null,
  enrolled_at date not null default current_date,
  medical_notes text,
  allergy_tags text[] not null default '{}',
  photo_consent boolean not null default true,
  status public.child_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index children_room_id_idx on public.children (room_id);

alter table public.rooms enable row level security;
alter table public.children enable row level security;

-- Tenant check for policies: the daycare of the current staff/admin user,
-- NULL otherwise. SECURITY DEFINER because public.users is deny-all, so a
-- plain subquery could not read it from a policy.
create function public.current_staff_daycare_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.daycare_id
  from public.users u
  where u.id = (select auth.uid())
    and u.status = 'active'
    and u.role in ('staff', 'admin');
$$;

revoke all on function public.current_staff_daycare_id() from public;
grant execute on function public.current_staff_daycare_id() to authenticated;

create policy rooms_staff_select on public.rooms
  for select to authenticated
  using (daycare_id = public.current_staff_daycare_id());

create policy children_staff_select on public.children
  for select to authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = children.room_id
        and r.daycare_id = public.current_staff_daycare_id()
    )
  );

create policy children_staff_insert on public.children
  for insert to authenticated
  with check (
    exists (
      select 1 from public.rooms r
      where r.id = children.room_id
        and r.daycare_id = public.current_staff_daycare_id()
    )
  );

create policy children_staff_update on public.children
  for update to authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = children.room_id
        and r.daycare_id = public.current_staff_daycare_id()
    )
  )
  with check (
    exists (
      select 1 from public.rooms r
      where r.id = children.room_id
        and r.daycare_id = public.current_staff_daycare_id()
    )
  );

-- Keep updated_at accurate on any children update.
create trigger children_set_updated_at
  before update on public.children
  for each row execute function public.set_updated_at();

-- Default rooms for Guardería Sala Soles (the staff seed belongs here).
insert into public.rooms (daycare_id, name)
select d.id, x.name
from public.daycares d
cross join (values ('Soles'), ('Lunas'), ('Estrellas')) as x(name)
where d.name = 'Guardería Sala Soles';
