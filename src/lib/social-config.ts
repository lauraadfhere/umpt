export type SocialLinks = {
  linkedinUrl: string;
  youtubeUrl: string;
};

export const DEFAULT_SOCIAL_LINKS: SocialLinks = {
  linkedinUrl: "",
  youtubeUrl: "",
};

type SocialUrlResult = { url: string } | { error: string };

function normaliseUrl(value: unknown, service: "LinkedIn" | "YouTube"): SocialUrlResult {
  if (typeof value !== "string") return { error: `Enter a valid ${service} URL.` };
  const raw = value.trim();
  if (!raw) return { url: "" };
  if (raw.length > 500) return { error: `Keep the ${service} URL under 500 characters.` };

  try {
    const url = new URL(raw);
    const validHost =
      service === "LinkedIn"
        ? url.hostname === "linkedin.com" || url.hostname === "www.linkedin.com"
        : url.hostname === "youtube.com" || url.hostname === "www.youtube.com" || url.hostname === "m.youtube.com" || url.hostname === "youtu.be";
    if (url.protocol !== "https:" || !validHost || url.username || url.password) {
      return { error: `Enter a secure ${service} URL.` };
    }
    return { url: url.toString() };
  } catch {
    return { error: `Enter a valid ${service} URL.` };
  }
}

export function normaliseSocialLinks(input: Partial<Record<keyof SocialLinks, unknown>>): SocialLinks | { error: string } {
  const linkedin = normaliseUrl(input.linkedinUrl ?? "", "LinkedIn");
  if ("error" in linkedin) return linkedin;
  const youtube = normaliseUrl(input.youtubeUrl ?? "", "YouTube");
  if ("error" in youtube) return youtube;
  return { linkedinUrl: linkedin.url, youtubeUrl: youtube.url };
}
