const AVATAR_PALETTE = [
  { bg: "#A9D9E8", color: "#1F7A93" },
  { bg: "#F4B8CC", color: "#C44A7A" },
  { bg: "#B9DEC4", color: "#3E8B62" },
  { bg: "#F4DC8E", color: "#9A7B1E" },
];

export function kidAvatar(name: string) {
  const trimmed = name.trim();
  const avatarLetter = (trimmed[0] ?? "?").toUpperCase();
  const charSum = Array.from(trimmed).reduce(
    (sum, char) => sum + (char.codePointAt(0) ?? 0),
    0
  );
  const palette = AVATAR_PALETTE[charSum % AVATAR_PALETTE.length];

  return {
    avatarLetter,
    avatarBg: palette.bg,
    avatarColor: palette.color,
  };
}

export function kidAge(birthDate: string): number {
  const birth = new Date(`${birthDate}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }

  return age;
}
