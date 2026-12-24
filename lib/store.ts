import "server-only";
import Stripe from "stripe";
import { S3Client, HeadObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { head as blobHead, issueSignedToken, presignUrl, getDownloadUrl } from "@vercel/blob";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  ACCESS_SECONDS, CURRENCY, PRICE_CENTS, DOWNLOAD_TTL_SECONDS, SKU, TRACKS,
  type StoreConfig, type S3Delivery, type BlobDelivery, type TrackSlug, readStoreConfig, validSessionId, correctPrice,
  canFulfill, verifiedSessionTotal, purchaseMetadata, validCheckoutUrl, verifiedMediaObject, verifiedBlobObject, validPrivateBlobUrl, PRIVATE_HEADERS,
} from "./store-core";

export { PRICE_CENTS, CURRENCY, TRACKS, ACCESS_SECONDS, PRIVATE_HEADERS };
export type { StoreConfig, TrackSlug };
export function getStoreConfig(): StoreConfig | null {
  return readStoreConfig(process.env);
}
function stripeClient(cfg: StoreConfig) {
  // Stripe SDK pins its latest supported API release, and uses the restricted server key.
  return new Stripe(cfg.stripeKey, { maxNetworkRetries: 2, timeout: 10_000 });
}
function objectClient(cfg: S3Delivery): S3Client {
  return new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    forcePathStyle: cfg.forcePathStyle,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
      ...(cfg.sessionToken ? { sessionToken: cfg.sessionToken } : {}),
    },
    maxAttempts: 2,
  });
}
export function jsonPrivate(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}
function blobOptions(cfg: BlobDelivery) {
  return {storeId: cfg.blobStoreId, ...(cfg.blobToken ? {token:cfg.blobToken} : {})};
}
async function checkBlob(cfg: BlobDelivery, slug: TrackSlug): Promise<boolean> {
  try {
    return verifiedBlobObject(await blobHead(cfg.blobManifest[slug].pathname, blobOptions(cfg)), cfg, slug);
  } catch { return false; }
}
async function validateStorage(cfg: StoreConfig): Promise<boolean> {
  if (cfg.deliveryProvider === "vercel-blob") {
    return (await Promise.all(TRACKS.map(({slug})=>checkBlob(cfg,slug)))).every(Boolean);
  }
  const s3 = objectClient(cfg);
  try {
    const heads = await Promise.all(TRACKS.map(async ({ slug }) => {
      const result = await s3.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: cfg.objects[slug] }));
      return verifiedMediaObject(result, cfg, slug);
    }));
    return heads.every(Boolean);
  } catch { return false; }
  finally { s3.destroy(); }
}
async function validatePrice(cfg: StoreConfig): Promise<boolean> {
  try {
    const price = await stripeClient(cfg).prices.retrieve(cfg.priceId);
    return correctPrice(price, cfg);
  } catch { return false; }
}
/** Do not create Checkout until all seven real private objects and the fixed Stripe price are verified. */
export async function storeReady(cfg: StoreConfig | null): Promise<boolean> {
  if (!cfg) return false;
  const [price, delivery] = await Promise.all([validatePrice(cfg), validateStorage(cfg)]);
  return price && delivery;
}
export async function createCheckout(cfg: StoreConfig, key: string): Promise<string | null> {
  if (!await storeReady(cfg)) return null;
  try {
    const client = stripeClient(cfg);
    const params: Stripe.Checkout.SessionCreateParams = {
      mode: "payment",
      line_items: [{ price: cfg.priceId, quantity: 1 }],
      success_url: `${cfg.origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${cfg.origin}/#purchase`,
      allow_promotion_codes: false,
      automatic_tax: { enabled: cfg.taxEnabled },
      adaptive_pricing: { enabled: false },
      metadata: purchaseMetadata(cfg),
      integration_identifier: "seven-gates-digital-mqzwfatr",
    };
    const session = await client.checkout.sessions.create(params, {
      idempotencyKey: `${SKU}-${cfg.release}-${key.toLowerCase()}`,
    });
    return validCheckoutUrl(session.url) ? session.url : null;
  } catch { return null; }
}

async function fetchCheckout(client: Stripe, sessionId: string) {
  const [session, lines] = await Promise.all([
    client.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent.latest_charge"] }),
    client.checkout.sessions.listLineItems(sessionId, { limit: 2, expand: ["data.price.product"] }),
  ]);
  return { session, lines };
}

export type AccessState = "ready" | "pending" | "unavailable" | "denied";
/** A session ID is a limited-duration bearer capability, never a customer's unverified payment claim. */
export async function checkoutAccess(cfg: StoreConfig, sessionId: unknown): Promise<AccessState> {
  if (!validSessionId(sessionId, cfg.mode)) return "denied";
  try {
    const { session, lines } = await fetchCheckout(stripeClient(cfg), sessionId);
    if (canFulfill(session, lines.data, lines.has_more, cfg)) {
      return await validateStorage(cfg) ? "ready" : "unavailable";
    }
    // Payment may be complete but the signed event hasn't marked delivery ready yet.
    if (canFulfill(session, lines.data, lines.has_more, cfg, { requireFulfillment: false })) return "pending";
    // Delayed payment methods: never grant access until paid and verified.
    const md = session.metadata;
    if (session.status === "complete" && session.mode === "payment" &&
        session.payment_status === "unpaid" && verifiedSessionTotal(session, lines.data, lines.has_more, cfg) !== null &&
        session.currency === CURRENCY && session.livemode === (cfg.mode === "live") &&
        md && Object.entries(purchaseMetadata(cfg)).every(([k, v]) => md[k] === v) && Math.floor(Date.now() / 1000) - session.created <= ACCESS_SECONDS) {
      return "pending";
    }
    return "denied";
  } catch { return "unavailable"; }
}

/** Sign one private object only, after fresh payment/refund/entitlement check and authenticated HEAD. */
export async function signDownload(cfg: StoreConfig, sessionId: unknown, track: TrackSlug): Promise<{url: string} | null> {
  if (await checkoutAccess(cfg, sessionId) !== "ready") return null;
  if (cfg.deliveryProvider === "vercel-blob") {
    try {
      if (!await checkBlob(cfg, track)) return null;
      const pathname = cfg.blobManifest[track].pathname;
      const validUntil = Date.now() + DOWNLOAD_TTL_SECONDS * 1000;
      const signedToken = await issueSignedToken({
        ...blobOptions(cfg), pathname, operations:["get"], validUntil,
      });
      const {presignedUrl} = await presignUrl(signedToken, {
        operation:"get", pathname, access:"private", validUntil, useCache:false,
      });
      if (!validPrivateBlobUrl(presignedUrl, cfg, track)) return null;
      return {url: getDownloadUrl(presignedUrl)};
    } catch { return null; }
  }
  const s3 = objectClient(cfg);
  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: cfg.objects[track] }));
    if (!verifiedMediaObject(head, cfg, track)) return null;
    const label = TRACKS.find((t) => t.slug === track)!.title;
    const url = await getSignedUrl(s3, new GetObjectCommand({
      Bucket: cfg.bucket, Key: cfg.objects[track],
      ResponseContentType: "audio/mpeg",
      ResponseContentDisposition: `attachment; filename="Seven-Gates-${label}-90-Minute.mp3"`,
      ResponseCacheControl: "private, no-store",
      // Bind the signed request to the checked object version whenever the bucket is versioned.
      ...(head.VersionId && head.VersionId !== "null" ? { VersionId: head.VersionId } : {}),
    }), { expiresIn: DOWNLOAD_TTL_SECONDS });
    return { url };
  } catch { return null; }
  finally { s3.destroy(); }
}

export function verifyWebhook(cfg: StoreConfig, body: string, signature: string): Stripe.Event {
  return stripeClient(cfg).webhooks.constructEvent(body, signature, cfg.webhookSecret);
}
/**
 * Durable, idempotent entitlement marker is stored on the Stripe Checkout Session itself.
 * No order database or email service is needed. Called only by the signature-verified webhook.
 * The private URL endpoint validates the underlying payment and charge anew, including refunds.
 */
export async function fulfillPaidEvent(cfg: StoreConfig, sessionId: unknown): Promise<"ready" | "ignored" | "retry"> {
  if (!validSessionId(sessionId, cfg.mode)) return "ignored";
  try {
    const stripe = stripeClient(cfg);
    const { session, lines } = await fetchCheckout(stripe, sessionId);
    if (!canFulfill(session, lines.data, lines.has_more, cfg, { requireFulfillment: false, allowExpiredForWebhook: true })) {
      return "ignored"; // unpaid completion waits for async_payment_succeeded; wrong SKU/price never fulfilled.
    }
    if (session.metadata?.fulfillment_status === "ready" && session.metadata.fulfilled_release === cfg.release) {
      return "ready"; // repeat delivery safe.
    }
    if (!await validateStorage(cfg)) return "retry";
    await stripe.checkout.sessions.update(sessionId, {
      metadata: { fulfillment_status: "ready", fulfilled_release: cfg.release },
    }, { idempotencyKey: `seven-gates-fulfill-${cfg.release}-${sessionId}` });
    return "ready";
  } catch { return "retry"; }
}
