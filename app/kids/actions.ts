"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";

export type KidActionState = { error: string | null };

const MISSING_FIELDS_ERROR =
  "Completá el nombre, la fecha de nacimiento y la sala.";
const SAVE_ERROR = "No se pudo guardar el niño. Intentá de nuevo.";
const UPDATE_ERROR = "No se pudo actualizar el niño. Intentá de nuevo.";
const UNAVAILABLE_ERROR = "El niño ya no está disponible.";

const toAllergyTags = (input: string) =>
  input
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);

const readForm = (formData: FormData) => {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const birthDate = String(formData.get("birth_date") ?? "").trim();
  const roomId = String(formData.get("room_id") ?? "").trim();
  const allergies = String(formData.get("allergies") ?? "");
  const medicalNotes = String(formData.get("medical_notes") ?? "").trim();

  return { fullName, birthDate, roomId, allergies, medicalNotes };
};

export async function createKid(
  _prevState: KidActionState,
  formData: FormData
): Promise<KidActionState> {
  const { fullName, birthDate, roomId, allergies, medicalNotes } =
    readForm(formData);

  if (!fullName || !birthDate || !roomId) {
    return { error: MISSING_FIELDS_ERROR };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("children").insert({
    full_name: fullName,
    birth_date: birthDate,
    room_id: roomId,
    allergy_tags: toAllergyTags(allergies),
    medical_notes: medicalNotes || null,
  });

  if (error) {
    return { error: SAVE_ERROR };
  }

  revalidatePath("/kids");
  return { error: null };
}

export async function updateKid(
  childId: string,
  _prevState: KidActionState,
  formData: FormData
): Promise<KidActionState> {
  const { fullName, birthDate, roomId, allergies, medicalNotes } =
    readForm(formData);

  if (!fullName || !birthDate || !roomId) {
    return { error: MISSING_FIELDS_ERROR };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("children")
    .update({
      full_name: fullName,
      birth_date: birthDate,
      room_id: roomId,
      allergy_tags: toAllergyTags(allergies),
      medical_notes: medicalNotes || null,
    })
    .eq("id", childId)
    .eq("status", "active")
    .select("id");

  if (error) {
    return { error: UPDATE_ERROR };
  }

  if (!data || data.length === 0) {
    return { error: UNAVAILABLE_ERROR };
  }

  revalidatePath("/kids");
  revalidatePath("/kids/[id]", "page");
  return { error: null };
}

export async function archiveKid(childId: string): Promise<KidActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("children")
    .update({ status: "archived" })
    .eq("id", childId)
    .eq("status", "active")
    .select("id");

  if (error) {
    return { error: UPDATE_ERROR };
  }

  if (!data || data.length === 0) {
    return { error: UNAVAILABLE_ERROR };
  }

  revalidatePath("/kids");
  revalidatePath("/kids/[id]", "page");
  return { error: null };
}
