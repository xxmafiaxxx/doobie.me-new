"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
export default function CheckoutNotice() {
  return <Suspense fallback={null}><Notice /></Suspense>;
}
function Notice() {
  const canceled = useSearchParams().get("canceled") === "1";
  return canceled ? <p role="status" style={{ padding: 16, marginBottom: 20, border: "1px solid #d8b46a", color: "#f0d198", fontSize: 13 }}>Checkout was canceled. You can choose a contribution below when you’re ready. If you already paid, check your Stripe receipt before trying again.</p> : null;
}
