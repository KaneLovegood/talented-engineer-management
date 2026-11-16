export const AVATAR_BG_COLORS = [
  'bg-[#1a73e8]',
  'bg-[#0f9d58]',
  'bg-[#db4437]',
  'bg-[#ab47bc]',
  'bg-[#00acc1]',
  'bg-[#ff7043]',
  'bg-[#5c6bc0]',
  'bg-[#00897b]',
  'bg-[#e91e63]',
  'bg-[#f57c00]',
] as const;

export function getAvatarBgClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_BG_COLORS[hash % AVATAR_BG_COLORS.length];
}

export function getAvatarInitial(name?: string | null): string {
  if (!name) {
    return 'U';
  }
  return name.trim().charAt(0).toUpperCase() || 'U';
}
