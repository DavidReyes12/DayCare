# SPEC 12 — Tablas `parent_children` e `invitations` + enums y policies RLS de staff

> **Status:** Implemented
> **Depends on:** SPEC 08 (tabla `users` aplicada), specs/database/10 (tablas `rooms` y `children` aplicadas; schema objetivo: `../07-DB-Schema/opendaycare-database-schema.md`, tablas 5 y 6)
> **Date:** 2026-12-05
> **Objective:** Crear `public.parent_children` y `public.invitations` con los enums `relationship_type` e `invitation_status`, sus índices y policies RLS de lectura/alta para staff del propio daycare, para que la SPEC 13 pueda vincular padres a niños con datos reales.

## Why this spec exists

La SPEC 11 dejó fuera "N padres vinculados" de la tarjeta de niños y la SPEC 05 construyó `LinkParentModal` sin persistencia porque no existían las tablas del vínculo. El flujo de invitación → activación necesita donde guardar la invitación (antes de que exista el usuario padre) y el vínculo padre↔niño (después). Esta spec crea exactamente eso, con el mismo alcance de acceso que SPEC 10: solo staff, sin policies de `parent` (llegan con `familia-feed`).

## Scope

**In:**

- Crear `supabase/migrations/<version>_create_parent_children_invitations.sql` con:
  - Enum `public.relationship_type` (`father`, `mother`, `guardian`).
  - Enum `public.invitation_status` (`pending`, `accepted`, `expired`, `cancelled`).
  - Tabla `public.parent_children` según el diccionario con un añadido: `id uuid PK default gen_random_uuid()`, `parent_id uuid NOT NULL` FK → `users(id)`, `child_id uuid NOT NULL` FK → `children(id)`, `relationship public.relationship_type NOT NULL`, `full_name text NOT NULL` (copia del nombre de la invitación: `users` sigue deny-all para staff y la tarjeta necesita mostrar el nombre), `created_at timestamptz NOT NULL default now()`, `UNIQUE (parent_id, child_id)`.
  - Índices: `parent_children_parent_id_idx` sobre `parent_children(parent_id)`; `parent_children_child_id_idx` sobre `parent_children(child_id)`.
  - Tabla `public.invitations`: `id uuid PK default gen_random_uuid()`, `child_id uuid NOT NULL` FK → `children(id)`, `invited_by uuid NOT NULL` FK → `users(id)`, `full_name text NOT NULL`, `email text NOT NULL`, `relationship public.relationship_type NOT NULL`, `code text NOT NULL UNIQUE`, `status public.invitation_status NOT NULL default 'pending'`, `expires_at timestamptz NOT NULL`, `accepted_at timestamptz` (nullable), `created_at timestamptz NOT NULL default now()`.
  - Índices: `invitations_child_id_idx` sobre `invitations(child_id)`; `invitations_email_idx` sobre `invitations(email)` (el código normaliza emails a minúsculas en la app).
  - `alter table ... enable row level security` en ambas tablas, con policies `TO authenticated` que reutilizan el helper `public.current_staff_daycare_id()` (SPEC 10). El predicado de daycare pasa por la cadena `children.room_id → rooms.daycare_id`:
    - `parent_children_staff_select`: `USING (EXISTS (SELECT 1 FROM public.children c JOIN public.rooms r ON r.id = c.room_id WHERE c.id = parent_children.child_id AND r.daycare_id = public.current_staff_daycare_id()))`.
    - `invitations_staff_select`: `USING` con el mismo predicado sobre `invitations.child_id`.
    - `invitations_staff_insert`: `WITH CHECK` con el mismo predicado **y** `invited_by = (SELECT auth.uid())`.
    - Sin policy de UPDATE: el redeem de la invitación lo hace el service role (fuera de RLS) en la SPEC 13.
    - Sin policies en `parent_children` para INSERT/UPDATE/DELETE: lo mismo, escribe el service role; el staff solo lee.
  - Sin policy de DELETE en ninguna tabla. Sin seed: ambas tablas nacen vacías.
- Aplicar la migración al proyecto remoto vía MCP `apply_migration` y verificar con `list_migrations` y `execute_sql`.
- Probar el comportamiento RLS con REST: sesión staff puede `select` en ambas tablas (devuelve `[]`, sin error); `anon` no lee ni inserta; staff no puede insertar una invitación cuyo niño sea de otro daycare (falla `WITH CHECK`).
- Actualizar "Supabase → Estado actual" en `AGENTS.md`.
- Commitear spec + SQL + AGENTS.md.

**Out of scope (for future specs):**

- Toda la UI y el envío de correo: queda en SPEC 13.
- Policies para rol `parent` (`parent_children` propios, `children` vía vínculo): llegan con la spec de `familia-feed`, cuando existan pantallas que las consuman.
- Expiración programada: no hay `pg_cron` que escriba `status = 'expired'`; el vencimiento se evalúa en lectura contra `expires_at` (SPEC 13).
- Cancelación de invitaciones: el valor `cancelled` existe en el enum pero ninguna pantalla lo escribe todavía.
- Migración de datos ni seeds de ejemplo.

## Migration SQL

Contenido de `supabase/migrations/<version>_create_parent_children_invitations.sql`:

```sql
-- Enums. Values in English; the UI translates the labels.
create type public.relationship_type as enum ('father', 'mother', 'guardian');

create type public.invitation_status as enum ('pending', 'accepted', 'expired', 'cancelled');

-- Parent <-> child link. Created when the parent redeems an invitation.
create table public.parent_children (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users (id),
  child_id uuid not null references public.children (id),
  relationship public.relationship_type not null,
  -- Copy of the invitation name: public.users stays deny-all for staff (SPEC 10).
  full_name text not null,
  created_at timestamptz not null default now(),
  constraint parent_children_parent_id_child_id_key unique (parent_id, child_id)
);

create index parent_children_parent_id_idx on public.parent_children (parent_id);
create index parent_children_child_id_idx on public.parent_children (child_id);

-- Staff invitations. One row per (child, invited email); `code` is generated by the app.
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id),
  invited_by uuid not null references public.users (id),
  full_name text not null,
  email text not null,
  relationship public.relationship_type not null,
  code text not null unique,
  status public.invitation_status not null default 'pending',
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create index invitations_child_id_idx on public.invitations (child_id);
create index invitations_email_idx on public.invitations (email);

alter table public.parent_children enable row level security;
alter table public.invitations enable row level security;

-- Staff can read links of children in their own daycare.
create policy parent_children_staff_select on public.parent_children
for select to authenticated
using (
  exists (
    select 1
    from public.children c
    join public.rooms r on r.id = c.room_id
    where c.id = parent_children.child_id
      and r.daycare_id = public.current_staff_daycare_id()
  )
);

-- Staff can read and create invitations for children in their own daycare.
-- Writes after creation (redeem) go through the service role, outside RLS.
create policy invitations_staff_select on public.invitations
for select to authenticated
using (
  exists (
    select 1
    from public.children c
    join public.rooms r on r.id = c.room_id
    where c.id = invitations.child_id
      and r.daycare_id = public.current_staff_daycare_id()
  )
);

create policy invitations_staff_insert on public.invitations
for insert to authenticated
with check (
  invited_by = (select auth.uid())
  and exists (
    select 1
    from public.children c
    join public.rooms r on r.id = c.room_id
    where c.id = invitations.child_id
      and r.daycare_id = public.current_staff_daycare_id()
  )
);
```

## Data model

Dos tablas nuevas, espejo de las tablas 5 y 6 del diccionario objetivo:

```text
parent_children
  parent_id    → users.id        (el padre, creado al aceptar)
  child_id     → children.id
  relationship → relationship_type
  full_name    → copia del nombre de la invitation (users sigue deny-all para staff)
  UNIQUE (parent_id, child_id)   (un vínculo por par; el parentesco del registro manda)

invitations
  child_id   → children.id       (1 invitación = 1 niño)
  invited_by → users.id         (staff que invita)
  code        text UNIQUE        (5 caracteres, lo genera la app, SPEC 13)
  status      pending → accepted | expired | cancelled (cancelled no se escribe todavía; expired lo marca la app al redeem/reenvío, SPEC 13)
  expires_at  now() + 7 días al crear; vencimiento perezoso en lectura
```

Contrato con SPEC 13: la fila `invitations` guarda el `full_name`, `email` y `relationship` del padre ANTES de que exista la cuenta; al aceptar, la app crea `users` con `role = 'parent'` y `status = 'active'`, inserta `parent_children` con el `relationship` de la invitación y marca `status = 'accepted'` con `accepted_at`.

## Implementation plan

1. Crear `supabase/migrations/<version>_create_parent_children_invitations.sql` con enums, tablas, índices, constraints y policies según el SQL de arriba.
2. Aplicar con MCP `apply_migration`; confirmar con `list_migrations` que queda versionada y con `execute_sql` que existen enums, tablas, índices, `UNIQUE` y RLS habilitado.
3. Verificar RLS con `execute_sql`/REST: con sesión de `staff@soles.demo`, `select` en ambas tablas devuelve `[]` sin error; con anon key, `select` devuelve `[]` por denial y `insert` es rechazado.
4. Verificar el aislamiento cross-daycare: insertar como staff una invitación para un niño de otro `daycare_id` (si no hay otro daycare con niños, crear uno temporal o verificar por `EXPLAIN`/`execute_sql` que el predicado no coincide) → rechazo por `WITH CHECK`.
5. Actualizar la sección "Supabase → Estado actual" de `AGENTS.md` (tablas, enums, policies, service role como vía de escritura del redeem).
6. Commitear spec + migración + AGENTS.md juntos.

## Acceptance criteria

- [x] Existe una migración versionada en `supabase/migrations/` y aplicada en el proyecto remoto (`list_migrations` la muestra).
- [x] `public.relationship_type` tiene exactamente `father`, `mother`, `guardian`; `public.invitation_status` tiene `pending`, `accepted`, `expired`, `cancelled`.
- [x] `parent_children` tiene `UNIQUE (parent_id, child_id)`, columna `full_name NOT NULL` e índices en ambas FKs; `invitations` tiene `UNIQUE` en `code` e índices en `child_id` y `email`.
- [x] RLS habilitado en ambas tablas; solo existen las 3 policies `TO authenticated` de staff (select ×2, insert ×1); no hay policies de DELETE ni de `parent`.
- [x] Con sesión staff, `GET` REST sobre `parent_children` e `invitations` responde `[]` sin error de permisos.
- [x] Con anon key, `POST` sobre `invitations` no crea filas.
- [x] `invited_by = (select auth.uid())` en el `WITH CHECK`: una inserción con otro `invited_by` es rechazada.
- [x] `AGENTS.md` describe el estado nuevo (tablas, enums, policies pendientes para parent).

## Decisions

- **Yes:** `invitations` guarda nombre/email/parentesco del padre antes de que exista la cuenta. El vínculo real (`parent_children`) requiere `parent_id` uuid, que solo existe tras la activación.
- **Yes:** `parent_children.full_name` copia el nombre de la invitación en vez de abrir `users` con policies o leer con service role. La tarjeta de padres muestra el nombre sin tocar el deny-all de `users`; la divergencia del diccionario queda anotada en `AGENTS.md`.
- **Yes:** `code` lo genera la app (TypeScript, SPEC 13), no un default de BD: la generación con reintentos sobre UNIQUE es mas fácil de verificar en la app que en SQL.
- **Yes:** el redeem escribe con service role (fuera de RLS) en vez de policies para `anon` o un RPC `SECURITY DEFINER`. Evita exponer escrituras a usuarios sin sesión y concentra el flujo en un solo lugar.
- **Yes:** expiración perezosa: `expires_at` manda en lectura. `status = 'expired'` lo escribe solo la app como limpieza al redeem o reenvío (SPEC 13); no hay `pg_cron`.
- **No:** `UNIQUE (email, child_id)`: permitiría dos pendings simultáneos para el mismo par; la unicidad funcional la mantiene la app (reutiliza el pending). Así queda historial de invitaciones reenviadas/canceladas futuras.
- **Yes:** valores de enums en inglés y traducción en UI (Mamá/Papá/Tutor/a). Convención del proyecto, igual que `child_status`.
- **No:** policies de `parent` ahora. Ninguna pantalla las consume todavía; con `familia-feed` se diseñan con su matriz de permisos completa.

## Risks

| Risk | Mitigación |
| ---- | ---------- |
| Un padre con dos invitaciones para el mismo niño y códigos distintos puede activar dos veces | `UNIQUE (parent_id, child_id)` + la app marca la primera invitación como `accepted`; la segunda encuentra el vínculo y responde "Ya tienes acceso: inicia sesión". |
| `email` sin constraint permite invitaciones duplicadas entre salas | Aceptado: `code` es la identidad de la invitación; la UI reutiliza el pending por (email, niño). |
| El helper `current_staff_daycare_id()` hace `users → daycares` sin índice extra | Tablas chicas (decenas de filas); se revisa con `EXPLAIN` si crece. |
| `full_name` duplicado en `parent_children` puede desactualizarse si el padre cambia su perfil | Aceptado: es un dato de contexto del vínculo; si algún día hace falta sincronía, se abre `users` con policies en su propia spec. |

## What is **not** in this spec

- UI de invitación, modal funcional, tarjeta de padres: SPEC 13.
- Envío de correo con Resend y generación de códigos: SPEC 13.
- Policies de rol `parent` y `familia-feed`.
- Cancelación de invitaciones con UI, expiración programada (`pg_cron`).
- Seeds, migración de datos, tests automatizados.

Cada uno de esos, si llega, va en su propia spec.
