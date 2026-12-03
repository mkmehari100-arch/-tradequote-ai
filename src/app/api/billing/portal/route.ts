import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppOrigin, getStripeClient } from "@/lib/stripe";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return NextResponse.json(
        { error: "Stripe billing is not configured in this environment." },
        { status: 503 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { stripeCustomerId: true },
    });

    if (!dbUser?.stripeCustomerId) {
      return NextResponse.json(
        {
          error:
            "No Stripe customer record found for this account yet. Subscribe to Trade Pro first.",
        },
        { status: 400 }
      );
    }

    const origin = getAppOrigin(request);
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: dbUser.stripeCustomerId,
      return_url: `${origin}/app`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (error) {
    console.error("POST /api/billing/portal error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Could not open Stripe Billing Portal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
