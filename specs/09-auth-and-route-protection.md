# SPEC 09 — Autenticación email + contraseña y protección de rutas

> **Status:** Implemented
> **Depends on:** specs/03-login-and-activate-account.md, specs/01-feed-home.md
> **Date:** 2026-12-01
> **Objective:** Conectar `/login` a Supabase Auth real (solo email + contraseña) mediante un Server Action, agregar logout real y proteger todas las rutas en `proxy.ts` excepto `/login`, `/active-account` y `/auth/*`.

## Why this spec exists

La Spec 03 construyó `/login` como maqueta visual: el botón "Iniciar sesión" era un `Link` a `/` y el email `caro@opendaycare.com` venía precargado. `proxy.ts` refresca la sesión con `updateSession`, pero no redirige a nadie. Esta spec convierte ese flujo en autenticación real contra el proyecto Supabase del equipo y cumple lo que la Spec 03 declaró fuera de alcance: autenticación, sesión y validación de credenciales.

## Scope

**In:**

- Crear `app/(auth)/actions.ts` con el Server Action (`"use server"`) `signIn(prevState, formData)`:
  - Lee `email` y `password` del `FormData` y valida que ambos estén presentes.
  - Llama `supabase.auth.signInWithPassword({ email, password })` usando el cliente de `utils/supabase/server.ts` (`await createClient()`).
  - Si Supabase devuelve error, retorna `{ error: "Correo o contraseña incorrectos." }`. El mensaje es único a propósito: no revela si el email existe.
  - Si el login es exitoso, ejecuta `redirect("/")` **fuera** del `try/catch`, porque `redirect()` lanza una excepción de control que no debe capturarse.
- Convertir `components/auth/LoginForm.tsx` en Client Component (`"use client"`):
  - `useActionState(signIn, initialState)` + `<form action={formAction}>`. Sin `method` explícito: con un `action` de función React emite `method="POST"` por sí solo, y declararlo como `"post"` provoca hydration mismatch (ver Decisions).
  - Input `name="email"` con `type="email"`, `required`, `autoComplete="email"` y vacío por defecto (eliminar `defaultValue="caro@opendaycare.com"`).
  - Input `name="password"` con `type="password"`, `required`, `autoComplete="current-password"` y vacío por defecto.
  - Mensaje de error visible bajo el campo de contraseña, color `#C5503A`, en español, solo cuando `state.error` no es `null`.
  - El botón "Iniciar sesión" deja de ser un `Link` y pasa a ser `<button type="submit">` con el mismo estilo visual. Mientras la acción está pending se deshabilita y muestra "Iniciando sesión…".
  - "¿Olvidaste tu contraseña?" permanece como texto visual sin función; el flujo de recuperación no entra en esta spec.
- Crear `app/auth/signout/route.ts` como Route Handler `GET`: `const supabase = await createClient(); await supabase.auth.signOut(); redirect("/login")`.
- Actualizar `logoutHref: "/login"` a `"/auth/signout"` en `app/page.tsx`, `app/kids/page.tsx` y `app/kids/[id]/page.tsx`, para que el botón "Cerrar sesión" del `Sidebar` ejecute el logout real.
- Agregar la protección de rutas en `updateSession` (`utils/supabase/middleware.ts`), **después** de `await supabase.auth.getUser()` y sin intercalar código entre `createServerClient` y `getUser()`:
  - Rutas públicas: cualquier pathname que empiece con `/login`, `/active-account` o `/auth`.
  - Sin usuario en una ruta privada: `NextResponse.redirect` a `/login`.
  - Con usuario en `/login`: `NextResponse.redirect` a `/`.
  - Cada respuesta de redirect debe copiar las cookies refrescadas (`redirectResponse.cookies.setAll(supabaseResponse.cookies.getAll())`) y propagar los headers `cache-control`, `expires` y `pragma` de `supabaseResponse`. Sin esa copia el navegador y el servidor se desincronizan y la sesión se cierra al azar.
- `proxy.ts` mantiene su matcher actual: los assets estáticos ya quedan excluidos y `/auth/*` entra en el matcher. No se crea `middleware.ts`.

**Out of scope (for future specs):**

- RLS policies y lectura real de datos en Supabase. Las tablas siguen en deny-all; eso va en una spec dentro de `specs/database/`.
- Alta de cuentas: `/active-account` sigue siendo visual (código de invitación, submit y consentimiento sin función).
- Recuperación de contraseña ("¿Olvidaste tu contraseña?").
- Magic link, OAuth, MFA u otros métodos de login. Solo email + contraseña.
- Redirección por rol (`staff` / `parent`). Tras el login siempre se aterriza en `/`, porque aún no existe la pantalla `familia-feed`.
- Autorización por rol dentro de las páginas.
- Tests automatizados (no hay runner configurado).

## Data model

No introduce estructuras de base de datos. `auth.users` y `public.users` ya existen (Specs 07 y 08 de `specs/database/`). Solo agrega tipos locales del flujo de login:

```ts
// app/(auth)/actions.ts
type LoginState = { error: string | null };
```

```ts
// components/auth/LoginForm.tsx
const initialState: LoginState = { error: null };
```

Contrato de rutas:

| Rutas | Acceso |
| ----- | ------ |
| `/login`, `/active-account`, `/auth/*` | Público (sin sesión) |
| `/`, `/kids`, `/kids/[id]` y cualquier otra | Requiere sesión; sin sesión redirige a `/login` |

Cookies de sesión: las emite `@supabase/ssr` con prefijo `sb-`, con `httpOnly: false` por defecto, gestionadas entre `updateSession` (proxy) y el Server Action. No se modifica `utils/supabase/client.ts` ni la configuración de `createServerClient`.

## Implementation plan

1. Crear `app/(auth)/actions.ts` con `signIn` según el contrato del Scope. Verificar con `npx tsc --noEmit`.
2. Convertir `components/auth/LoginForm.tsx` a Client Component con `useActionState` + `useTransition`, campos vacíos y mensaje de error. Correr `npm run dev`, abrir `/login` y confirmar que el submit invoca la acción y que un login exitoso con el usuario seed navega a `/`.
3. Crear `app/auth/signout/route.ts` y cambiar `logoutHref` a `"/auth/signout"` en `app/page.tsx`, `app/kids/page.tsx` y `app/kids/[id]/page.tsx`. Probar con sesión activa: clic en "Cerrar sesión", las cookies `sb-*` desaparecen y se aterriza en `/login`.
4. Agregar la lógica de redirect a `updateSession` (públicos `/login`, `/active-account`, `/auth`; copia de cookies y headers de cache en cada redirect). Probar deslogueado: `GET /` y `GET /kids` terminan en `/login`; logueado: `GET /login` termina en `/`.
5. Verificar que el refresh de sesión no produce cierres aleatorios: con sesión activa, refrescar `/` cinco veces y confirmar que las cookies `sb-*` siguen vigentes y que no hay respuestas 401 en las llamadas a `/auth/v1/token`.
6. Verificar con `npm run build`, `npx tsc --noEmit` y `npx eslint app`.

## Acceptance criteria

- [x] Sin sesión, `GET /`, `GET /kids` y `GET /kids/1` responden con redirect a `/login`.
- [x] Sin sesión, `/login` y `/active-account` renderizan sin redirect.
- [x] Con credenciales válidas, el submit de `/login` establece las cookies de sesión `sb-*` y aterriza en `/`.
- [x] Con credenciales inválidas, `/login` permanece en la misma URL y muestra "Correo o contraseña incorrectos.".
- [x] Con sesión activa, `GET /login` responde con redirect a `/`.
- [x] El botón "Cerrar sesión" del `Sidebar` apunta a `/auth/signout`; al invocarlo elimina las cookies de sesión y aterriza en `/login`.
- [x] Tras el logout, `/` vuelve a requerir sesión (redirect a `/login`).
- [x] Los redirects del proxy preservan las cookies refrescadas: navegar y refrescar varias veces no cierra la sesión.
- [x] `LoginForm` ya no tiene el email `caro@opendaycare.com` precargado y su botón principal es un submit real, no un `Link`.
- [x] `npm run build`, `npx tsc --noEmit` y `npx eslint app` pasan sin errores.

## Decisions

- **Yes:** Server Action para el login. Es el patrón oficial de Supabase en App Router; las cookies las gestiona el servidor vía `@supabase/ssr` y el flujo no maneja tokens en el cliente.
- **Yes:** aceptar `httpOnly: false` en las cookies `sb-*`, default de `@supabase/ssr`. Forzarlo requeriría tocar la configuración de `createServerClient`, que esta spec deja fuera de alcance.
- **No:** Client Component con el cliente browser de `supabase-js`. El servidor no podría verificar la sesión en el primer render de las rutas protegidas.
- **Yes:** protección en `proxy.ts` / `updateSession` con `getUser()`, que verifica el token contra el Auth server en cada request.
- **No:** `getSession()` en el servidor. Lee las cookies sin validarlas y cualquiera puede spoofearlas.
- **Yes:** `/auth/*` como ruta pública. Sin eso, el propio logout podría quedar atrapado en el redirect a `/login`.
- **Yes:** copiar cookies y headers `cache-control` / `expires` / `pragma` en los `NextResponse.redirect` del proxy. La documentación de Supabase lo marca obligatorio para no desincronizar la sesión.
- **Yes:** después del login siempre `/`, sin importar el rol. No existe todavía una vista por rol; esa separación va en la spec que implemente `familia-feed`.
- **Yes:** un único mensaje de error genérico. Evita enumeración de usuarios: no se puede distinguir si el email existe o la contraseña está mal.
- **Yes:** logout con Route Handler `GET /auth/signout`. El `Sidebar` usa un enlace; con esta ruta funciona sin JavaScript.
- **No:** RLS policies en esta spec. Ninguna pantalla lee datos reales todavía, así que el deny-all no rompe nada; las policies van en su propia spec de `specs/database/`.
- **No:** recuperación de contraseña, signup real, magic link u OAuth. El alcance es solo email + contraseña, como pidió el usuario.
- **Yes:** campos vacíos al renderizar. El `defaultValue` del mockup dejó de tener sentido al haber validación real.
- **No:** declarar `method` en el `<form>` del login. Con `action={formAction}` React emite `method="POST"` en el renderizado del servidor; un `method="post"` explícito no coincide con ese valor y React reporta hydration mismatch (*"A tree hydrated but some attributes of the server rendered HTML didn't match the client properties"*). Se omite el atributo y ambos lados quedan en `POST`.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| El redirect del proxy descarta las cookies refrescadas y la sesión se cierra al azar | Copiar `setAll` y los headers `cache-control` / `expires` / `pragma` en cada `NextResponse.redirect` (paso 4), con criterio de aceptación dedicado. |
| `redirect()` dentro de un `try/catch` se traga como error y muestra "incorrectos" tras un login exitoso | Ejecutar `redirect("/")` fuera del `try`, solo cuando `error` es `null`. |
| Usuario de prueba sin email confirmado devuelve "Email not confirmed" y parece un bug de la app | El seed `staff@soles.demo` se creó confirmado vía Admin API; cualquier fallo de credenciales muestra el mensaje genérico. Si se usa otra cuenta, confirmarla en el dashboard. |
| `cacheComponents` (experimental) cachea HTML de rutas autenticadas | `setAll` emite `no-store` al escribir cookies; verificar en dev y build la ruta `/` con el criterio del paso 5. |
| Cookie spoofeada: el redirect del proxy es comodidad, no seguridad completa | La verificación real es `getUser()` contra el Auth server en cada request; los datos quedan protegidos además por RLS deny-all hasta la spec de policies. |
| `method="post"` explícito en el `<form>` del login rompe la hidratación: el servidor emite `POST` y el cliente `post` | No declarar `method`; con `action={formAction}` React lo emite como `POST` en ambos lados. Verificado en la consola del navegador sin warnings de hidratación. |

## What is **not** in this spec

- RLS policies ni queries reales a `public.users` o `public.daycares` (spec propia en `specs/database/`).
- Activación de cuenta funcional, signup e invitación de padres.
- Recuperación de contraseña.
- Magic link, OAuth, MFA.
- Rutas o redirecciones por rol (staff vs familia).
- Tests automatizados.

Cada uno de esos, si llega, va en su propia spec.
