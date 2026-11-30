# SPEC 08 — Tabla `users` + enums y seed de usuario staff

> **Status:** Implemented
> **Depends on:** SPEC 07 (tabla `daycares` aplicada; schema objetivo: `../07-DB-Schema/opendaycare-database-schema.md`, tabla 2)
> **Date:** 2026-11-30
> **Objective:** Crear la tabla `public.users` con sus enums (`user_role`, `user_status`), un trigger `AFTER INSERT` en `auth.users` que espeja cada alta de Supabase Auth, RLS deny-all igual que `daycares`, y un usuario staff de prueba (`staff@soles.demo`) creado vía Admin API que deja una fila espejada lista para probar.

## Scope

**In:**

- Crear `supabase/migrations/<version>_create_users.sql` con:
  - Enums `public.user_role` (`staff`, `parent`, `admin`) y `public.user_status` (`pending`, `active`).
  - Tabla `public.users` exactamente según el diccionario (10 columnas, ver Migration SQL).
  - `id uuid PK` con FK → `auth.users(id)` `ON DELETE CASCADE` (mismo UUID que Supabase Auth).
  - `daycare_id uuid NOT NULL` FK → `daycares(id)` (un usuario tiene un daycare; un daycare tiene muchos usuarios).
  - `alter table public.users enable row level security;` sin policies (deny-all, igual que SPEC 07).
  - Función trigger `public.handle_new_user()` (`SECURITY DEFINER`) + trigger `on_auth_user_created` en `auth.users`, que lee `daycare_id`, `role`, `full_name` y `status` de `raw_user_meta_data` (patrón sugerido por el DB-Schema).
  - Función `public.set_updated_at()` + trigger `BEFORE UPDATE` en `users` (la tabla tiene `updated_at` y SPEC 07 no creó la función porque `daycares` no lo tiene).
- Crear el usuario staff de prueba con la Admin API (`POST /auth/v1/admin/users`, service_role key, `email_confirm: true`) durante la implementación. NO es SQL commiteado: `auth.users` es gestionado por Supabase; el artefacto del repo es la migración, la creación del usuario es un paso de verificación documentado en Commands.
- Verificar el estado remoto con `execute_sql`, `list_migrations`, Admin API y una petición REST (ver Acceptance criteria).
- Actualizar "Supabase → Estado actual" en `AGENTS.md`.
- Commitear spec + SQL + AGENTS.md.

**Out of scope (for future specs):**

- Enums de otras tablas (`relationship_type`, `invitation_status`, `post_type`, `child_status`): llegan con su tabla (especs 09+).
- Policies de RLS para `users` y `daycares` (spec de auth).
- Integración de auth en Next.js (`@supabase/ssr`, signup desde la app, login real). Cada usuario staff/parent futuro vía signup de la app queda para esa spec; aquí solo el seed manual.
- Tablas `rooms`, `children`, `invitations`, etc.
- Columna `email`/`password` en `public.users`: el diccionario lo prohíbe explícitamente (vive en `auth.users`).
- Backfill de filas huérfanas en `public.users` (no existen aún).

## Migration SQL

Contenido de `supabase/migrations/<version>_create_users.sql`:

```sql
-- Enums for application users. Values in English; the UI translates the labels.
create type public.user_role as enum ('staff', 'parent', 'admin');
create type public.user_status as enum ('pending', 'active');

-- Application profile, 1:1 with auth.users. One daycare has many users.
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  daycare_id uuid not null references public.daycares (id),
  role public.user_role not null,
  status public.user_status not null default 'active',
  full_name text not null,
  avatar_url text,
  notify_on_post boolean not null default true,
  daily_summary_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users enable row level security;

-- Mirror every new auth.users row into public.users.
-- Signup must pass daycare_id, role and full_name in raw_user_meta_data;
-- missing fields abort the insert (fail loudly, not silently with a wrong role).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, daycare_id, role, status, full_name)
  values (
    new.id,
    (new.raw_user_meta_data ->> 'daycare_id')::uuid,
    (new.raw_user_meta_data ->> 'role')::public.user_role,
    coalesce((new.raw_user_meta_data ->> 'status')::public.user_status, 'active'),
    new.raw_user_meta_data ->> 'full_name'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep updated_at accurate on any users update.
create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();
```

Notas de diseño:

- FK hacia `auth.users` (esquema gestionado) es soportada por Supabase en migraciones; es la forma canónica del patrón "profile mirror".
- `handle_new_user` es `SECURITY DEFINER` con `search_path = ''` y nombres fully-qualified: requisito para tocar `public.users` desde un trigger sobre `auth.users` sin grants extra (regla de `AGENTS.md`: SECURITY DEFINER solo si es imprescindible; aquí lo es porque el rol `authenticated` no inserta en `users`).
- `status` en el insert usa `coalesce(..., 'active')`: el default de columna no aplica porque la columna aparece explícitamente en la sentencia.
- Sin índices adicionales: `daycare_id` queda sin índice (1 fila); se agrega cuando haya consultas reales.

## Seed — usuario staff de prueba

Paso de implementación (no SQL del repo). Credenciales cerradas en la fase de preguntas:

| Campo           | Valor                                              |
| --------------- | -------------------------------------------------- |
| Email           | `staff@soles.demo`                                 |
| Password        | `Soles#2026`                                       |
| `email_confirm` | `true` (sin paso de confirmación por email)        |
| `role`          | `staff`                                            |
| `status`        | `active` (no se pasa; aplica el default)           |
| `full_name`     | `Caro Giménez` (la maestra de `mi-cuenta.dc.html`) |
| `daycare_id`    | uuid de `Guardería Sala Soles` (se lee con `execute_sql`) |

## Commands

Aplicar y verificar (durante la implementación, vía MCP de Supabase y shell; la service_role key solo en variable de entorno local, nunca commiteada):

```bash
# 1. uuid de la guardería seed
# MCP execute_sql:
#   select id from public.daycares where name = 'Guardería Sala Soles';

# 2. Aplicar migración: MCP apply_migration({ name: 'create_users', query: <sql idéntico al archivo> })

# 3. Crear el auth user staff (dispara handle_new_user)
curl -s -X POST "$SUPABASE_URL/auth/v1/admin/users" \
  -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "staff@soles.demo",
    "password": "Soles#2026",
    "email_confirm": true,
    "user_metadata": {
      "daycare_id": "<uuid-soles>",
      "role": "staff",
      "full_name": "Caro Giménez"
    }
  }'

# 4. Verificar espejo y FK
# MCP execute_sql:
#   select id, daycare_id, role, status, full_name from public.users;
#   select id, email from auth.users where email = 'staff@soles.demo';

# 5. Verificar trigger de cascade con un usuario temporal
# POST /auth/v1/admin/users (seed@temp.demo) → existe fila en public.users →
#   DELETE /auth/v1/admin/users/<id> → la fila desaparece.

# 6. Verificar trigger updated_at
# MCP execute_sql:
#   update public.users set notify_on_post = notify_on_post where role = 'staff';
#   select updated_at > created_at from public.users;  -- true

# 7. RLS deny-all desde el cliente (debe devolver [], no la fila staff)
curl -s "$SUPABASE_URL/rest/v1/users?select=id,role" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY"
```

## Project Structure

```
supabase/
  migrations/
    20261114190320_create_daycares.sql   → existente
    <version>_create_users.sql           → nuevo: único artefacto de código de esta spec
specs/08-users-table.md                  → esta spec
AGENTS.md                                → actualizar "Supabase → Estado actual"
```

## Code Style

- Como SPEC 07: identificadores SQL en inglés, snake_case; keywords en minúscula; una columna por línea; un comentario `--` por bloque no obvio.
- Valores de enums en inglés (`staff`, `pending`, ...). Las etiquetas UI se traducen en la capa de presentación.
- `full_name` del seed coincide con el mockup (`Caro Giménez`); el resto del seed (`staff@soles.demo`) es un dominio `.demo` de prueba, no un email real.

## Testing Strategy

Sin runner de tests. Verificación contra el proyecto remoto, como SPEC 07:

1. **Schema check:** `information_schema.columns` de `users` coincide columna por columna con el Migration SQL (10 columnas); `pg_type`/`pg_enum` listan los 2 enums con sus valores exactos.
2. **Constraints check:** PK en `id`, FK `id → auth.users` con `on delete = c`, FK `daycare_id → daycares`; NOT NULL en todo salvo `avatar_url`.
3. **Behavior checks:** trigger de espejo (Admin API crea usuario → fila aparece; `DELETE` del auth user → cascades), trigger `updated_at`, RLS deny-all (REST anon devuelve `[]`).
4. **History check:** `list_migrations` incluye `create_users` con la versión del archivo local.

El usuario temporal del paso 5 se borra al terminar: estado final = exactamente 1 fila en `users` y 1 en `auth.users` (staff). Rollback si algo falla: migración adelante `drop_users.sql` (`drop trigger`/`drop function` + `drop table public.users` + `drop type` de los 2 enums), nunca editar `create_users` ya aplicada.

## Boundaries

- **Always:**
  - SQL commiteado en `supabase/migrations/` antes (o en el mismo commit) de `apply_migration`; archivos byte-idénticos al SQL enviado.
  - Versión `YYYYMMDDHHMMSS` mayor que la última registrada; renombrar el archivo local si `apply_migration` registra otra.
  - Verificar con `list_migrations` + `execute_sql` + REST tras aplicar.
  - Service_role key solo en env local; la contraseña `Soles#2026` es de demo, no de producción.
- **Ask first:**
  - Cualquier columna, constraint, índice o policy adicional al Migration SQL.
  - Migraciones que toquen `daycares` u otras tablas.
- **Never:**
  - Crear/alterar tablas a mano desde el dashboard sin migración versionada (crear usuarios por Admin API no es DDL, está permitido).
  - Commitear `.env*`, service_role keys ni contraseñas en código de la app.
  - Autorización basada en `user_metadata` en policies futuras (usar columnas de `public.users` / `app_metadata`).
  - Insertar en `auth.users` con `crypt()` desde SQL.

## Acceptance criteria

- [x] `supabase/migrations/<version>_create_users.sql` existe y está commiteado; `list_migrations` remoto incluye `create_users` con esa versión.
- [x] `user_role` tiene exactamente `staff, parent, admin`; `user_status` exactamente `pending, active` (consulta a `pg_enum`).
- [x] `public.users` tiene exactamente las 10 columnas del Migration SQL con sus tipos/defaults/NOT NULL; `id` es FK a `auth.users` con cascade; `daycare_id` es FK a `daycares`.
- [x] RLS habilitado en `users` con 0 policies; `GET /rest/v1/users` con anon key devuelve `[]`.
- [x] `select count(*) from public.users` = 1 y la fila es `role = 'staff'`, `status = 'active'`, `full_name = 'Caro Giménez'`, `daycare_id` = uuid de "Guardería Sala Soles".
- [x] Existe el auth user `staff@soles.demo` con email confirmado; login con `POST /auth/v1/token?grant_type=password` y esas credenciales devuelve access token.
- [ ] Prueba de trigger: crear y borrar un auth user temporal deja y quita su fila en `public.users` (cascade funciona); al finalizar no queda ninguna fila extra.
- [x] `update` sobre la fila staff mueve `updated_at`.
- [x] `AGENTS.md` refleja el nuevo estado (tabla `users` + trigger + staff seed).
- [x] `npm run build` y `npx tsc --noEmit` siguen pasando (no se toca código de la app).

## Decisions

- **Yes:** solo los enums `user_role` y `user_status` (decisión del usuario). Cada migración trae lo que su tabla necesita; un `create_enums.sql` central acoplaría tablas futuras.
- **Yes:** trigger `AFTER INSERT` + Admin API para el seed (decisión del usuario), el patrón que sugiere el DB-Schema. **No:** `insert` directo en `auth.users` con `crypt()` en la migración — desaconsejado por Supabase y frágil ante cambios de GoTrue.
- **Yes:** trigger estricto — si `raw_user_meta_data` no trae `daycare_id`/`role`/`full_name`, el insert falla y el alta revierte. Mejor ruido en la cara que un perfil con rol/tenant incorrecto (multi-tenant).
- **Yes:** `daycare_id NOT NULL` (decisión del usuario); el rol `admin` global sin daycare se relajará en otra spec si llega.
- **Yes:** RLS enable sin policies (decisión del usuario) — mismo estado que `daycares`; sin auth integrado no hay forma de autorizar nada todavía.
- **Yes:** credenciales `staff@soles.demo` / `Soles#2026`, `status = 'active'` (decisión del usuario); el estado `pending` se modela en `invitations`, no en users.
- **Yes:** `full_name = 'Caro Giménez'` del mockup `mi-cuenta.dc.html` (Maestra · Sala Soles) para que la UI futura concuerde.
- **Yes:** función genérica `set_updated_at()` reutilizable por las tablas futuras que tengan `updated_at`.
- **No:** dar de alta el staff desde el signup de la app — la app sigue sin integración Supabase (SPEC 07 Out of scope).

## Risks

| Risk | Mitigation |
| --- | --- |
| Un alta futura sin metadata (dashboard/signup sin campos) aborta por el trigger estricto | Documentado aquí y en el comentario del SQL; la spec de auth pasará los campos desde la app. |
| El usuario Admin API queda sin fila espejada si el trigger fallara | Verificar `select from public.users` justo después del POST (paso 4 de Commands); remedio: corregir el trigger e insertar la fila con `execute_sql` una sola vez. |
| Contraseña de demo en spec/commits | Es credencial de entorno demo (`.demo`), igual que los seeds de SPEC 07; la service_role key nunca se commitea. |
| DDL en producción sin entorno local | Aditivo (una tabla, 2 enums, 2 funciones/trigger); sin destructivos; rollback = migración adelante `drop_users`. |
| `execute_sql` corre como rol superuser y no respeta RLS | Por eso la prueba deny-all usa REST con anon key, no `execute_sql` (mismo matiz que SPEC 07). |

## What is **not** in this spec

- Policies de RLS y toda autorización (spec de auth).
- Login/signup reales desde Next.js, `@supabase/ssr`, tipos generados.
- `rooms`, `children`, `invitations`, `posts` y los demás enums.
- Usuarios `parent` de prueba (llegan con la spec de invitations/parents).

Cada uno de esos, si llega, va en su propia spec.
