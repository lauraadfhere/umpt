import { createHumanCheck, isHumanCheckConfigured } from "@/lib/human-check";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const scope = new URL(request.url).searchParams.get("scope");
  if (scope !== "contact" && scope !== "comment" && scope !== "question") {
    return Response.json({ error: "Invalid verification scope." }, { status: 400 });
  }
  if (!isHumanCheckConfigured()) {
    return Response.json({ error: "Human verification is unavailable." }, { status: 503 });
  }

  const challenge = createHumanCheck(scope);
  return Response.json(challenge, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
