<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## MCPs
- Playwright Screenshots y cualquier cosa relacionada a playwright tienen que estar en la carpeta .playwright-mcp.
- Context7 usaremos este MCP para traer la documentación actualizada del framework.
- Supabase MCP está habilitado en la config global (`~/.config/opencode/opencode.jsonc`), tipo remote, project ref `ructjmvrvoxvcnwqhvte` y features `docs,account,database,debugging,development,functions,branching,feedback,notebooks`. Usarlo para inspeccionar schema, correr SQL, leer logs, gestionar edge functions/migraciones y generar tipos TypeScript.

## Spec Driven Development - Skills
- /spec usaremos esta habilidad para crear las especificaciones.
- /spec-impl usaremos esta skill para hacer las implementaciones, recuerda ir paso por paso.
- Cualquier archivo de especificación relacionado con la base de datos (schema, tablas, columnas, migraciones, RLS, políticas, índices, triggers, funciones, tipos, seeds) debe crearse en `specs/database/`.

## Skills instaladas
- Viven en `.agents/skills/` y quedan fijadas (hash) en `skills-lock.json`. Fuente: `supabase/agent-skills` (GitHub). Reinstalar/actualizar con `npx skills add supabase/agent-skills`.
- `supabase`: cargar antes de cualquier tarea de Supabase (Database, Auth, Edge Functions, Realtime, Storage, RLS, `@supabase/ssr`, CLI, MCP, debugging de errores/permisos). Supabase cambia seguido: revisar `https://supabase.com/changelog.md` y docs actuales antes de implementar, no confiar en memoria del modelo.
- `supabase-postgres-best-practices`: cargar antes de escribir o cambiar cualquier cosa en Postgres (tablas, columnas, tipos, migraciones, RLS y sus tests, índices, triggers, funciones, pg_cron, pgmq, pgvector, `pg_restore`) y al diagnosticar queries lentas, timeouts, locks, conexiones o filas visibles para el usuario incorrecto.

## Supabase
- Estado actual: **schema en progreso**. Existe `supabase/migrations/` (SQL versionado, fuente de verdad) con `20261114190320_create_daycares.sql`, `20261130225724_create_users.sql`, `20261201235002_create_rooms_children.sql`, `20261201235152_revoke_anon_helper.sql` y `20261205162031_create_parent_children_invitations.sql`, aplicadas al proyecto remoto vía MCP `apply_migration`. Incluye:
  - `public.daycares` (`id`, `name`, `created_at`, 4 filas seed) y `public.users` (10 columnas, 1:1 con `auth.users` por FK `on delete cascade`, enums `user_role` = `staff|parent|admin` y `user_status` = `pending|active`). El trigger `on_auth_user_created` (`public.handle_new_user`, `SECURITY DEFINER`) espeja cada alta de Supabase Auth leyendo `daycare_id`, `role`, `full_name` y `status` de `raw_user_meta_data` (si faltan campos requeridos el alta aborta); el trigger `users_set_updated_at` mantiene `updated_at`. Usuario staff seed: `staff@soles.demo` (`staff`, `active`, `Caro Giménez`, Guardería Sala Soles), creado una vez vía Admin API, no por SQL. `daycares` y `users` siguen con RLS habilitado **sin policies** (deny-all por API).
  - `public.rooms` (4 columnas: `id`, `daycare_id` FK, `name`, `created_at`) y `public.children` (10 columnas; FK `room_id`, enum `child_status` = `active|archived`, `enrolled_at` default `current_date`, `allergy_tags text[]`, `photo_consent`), con índices en ambas FK y trigger `children_set_updated_at`. Seed: 3 salas en Guardería Sala Soles (`Soles`, `Lunas`, `Estrellas`), `children` vacía.
  - `public.parent_children` (6 columnas: `id`, `parent_id` FK `users`, `child_id` FK `children`, enum `relationship_type` = `father|mother|guardian`, `full_name`, `created_at`) e `public.invitations` (11 columnas: FK `child_id`, FK `invited_by` → `users`, `full_name`, `email`, `relationship`, `code UNIQUE`, enum `invitation_status` = `pending|accepted|expired|cancelled`, `expires_at`, `accepted_at` nullable, `created_at`). Índices en ambas FKs de `parent_children`, en `child_id` y `email` de `invitations`, y `UNIQUE (parent_id, child_id)` en el vínculo. Sin seed: ambas nacen vacías. Añadido al diccionario: `parent_children.full_name` copia el nombre de la invitación para mostrar la tarjeta sin abrir `users` con policies.
  - RLS habilitado en `rooms` y `children` con 4 policies `TO authenticated` (`rooms_staff_select`, `children_staff_select/insert/update`) que usan el helper `public.current_staff_daycare_id()` (`SECURITY DEFINER`, `STABLE`, `search_path = ''`, execute solo para `authenticated`) y restringen lectura/escritura al daycare del staff/admin activo. Sin policy de DELETE: borrar niño es `status = 'archived'`. Pendiente: policies para `parent` (`parent_children` propios, `children` vía vínculo) en la spec de `familia-feed`.
  - RLS habilitado en `parent_children` e `invitations` con 3 policies `TO authenticated` (`parent_children_staff_select`, `invitations_staff_select`, `invitations_staff_insert`) que reutilizan `current_staff_daycare_id()` con el predicado `children.room_id → rooms.daycare_id`; el INSERT exige además `invited_by = (select auth.uid())`. El staff solo lee vínculos; crear invitaciones es la única escritura permitida. El redeem (INSERT en `parent_children`, UPDATE de `invitations`) lo hará el service role fuera de RLS en la SPEC 13, por eso no hay policies de UPDATE/DELETE ni de `parent`; `code` lo genera la app y la expiración se evalúa en lectura contra `expires_at`.
- El schema objetivo está en el reference `DB-Schema` (`../07-DB-Schema/opendaycare-database-schema.md`); crearlo vía migraciones versionadas (CLI o MCP), nunca a mano en el dashboard sin migración.
- Paquetes: `@supabase/supabase-js` y `@supabase/ssr` están instalados y son la vía oficial para hablar con la base de datos desde la app. Toda consulta/mutación a Postgres, Auth o Storage debe pasar por sus clientes; no agregar otra capa (ORM, `pg`, `fetch` a la REST API) ni llamar la API desde el navegador sin auth.
- Clientes: `utils/supabase/server.ts` (`await createClient()`) para Server Components, Server Actions y Route Handlers; `utils/supabase/client.ts` (`createClient()`) solo en Client Components. Cada archivo crea su propio cliente, no compartir instancias entre requests ni usar un singleton en el servidor.
- Sesión: `proxy.ts` (raíz; Next 16 renombró `middleware.ts` a `proxy.ts`) llama a `updateSession` de `utils/supabase/middleware.ts`, que refresca el token con `auth.getUser()` y reescribe las cookies. No mover código entre `createServerClient` y `getUser()` en ese helper. No crear `middleware.ts`.
- Env: `.env.template` declara `SUPABASE_DB_PASSWORD`, `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Los `.env*` están gitignoreados. Claves publishable en el cliente; `service_role`/secret key solo server-side (en Next.js todo `NEXT_PUBLIC_*` termina en el browser).
- Seguridad obligatoria: RLS activo en toda tabla de schema expuesto (`public`), policies con `TO authenticated` + predicado de dueño (`(select auth.uid()) = user_id`), nunca `user_metadata` para autorización (usar `app_metadata`), `SECURITY DEFINER` solo si es imprescindible y fuera de schema expuesto.
- Versiones: `@supabase/*` pinneadas en `package.json` con `package-lock.json` commiteado. En servidor usar `auth.getUser()` (verifica contra el Auth server), nunca `getSession()` para autorizar.

## Reglas de código
- Usar código limpio, nombres, funciones, variables, etc. en inglés.

## Commands
- Dev/build/start/lint: `npm run dev`, `npm run build`, `npm run start`, `npm run lint`.
- Typecheck: `npx tsc --noEmit`. No test script or test runner is configured.
- App-only lint: `npx eslint app` (full `npm run lint` also scans `references/pantallas/support.js`, a vendored design runtime, and reports 2 pre-existing errors there).

## Structure
- Next.js 16 App Router. App code in `app/` (`layout.tsx`, `page.tsx`, `globals.css`). Path alias `@/*` -> repo root.
- `references/pantallas/*.dc.html` are standalone design mockups rendered by the vendored `references/pantallas/support.js` runtime; `references/screenshots/` has PNG targets. Not app code — don't import or edit as source. Covers two roles (staff/educator and family/parent) plus auth/account flows.
- Design palette: warm cream `#F6ECDF`, ink `#3F362E`, coral `#D9583C`/`#F2937A`; fonts Fredoka + Nunito.
- `public/` static assets.

## Next.js 16 quirks
- Experimental flags enabled in `next.config.ts`: `cacheComponents`, `partialPrefetching`, `agentFeedback`.
- Tailwind v4 is wired via a Turbopack rule (`*.css` -> `@tailwindcss/turbopack`); `globals.css` uses `@import "tailwindcss"`. No PostCSS config.
- Typed route helpers `LayoutProps`/`PageProps` are globally available; root layout uses `LayoutProps<"/">`.
- `next-env.d.ts` is generated — don't edit.

## Gotchas
- Gitignored: `.next/`, `node_modules/`, `.playwright-mcp/*`, env files (`.env*`).
- Verify changes with `npm run build` + `npx tsc --noEmit` + `npx eslint app`.

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
