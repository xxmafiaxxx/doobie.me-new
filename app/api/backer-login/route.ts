import { NextResponse } from "next/server";

// Email alone does not prove identity. Fail closed until verified sign-in is configured.
export async function POST() {
  return NextResponse.json(
    { error: "Backer sign-in is temporarily unavailable while secure email verification is configured." },
    { status: 503 }
  );
}
