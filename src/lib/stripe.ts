import Stripe from "stripe";

let cachedStripe: Stripe | null = null;
let cachedKey: string | undefined;

export function getStripeClient(): Stripe | null {
  const apiKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!apiKey) return null;

  if (!cachedStripe || cachedKey !== apiKey) {
    cachedStripe = new Stripe(apiKey);
    cachedKey = apiKey;
  }

  return cachedStripe;
}

export function getAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const originHeader = request.headers.get("origin");
  if (originHeader) return originHeader.replace(/\/+$/, "");

  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || "https";
  if (host) return `${proto}://${host}`;

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return "http://localhost:3000";
}
