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

/**
 * Completed years between two ISO dates ('YYYY-MM-DD'). Pure on purpose: the
 * caller passes "today", so Client Components never read the clock while
 * rendering (cacheComponents forbids unstable values during prerendering).
 */
export function kidAge(birthDate: string, today: string): number {
  const [birthYear, birthMonth, birthDay] = birthDate.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = today.split("-").map(Number);

  let age = todayYear - birthYear;

  if (
    todayMonth < birthMonth ||
    (todayMonth === birthMonth && todayDay < birthDay)
  ) {
    age -= 1;
  }

  return age;
}
