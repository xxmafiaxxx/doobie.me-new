import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser, setupRequired } from "@/lib/fleet/service";
import { SESSION_COOKIE } from "@/lib/fleet/security";
import LoginForm from "@/components/fleet/LoginForm";

export const metadata: Metadata = { title: "Fleet sign in", robots: { index: false, follow: false } };
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  if (currentUser((await cookies()).get(SESSION_COOKIE)?.value)) redirect("/dashboard");
  const mode = setupRequired() ? "setup" : (await searchParams).mode === "invite" ? "invite" : "login";
  return <LoginForm mode={mode} />;
}
