# SPEC 13 — Invitación real de padres con Resend y activación de cuenta con código

> **Status:** Implemented
> **Depends on:** SPEC 12 (tablas `invitations` y `parent_children` aplicadas), SPEC 05 (`LinkParentModal` visual), SPEC 03 (`/active-account` visual), SPEC 09 (login real y rutas públicas), SPEC 11 (`/kids/[id]` con datos reales)
> **Date:** 2026-12-05
> **Objective:** Convertir `LinkParentModal` en un flujo real que crea la invitación y envía por Resend un correo con link + código, y convertir `/active-account` en el registro de padres: canjear el código, crear la cuenta confirmada vía Admin API, vincular `parent_children`, auto-login y redirección a `/`.

## Why this spec exists

La SPEC 05 dejó el modal "Vincular otro padre" sin persistencia (código fake `7K4P9`) y la SPEC 03 dejó `/active-account` como maqueta; la SPEC 09 declaró el signup fuera de alcance. Con las tablas de SPEC 12 ya existe dónde guardar la invitación y el vínculo: esta spec cierra el círculo del onboarding de familias — el staff invita, el padre recibe el correo, activa su cuenta y aparece en la tarjeta del niño.

## Scope

**In:**

- **Dependencias y env:**
  - `npm install resend` (versión pinneada, `package-lock.json` commiteado).
  - `RESEND_API_KEY` y `APP_URL` agregados a `.env.template` y al `.env` local. `APP_URL` es variable de servidor (sin `NEXT_PUBLIC_`): el link del correo se arma en el Server Action, nunca en el navegador.
- **`utils/supabase/admin.ts`:** `createAdminClient()` — cliente `@supabase/supabase-js` con `SUPABASE_SERVICE_ROLE_KEY`, sin cookies, importable solo desde archivos de servidor. Bypasseá RLS: cada caller valida código, email y ownership antes de escribir.
- **`lib/email.ts` (server-only):** `sendInvitationEmail({ to, parentName, kidName, code, expiresAt })`:
  - `new Resend(process.env.RESEND_API_KEY).emails.send({ from: process.env.RESEND_FROM ?? 'onboarding@resend.dev', ... })`. En sandbox de Resend solo llegan a su dominio los enviados desde `onboarding@resend.dev` y solo a el/los emails verificados de la cuenta.
  - Asunto: `"<kidName> te espera en OpenDayCare"`.
  - HTML inline con la paleta del proyecto (fondo `#FBF4EC`, texto `#3F362E`, CTA coral `#D9583C`): saludo con `parentName`, botón "Activar mi cuenta" a `${APP_URL}/active-account?code=<CODE>`, el código en texto visible ("si el botón no funciona, ingresalo manualmente"), fecha de vencimiento en `dd/mm/aaaa`.
- **`lib/invitation.ts`:** constantes y helpers puros: `INVITATION_TTL_DAYS = 7`; `ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'` (sin `0/O/1/I/L`); `generateInvitationCode()` de 5 caracteres con `crypto.getRandomValues`; `normalizeEmail()` (trim + lowercase); mapa bidirectional UI ⇄ enum: `Mamá ⇄ mother`, `Papá ⇄ father`, `Tutor/a ⇄ guardian`; `formatExpiry(date)`.
- **`app/kids/[id]/actions.ts` (nuevo, `"use server"`):** `inviteParent(prevState, formData) → Promise<InviteState>` con `type InviteState = { error: string | null; code: string | null; emailSent: boolean }`:
  - Lee `child_id`, `parent_name`, `email`, `relationship` del FormData. Sesión con `await createClient()` (staff): valida que el niño exista, esté `active` y sea del daycare (lo hace RLS; si no devuelve fila → error en español).
  - Validaciones de forma: nombre ≥ 2 caracteres, email con formato válido, `relationship ∈ {mother, father, guardian}`.
  - Con el admin client: si ya existe `parent_children` para ese niño cuyo `parent_id` apunte (vía `users.email`) al email normalizado → error `"Ya hay un padre con ese correo vinculado a este niño."`
  - Reuso: si hay una `invitations` `pending` para (child, email) y `expires_at > now()` → se reusa el `code` y solo se reenvía el correo. Si la pending venció → UPDATE `status = 'expired'` (admin) y se crea invitación nueva con código nuevo.
  - Inserción: `invited_by = auth.uid()`, `full_name`, `email` normalizado, `relationship`, `code` generado, `expires_at = now() + 7 días`; en violación de UNIQUE de `code` reintenta hasta 5 veces.
  - Envío Resend en `try/catch` **después** del insert: si falla, la invitación queda viva y el state trae `{ error: null, code, emailSent: false }` para que el modal muestre el código y ofrece reenviar. Si el insert falla → `{ error, code: null, emailSent: false }`.
  - `revalidatePath('/kids/[id]', 'page')` fuera del `try` (lección SPEC 09/11).
- **`app/(auth)/actions.ts` agrega `activateAccount(prevState, formData) → Promise<LoginState>`:**
  - Fields: `code`, `email`, `password` (más `consent` unchecked → error de validación en el cliente). Todo el canje usa `createAdminClient()` (el padre aún no tiene sesión).
  - Pasos, en este orden, todos antes de escribir:
    1. `code` normalizado (trim, uppercase) y `email` normalizado; faltantes → error.
    2. Buscar la `invitations` por `code`: `select('id, child_id, full_name, email, relationship, status, expires_at')`.
    3. Sin fila, `status !== 'pending'`, o `expires_at <= now()` (en ese caso UPDATE `status = 'expired'` y devolver error) → `"El código no es válido o la invitación venció."`
    4. `normalizeEmail(input) !== invitation.email` → `"El email no coincide con la invitación."` (no revela si el email existe en otro lado).
    5. `password.length < 8` → `"La contraseña debe tener al menos 8 caracteres."`
    6. Si `users.email` ya existe: si además ya tiene `parent_children` con el niño → `"Ya tenés acceso: iniciá sesión."`; si existe sin vínculo → `"Ese email ya tiene una cuenta. Iniciá sesión o recuperá la contraseña."` (la invitación queda `pending`).
    7. `admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: invitation.full_name, role: 'parent', status: 'active', daycare_id: <daycare del niño> } })` — el trigger `handle_new_user` de SPEC 08 espeja a `public.users`. El `daycare_id` se obtiene con `children → rooms.daycare_id` vía admin.
    8. Insertar `parent_children (parent_id, child_id, relationship, full_name)` con los datos de la invitación.
    9. UPDATE `invitations` → `status = 'accepted'`, `accepted_at = now()`.
  - Auto-login: con el cliente de `utils/supabase/server.ts`, `signInWithPassword({ email, password })` para fijar cookies de sesión.
  - `redirect('/')` **fuera** del `try/catch`, mismo patrón que `signIn` de SPEC 09.
  - Fallo del `createUser` después de cualquier escritura parcial: no hay transacción SQL; el orden (validar todo, crear user, insertar vínculo, marcar aceptada) hace que cada paso posterior sea reintentable sin duplicar (UNIQUE `parent_id, child_id` y `email_confirm: true`). Documentado en Riesgos.
- **`components/kids/LinkParentModal.tsx`:** pasar de submit falso a `useActionState(inviteParent, initialState)` dentro de un `form` con `action={formAction}`; hidden input `child_id`; botón "Enviar invitación" → "Enviando…" y deshabilitado mientras pending; errores del state visibles en español bajo los campos; el modal **no** se cierra con error. Al éxito: cerrar el modal (la tarjeta revalidada muestra el pending como feedback). Si `emailSent === false`, el modal queda abierto mostrando el código generado con la nota "No se pudo enviar el correo; compartilo manualmente o reenviá" y el botón repite el envío (reuso del pending). Bloque de código: "VENCE EN 7 DÍAS" se calcula desde `expires_at`.
- **`components/kids/LinkedParentsCard.tsx`:** props `{ kidName, childId, parents, invitations }` con `parents: { fullName, relationship }[]` y `invitations: { fullName, email, code, expiresAt }[]`; reemplaza los literales `LINKED_PARENTS` por filas reales (avatar por inicial con la paleta de `kidAvatar`, nombre, etiqueta del parentesco en español) y renderiza debajo las pending con badge "Invitación pendiente" (y "Vence <fecha>"); "Vincular otro padre" sigue siendo `LinkParentModal` ahora con `childId`. Vacío total = "Sin padres vinculados" + botón.
- **`app/kids/[id]/page.tsx`:** dos consultas nuevas con el cliente de `utils/supabase/server.ts` — `parent_children.select('full_name, relationship').eq('child_id', id).order('created_at')` y `invitations.select('full_name, email, code, expires_at').eq('child_id', id).eq('status', 'pending')`; pasar `childId` y los arrays a `LinkedParentsCard`.
- **`app/kids/page.tsx`:** consultar `parent_children.select('child_id')` (RLS staff lo permite), agrupar y sumar `parentsCount` por niño.
- **`components/kids/KidCard.tsx`:** `meta` = `"N años · X padres vinculados"` con el contador real, como prometió SPEC 11; sin fila → `0 padres vinculados`.
- **`components/auth/ActivateAccountCard.tsx`:** pasar a `"use client"` con `useActionState(activateAccount, { error: null })`: quitar los literales de SPEC 03 (`7K4P9`, `lucia.fernandez@gmail.com`, `contraseña`); inputs `code` (prellenado desde search param, editable), `email`, `password` con `autoComplete="new-password"`; checkbox "¿Estás de acuerdo con que se publiquen fotos de tu hij@" `required`; errores del state bajo el formulario; botón "Activar mi cuenta" → "Activando…"; "¿Ya tenés cuenta? Iniciar sesión" apunta a `/login`.
- **`app/(auth)/active-account/page.tsx`:** Server Component que lee `searchParams.code` (`code` solo si coincide con `^[0-9A-Z]{5}$`; si no, ignóralo) y lo pasa como `initialCode` a la tarjeta; la tarjeta muestra el bloque de invitación (avatar + nombre del niño + sala) solo si el `code` existe y la invitación es válida — eso requiere consultar `invitations` + `children` + `rooms` con el **admin client** en la página (solo devuelve nombre y sala del niño, nunca datos médicos).
- **`utils/supabase/middleware.ts`:** agregar `/active-account` a la lista de rutas públicas (SPEC 09). `proxy.ts` no cambia su matcher.
- Verificación manual end-to-end con `npm run dev` (ver Acceptance) y `npm run build`, `npx tsc --noEmit`, `npx eslint app`.

**Out of scope (for future specs):**

- Configuración de dominio verificado en Resend y reemplazo del sender `onboarding@resend.dev`: paso manual fuera de esta spec.
- Pantalla de familias (`familia-feed`) y policies RLS para rol `parent` (sigue siendo spec de `specs/database/` aparte).
- Cancelar o listar invitaciones `cancelled`/`accepted` en la UI; el botón aparece recién cuando exista la pantalla de gestión.
- Consentimiento de fotos persistente: es un input requerido en el formulario pero **no** se guarda en ninguna tabla.
- Reenvío de invitación desde un email "recordatorio"; expiración programada (`pg_cron`).
- Login con magic link u OAuth. La activación crea la contraseña y auto-login, y el login por email + password queda de SPEC 09.
- Cambio de parentesco después de la activación.

## Data model

No crea tablas (es SPEC 12). Tipos locales:

```ts
// app/kids/[id]/actions.ts
type InviteParentInput = {
  childId: string;
  parentName: string;
  email: string;
  relationship: 'mother' | 'father' | 'guardian';
};

type InviteState = {
  error: string | null;
  code: string | null;      // código pendiente para mostrar si emailSent=false
  emailSent: boolean;
};

// app/(auth)/actions.ts
type ActivateState = { error: string | null };

// lib/invitation.ts
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 5;
const INVITATION_TTL_DAYS = 7;
```

Contrato de rutas: `/kids/[id]` — staff crea invitaciones; `/active-account?code=XXXXX` — público (permitido en `updateSession`), canjea y termina en `/` con sesión activa.

## Implementation plan

1. `npm install resend`; documentar `RESEND_API_KEY`, `APP_URL` y opcional `RESEND_FROM` en `.env.template`.
2. Crear `lib/invitation.ts` con helpers y mapa de parentesco. Unit-check manual en `node` o consola del dev server: longitud 5, caracteres sin alfabeto ambiguo.
3. Crear `utils/supabase/admin.ts`. Verificar que el build no lo arrastre a un Client Component (lint + revisión de imports).
4. Crear `lib/email.ts` con `sendInvitationEmail` (HTML del mockup). Probar el envío a tu email verificado de Resend; confirmar que llega con link + código.
5. Crear `app/kids/[id]/actions.ts` con `inviteParent` (sin UI aún): probar invocándolo desde `npm run dev` con un POST temporal o un submit mínimo en el modal. Confirmar en la BD una `invitations` `pending` y el correo enviado.
6. Convertir `LinkParentModal` a `useActionState(inviteParent)` con estados de botón, errores y el fallback de `emailSent=false`.
7. Reemplazar `LinkedParentsCard` con las props reales y actualizar `app/kids/[id]/page.tsx` con las dos consultas. Verificar que vinculados y pendientes se muestran.
8. Contador de padres en `/kids`: actualizar `app/kids/page.tsx` (consulta + `parentsCount`) y `KidCard` (`meta`).
9. Agregar `activateAccount` a `app/(auth)/actions.ts` con los 9 pasos ordenados + auto-login; `/` como destino del `redirect('/')`.
10. Convertir `ActivateAccountCard` a Client Component con `useActionState`; prellenar `code` desde la página; quitar el literal `7K4P9`; validar con regex.
11. Agregar `/active-account` a las rutas públicas en `utils/supabase/middleware.ts`.
12. Verificación manual end-to-end (detallada en Acceptance): alta → invitación → email → activación → auto-login → tarjeta → reinvitación → vencido → email no coincide.
13. `npm run build`, `npx tsc --noEmit` y `npx eslint app`; capturas contra `references/screenshots/` (vincular-padre, activar-cuenta, ninos, perfil-nino) para confirmar paridad visual.

## Acceptance criteria

- [x] `npm install resend` agrega el paquete a `package.json` y queda en el lockfile.
- [x] `.env.template` lista `RESEND_API_KEY`, `APP_URL` y `RESEND_FROM` (opcional).
- [x] `LinkParentModal`: completar los 3 campos y "Enviar invitación" crea una fila `invitations` `status='pending'` con `code` de 5 caracteres del `ALPHABET` y `expires_at` a 7 días, y `invited_by = auth.uid()`.
- [x] Con la credencial de sandbox, llega el correo al email verificado, con link a `/active-account?code=…` y el código visible.
- [x] "Enviar invitación" sin campos completos mantiene el botón deshabilitado.
- [x] Al re-enviar con la misma email + niño y pending vigente, la BD no crea una fila nueva: reusa el `code` y el correo vuelve a salir.
- [x] Si `RESEND_API_KEY` no está o el envío falla, el modal muestra el código con la nota de envío fallido y la fila `invitations` sigue en `pending`.
- [x] La tarjeta de `/kids/[id]` muestra la pending con el nombre y email correctos, y el pending desaparece (cambia a "vinculados") tras la activación.
- [x] `/active-account` con un `code` válido muestra el niño de la invitación (no "Mateo" fijo).
- [x] Al activar con `code` + email de la invitación + contraseña ≥ 8, se crea `auth.users` con `email_confirm: true` y metadata `role: 'parent', status: 'active', daycare_id`; `public.users` espeja por trigger.
- [x] Tras la activación: se inserta `parent_children` con `full_name` copiado y `relationship` de la invitación, la `invitations` pasa a `accepted` con `accepted_at`, la sesión queda iniciada con `sb-*` cookies y aterriza en `/`.
- [x] Código inválido o vencido → mensaje en español "El código no es válido o la invitación venció." y la fila vencida queda marcada `expired`.
- [x] Email que no coincide con la invitación → "El email no coincide con la invitación."
- [x] Contraseña corta → "La contraseña debe tener al menos 8 caracteres." sin crear nada.
- [x] Email ya registrado en `users` → el error correspondiente; ninguna escritura.
- [x] Consentimiento de fotos: submit bloqueado si no está tildado.
- [x] `/kids` muestra "N años · N padres vinculados" con el contador real de `parent_children`.
- [x] `utils/supabase/admin.ts` no es importado por ningún archivo con `"use client"` (verificado manualmente).
- [x] `npm run build`, `npx tsc --noEmit` y `npx eslint app` pasan sin errores y no hay warnings de hidratación.

## Decisions

- **Yes:** Server Actions (`inviteParent` y `activateAccount`) sin Route Handlers, coherentes con `signIn` y las de SPEC 11.
- **Yes:** correo con link + código visible. El link precarga el form; el código cubre el caso "el link se rompió en el cliente de mail".
- **Yes:** `code` normalizado a uppercase de 5 del alfabeto sin caracteres ambiguos. Legible, dictable, sin I/0/O confusiones.
- **Yes:** `email_confirm: true` + Admin API. La invitación ya es el factor verificador del correo; el auto-login tras activar da una UX sin paso extra.
- **Yes:** sandbox de Resend (`onboarding@resend.dev`): desarrollo sin comprar ni verificar dominio. `RESEND_FROM` deja la migración a sender propio como cambio de env, no de código.
- **Yes:** service role solo en `utils/supabase/admin.ts`, importado exclusivamente por Server Actions / páginas de servidor. Cada uso valida código, expiración, email y ownership antes de escribir (no se expone al cliente).
- **No:** RPC `SECURITY DEFINER` para el canje. Requiere parsear y hashear password en SQL; el service role en TS es más simple y mantiene las validaciones de forma en un solo lenguaje con el resto del proyecto.
- **Yes:** reinvitación reusa la pending y marca `expired` las vencidas. El UNIQUE `code` evita códigos huérfanos y la pending vigente es un solo truth.
- **Yes:** el parentesco vive también en `parent_children` (copia de la invitación) y `users` sigue deny-all. Evita una policy nueva sobre `users` para leer el nombre.
- **Yes:** checkbox de consentimiento es solo validación de formulario, no persiste. No hay dónde guardarlo en el schema; persistirlo merece su propia decisión de privacidad.
- **No:** "resend email" separado del submit: reenviar = volver a enviar el mismo form; el action resuelve si reusar pending o crear nueva.
- **Yes:** redirección única a `/` tras la activación, sin importar el rol (coherente con la decisión de SPEC 09: `/familia-feed` llega en spec aparte).

## Risks

| Risk | Mitigación |
| ---- | ---------- |
| `createUser` de Admin API no es transaccional con el insert de `parent_children`: una falla entre medias deja cuenta huérfana sin vínculo | Orden "validar todo → crear user → insertar vínculo → marcar accepted"; reintento del padre encuentra vínculo inexistente y la invitación aún `pending`, y puede continuar (idempotente: UNIQUE `parent_id,child_id`). |
| Race de dos activaciones simultáneas con el mismo `code` | UNIQUE `(parent_id, child_id)`: el segundo insert falla y el action devuelve "Ya tenés acceso: iniciá sesión.". |
| Fuga del service role al bundle del cliente | `admin.ts` no lleva `"use client"`; la verificación de criterios lo audita. No exponer la key en `NEXT_PUBLIC_*`. |
| Resend sandbox solo envía al email verificado de la cuenta | Aceptado para desarrollo; el staff real necesita dominio verificado (fuera de alcance, documentado). |
| Enum `relationship_type`: `Mamá/Papá/Tutor/a` del mockup debe mapear a `mother/father/guardian` | Mapa único en `lib/invitation.ts`; los tests de criterios cubren los tres valores. |
| `inviteParent` puede ser invocado para un niño inexistente o de otro daycare | La lectura con cliente de sesión (RLS) del niño falla antes de escribir; sin fila visible, no se crea la invitación. |
| El correo con link usa `APP_URL` desactualizado (localhost en prod) | `APP_URL` es un env obligatorio en el checklist; el link se forma solo en el servidor. |
| `cacheComponents` cachea `/kids/[id]` sin reflejar pending nuevas | Las páginas ya leen cookies con `createClient()`, son dinámicas; `revalidatePath('/kids/[id]', 'page')` del action. |

## What is **not** in this spec

- Pantalla de familias (`familia-feed`) y policies `parent`.
- Persistir consentimiento de fotos ni cambio de parentesco post-activación.
- Cancelación de invitaciones en la UI ni listado de `accepted`/`cancelled`.
- Dominio verificado de Resend y remitente corporativo.
- Recordatorios automáticos, `pg_cron`, recuperación de contraseña para padres.
- Magic link y OAuth.
- Tests automatizados.

Cada uno de esos, si llega, va en su propia spec.
