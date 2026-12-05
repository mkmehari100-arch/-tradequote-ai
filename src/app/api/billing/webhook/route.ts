import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";
import { logSystemEvent } from "@/lib/system-logger";

function extractId(
  value: string | { id: string } | null | undefined
): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id || null;
}

async function activateProForUser(params: {
  userId?: string | null;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
}) {
  const { userId, stripeCustomerId, stripeSubscriptionId } = params;

  const updateData: {
    plan: string;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string | null;
  } = {
    plan: "PRO",
  };
  if (stripeCustomerId) updateData.stripeCustomerId = stripeCustomerId;
  if (stripeSubscriptionId) updateData.stripeSubscriptionId = stripeSubscriptionId;

  if (userId) {
    await prisma.user.updateMany({
      where: { id: userId },
      data: updateData,
    });
    return;
  }

  if (stripeCustomerId) {
    await prisma.user.updateMany({
      where: { stripeCustomerId },
      data: updateData,
    });
  }
}

async function downgradeToFreeForUser(params: {
  userId?: string | null;
  stripeCustomerId?: string | null;
}) {
  const { userId, stripeCustomerId } = params;

  if (userId) {
    await prisma.user.updateMany({
      where: { id: userId },
      data: {
        plan: "FREE",
        stripeSubscriptionId: null,
      },
    });
    return;
  }

  if (stripeCustomerId) {
    await prisma.user.updateMany({
      where: { stripeCustomerId },
      data: {
        plan: "FREE",
        stripeSubscriptionId: null,
      },
    });
  }
}

export async function POST(request: Request) {
  try {
    const stripe = getStripeClient();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

    if (!stripe || !webhookSecret) {
      return NextResponse.json(
        { error: "Stripe webhook secret is not configured." },
        { status: 500 }
      );
    }

    const signature = request.headers.get("stripe-signature");
    if (!signature) {
      return NextResponse.json(
        { error: "Missing stripe-signature header." },
        { status: 400 }
      );
    }

    const rawBody = await request.text();

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Invalid Stripe signature";
      console.error("Stripe webhook signature verification failed:", msg);
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId =
          session.client_reference_id || session.metadata?.userId || null;
        const stripeCustomerId = extractId(session.customer);
        const stripeSubscriptionId = extractId(session.subscription);

        if (session.payment_status === "paid" || session.status === "complete") {
          await activateProForUser({
            userId,
            stripeCustomerId,
            stripeSubscriptionId,
          });
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.userId || null;
        const stripeCustomerId = extractId(subscription.customer);

        if (
          subscription.status === "active" ||
          subscription.status === "trialing"
        ) {
          await activateProForUser({
            userId,
            stripeCustomerId,
            stripeSubscriptionId: subscription.id,
          });
        } else if (
          subscription.status === "canceled" ||
          subscription.status === "unpaid" ||
          subscription.status === "incomplete_expired"
        ) {
          await downgradeToFreeForUser({ userId, stripeCustomerId });
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.userId || null;
        const stripeCustomerId = extractId(subscription.customer);
        await downgradeToFreeForUser({ userId, stripeCustomerId });
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("POST /api/billing/webhook error:", error);
    const message =
      error instanceof Error ? error.message : "Webhook handler failed.";
    await logSystemEvent({
      severity: "ERROR",
      source: "/api/billing/webhook",
      message,
    });
    return NextResponse.json(
      { error: "Webhook handler failed." },
      { status: 500 }
    );
  }
}
