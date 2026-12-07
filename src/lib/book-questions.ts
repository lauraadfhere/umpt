// Server-only book questions and administrator answers stored in Parse.
import { unstable_cache } from "next/cache";
import { config, query, textValue, writeHeaders, type ParseRecord } from "@/lib/parse";

const CLASS = "BookQuestion";
const OBJECT_ID = /^[A-Za-z0-9]{1,64}$/;

export type BookQuestion = {
  id: string;
  bookSlug: string;
  name: string;
  question: string;
  answer: string;
  createdAt: string | null;
};

export type ModeratedBookQuestion = BookQuestion & {
  email: string;
  isApproved: boolean;
};

function dateValue(value: unknown): string | null {
  if (typeof value === "string" && value) return value;
  if (value && typeof value === "object" && typeof (value as { iso?: unknown }).iso === "string") {
    return (value as { iso: string }).iso;
  }
  return null;
}

function toBookQuestion(record: ParseRecord): BookQuestion {
  return {
    id: record.objectId,
    bookSlug: textValue(record.bookSlug),
    name: textValue(record.userName) || "Reader",
    question: textValue(record.question),
    answer: textValue(record.answer),
    createdAt: dateValue(record.createdAt),
  };
}

async function queryBookQuestions(where: unknown, limit = 200): Promise<ParseRecord[]> {
  const parameters = new URLSearchParams({
    where: JSON.stringify(where),
    order: "-createdAt",
    limit: String(limit),
  });
  return query(CLASS, parameters);
}

const fetchApprovedBookQuestions = unstable_cache(
  async (bookSlug: string) => {
    const records = await queryBookQuestions({
      $and: [{ bookSlug }, { isApproved: true }, { isDeleted: { $ne: true } }],
    });
    return records
      .map(toBookQuestion)
      .filter((item) => item.question && item.answer)
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  },
  ["approved-book-questions"],
  { revalidate: 60, tags: ["book-questions"] },
);

export function getApprovedBookQuestions(bookSlug: string): Promise<BookQuestion[]> {
  return fetchApprovedBookQuestions(bookSlug);
}

export async function createBookQuestion(input: {
  bookSlug: string;
  question: string;
  name: string;
  email: string;
  locale: string | null;
}): Promise<{ id: string }> {
  const { url } = config();
  const response = await fetch(`${url}/classes/${CLASS}`, {
    method: "POST",
    headers: writeHeaders(),
    body: JSON.stringify({
      ...input,
      answer: "",
      isApproved: false,
      isDeleted: false,
    }),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as { objectId?: string; error?: string };
  if (!response.ok || !body.objectId) throw new Error(body.error || "Unable to save the question.");
  return { id: body.objectId };
}

export async function getBookQuestionsForModeration(): Promise<ModeratedBookQuestion[]> {
  const records = await queryBookQuestions({ isDeleted: { $ne: true } });
  return records.map((record) => ({
    ...toBookQuestion(record),
    email: textValue(record.email),
    isApproved: record.isApproved === true,
  }));
}

export async function saveBookQuestionAnswer(id: string, answer: string, isApproved: boolean) {
  if (!OBJECT_ID.test(id)) throw new Error("Invalid question id.");
  if (answer.length > 5_000) throw new Error("Keep the answer under 5,000 characters.");
  if (isApproved && !answer.trim()) throw new Error("Add an answer before publishing this Q&A.");
  const { url } = config();
  const response = await fetch(`${url}/classes/${CLASS}/${id}`, {
    method: "PUT",
    headers: writeHeaders(),
    body: JSON.stringify({ answer: answer.trim(), isApproved }),
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Parse returned ${response.status}.`);
  }
}

export async function deleteBookQuestion(id: string) {
  if (!OBJECT_ID.test(id)) throw new Error("Invalid question id.");
  const { url } = config();
  const response = await fetch(`${url}/classes/${CLASS}/${id}`, {
    method: "PUT",
    headers: writeHeaders(),
    body: JSON.stringify({ isDeleted: true }),
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Parse returned ${response.status}.`);
  }
}

export function readBookQuestionInput(body: unknown):
  | { bookSlug: string; question: string; name: string; email: string; locale: string | null }
  | { error: string } {
  if (!body || typeof body !== "object") return { error: "Invalid request body." };
  const raw = body as Record<string, unknown>;
  const bookSlug = typeof raw.bookSlug === "string" ? raw.bookSlug.trim() : "";
  const question = typeof raw.question === "string" ? raw.question.trim() : "";
  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 80) : "";
  const email = typeof raw.email === "string" ? raw.email.trim().toLowerCase().slice(0, 120) : "";
  const locale = typeof raw.locale === "string" ? raw.locale.trim().slice(0, 8) : "";

  if (!bookSlug || bookSlug.length > 120) return { error: "A book is required." };
  if (!question || question.length > 2_000) return { error: "Enter a question of up to 2,000 characters." };
  return { bookSlug, question, name, email, locale: locale || null };
}
