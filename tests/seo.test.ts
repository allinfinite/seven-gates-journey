import { test } from "node:test";
import assert from "node:assert/strict";
import { SITE_ORIGIN, PUBLIC_PATHS, OG_IMAGE, publicMetadata, productJsonLd } from "../lib/seo";

test("public page metadata uses canonical storefront rather than deployment URLs", () => {
  for (const path of PUBLIC_PATHS) {
    const m = publicMetadata(path, "Title", "Description");
    assert.equal(m.alternates?.canonical, new URL(path, SITE_ORIGIN).href);
    assert.equal(m.openGraph?.url, new URL(path, SITE_ORIGIN).href);
    assert.deepEqual(m.openGraph?.images, [OG_IMAGE]);
  }
  assert.equal(OG_IMAGE.width, 1200);
  assert.equal(OG_IMAGE.height, 630);
  assert.ok(!PUBLIC_PATHS.some(p => p.startsWith("/checkout") || p.startsWith("/api")));
});

test("product schema does not advertise an active Offer before hosted fulfillment is ready", () => {
  const product = productJsonLd({});
  assert.equal(product["@type"], "Product");
  assert.equal(product.offers, undefined);
  assert.ok(product.additionalProperty.some(p => p.value === "72.00 USD, plus applicable taxes"));
  const release = "fixture", sha256 = "a".repeat(64);
  const enabled = {
    VERCEL_ENV: "production", HOSTED_FULFILLMENT_ENABLED:"true",
    STRIPE_HOSTED_WEBHOOK_SECRET:"whsec_fixture", STRIPE_HOSTED_PAYMENT_LINK_ID:"plink_1Uq2ahIIO4zn2gLVkeEnlBvy",
    BLOB_STORE_ID:"store_Fixture123", BLOB_READ_WRITE_TOKEN:"fixture-token",
    SEVEN_GATES_ZIP_MANIFEST_JSON:JSON.stringify({release,sha256,pathname:`${release}/${sha256}/Seven-Gates-Complete-Collection.zip`,size:900000000,etag:"fixture"}),
    SMTP_HOST:"smtp.mailgun.org", SMTP_PORT:"587", SMTP_USER:"postmaster@mg.dnalevity.com", SMTP_PASS:"fixture-password", SMTP_FROM:"sender@dnalevity.com",
    HOSTED_CHECKOUT_ENABLED:"true", RIGHTS_CLEARED:"true", DELIVERY_PRIVATE_VERIFIED:"true", LIVE_SALES_APPROVED:"true",
    STRIPE_TAX_REGISTRATIONS_VERIFIED:"true", STRIPE_PAYMENT_LINK:"https://buy.stripe.com/Example123456789",
  };
  assert.equal(productJsonLd(enabled).offers?.availability, "https://schema.org/InStock");
  assert.equal(productJsonLd(enabled).offers?.price, "72.00");
  assert.equal(productJsonLd({...enabled, VERCEL_ENV:"preview"}).offers, undefined);
  assert.equal(productJsonLd({...enabled, HOSTED_CHECKOUT_ENABLED:"false"}).offers, undefined);
});
