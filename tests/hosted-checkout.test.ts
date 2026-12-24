import { test } from "node:test";
import assert from "node:assert/strict";
import { hostedPaymentLink } from "../lib/hosted-checkout";
const sha256="a".repeat(64); const release="fixture";
const base = { HOSTED_FULFILLMENT_ENABLED:"true", STRIPE_HOSTED_WEBHOOK_SECRET:"whsec_fixture", STRIPE_HOSTED_PAYMENT_LINK_ID:"plink_1Uq2ahIIO4zn2gLVkeEnlBvy", BLOB_STORE_ID:"store_Fixture123", BLOB_READ_WRITE_TOKEN:"fixture-token", SEVEN_GATES_ZIP_MANIFEST_JSON:JSON.stringify({release,sha256,pathname:`${release}/${sha256}/Seven-Gates-Complete-Collection.zip`,size:900000000,etag:"fixture"}), SMTP_HOST:"smtp.mailgun.org", SMTP_PORT:"587", SMTP_USER:"postmaster@mg.dnalevity.com", SMTP_PASS:"fixture-password", SMTP_FROM:"sender@dnalevity.com", HOSTED_CHECKOUT_ENABLED:"true", RIGHTS_CLEARED:"true", DELIVERY_PRIVATE_VERIFIED:"true", LIVE_SALES_APPROVED:"true", STRIPE_TAX_REGISTRATIONS_VERIFIED:"true", STRIPE_PAYMENT_LINK:"https://buy.stripe.com/Example123456789" };
test("hosted checkout only exposes approved, exact Stripe link when all launch gates hold", () => {
  assert.equal(hostedPaymentLink(base),base.STRIPE_PAYMENT_LINK);
  for(const key of Object.keys(base).filter(k=>k!=="STRIPE_PAYMENT_LINK")) assert.equal(hostedPaymentLink({...base,[key]:undefined}),null);
  for(const bad of ["https://buy.stripe.com.evil.example/Example123456789","http://buy.stripe.com/Example123456789","https://evil.example/Example123456789","https://buy.stripe.com/Example123456789?bad=1"]) assert.equal(hostedPaymentLink({...base,STRIPE_PAYMENT_LINK:bad}),null);
});
