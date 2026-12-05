"use server";

import { revalidatePath } from "next/cache";
import {
  generateInvitationCode,
  INVITATION_TTL_DAYS,
  isValidEmail,
  normalizeEmail,
  relationshipFromLabel,
  RELATIONSHIPS,
  type Relationship,
} from "@/lib/invitation";
import { sendInvitationEmail } from "@/lib/email";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export type InviteState = {
  error: string | null;
  code: string | null;
  emailSent: boolean;
};

const MISSING_FIELDS_ERROR = "Completá el nombre, el email y el parentesco.";
const NAME_ERROR = "El nombre debe tener al menos 2 caracteres.";
const EMAIL_ERROR = "Ingresá un email válido.";
const RELATIONSHIP_ERROR = "Elegí un parentesco válido.";
const SESSION_ERROR = "Tu sesión venció. Iniciá sesión de nuevo.";
const CHILD_ERROR = "El niño ya no está disponible.";
const DUPLICATE_PARENT_ERROR =
  "Ya hay un padre con ese correo vinculado a este niño.";
const INVITE_ERROR = "No se pudo crear la invitación. Intentá de nuevo.";

const CODE_ATTEMPTS = 5;
const UNIQUE_VIOLATION = "23505";

export async function inviteParent(
  _prevState: InviteState,
  formData: FormData
): Promise<InviteState> {
  const childId = String(formData.get("child_id") ?? "").trim();
  const parentName = String(formData.get("parent_name") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const rawRelationship = String(formData.get("relationship") ?? "");

  if (!childId || !parentName || !email) {
    return { error: MISSING_FIELDS_ERROR, code: null, emailSent: false };
  }

  if (parentName.length < 2) {
    return { error: NAME_ERROR, code: null, emailSent: false };
  }

  if (!isValidEmail(email)) {
    return { error: EMAIL_ERROR, code: null, emailSent: false };
  }

  const relationship: Relationship | null = (
    RELATIONSHIPS as string[]
  ).includes(rawRelationship)
    ? (rawRelationship as Relationship)
    : relationshipFromLabel(rawRelationship);

  if (!relationship) {
    return { error: RELATIONSHIP_ERROR, code: null, emailSent: false };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: SESSION_ERROR, code: null, emailSent: false };
  }

  // RLS scopes this read to the staff member's daycare: no row, no invitation.
  const { data: child } = await supabase
    .from("children")
    .select("id, full_name")
    .eq("id", childId)
    .eq("status", "active")
    .maybeSingle();

  if (!child) {
    return { error: CHILD_ERROR, code: null, emailSent: false };
  }

  const admin = createAdminClient();

  const { data: linkedParent } = await admin
    .from("users")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (linkedParent) {
    const { data: existingLink } = await admin
      .from("parent_children")
      .select("id")
      .eq("child_id", childId)
      .eq("parent_id", linkedParent.id)
      .maybeSingle();

    if (existingLink) {
      return { error: DUPLICATE_PARENT_ERROR, code: null, emailSent: false };
    }
  }

  const { data: pending } = await admin
    .from("invitations")
    .select("id, code, expires_at")
    .eq("child_id", childId)
    .eq("email", email)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let code: string | null = null;
  let expiresAt: string;

  if (pending && new Date(pending.expires_at).getTime() > Date.now()) {
    code = pending.code;
    expiresAt = pending.expires_at;
  } else {
    if (pending) {
      await admin
        .from("invitations")
        .update({ status: "expired" })
        .eq("id", pending.id)
        .eq("status", "pending");
    }

    expiresAt = new Date(
      Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();

    let inserted = false;

    for (let attempt = 0; attempt < CODE_ATTEMPTS && !inserted; attempt++) {
      const candidate = generateInvitationCode();
      const { error } = await admin.from("invitations").insert({
        child_id: childId,
        invited_by: user.id,
        full_name: parentName,
        email,
        relationship,
        code: candidate,
        expires_at: expiresAt,
      });

      if (!error) {
        code = candidate;
        inserted = true;
        break;
      }

      if (error.code !== UNIQUE_VIOLATION) {
        break;
      }
    }

    if (!inserted) {
      return { error: INVITE_ERROR, code: null, emailSent: false };
    }
  }

  if (!code) {
    return { error: INVITE_ERROR, code: null, emailSent: false };
  }

  let emailSent = true;

  try {
    await sendInvitationEmail({
      to: email,
      parentName,
      kidName: child.full_name,
      code,
      expiresAt,
    });
  } catch {
    emailSent = false;
  }

  revalidatePath("/kids/[id]", "page");

  return { error: null, code, emailSent };
}
