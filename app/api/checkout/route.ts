import { createCheckout, getStoreConfig, jsonPrivate } from "../../../lib/store";
import { sameOrigin, validIdempotencyKey } from "../../../lib/store-core";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request) {
  const cfg = getStoreConfig();
  if (!cfg) return jsonPrivate({ error: "Checkout is not available yet." }, 503);
  if (!sameOrigin(request.headers.get("origin"), cfg.origin)) {
    return jsonPrivate({ error: "Invalid request." }, 403);
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return jsonPrivate({ error: "Invalid request." }, 400);
  }
  try {
    const body = await request.text();
    if (body.length > 512) return jsonPrivate({ error: "Invalid request." }, 400);
    const data: unknown = JSON.parse(body);
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        Object.keys(data).length !== 1 || !("idempotencyKey" in data) ||
        !validIdempotencyKey(data.idempotencyKey)) {
      return jsonPrivate({ error: "Invalid checkout request." }, 400);
    }
    const url = await createCheckout(cfg, data.idempotencyKey);
    return url ? jsonPrivate({ url }) : jsonPrivate({ error: "Checkout is temporarily unavailable." }, 503);
  } catch { return jsonPrivate({ error: "Invalid checkout request." }, 400); }
}
