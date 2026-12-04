# SPEC 11 — Mantenimiento de niños real en `/kids`

> **Status:** Implemented
> **Depends on:** SPEC 09 (auth y protección de rutas), specs/database/10-rooms-and-children-tables.md (`rooms` y `children` aplicadas), specs/02-kids-and-profile.md, specs/04-add-kid-modal.md
> **Date:** 2026-12-01
> **Objective:** Reemplazar los datos hardcodeados de `/kids` por consultas reales a Supabase (niños agrupados por sala, con empty state y búsqueda funcional por nombre) y hacer funcionales el alta, edición y archivado desde la tarjeta y el modal `AddKidModal` mediante Server Actions, leyendo también el perfil `/kids/[id]` desde la base de datos.

## Why this spec exists

`/kids` muestra 8 niños ficticios bajo un único divider "SALA SOLES" (SPEC 02) y `AddKidModal` cierra sin persistir nada (SPEC 04). Las tablas `rooms` y `children` con policies de staff existen desde SPEC 10 y la sesión real desde SPEC 09: es el momento de que la pantalla de gestión trabaje contra la base de datos.

## Scope

**In:**

- `app/kids/page.tsx` pasa a Server Component con datos reales:
  - Cliente de `utils/supabase/server.ts` (`await createClient()`).
  - Dos consultas: `rooms.select('id, name')` ordenado alfabéticamente y `children.select('id, full_name, birth_date, allergy_tags, room_id').eq('status', 'active')`; el aislamiento por daycare lo hacen las policies, no filtros en el código.
  - Agrupar en memoria: sala → niños. Render de `<KidsRoomDivider>` por cada sala real (nombre en mayúsculas, ej. "SALA SOLES", con su contador) y grid de `<KidCard>`; si una sala no tiene niños, mostrar el texto "Aún no hay niños en esta sala".
  - Se elimina la constante `KIDS` y el divider único.
- Nuevo cliente `components/kids/KidsBoard.tsx` (`"use client"`): recibe las salas y los niños serializados; mantiene el filtro de búsqueda en estado local; renderiza `KidsSearchBar`, dividers y la grilla. `page.tsx` queda como contenedor que obtiene los datos y monta `<KidsBoard>`.
- `components/kids/KidsSearchBar.tsx`: prop `onChange`; el filtrado es client-side sobre `full_name` normalizado (`String.normalize('NFD')` + quitar diacríticos, case/acento-insensitive). Sin debounce ni URL state.
- `app/kids/actions.ts` (`"use server"`) con tres Server Actions tipadas `{ error: string | null }`:
  - `createKid(formData)`: `full_name` y `birth_date` obligatorios; sala por `room_id`; `allergy_tags` = input de alergias partido por coma, trim y lowercase, filtrando vacíos; `medical_notes` opcional. Insert en `children`; `revalidatePath('/kids')`.
  - `updateKid(childId, formData)`: mismo mapeo, update por id; `revalidatePath('/kids')` y `revalidatePath('/kids/[id]', 'page')`.
  - `archiveKid(childId)`: update `{ status: 'archived' }`; mismo revalidate.
  - Las tres leen la sesión con el cliente de `utils/supabase/server.ts`; el aislamiento lo garantiza RLS (si la policy no deja tocar la fila, la acción devuelve el error de PostgREST).
- `components/kids/AddKidModal.tsx`:
  - Persistencia real: submit → Server Action vía `useActionState`; deja de cerrar "en falso". Mensaje de error en español bajo los campos; botón "Guardando…" mientras pending; el modal solo se cierra si la acción tuvo éxito.
  - Modo crear y modo editar: prop opcional `initialValues` (nombre, fecha ISO, sala, alergias unidas con ", ", notas) y título "Agregar niño" o "Editar niño".
  - El selector SALA se alimenta de las salas reales (`{ id, name }[]` como prop desde `KidsBoard`/perfil), default la sala actual del usuario; se elimina la constante `ROOMS` fija.
- `components/kids/KidCard.tsx`:
  - El `Link` deja de cubrir la tarjeta entera: el enlace (avatar + nombre) sigue yendo a `/kids/[id]` con el `id` uuid real.
  - Dos acciones en la esquina: botón editar (lápiz) que invoca el callback `onEdit(kid)` del board (abre el modal prellenado) y botón archivar que pide `window.confirm('¿Archivar a <nombre>?')` y ejecuta la acción `archiveKid`.
  - `meta` se calcula en la capa de datos: edad cumplida en años desde `birth_date` ("N años"); se quita la parte de "padres vinculados" hasta que exista `parent_children`.
  - Badge de alergia: `allergy_tags[0]` en mayúsculas, variante `allergy`; sin badge si el array está vacío.
  - Avatar: letra inicial y color deterministas por nombre (paleta del mockup: `#A9D9E8/#1F7A93`, `#F4B8CC/#C44A7A`, `#B9DEC4/#3E8B62`, `#F4DC8E/#9A7B1E`), misma regla en las dos pantallas (helper `kidAvatar(name)`).
- `app/kids/[id]/page.tsx`:
  - Datos reales: `await params`, `children.select('*, room:rooms(name)').eq('id', id).maybeSingle()`; `notFound()` si no existe, está archivado o la policy no lo devuelve.
  - Se elimina `generateStaticParams` y el contenido fijo de Mateo; la ruta es dinámica (la lectura de cookies de sesión ya la marca dinámica bajo `cacheComponents`).
  - `KidProfileHeader` con nombre y "N años · Sala <nombre>" reales; `KidAllergyAlert` solo si hay `medical_notes` o `allergy_tags` (etiquetas + notas); `KidInfoCard` con fecha de nacimiento, sala e ingreso (`enrolled_at`); `LinkedParentsCard` con estado "Sin padres vinculados" (la vinculación real es spec futura; `LinkParentModal` sigue visual).
  - Botón "Editar" del perfil abre el `AddKidModal` en modo editar (se extrae a `components/kids/EditKidButton.tsx`, client wrapper que envuelve el modal con `initialValues`); "Archivar" con confirmación igual que la tarjeta.
- El `Sidebar` sigue con "Caro Giménez · Maestra · Sala Soles" hardcodeado: no hay policies para leer `users` (fuera de alcance de SPEC 10).

**Out of scope (for future specs):**

- RLS, tablas y seed: todo el lado SQL es SPEC 10.
- Vinculación real de padres (`parent_children`, `invitations`) y cualquier lectura de `users`.
- Eliminación física de niños, lista/pantalla de archivados y restaurar archivados.
- Fotos del niño (avatar = letra, sin Storage).
- Paginación o virtualización del listado.
- Perfil de cuenta real y redirección por rol (familias siguen sin pantalla propia).
- Tests automatizados (no hay runner configurado).

## Data model

No introduce persistencia nueva; mapea las tablas de SPEC 10 a tipos de la app:

```ts
// app/kids/page.tsx (y props que bajan a KidsBoard)
type Room = { id: string; name: string };

type Kid = {
  id: string;
  fullName: string;
  birthDate: string;        // 'YYYY-MM-DD' desde Postgres date
  allergyTags: string[];    // minúsculas, ej. ['mani', 'lactosa']
  roomId: string;
};
```

```ts
// app/kids/actions.ts
type KidFormPayload = {
  fullName: string;
  birthDate: string;        // input type="date" ya envía ISO
  roomId: string;
  allergies: string;        // texto libre 'Maní, lactosa'
  medicalNotes: string;
};

type KidActionState = { error: string | null };
```

```ts
// Mapeo UI ⇄ DB
const toAllergyTags = (input: string) =>
  input.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
```

Contrato de navegación: `/kids` (grid por sala) ↔ `/kids/[id]` (uuid real) ↔ modal crear/editar ↔ archivar con confirmación.

## Implementation plan

1. `app/kids/page.tsx`: sustituir `KIDS` por las dos consultas Supabase y agrupar por sala. Probar con la tabla vacía: 3 dividers, contador 0, "Aún no hay niños en esta sala".
2. Crear `app/kids/actions.ts` con `createKid/updateKid/archiveKid` y mapeo de alergias. Verificar `npx tsc --noEmit`.
3. `components/kids/KidsBoard.tsx`: mover el render del listado a un Client Component con datos como props serializables. Confirmar que la página sigue navegando y no hidrata con errores de consola.
4. `AddKidModal`: conectar submit a `createKid` con `useActionState`, salas por props, errores visibles. Alta real desde `/kids`: el niño aparece en su sala sin refresh manual.
5. `KidCard`: reestructurar enlace + botones editar/archivar; meta solo edad; badge desde `allergyTags[0]`; helper `kidAvatar`. Archivar deja de aparecer en el listado (y `select count(*)` confirma `status='archived'`, la fila sigue viva).
6. Modo edición del modal (`initialValues`) + callback `onEdit` desde la tarjeta; editar nombre/sala y comprobar el reassign entre salas.
7. `app/kids/[id]/page.tsx`: lectura real, `notFound()` en ids inexistentes o archivados, editar/archivar desde el perfil.
8. Búsqueda funcional en `KidsBoard` (normalize + includes) sobre el listado real.
9. Verificar con `npm run build`, `npx tsc --noEmit` y `npx eslint app`; repasar pantallas contra `references/screenshots/` (ninos y perfil-nino) y dejar `npm run dev` sin errores de consola.

## Acceptance criteria

- [x] `/kids` renderiza un divider por cada sala real de la guardería (Estrellas, Lunas, Soles en orden alfabético) con su contador de niños `active`.
- [x] Con `children` vacía, cada sala muestra "Aún no hay niños en esta sala" y no hay datos hardcodeados en `app/kids/page.tsx`.
- [x] Crear un niño desde el modal lo persiste (fila real con `room_id`, `birth_date` ISO y `enrolled_at` = hoy), cierra el modal y aparece en su sala sin refresh.
- [x] "Maní, Lactosa" en el campo de alergias guarda `allergy_tags = ['mani', 'lactosa']` y la tarjeta muestra el badge "MANÍ".
- [x] El botón editar abre el modal prellenado; guardar actualiza la fila y `updated_at` se mueve.
- [x] Cambiar la sala de un niño desde el modal lo reubica bajo otro divider.
- [x] Archivar pide confirmación; el niño desaparece de `/kids` y de `/kids/[id]` (`notFound()`), pero la fila sigue en la base de datos con `status = 'archived'`.
- [x] `/kids/[id]` de un uuid real muestra nombre, edad, sala, ingreso y alergias correctos; un uuid desconocido o archivado responde con la página `not-found`.
- [x] La búsqueda "sof" filtra en vivo y coincide con "Sofía" sin distinguir mayúsculas ni acentos.
- [x] Sin sesión no hay acceso: `/kids` redirige a `/login` (lo cubre SPEC 09; se reverifica).
- [x] El flujo fallido muestra error en español y el modal no se cierra (por ejemplo, editar un niño archivado desde otra pestaña).
- [x] `npm run build`, `npx tsc --noEmit` y `npx eslint app` pasan sin errores; no hay warnings de hidratación ni errores en consola en `/kids` ni en `/kids/[id]`.

## Decisions

- **Yes:** Server Actions para escribir (decisión de patrón: mismo canal que el login de SPEC 09, sin Route Handlers nuevos). Las cookies nunca salen del servidor.
- **Yes:** dos consultas simples (rooms + children) y agrupar en memoria en vez de `select('*, rooms(name)')` embebido para el listado: evita dependencia del embedding en la lista y las salas ya se necesitan por separado para los dividers. En `/kids/[id]` sí se usa embed, una sola fila.
- **Yes:** aislamiento por RLS puro — la página no filtra `daycare_id` en el código; el predicado vive en un solo lugar (SPEC 10).
- **Yes:** archivado = UPDATE de `status` con confirmación `window.confirm`, sin pantalla de recuperados (decisión del usuario).
- **Yes:** búsqueda client-side sobre el array ya cargado. Con un listado que nace en 0 niños y crece a decenas, no justifica un `ilike` en servidor.
- **No:** mostrar "N padres vinculados" en la meta de la tarjeta: `parent_children` no existe; mejor solo edad que un cero engañoso.
- **Yes:** perfil `/kids/[id]` real y de solo lectura + editar (decisión del usuario); se elimina `generateStaticParams`, incompatible con ids dinámicos bajo `cacheComponents`.
- **Yes:** avatar determinista por nombre con la paleta del mockup; la tabla no guarda colores y un avatar aleatorio rompería la hidratación.
- **No:** leer `users` para el Sidebar: sin policies de `users`, devolvería `[]`; queda hardcodeado una spec más.
- **No:** optimistic updates ni estados de carga con suspense; los revalidates nativos de Server Actions bastan a este volumen.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| `cacheComponents` cachea el HTML de `/kids` y no refleja los cambios | `createClient()` lee cookies, así que la ruta es dinámica; verificar con el criterio "aparece sin refresh". |
| Server Action con `redirect()` dentro de `try/catch` repite el bug de SPEC 09 | Las acciones devuelven `{ error }` y no redirigen; el modal cierra solo en éxito. `revalidatePath` fuera de `try`. |
| Archivar desde dos pestañas (o tras borrar en el dashboard) deja edits huérfanos | El UPDATE no toca filas invisibles por RLS; el action devuelve error y el modal lo muestra. Criterio de aceptación dedicado. |
| Fechas: `input type="date"` envía ISO pero el mockup muestra `dd/mm/aaaa` | Se guarda el valor ISO directo; el formateo a `dd/mm/aaaa` es solo presentación en `KidInfoCard`/`KidCard` con `toLocaleDateString('es')`. |
| `window.confirm` es feo pero suficiente; no existe un design-system de dialogs | Decisión explícita de alcance; si llega un diálogo reutilizable, va en su propia spec. |
| Los revalidates de `/kids/[id]` con rutas dinámicas requieren el segundo argumento `'page'` | Usar `revalidatePath('/kids/[id]', 'page')`; lo cubre el criterio del flujo editar. |

## What is **not** in this spec

- Cambios de schema, policies o seed (SPEC 10).
- Padres vinculados reales, invitaciones y `LinkParentModal` funcional.
- Eliminación física, restaurar archivados o listar archivados.
- Fotos de niños y Storage.
- Sidebar/cuenta con datos de `users`.
- Redirecciones por rol y pantalla de familias.
- Tests automatizados.

Cada uno de esos, si llega, va en su propia spec.
