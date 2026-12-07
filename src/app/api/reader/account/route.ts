import { isSameOriginRequest } from "@/lib/admin-auth";
import { getReaderSession, startVerifiedReaderSession } from "@/lib/reader-auth";
import {
  authenticateReaderAccount,
  changeReaderPassword,
  MIN_PASSWORD_LENGTH,
  registerReaderAccount,
  ReaderAccountError,
} from "@/lib/reader-account";

export const runtime = "nodejs";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request) {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

function tooManyAttempts(key: string, now: number) {
  const record = failures.get(key);
  return Boolean(record && record.resetAt > now && record.count >= MAX_FAILURES);
}

function countFailure(key: string, now: number) {
  const current = failures.get(key);
  if (!current || current.resetAt <= now) failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else current.count += 1;
}

function errorStatus(error: unknown) {
  return error instanceof ReaderAccountError ? error.status : 503;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to complete the request.";
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });

  const key = clientKey(request);
  const now = Date.now();
  if (tooManyAttempts(key, now)) {
    return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  let body: { email?: unknown; password?: unknown; displayName?: unknown; mode?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  const displayName = typeof body.displayName === "string" ? body.displayName : "";
  const register = body.mode === "register";
  if (!email || !password) return Response.json({ error: "Enter your email and password." }, { status: 400 });

  try {
    if (register) {
      if (password.length < MIN_PASSWORD_LENGTH) {
        return Response.json({ error: `Passwords must be at least ${MIN_PASSWORD_LENGTH} characters.` }, { status: 400 });
      }
      const accountEmail = await registerReaderAccount(email, password, displayName);
      const session = await startVerifiedReaderSession(accountEmail, displayName);
      failures.delete(key);
      return Response.json({ session }, { status: 201 });
    }

    const account = await authenticateReaderAccount(email, password);
    if (!account) {
      countFailure(key, now);
      return Response.json({ error: "Incorrect email or password." }, { status: 401 });
    }
    failures.delete(key);
    const session = await startVerifiedReaderSession(account.email, account.displayName);
    return Response.json({ session });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: errorStatus(error) });
  }
}

export async function PUT(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  const session = await getReaderSession();
  if (!session) return Response.json({ error: "Sign in first." }, { status: 401 });

  let body: { currentPassword?: unknown; newPassword?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  if (!currentPassword || !newPassword) return Response.json({ error: "Enter your current and new passwords." }, { status: 400 });

  try {
    await changeReaderPassword(session.email, currentPassword, newPassword);
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: errorStatus(error) });
  }
}
