export type ReaderProfile = {
  slug: string;
  displayName: string;
  bio: string;
};

export type ReaderProfileInput = {
  displayName: string;
  bio: string;
};

export function normaliseReaderProfile(input: Record<string, unknown>, fallbackName: string): ReaderProfileInput | { error: string } {
  const displayName = (typeof input.displayName === "string" ? input.displayName.trim() : fallbackName.trim()).slice(0, 80);
  const bio = typeof input.bio === "string" ? input.bio.trim() : "";
  if (!displayName) return { error: "A display name is required." };
  if (bio.length > 800) return { error: "Your bio must be 800 characters or fewer." };
  return { displayName, bio };
}
