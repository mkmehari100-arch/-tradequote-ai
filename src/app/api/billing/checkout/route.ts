import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getCurrentUser } from "@/lib/auth";
import { getAppOrigin, getStripeClient } from "@/lib/stripe";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Please create a free account or log in before upgrading." },
        { status: 401 }
      );
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return NextResponse.json({
        mode: "early_access",
        email: user.email,
        message:
          "Stripe checkout is not configured in this environment yet. Contact TradeQuote AI Early Access to activate Trade Pro (£49/mo) on your account.",
      });
    }

    const origin = getAppOrigin(request);
    const stripePriceId = process.env.STRIPE_PRO_PRICE_ID?.trim();

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = stripePriceId
      ? { price: stripePriceId, quantity: 1 }
      : {
          price_data: {
            currency: "gbp",
            product_data: {
              name: "TradeQuote AI — Trade Pro",
              description:
                "Unlimited AI voice & text quotes, 3 designer A4 PDF themes, custom logo upload, saved quote pipeline, and priority UK support.",
            },
            unit_amount: 4900,
            recurring: { interval: "month" },
          },
          quantity: 1,
        };

    const params: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      line_items: [lineItem],
      client_reference_id: user.id,
      metadata: { userId: user.id },
      subscription_data: {
        metadata: { userId: user.id },
      },
      allow_promotion_codes: true,
      success_url: `${origin}/app?upgraded=true`,
      cancel_url: `${origin}/app?upgrade_cancelled=1`,
      ...(user.stripeCustomerId
        ? { customer: user.stripeCustomerId }
        : { customer_email: user.email }),
    };

    const session = await stripe.checkout.sessions.create(params);

    if (!session.url) {
      return NextResponse.json(
        { error: "Stripe did not return a checkout URL." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      mode: "stripe",
      url: session.url,
    });
  } catch (error) {
    console.error("POST /api/billing/checkout error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to initiate Stripe Checkout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
