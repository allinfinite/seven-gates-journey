import { hostedPaymentLink } from "../../../../lib/hosted-checkout";
import { CURRENCY, PRICE_CENTS, getStoreConfig, jsonPrivate, storeReady } from "../../../../lib/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const hosted = hostedPaymentLink();
  if (hosted) return jsonPrivate({ available: true, priceCents: PRICE_CENTS, currency: CURRENCY, hostedUrl: hosted });
  const cfg = getStoreConfig();
  const available = await storeReady(cfg);
  return jsonPrivate({ available, priceCents: PRICE_CENTS, currency: CURRENCY,
    ...(available && cfg?.mode === "test" ? { testMode: true } : {}) });
}
