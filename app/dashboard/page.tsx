import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser, fleetState } from "@/lib/fleet/service";
import { SESSION_COOKIE } from "@/lib/fleet/security";
import FleetConsole from "@/components/fleet/FleetConsole";

export const metadata: Metadata = { title: "Fleet flight deck", robots: { index: false, follow: false } };
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = currentUser((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) redirect("/login");
  return <FleetConsole initial={fleetState(user)} />;
}
