import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Please create a free account or log in before upgrading." },
        { status: 401 }
      );
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    const stripePriceId = process.env.STRIPE_PRO_PRICE_ID?.trim();

    if (!stripeKey) {
      return NextResponse.json({
        mode: "early_access",
        email: user.email,
        message:
          "Stripe checkout is not configured in this environment yet. Contact TradeQuote AI Early Access to activate Trade Pro (£49/mo) on your account.",
      });
    }

    const origin =
      request.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const params = new URLSearchParams();
    params.set("mode", "subscription");
    params.set("success_url", `${origin}/app?upgraded=1`);
    params.set("cancel_url", `${origin}/app?upgrade_cancelled=1`);
    params.set("customer_email", user.email);
    params.set("client_reference_id", user.id);

    if (stripePriceId) {
      params.set("line_items[0][price]", stripePriceId);
      params.set("line_items[0][quantity]", "1");
    } else {
      params.set("line_items[0][price_data][currency]", "gbp");
      params.set(
        "line_items[0][price_data][product_data][name]",
        "TradeQuote AI — Trade Pro"
      );
      params.set(
        "line_items[0][price_data][product_data][description]",
        "Unlimited AI voice & text quotes, custom logo upload, saved quote pipeline, and priority UK support."
      );
      params.set("line_items[0][price_data][unit_amount]", "4900");
      params.set("line_items[0][price_data][recurring][interval]", "month");
      params.set("line_items[0][quantity]", "1");
    }

    const stripeRes = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      }
    );

    const stripeData = await stripeRes.json();
    if (!stripeRes.ok || !stripeData.url) {
      return NextResponse.json(
        {
          error:
            stripeData?.error?.message ||
            "Could not start Stripe Checkout session.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      mode: "stripe",
      url: stripeData.url,
    });
  } catch (error) {
    console.error("POST /api/billing/checkout error:", error);
    return NextResponse.json(
      { error: "Failed to initiate upgrade checkout." },
      { status: 500 }
    );
  }
}
