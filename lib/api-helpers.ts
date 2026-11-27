import { NextResponse } from "next/server";
import { BoatError, NotSignedIn } from "./boat";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });
}

// Only pass through links that point at boat itself.
function boatLink(u: unknown): string | undefined {
  if (typeof u !== "string") return undefined;
  try {
    const url = new URL(u);
    return url.protocol === "https:" && (url.hostname === "boat.dev" || url.hostname.endsWith(".boat.dev")) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

// Turns errors into short, user-facing JSON. Never echoes tokens or bodies.
export function errorResponse(e: unknown) {
  if (e instanceof NotSignedIn) {
    return json({ error: "not_signed_in", message: "Sign in with boat to continue." }, 401);
  }
  if (e instanceof BoatError) {
    const known: Record<string, string> = {
      billing_required: "Your boat account needs a plan or the free trial before it can start sandboxes.",
      trial_compute_limit_reached: "Your boat free trial has used its compute hours.",
      trial_machine_class_not_allowed: "That sandbox size needs a paid boat plan. Try the small size.",
      machine_class_plan_required: "That sandbox size needs a higher boat plan.",
      limit_reached: "You already have the most sandboxes your boat plan allows running at once. Stop one and try again.",
      rate_limited: "boat's start limit is full for now. Wait a minute and try again.",
      api_key_action_forbidden: "This app was not given that permission. Sign out and sign in again.",
      api_key_sandbox_forbidden: "When you signed in, you limited this app to other sandboxes. Sign in again and allow new sandboxes.",
      no_ready_machine: "boat has no machine of that size free right now. Try again in a moment.",
      unauthorized: "Your boat session ended. Sign in again.",
    };
    const status = e.status >= 400 && e.status < 600 ? e.status : 502;
    const details = e.details as { setupUrl?: string; billingUrl?: string; url?: string } | undefined;
    return json(
      {
        error: e.code,
        message: known[e.code] || e.message || "boat returned an error.",
        actionUrl: boatLink(details?.billingUrl || details?.setupUrl || details?.url),
      },
      e.code === "unauthorized" ? 401 : status,
    );
  }
  console.error("unexpected error", e instanceof Error ? e.name + ": " + e.message : "unknown");
  return json({ error: "internal", message: "Something went wrong. Try again." }, 500);
}
