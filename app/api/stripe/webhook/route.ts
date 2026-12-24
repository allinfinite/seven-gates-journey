import { fulfillPaidEvent, getStoreConfig, jsonPrivate, verifyWebhook } from "../../../../lib/store";
import { fulfillmentEvent } from "../../../../lib/store-core";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request) {
  const cfg = getStoreConfig();
  if (!cfg) return jsonPrivate({ received: false }, 503);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonPrivate({ received: false }, 400);
  let event;
  try {
    const body = await request.text();
    if (body.length > 1_000_000) return jsonPrivate({ received: false }, 413);
    event = verifyWebhook(cfg, body, signature);
  } catch { return jsonPrivate({ received: false }, 400); }
  if (event.livemode !== (cfg.mode === "live")) return jsonPrivate({ received: false }, 400);
  if (!fulfillmentEvent(event.type)) {
    // async_payment_failed grants nothing. Refund and dispute checks happen on every fresh request.
    return jsonPrivate({ received: true });
  }
  const object = event.data.object;
  const sessionId = "id" in object ? object.id : undefined;
  const result = await fulfillPaidEvent(cfg, sessionId);
  return result === "retry" ? jsonPrivate({ received: false }, 503) : jsonPrivate({ received: true });
}
