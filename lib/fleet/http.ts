import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_AGE, FleetError } from "./security.ts";
import { currentUser } from "./service.ts";

export function authenticated(request: NextRequest) {
  const user = currentUser(request.cookies.get(SESSION_COOKIE)?.value);
  if (!user) throw new FleetError("Sign in to continue.", 401);
  return user;
}

export function sameOrigin(request: Request) {
  const trusted = new URL(process.env.APP_URL || request.url).origin;
  if (request.headers.get("origin") !== trusted) throw new FleetError("Request origin is not allowed.", 403);
}

export async function jsonBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new FleetError("Expected JSON.", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new FleetError("Request body required.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 16384) { await reader.cancel(); throw new FleetError("Request body is too large.", 413); }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid object");
    return body;
  } catch (error) {
    if (error instanceof FleetError) throw error;
    throw new FleetError("Invalid JSON request.");
  }
}

export function response(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

export function sessionResponse(result: { token: string; user: unknown }) {
  const res = response({ user: result.user });
  res.cookies.set(SESSION_COOKIE, result.token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: SESSION_AGE });
  return res;
}

export function failure(error: unknown) {
  if (error instanceof FleetError) return response({ error: error.message }, error.status);
  console.error("[fleet] request failed", error);
  return response({ error: "The fleet service is temporarily unavailable. Try again." }, 503);
}
