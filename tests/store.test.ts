import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCESS_SECONDS, PRICE_CENTS, CURRENCY, SKU, TRACKS,
  readStoreConfig, canFulfill, correctPrice, correctLineItems, fulfillmentEvent,
  verifiedMediaObject, sameOrigin, validCheckoutUrl, validIdempotencyKey, validSessionId,
  purchaseMetadata, readBlobManifest, verifiedBlobObject, validPrivateBlobUrl,
} from "../lib/store-core";

const NOW = 1_800_000_000;
const env = {
  SELLING_ENABLED: "true", RIGHTS_CLEARED: "true", DELIVERY_PRIVATE_VERIFIED: "true",
  STRIPE_MODE: "test", SITE_URL: "http://localhost:3000", 
  STRIPE_RESTRICTED_KEY: ["rk", "test", "mock-fixture"].join("_"),
  STRIPE_WEBHOOK_SECRET: ["whsec", "mock-fixture"].join("_"),
  STRIPE_PRICE_ID: "price_fixture", STRIPE_PRODUCT_ID: "prod_fixture",
  SEVEN_GATES_RELEASE_ID: "review-fixture-1",
  S3_BUCKET: "seven-gates-test-fixtures", S3_REGION: "us-east-1",
  S3_ACCESS_KEY_ID: "fixture-id", S3_SECRET_ACCESS_KEY: "fixture-secret",
  SEVEN_GATES_OBJECTS_JSON: JSON.stringify(Object.fromEntries(TRACKS.map(t => [t.slug, `test-fixtures/${t.slug}.mp3`]))),
};
const cfg = readStoreConfig(env)!;
assert.ok(cfg, "unit-test fixture config should be valid");

const price = {
  id: cfg.priceId, active: true, currency: CURRENCY, unit_amount: PRICE_CENTS,
  type: "one_time", product: cfg.productId, livemode: false,
};
const line = {
  quantity: 1, price, amount_subtotal: PRICE_CENTS, amount_total: PRICE_CENTS, amount_tax: 0, amount_discount: 0, currency: CURRENCY,
};
const charge = {
  paid: true, refunded: false, amount_refunded: 0, disputed: false,
  amount: PRICE_CENTS, currency: CURRENCY, captured: true, livemode: false,
};
const intent = { status: "succeeded", amount_received: PRICE_CENTS, currency: CURRENCY,
  livemode: false, latest_charge: charge };
const session = {
  id: "cs_test_aBc123xYz987more", mode: "payment", status: "complete", payment_status: "paid",
  amount_total: PRICE_CENTS, amount_subtotal: PRICE_CENTS, currency: CURRENCY,
  metadata: { ...purchaseMetadata(cfg), fulfillment_status: "ready", fulfilled_release: cfg.release },
  livemode: false, created: NOW - 120, payment_intent: intent,
  automatic_tax: { enabled: false, status: null },
  total_details: { amount_tax: 0, amount_discount: 0, amount_shipping: 0 },
};
const check = (s: Parameters<typeof canFulfill>[0] = session, items: Parameters<typeof canFulfill>[1] = [line], hasMore = false) =>
  canFulfill(s, items, hasMore, cfg, { now: NOW });

test("store fails closed until all three launch gates and complete config exist", () => {
  assert.equal(readStoreConfig({}), null);
  for (const k of ["SELLING_ENABLED", "RIGHTS_CLEARED", "DELIVERY_PRIVATE_VERIFIED", "STRIPE_WEBHOOK_SECRET",
    "STRIPE_PRICE_ID", "STRIPE_PRODUCT_ID", "SEVEN_GATES_OBJECTS_JSON", "S3_BUCKET", "S3_SECRET_ACCESS_KEY"]) {
    assert.equal(readStoreConfig({ ...env, [k]: undefined }), null, k);
  }
  assert.equal(readStoreConfig({ ...env, SELLING_ENABLED: "True" }), null);
  assert.equal(cfg.mode, "test");
});
test("live sales need separate approval, HTTPS and a matching restricted key mode", () => {
  assert.equal(readStoreConfig({ ...env, STRIPE_MODE: "live" }), null);
  const live = {
    ...env, STRIPE_MODE: "live", LIVE_SALES_APPROVED: "true", STRIPE_TAX_ENABLED: "false",
    STRIPE_RESTRICTED_KEY: ["rk", "live", "mock-fixture"].join("_"), SITE_URL: "https://example.test",
  };
  assert.equal(readStoreConfig({ ...live, LIVE_SALES_APPROVED: undefined }), null);
  assert.equal(readStoreConfig({ ...live, SITE_URL: "http://localhost:3000" }), null);
  assert.equal(readStoreConfig(live)?.mode, "live");
  assert.equal(readStoreConfig({ ...env, STRIPE_RESTRICTED_KEY: ["sk", "test", "mock-fixture"].join("_") }), null);
});
test("configured site origin and storage endpoint cannot include credentials/path/query/fragment", () => {
  for (const bad of ["https://user:pw@example.test", "https://example.test/path",
    "https://example.test/?redirect=x", "https://example.test/#hash", "http://example.test"]) {
    assert.equal(readStoreConfig({ ...env, SITE_URL: bad }), null, bad);
    assert.equal(readStoreConfig({ ...env, S3_ENDPOINT: bad }), null, bad);
  }
  assert.equal(sameOrigin("http://localhost:3000", cfg.origin), true);
  assert.equal(sameOrigin(null, cfg.origin), false);
  assert.equal(sameOrigin("https://attacker.test", cfg.origin), false);
});
test("exactly seven distinct private MP3 object keys; no URL/traversal/extras", () => {
  const objects = JSON.parse(env.SEVEN_GATES_OBJECTS_JSON) as Record<string, string>;
  assert.equal(readStoreConfig({ ...env, SEVEN_GATES_OBJECTS_JSON: "{}" }), null);
  assert.equal(readStoreConfig({ ...env, SEVEN_GATES_OBJECTS_JSON: JSON.stringify({ ...objects, extras: "x.mp3" }) }), null);
  for (const bad of ["https://attacker.test/file.mp3", "a/../x.mp3", "/x.mp3", "x.wav", objects.hod]) {
    assert.equal(readStoreConfig({ ...env, SEVEN_GATES_OBJECTS_JSON: JSON.stringify({ ...objects, chesed: bad }) }), null, bad);
  }
});
test("checkout inputs and redirect host are allowlisted", () => {
  assert.equal(validIdempotencyKey("59dc4443-e99c-40fb-923a-8a4ca7ab9c19"), true);
  assert.equal(validIdempotencyKey("same-key"), false);
  assert.equal(validSessionId(session.id, "test"), true);
  assert.equal(validSessionId(session.id, "live"), false);
  assert.equal(validSessionId("cs_test_../../bad", "test"), false);
  assert.equal(validCheckoutUrl("https://checkout.stripe.com/c/pay/test#x"), true);
  for (const bad of ["http://checkout.stripe.com/c", "https://checkout.stripe.com.evil.test/x",
    "https://evil.test/?x=checkout.stripe.com", "https://checkout.stripe.com@evil.test/x",
    "https://user@checkout.stripe.com/x", "https://checkout.stripe.com:444/x"]) {
    assert.equal(validCheckoutUrl(bad), false, bad);
  }
});
test("active server-configured Price is exact fixed one-time $72 USD product", () => {
  assert.equal(correctPrice(price, cfg), true);
  for (const bad of [
    { unit_amount: 100 }, { currency: "eur" }, { type: "recurring" }, { active: false },
    { product: "prod_other" }, { id: "price_other" }, { livemode: true },
  ]) assert.equal(correctPrice({ ...price, ...bad }, cfg), false);
});
test("ready payment must be exact single line, correct session, correct metadata, completed and paid", () => {
  assert.equal(check(), true);
  for (const bad of [
    { mode: "subscription" }, { status: "open" }, { payment_status: "unpaid" },
    { payment_status: "no_payment_required" }, { amount_total: 0 },
    { amount_subtotal: 7100 }, { currency: "eur" }, { livemode: true },
    { id: "cs_live_aBc123xYz987more" }, { created: NOW - ACCESS_SECONDS - 1 },
    { created: NOW + 61 },
    { metadata: { ...session.metadata, sku: "wrong-product" } },
    { metadata: { ...session.metadata, release: "wrong-release" } },
    { metadata: { ...session.metadata, fulfillment_status: "pending" } },
    { metadata: { ...session.metadata, fulfilled_release: "wrong-release" } },
  ]) assert.equal(check({ ...session, ...bad } as typeof session), false);
  assert.equal(correctLineItems([line, line], false, cfg), false);
  assert.equal(check(session, [line], true), false);
  assert.equal(check(session, [{ ...line, quantity: 2 }]), false);
  assert.equal(check(session, [{ ...line, price: { ...price, id: "price_other" } }]), false);
});
test("paid session without signed-webhook marker is never granted access; can be marked by webhook", () => {
  const s = { ...session, metadata: purchaseMetadata(cfg) };
  assert.equal(canFulfill(s, [line], false, cfg, { now: NOW }), false);
  assert.equal(canFulfill(s, [line], false, cfg, { now: NOW, requireFulfillment: false }), true);
  assert.equal(fulfillmentEvent("checkout.session.completed"), true);
  assert.equal(fulfillmentEvent("checkout.session.async_payment_succeeded"), true);
  assert.equal(fulfillmentEvent("checkout.session.async_payment_failed"), false);
  assert.equal(fulfillmentEvent("payment_intent.succeeded"), false);
});
test("refund, partial refund, disputed or uncaptured charge and missing expanded payment denied", () => {
  for (const bad of [{ refunded: true }, { amount_refunded: 1 }, { disputed: true }, { captured: false },
    { paid: false }, { amount: 7100 }, { currency: "eur" }, { livemode: true }]) {
    assert.equal(check({ ...session, payment_intent: { ...intent, latest_charge: { ...charge, ...bad } } }), false);
  }
  assert.equal(check({ ...session, payment_intent: { ...intent, amount_received: 100 } }), false);
  assert.equal(check({ ...session, payment_intent: { ...intent, status: "processing" } }), false);
  assert.equal(canFulfill({ ...session, payment_intent: null }, [line], false, cfg, { now: NOW }), false);
  assert.equal(canFulfill({ ...session, payment_intent: "pi_unexpanded" }, [line], false, cfg, { now: NOW }), false);
});
test("media object HEAD must indicate the correct approved release and 90-minute track", () => {
  const head = { ContentLength: 129_600_000, ContentType: "audio/mpeg",
    Metadata: { release: cfg.release, track: "chesed", "duration-seconds": "5400", sha256: "a".repeat(64) } };
  assert.equal(verifiedMediaObject(head, cfg, "chesed"), true);
  assert.equal(verifiedMediaObject(head, cfg, "gevurah"), false);
  assert.equal(verifiedMediaObject({ ...head, ContentLength: 1_000 }, cfg, "chesed"), false);
  assert.equal(verifiedMediaObject({ ...head, ContentType: "audio/wav" }, cfg, "chesed"), false);
  assert.equal(verifiedMediaObject({ ...head, Metadata: { ...head.Metadata, release: "other" } }, cfg, "chesed"), false);
  assert.equal(verifiedMediaObject({ ...head, Metadata: { ...head.Metadata, sha256: "not-a-hash" } }, cfg, "chesed"), false);
});

test("live requires explicit tax setup and verified registrations if automatic tax enabled", () => {
  const live = {...env, STRIPE_MODE: "live", LIVE_SALES_APPROVED: "true",
    STRIPE_RESTRICTED_KEY: "rk_live_fixture", SITE_URL: "https://example.test"};
  assert.equal(readStoreConfig(live), null);
  assert.equal(readStoreConfig({...live, STRIPE_TAX_ENABLED: "true"}), null);
  assert.equal(readStoreConfig({...live, STRIPE_TAX_ENABLED: "true",
    STRIPE_TAX_REGISTRATIONS_VERIFIED: "true"})?.taxEnabled, true);
  assert.equal(readStoreConfig({...live, STRIPE_TAX_ENABLED: "garbage"}), null);
});
test("exclusive Stripe automatic tax: exact base price, completed tax, consistent total and charge", () => {
  const taxCfg = readStoreConfig({...env, STRIPE_TAX_ENABLED: "true"})!;
  const taxPrice = {...price, tax_behavior: "exclusive"};
  assert.equal(correctPrice(taxPrice, taxCfg), true);
  assert.equal(correctPrice({...taxPrice, tax_behavior: "inclusive"}, taxCfg), false);
  assert.equal(correctPrice(price, taxCfg), false);
  const tax = 337, total = PRICE_CENTS + tax;
  const taxLine = {...line, price: taxPrice, amount_tax: tax, amount_total: total};
  type SessionLike = Parameters<typeof canFulfill>[0];
  const taxSession: SessionLike = {...session,
    automatic_tax: {enabled:true,status:"complete"},
    total_details:{amount_discount:0,amount_shipping:0,amount_tax:tax},
    amount_total:total,
    metadata:{...session.metadata,...purchaseMetadata(taxCfg)},
    payment_intent:{...intent,amount_received:total,latest_charge:{...charge,amount:total}},
  };
  const checkTax = (s:SessionLike=taxSession, items:Parameters<typeof canFulfill>[1]=[taxLine]) =>
    canFulfill(s,items,false,taxCfg,{now:NOW});
  assert.equal(checkTax(),true);
  for (const status of ["failed","requires_location_inputs",null]) {
    assert.equal(checkTax({...taxSession,automatic_tax:{enabled:true,status}}),false);
  }
  assert.equal(checkTax({...taxSession,automatic_tax:{enabled:false,status:"complete"}}),false);
  assert.equal(checkTax({...taxSession,total_details:null}),false);
  for (const bad of [{amount_discount:1},{amount_shipping:1},{amount_tax:-1},{amount_tax:1.5},{amount_tax:338}]) {
    assert.equal(checkTax({...taxSession,total_details:{...taxSession.total_details!,...bad}}),false);
  }
  assert.equal(checkTax({...taxSession, amount_total:PRICE_CENTS}),false);
  assert.equal(checkTax({...taxSession,payment_intent:{...intent,amount_received:PRICE_CENTS}}),false);
  assert.equal(checkTax({...taxSession,payment_intent:{...intent,amount_received:total,latest_charge:{...charge,amount:PRICE_CENTS}}}),false);
  assert.equal(checkTax({...taxSession,payment_intent:{...intent,amount_received:total,latest_charge:{...charge,amount:total,amount_refunded:1}}}),false);
  assert.equal(checkTax(taxSession,[{...taxLine,amount_tax:0}]),false);
  assert.equal(checkTax(taxSession,[{...taxLine,amount_discount:1}]),false);
  assert.equal(checkTax(taxSession,[{...taxLine,price:{...taxPrice,tax_behavior:"inclusive"}}]),false);
  assert.equal(canFulfill(taxSession,[taxLine],false,cfg,{now:NOW}),false);
  assert.equal(checkTax({...taxSession,amount_total:PRICE_CENTS,
    total_details:{amount_discount:0,amount_shipping:null,amount_tax:0},payment_intent:intent},
    [{...taxLine,amount_tax:0,amount_total:PRICE_CENTS}]),true);
});

test("Blob provider requires pinned seven-object manifest, private store ID and authentication",()=>{
  const manifest=Object.fromEntries(TRACKS.map(({slug,title},i)=>{
    const sha256=(i+1).toString(16).repeat(64);
    return [slug,{sha256,pathname:`${cfg.release}/${sha256}/Seven-Gates-${title}-90-Minute.mp3`,size:129600000+i,etag:`"fixture-${i}"`,durationSeconds:5400}];
  }));
  const blobEnv={...env,DELIVERY_PROVIDER:"vercel-blob",BLOB_STORE_ID:"store_Fixture123",
    BLOB_READ_WRITE_TOKEN:"fixture-token",SEVEN_GATES_BLOB_MANIFEST_JSON:JSON.stringify(manifest),
    S3_BUCKET:undefined,S3_ACCESS_KEY_ID:undefined,S3_SECRET_ACCESS_KEY:undefined,SEVEN_GATES_OBJECTS_JSON:undefined};
  const blobCfg=readStoreConfig(blobEnv);
  assert.ok(blobCfg?.deliveryProvider==="vercel-blob");
  assert.equal(readStoreConfig({...blobEnv,BLOB_READ_WRITE_TOKEN:undefined}),null);
  assert.equal(readStoreConfig({...blobEnv,BLOB_STORE_ID:undefined}),null);
  assert.equal(readStoreConfig({...blobEnv,DELIVERY_PROVIDER:"unknown"}),null);
  const m=manifest.chesed;
  for(const patch of [{pathname:"../bad.mp3"},{sha256:"invalid"},{sha256:manifest.hod.sha256},{size:1},{etag:""},{durationSeconds:100}]){
    assert.equal(readBlobManifest(JSON.stringify({...manifest,chesed:{...m,...patch}}),cfg.release),null);
  }
  const {size,etag,pathname}=m;
  const url=`https://fixture123.private.blob.vercel-storage.com/${pathname}`;
  const head={size,etag,pathname,url,contentType:"audio/mpeg"};
  assert.equal(verifiedBlobObject(head,blobCfg,"chesed"),true);
  for(const bad of [{size:size+1},{etag:"changed"},{pathname:"else.mp3"},{contentType:"audio/wav"},{expiresAt:new Date()},{url:url.replace(".private.",".public.")},{url:url.replace("fixture123","wrongstore")},{url:url+"?token=1"}]){
    assert.equal(verifiedBlobObject({...head,...bad},blobCfg,"chesed"),false);
  }
  assert.equal(validPrivateBlobUrl(url+"?vercel-blob-signature=fixture",blobCfg,"chesed"),true);
  assert.equal(validPrivateBlobUrl(url+"?vercel-blob-signature=fixture",blobCfg,"gevurah"),false);
});
