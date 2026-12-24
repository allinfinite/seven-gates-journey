/** Payment and private delivery contract: pure validation helpers, safe to unit test without accounts. */
export const PRICE_CENTS = 7200 as const;
export const CURRENCY = "usd" as const;
export const SKU = "seven-gates-complete-digital-v1" as const;
export const ACCESS_SECONDS = 30 * 24 * 60 * 60;
export const DOWNLOAD_TTL_SECONDS = 15 * 60;
export const TRACKS = [
  { slug: "chesed", title: "Chesed" },
  { slug: "gevurah", title: "Gevurah" },
  { slug: "tiferet", title: "Tiferet" },
  { slug: "netzach", title: "Netzach" },
  { slug: "hod", title: "Hod" },
  { slug: "yesod", title: "Yesod" },
  { slug: "malchut", title: "Malchut" },
] as const;
export type TrackSlug = (typeof TRACKS)[number]["slug"];
export type StoreMode = "test" | "live";
type Env = Record<string, string | undefined>;
export type StoreConfig = Readonly<{
  mode: StoreMode;
  taxEnabled: boolean;
  origin: string;
  stripeKey: string;
  webhookSecret: string;
  priceId: string;
  productId: string;
  release: string;
  bucket: string;
  region: string;
  endpoint?: string;
  forcePathStyle: boolean;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  objects: Record<TrackSlug, string>;
}>;

export function isTrackSlug(s: unknown): s is TrackSlug {
  return typeof s === "string" && TRACKS.some((t) => t.slug === s);
}
function fixedOrigin(raw: string | undefined, mode: StoreMode): string | null {
  try {
    const u = new URL(raw || "");
    const local = mode === "test" && u.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    if ((!local && u.protocol !== "https:") || u.username || u.password ||
        u.pathname !== "/" || u.search || u.hash) return null;
    return u.origin;
  } catch { return null; }
}
function privateEndpoint(raw: string | undefined, mode: StoreMode): string | undefined | null {
  if (!raw) return undefined;
  return fixedOrigin(raw, mode);
}
function isObjectKey(v: unknown): v is string {
  return typeof v === "string" && v.length <= 700 &&
    /^[a-zA-Z0-9][a-zA-Z0-9._ /-]*\.mp3$/i.test(v) &&
    !v.split("/").some((part) => !part || part === "." || part === "..");
}
/**
 * Explicit launch gates. No valid config => no Checkout, webhook fulfillment, or download.
 * Restrict production keys to restricted Stripe secret keys; no public variables.
 * A live release requires a separate deliberate live-sales approval.
 */
export function readStoreConfig(env: Env): StoreConfig | null {
  if (env.SELLING_ENABLED !== "true" || env.RIGHTS_CLEARED !== "true" ||
      env.DELIVERY_PRIVATE_VERIFIED !== "true") return null;
  const mode = env.STRIPE_MODE ?? "test";
  if (mode !== "test" && mode !== "live") return null;
  if (mode === "live" && env.LIVE_SALES_APPROVED !== "true") return null;
  const tax = env.STRIPE_TAX_ENABLED;
  if (tax !== undefined && tax !== "true" && tax !== "false") return null;
  if (mode === "live" && (tax === undefined ||
      (tax === "true" && env.STRIPE_TAX_REGISTRATIONS_VERIFIED !== "true"))) return null;
  const origin = fixedOrigin(env.SITE_URL, mode);
  const endpoint = privateEndpoint(env.S3_ENDPOINT, mode);
  const key = env.STRIPE_RESTRICTED_KEY;
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  const priceId = env.STRIPE_PRICE_ID;
  const productId = env.STRIPE_PRODUCT_ID;
  const release = env.SEVEN_GATES_RELEASE_ID;
  const bucket = env.S3_BUCKET;
  const region = env.S3_REGION;
  const accessKeyId = env.S3_ACCESS_KEY_ID;
  const secretAccessKey = env.S3_SECRET_ACCESS_KEY;
  if (!origin || endpoint === null || !key?.startsWith(`rk_${mode}_`) ||
      !webhookSecret?.startsWith("whsec_") ||
      !priceId || !/^price_[a-zA-Z0-9]+$/.test(priceId) ||
      !productId || !/^prod_[a-zA-Z0-9]+$/.test(productId) ||
      !release || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(release) ||
      !bucket || !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket) ||
      !region || !/^[a-z0-9-]{1,40}$/.test(region) || !accessKeyId || !secretAccessKey) return null;
  let objectMap: unknown;
  try { objectMap = JSON.parse(env.SEVEN_GATES_OBJECTS_JSON || "null"); } catch { return null; }
  if (!objectMap || typeof objectMap !== "object" || Array.isArray(objectMap)) return null;
  const raw = objectMap as Record<string, unknown>;
  if (Object.keys(raw).length !== TRACKS.length ||
      !TRACKS.every((t) => Object.hasOwn(raw, t.slug) && isObjectKey(raw[t.slug]))) return null;
  const objects = Object.fromEntries(TRACKS.map((t) => [t.slug, raw[t.slug]])) as Record<TrackSlug, string>;
  if (new Set(Object.values(objects)).size !== TRACKS.length) return null;
  return {
    mode, taxEnabled: tax === "true", origin, stripeKey: key, webhookSecret, priceId, productId, release,
    bucket, region, endpoint: endpoint || undefined, forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
    accessKeyId, secretAccessKey, sessionToken: env.S3_SESSION_TOKEN || undefined, objects,
  };
}

export function sameOrigin(origin: string | null, expected: string): boolean {
  return origin !== null && origin === expected;
}
export function validIdempotencyKey(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function validSessionId(value: unknown, mode: StoreMode): value is string {
  return typeof value === "string" && new RegExp(`^cs_${mode}_[a-zA-Z0-9]{12,200}$`).test(value);
}
export function validCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && u.hostname === "checkout.stripe.com" &&
      u.port === "" && !u.username && !u.password;
  } catch { return false; }
}

function id(v: unknown): string | null {
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && "id" in v && typeof v.id === "string") return v.id;
  return null;
}
type PriceLike = {
  id: string; active: boolean; currency: string; unit_amount: number | null;
  type: string; product: unknown; livemode: boolean; tax_behavior?: string | null;
};
export function correctPrice(p: PriceLike, cfg: StoreConfig): boolean {
  return p.id === cfg.priceId && p.active === true && p.currency === CURRENCY &&
    p.unit_amount === PRICE_CENTS && p.type === "one_time" &&
    (!cfg.taxEnabled || p.tax_behavior === "exclusive") &&
    id(p.product) === cfg.productId && p.livemode === (cfg.mode === "live");
}
type LineLike = { quantity: number | null; price: PriceLike | null; amount_subtotal: number; amount_total: number; amount_tax: number; amount_discount: number; currency: string };
export function correctLineItems(items: readonly LineLike[], hasMore: boolean, cfg: StoreConfig, expectedTax = 0): boolean {
  if (hasMore || items.length !== 1) return false;
  const item = items[0];
  // A legitimately sold old price may become inactive; still validate exact configured id/amount,
  // product, mode and currency. Checkout creation continues to require an active price.
  const p = item.price;
  return item.quantity === 1 && item.amount_subtotal === PRICE_CENTS &&
    item.amount_tax === expectedTax && item.amount_discount === 0 &&
    item.amount_total === PRICE_CENTS + expectedTax && item.currency === CURRENCY &&
    p !== null && p.id === cfg.priceId && p.unit_amount === PRICE_CENTS &&
    p.currency === CURRENCY && p.type === "one_time" &&
    (!cfg.taxEnabled || p.tax_behavior === "exclusive") &&
    id(p.product) === cfg.productId && p.livemode === (cfg.mode === "live");
}
export function purchaseMetadata(cfg: StoreConfig): Record<string, string> {
  return { sku: SKU, release: cfg.release, price_id: cfg.priceId, product_id: cfg.productId, tax_mode: cfg.taxEnabled ? "exclusive_automatic" : "disabled" };
}
type ChargeLike = {
  paid: boolean; refunded: boolean; amount_refunded: number; disputed: boolean;
  amount: number; currency: string; captured: boolean; livemode: boolean;
};
type IntentLike = { status: string; amount_received: number; currency: string; livemode: boolean; latest_charge: ChargeLike | string | null };
type SessionLike = {
  id: string; mode: string | null; status: string | null; payment_status: string;
  amount_total: number | null; amount_subtotal: number | null; currency: string | null;
  metadata: Record<string, string> | null; livemode: boolean; created: number;
  payment_intent: IntentLike | string | null;
  automatic_tax: { enabled: boolean; status: string | null };
  total_details: { amount_discount: number; amount_shipping: number | null; amount_tax: number } | null;
};
/** Trusted Stripe fields only. Strictly reconcile one untampered exclusive-tax line.
 * Automatic tax must be complete even if the calculated amount is zero. */
export function verifiedSessionTotal(session: SessionLike, items: readonly LineLike[], hasMore: boolean,
  cfg: StoreConfig): number | null {
  const totals = session.total_details;
  const auto = session.automatic_tax;
  if (!totals || !auto || auto.enabled !== cfg.taxEnabled ||
      (cfg.taxEnabled && auto.status !== "complete") ||
      totals.amount_discount !== 0 || (totals.amount_shipping !== 0 && totals.amount_shipping !== null) ||
      !Number.isSafeInteger(totals.amount_tax) || totals.amount_tax < 0 ||
      (!cfg.taxEnabled && totals.amount_tax !== 0)) return null;
  const total = PRICE_CENTS + totals.amount_tax;
  if (!Number.isSafeInteger(total) || session.amount_subtotal !== PRICE_CENTS ||
      session.amount_total !== total || !correctLineItems(items, hasMore, cfg, totals.amount_tax)) return null;
  return total;
}
export type EligibilityOptions = { now?: number; requireFulfillment?: boolean; allowExpiredForWebhook?: boolean };
/**
 * Server retrieves actual Stripe session+intent+charge+line items, never trusts client data.
 * Ready metadata is set by signature-verified webhook after separate payment validation.
 * Recheck refund/dispute as well as payment before every signed URL issuance.
 */
export function canFulfill(session: SessionLike, items: readonly LineLike[], hasMore: boolean,
  cfg: StoreConfig, options: EligibilityOptions = {}): boolean {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const md = session.metadata;
  const total = verifiedSessionTotal(session, items, hasMore, cfg);
  if (!validSessionId(session.id, cfg.mode) || session.mode !== "payment" ||
      session.status !== "complete" || session.payment_status !== "paid" ||
      total === null ||
      session.currency !== CURRENCY || session.livemode !== (cfg.mode === "live") ||
      !Number.isInteger(session.created) || session.created > now + 60 ||
      (!options.allowExpiredForWebhook && now - session.created > ACCESS_SECONDS) ||
      !md || Object.entries(purchaseMetadata(cfg)).some(([k, v]) => md[k] !== v)) return false;
  if (options.requireFulfillment !== false &&
      (md.fulfillment_status !== "ready" || md.fulfilled_release !== cfg.release)) return false;
  const pi = session.payment_intent;
  if (!pi || typeof pi === "string" || pi.status !== "succeeded" ||
      pi.amount_received !== total || pi.currency !== CURRENCY ||
      pi.livemode !== (cfg.mode === "live")) return false;
  const charge = pi.latest_charge;
  return !!charge && typeof charge !== "string" && charge.paid === true &&
    charge.captured === true && charge.amount === total && charge.currency === CURRENCY &&
    charge.refunded === false && charge.amount_refunded === 0 && charge.disputed === false &&
    charge.livemode === (cfg.mode === "live");
}
// Verify storage object metadata through authenticated HEAD, in addition to operator-confirmed ACL/privacy checks.
export function verifiedMediaObject(head: { ContentLength?: number; ContentType?: string; Metadata?: Record<string, string> },
  cfg: StoreConfig, track: TrackSlug): boolean {
  return typeof head.ContentLength === "number" && head.ContentLength >= 20_000_000 &&
    head.ContentType?.split(";")[0].trim().toLowerCase() === "audio/mpeg" &&
    head.Metadata?.release === cfg.release && head.Metadata?.track === track &&
    head.Metadata?.["duration-seconds"] === "5400" &&
    /^[a-f0-9]{64}$/i.test(head.Metadata?.sha256 ?? "");
}
export function fulfillmentEvent(type: string): boolean {
  return type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded";
}
export const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  "Pragma": "no-cache",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
} as const;
