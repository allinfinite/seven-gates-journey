import { readHostedFulfillmentConfig } from "./hosted-fulfillment-core";
/** Hosted payment link is intentionally unavailable until release and delivery are approved. */
export function hostedPaymentLink(env: Readonly<Record<string, string | undefined>> = process.env): string | null {
  if (env.HOSTED_CHECKOUT_ENABLED !== "true" || env.RIGHTS_CLEARED !== "true" ||
      env.DELIVERY_PRIVATE_VERIFIED !== "true" || env.LIVE_SALES_APPROVED !== "true" ||
      env.STRIPE_TAX_REGISTRATIONS_VERIFIED !== "true") return null;
  if (!readHostedFulfillmentConfig(env)) return null;
  try {
    const url = new URL(env.STRIPE_PAYMENT_LINK || "");
    if (url.protocol !== "https:" || url.hostname !== "buy.stripe.com" || url.port ||
        url.username || url.password || url.search || url.hash ||
        !/^\/[a-zA-Z0-9]{10,100}$/.test(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}
