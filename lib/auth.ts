import { signSession, verifySession } from "./session";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE = "doobie_backer";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export async function setBackerCookie(email: string) {
  (await cookies()).set(COOKIE, signSession(email, MAX_AGE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function getBackerEmail(): Promise<string | null> {
  return verifySession((await cookies()).get(COOKIE)?.value);
}

export async function clearBackerCookie() {
  (await cookies()).delete(COOKIE);
}

/** Helper for API routes that need the current backer. */
export async function requireBacker() {
  const email = await getBackerEmail();
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return email;
}
