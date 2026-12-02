# SPEC 10 — Tablas `rooms` y `children` + enums, seed de salas y policies RLS de staff

> **Status:** Implemented
> **Depends on:** SPEC 07 (tabla `daycares` aplicada), SPEC 08 (tabla `users` aplicada; schema objetivo: `../07-DB-Schema/opendaycare-database-schema.md`, tablas 3 y 4)
> **Date:** 2026-12-01
> **Objective:** Crear `public.rooms` y `public.children` (con el enum `child_status`), semillar tres salas por defecto — Soles, Lunas y Estrellas — en Guardería Sala Soles sin ningún niño, y habilitar RLS con policies que den a los usuarios staff/admin acceso de lectura y escritura dentro de su propio daycare, para que la SPEC 11 conecte `/kids` a datos reales.

## Why this spec exists

Las pantallas de niños (SPEC 02, 04, 05) muestran datos hardcodeados porque no existían `rooms` ni `children`. Para que `/kids` lea y escriba de verdad con la sesión creada por SPEC 09, el deny-all actual no sirve: esta spec abre exactamente el acceso mínimo que necesita la UI (staff del daycare), sin tocar `users` ni las demás tablas.

## Scope

**In:**

- Crear `supabase/migrations/<version>_create_rooms_children.sql` con:
  - Enum `public.child_status` (`active`, `archived`).
  - Tabla `public.rooms` según el diccionario: `id uuid PK default gen_random_uuid()`, `daycare_id uuid NOT NULL` FK → `daycares(id)`, `name text NOT NULL`, `created_at timestamptz NOT NULL default now()`.
  - Tabla `public.children`: `id uuid PK default gen_random_uuid()`, `room_id uuid NOT NULL` FK → `rooms(id)`, `full_name text NOT NULL`, `birth_date date NOT NULL`, `enrolled_at date NOT NULL default current_date`, `medical_notes text`, `allergy_tags text[] NOT NULL default '{}'`, `photo_consent boolean NOT NULL default true`, `status public.child_status NOT NULL default 'active'`, `created_at`/`updated_at timestamptz NOT NULL default now()`.
  - Índices: `rooms_daycare_id_idx` sobre `rooms(daycare_id)`; `children_room_id_idx` sobre `children(room_id)`.
  - Trigger `children_set_updated_at` (`BEFORE UPDATE`) reutilizando la función existente `public.set_updated_at()`.
  - Función helper `public.current_staff_daycare_id()` (`SECURITY DEFINER`, `STABLE`, `search_path = ''`): devuelve el `daycare_id` del usuario actual solo si su rol es `staff` o `admin` y su `status` es `active`; `NULL` en cualquier otro caso.
  - `alter table ... enable row level security` en ambas tablas, con policies `TO authenticated`:
    - `rooms_staff_select`: `USING (daycare_id = public.current_staff_daycare_id())`.
    - `children_staff_select`: `USING (EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = children.room_id AND r.daycare_id = public.current_staff_daycare_id()))`.
    - `children_staff_insert`: `WITH CHECK` con el mismo predicado.
    - `children_staff_update`: `USING` y `WITH CHECK` con el mismo predicado (el archivado es un UPDATE de `status`).
  - Sin policy de DELETE: el borrado es lógico (`status = 'archived'`).
- Seed dentro de la misma migración: 3 filas en `rooms` (`Soles`, `Lunas`, `Estrellas`) cuyo `daycare_id` es el de `Guardería Sala Soles`, obtenido por subselect sobre `daycares.name`. Cero filas en `children`.
- Verificar el estado remoto con `list_migrations`, `execute_sql` y REST con sesión staff + anon key (ver Commands).
- Actualizar "Supabase → Estado actual" en `AGENTS.md`.
- Commitear spec + SQL + AGENTS.md.

**Out of scope (for future specs):**

- UI de `/kids`: queda en SPEC 11.
- Policies para rol `parent`: `parent_children` no existe; llegan con la spec de vinculación de padres.
- Policies sobre `users` (sigue deny-all; la UI no necesita leerla todavía).
- Tablas `parent_children`, `invitations`, `posts`, etc., y sus enums.
- Fotos de niños ni Storage.
- Backfill de niños de ejemplo (decisión explícita del usuario: la tabla queda vacía).

## Migration SQL

Contenido de `supabase/migrations/<version>_create_rooms_children.sql`:

```sql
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
```

Notas de diseño:

- `rooms` no tiene `updated_at` (el diccionario solo define `created_at`); no lleva trigger.
- `allergy_tags` como `text[]` sigue la nota del DB-Schema: simplicidad sobre normalizar a `allergies` + `child_allergies`.
- No hay FK `created_by` hacia `users`: el diccionario no la define.
- El helper devuelve NULL para padres, usuarios `pending` o sin fila en `users`: todas las policies fallan cerradas (deny).

## Seed

| Sala        | daycare                     | niños |
| ----------- | --------------------------- | ----- |
| `Soles`     | Guardería Sala Soles (seed) | 0     |
| `Lunas`     | Guardería Sala Soles        | 0     |
| `Estrellas` | Guardería Sala Soles        | 0     |

Los otros 3 daycares del seed de SPEC 07 quedan sin salas en esta spec (decisión del usuario).

## Commands

```bash
# 1. Aplicar migración
# MCP apply_migration({ name: 'create_rooms_children', query: <sql idéntico al archivo> })

# 2. Verificar schema
# MCP execute_sql:
#   select table_name, column_name, data_type from information_schema.columns
#     where table_name in ('rooms','children') order by table_name, ordinal_position;
#   select typname, enumlabel from pg_type join pg_enum on pg_enum.enumtypid = pg_type.oid
#     where typname = 'child_status';
#   select count(*) from public.rooms;     -- 3
#   select count(*) from public.children;  -- 0

# 3. Verificar policies (RLS on, ninguna de DELETE)
# MCP execute_sql:
#   select c.relname, p.polname, p.polcmd
#   from pg_policy p join pg_class c on c.oid = p.polrelid
#   where c.relname in ('rooms', 'children');

# 4. Sesión staff y checks REST
curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "Content-Type: application/json" \
  -d '{"email":"staff@soles.demo","password":"<password del seed>"}'
# GET   /rest/v1/rooms?select=name         con Bearer access token → 3 filas
# GET   /rest/v1/rooms?select=name         con anon key            → []
# POST  /rest/v1/children {full_name, birth_date, room_id}         → 201
# PATCH /rest/v1/children?id=eq.<uuid> {status:"archived"}         → 204, updated_at se mueve

# 5. Denegación cross-tenant
# POST /rest/v1/children con room_id de una sala de OTRO daycare → 0 filas afectadas / error RLS.
```

## Project Structure

```
supabase/
  migrations/
    20261114190320_create_daycares.sql      → existente
    20261130225724_create_users.sql         → existente
    <version>_create_rooms_children.sql     → nuevo: único artefacto de código de esta spec
specs/database/10-rooms-and-children-tables.md → esta spec
AGENTS.md                                   → actualizar "Supabase → Estado actual"
```

## Code Style

- Como SPECs 07/08: identificadores SQL en inglés, snake_case; keywords en minúscula; una columna por línea; un comentario `--` por bloque no obvio.
- Valores de enums en inglés. Nombres de salas en español (`Soles`) por ser datos, no enums, igual que `Guardería Sala Soles`.

## Testing Strategy

Sin runner de tests; verificación contra el proyecto remoto:

1. **Schema check:** columnas/tipos/defaults de `rooms` y `children` coinciden con el Migration SQL; `child_status` tiene exactamente `active, archived`; índices y trigger presentes.
2. **Policy check:** 4 policies (`rooms_staff_select`, `children_staff_select/insert/update`), ninguna de DELETE, RLS habilitado en ambas.
3. **Behavior checks:** seed 3 salas; REST anon `[]`; REST staff lee 3 salas y puede crear/archivar un niño propio; cross-tenant denegado; `updated_at` se mueve en PATCH. El niño de prueba se archiva o borra al terminar (estado final: `children` en 0 filas, o dejarlo documentado).
4. **History check:** `list_migrations` incluye `create_rooms_children` con la versión del archivo local.

Rollback si algo falla: migración adelante `drop_rooms_children.sql` (policies + trigger + function + índices + tablas + enum), nunca editar una migración aplicada.

## Boundaries

- **Always:** SQL commiteado en `supabase/migrations/` antes (o en el mismo commit) de `apply_migration`; archivos byte-idénticos al SQL enviado; versión `YYYYMMDDHHMMSS` mayor que la última registrada.
- **Ask first:** cualquier columna, constraint, índice o policy adicional al Migration SQL; policies para `parent`.
- **Never:** crear/alterar tablas a mano desde el dashboard sin migración; grants de la function helper a `anon`; exponer la service_role key.

## Acceptance criteria

- [x] `supabase/migrations/<version>_create_rooms_children.sql` existe, está commiteado, y `list_migrations` incluye `create_rooms_children`.
- [x] `child_status` tiene exactamente `active, archived` (consulta a `pg_enum`).
- [x] `rooms` tiene las 4 columnas y `children` las 10 del Migration SQL, con FK, NOT NULL y defaults exactos.
- [x] `select count(*) from public.rooms` = 3 (`Soles`, `Lunas`, `Estrellas`), todas con `daycare_id` = uuid de `Guardería Sala Soles`; `public.children` en 0 filas.
- [x] RLS habilitado en ambas tablas; existen exactamente las 4 policies de staff y ninguna de DELETE.
- [x] `GET /rest/v1/rooms` con anon key devuelve `[]`.
- [x] `GET /rest/v1/rooms` con sesión de `staff@soles.demo` devuelve las 3 salas.
- [x] `POST /rest/v1/children` con sesión staff y un `room_id` válido crea la fila (luego se elimina o archiva para dejar la tabla vacía).
- [x] `PATCH ... {status:"archived"}` sobre un niño propio actualiza `status` y mueve `updated_at`.
- [x] Insertar un niño con `room_id` de otro daycare es rechazado por RLS.
- [x] `public.current_staff_daycare_id()` devuelve NULL para anon y para usuarios sin fila/staff `active`.
- [x] `AGENTS.md` refleja el nuevo estado (tablas `rooms`/`children`, policies staff, 3 salas seed).

## Decisions

- **Yes:** policies en esta spec (decisión del usuario). Sin ellas SPEC 11 no puede leer ni escribir; el deny-all de 07/08 ya cumplió su etapa.
- **Yes:** helper `current_staff_daycare_id()` `SECURITY DEFINER`. `public.users` es deny-all y una subconsulta directa en la policy dependería de abrir permisos sobre esa tabla. El helper centraliza rol + estado + tenant y falla cerrado (NULL).
- **Yes:** `admin` incluido en el helper desde el principio: mismo acceso que staff dentro de SU daycare; un admin global multi-daycare se resolverá cuando exista ese rol real (la columna `role` ya lo permite).
- **No:** policy de DELETE. "Borrar" niño = archivar (`child_status`), decisión del usuario.
- **Yes:** `enrolled_at` con default `current_date` y sin campo en el formulario: la UI del modal no lo pide y la fecha de alta real es el día del registro.
- **Yes:** `allergy_tags text[]` con default `'{}'`, sin tabla normalizada (nota del DB-Schema; decisión del usuario: texto libre separable por comas).
- **Yes:** seed de salas dentro de la migración vía subselect por nombre de daycare, como el seed de `daycares` en SPEC 07.
- **Yes:** índices en las FK (`rooms_daycare_id_idx`, `children_room_id_idx`) porque las policies y el agrupado de `/kids` los usan desde el primer día.
- **No:** salas para los otros 3 daycares seed (decisión del usuario): nadie tiene usuario en ellos.
- **No:** columna `avatar_url` en `children`: el diccionario no la define; los avatares de `/kids` se generan en UI.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| `SECURITY DEFINER` del helper se desprotege si alguien le grantea a `anon` | `revoke all from public` explícito + `grant to authenticated` único; lo verifica el schema check. |
| La policy de `children` consulta `rooms` dentro del predicado y podría aplicar su RLS recursivamente | El predicado usa el helper, no columnas de `rooms` filtradas por sesión; y ambos predicados son equivalentes para un staff. Se verifica con `execute_sql` como superuser y con REST como staff (mismo resultado esperado: 3 salas). |
| Seed por nombre de daycare falla si "Guardería Sala Soles" fuera renombrado | Es el nombre exacto commiteado en la migración de SPEC 07; el `where` deja 0 filas si no existe y el acceptance lo detecta. |
| Un usuario `pending` (padre futuro) con fila válida en `users` | El helper exige `status = 'active'`; denies por diseño. |

## What is **not** in this spec

- Cualquier cambio en `app/` o `components/` (SPEC 11).
- Policies para `parent`, `parent_children`, `invitations`.
- Policies sobre `users` (sigue deny-all).
- `posts`, `daily_summaries`, Storage, normalización de alergias.
- Niños de ejemplo en el seed (la tabla queda vacía por decisión explícita).

Cada uno de esos, si llega, va en su propia spec.
