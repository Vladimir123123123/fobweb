export function showsFob(name: string) {
  return /\[FOB\]/i.test(name);
}

export function memberShowsFob(member: {
  nickname?: string | null;
  nick?: string | null;
  displayName?: string | null;
  user?: { username?: string | null; bot?: boolean } | null;
}) {
  if (member.user?.bot) return false;
  return showsFob(`${member.nickname || ""} ${member.nick || ""} ${member.displayName || ""} ${member.user?.username || ""}`);
}
