"use server";

import { normalizeEmail, type Relationship } from "@/lib/invitation";
import {
  createAdminClient,
  findAuthUserByEmail,
} from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

export type LoginState = { error: string | null };

const INVALID_CREDENTIALS_ERROR = "Correo o contraseña incorrectos.";
const MISSING_FIELDS_ERROR = "Completá el código, el email y la contraseña.";
const INVALID_INVITATION_ERROR =
  "El código no es válido o la invitación venció.";
const EMAIL_MISMATCH_ERROR = "El email no coincide con la invitación.";
const SHORT_PASSWORD_ERROR =
  "La contraseña debe tener al menos 8 caracteres.";
const ALREADY_LINKED_ERROR = "Ya tenés acceso: iniciá sesión.";
const EMAIL_TAKEN_ERROR =
  "Ese email ya tiene una cuenta. Iniciá sesión o recuperá la contraseña.";
const ACTIVATION_ERROR = "No se pudo activar la cuenta. Intentá de nuevo.";
const AUTO_LOGIN_ERROR =
  "La cuenta se activó, pero no pudimos iniciar sesión. Iniciá sesión manualmente.";

const UNIQUE_VIOLATION = "23505";

type InvitationRow = {
  id: string;
  child_id: string;
  full_name: string;
  email: string;
  relationship: Relationship;
  status: string;
  expires_at: string;
};

export async function signIn(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email ||
    !password
  ) {
    return { error: INVALID_CREDENTIALS_ERROR };
  }

  const supabase = await createClient();

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { error: INVALID_CREDENTIALS_ERROR };
    }
  } catch {
    return { error: INVALID_CREDENTIALS_ERROR };
  }

  redirect("/");
}

export async function activateAccount(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!code || !email || !password) {
    return { error: MISSING_FIELDS_ERROR };
  }

  const admin = createAdminClient();

  try {
    const { data: invitation } = await admin
      .from("invitations")
      .select(
        "id, child_id, full_name, email, relationship, status, expires_at"
      )
      .eq("code", code)
      .maybeSingle<InvitationRow>();

    if (!invitation) {
      return { error: INVALID_INVITATION_ERROR };
    }

    if (new Date(invitation.expires_at).getTime() <= Date.now()) {
      if (invitation.status === "pending") {
        await admin
          .from("invitations")
          .update({ status: "expired" })
          .eq("id", invitation.id);
      }
      return { error: INVALID_INVITATION_ERROR };
    }

    if (invitation.status !== "pending") {
      return { error: INVALID_INVITATION_ERROR };
    }

    if (email !== normalizeEmail(invitation.email)) {
      return { error: EMAIL_MISMATCH_ERROR };
    }

    if (password.length < 8) {
      return { error: SHORT_PASSWORD_ERROR };
    }

    const existingUser = await findAuthUserByEmail(admin, email);

    if (existingUser) {
      const { data: existingLink } = await admin
        .from("parent_children")
        .select("id")
        .eq("parent_id", existingUser.id)
        .eq("child_id", invitation.child_id)
        .maybeSingle();

      return {
        error: existingLink ? ALREADY_LINKED_ERROR : EMAIL_TAKEN_ERROR,
      };
    }

    const { data: child } = await admin
      .from("children")
      .select("id, room:rooms(daycare_id)")
      .eq("id", invitation.child_id)
      .maybeSingle();

    const room = child?.room as
      | { daycare_id: string }
      | { daycare_id: string }[]
      | null
      | undefined;
    const daycareId = Array.isArray(room)
      ? room[0]?.daycare_id
      : room?.daycare_id;

    if (!child || !daycareId) {
      return { error: INVALID_INVITATION_ERROR };
    }

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: invitation.full_name,
          role: "parent",
          status: "active",
          daycare_id: daycareId,
        },
      });

    if (createError || !created.user) {
      return { error: ACTIVATION_ERROR };
    }

    const { error: linkError } = await admin.from("parent_children").insert({
      parent_id: created.user.id,
      child_id: invitation.child_id,
      relationship: invitation.relationship,
      full_name: invitation.full_name,
    });

    if (linkError) {
      return {
        error:
          linkError.code === UNIQUE_VIOLATION
            ? ALREADY_LINKED_ERROR
            : ACTIVATION_ERROR,
      };
    }

    await admin
      .from("invitations")
      .update({ status: "accepted", accepted_at: new Date().toISOString() })
      .eq("id", invitation.id);
  } catch {
    return { error: ACTIVATION_ERROR };
  }

  const supabase = await createClient();

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    return { error: AUTO_LOGIN_ERROR };
  }

  redirect("/");
}
