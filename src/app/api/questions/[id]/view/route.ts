import { incrementQuestionViews } from "@/lib/questions";

const OBJECT_ID = /^[A-Za-z0-9]{1,64}$/;

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return Response.json({ error: "Invalid question id." }, { status: 400 });
  await incrementQuestionViews(id);
  return Response.json({ ok: true });
}
