const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_LENGTH = 5;

export const INVITATION_TTL_DAYS = 7;
export const INVITATION_CODE_PATTERN = /^[0-9A-Z]{5}$/;

export type Relationship = "mother" | "father" | "guardian";

export const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  mother: "Mamá",
  father: "Papá",
  guardian: "Tutor/a",
};

export const RELATIONSHIPS = Object.keys(RELATIONSHIP_LABELS) as Relationship[];

export function relationshipFromLabel(label: string): Relationship | null {
  const entry = (Object.entries(RELATIONSHIP_LABELS) as [Relationship, string][]).find(
    ([, value]) => value === label
  );
  return entry?.[0] ?? null;
}

export function relationshipLabel(relationship: Relationship): string {
  return RELATIONSHIP_LABELS[relationship] ?? "Tutor/a";
}

/** 5 chars from ALPHABET (no 0/O/1/I/L) so codes stay readable and dictable. */
export function generateInvitationCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** dd/mm/aaaa using the UTC date, so DB timestamps render the same everywhere. */
export function formatExpiry(value: Date | string): string {
  const iso = typeof value === "string" ? value : value.toISOString();
  const [year, month, day] = iso.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}
