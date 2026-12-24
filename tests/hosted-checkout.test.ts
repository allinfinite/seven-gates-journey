import { test } from "node:test";
import assert from "node:assert/strict";
import { hostedPaymentLink } from "../lib/hosted-checkout";
const base = { HOSTED_CHECKOUT_ENABLED:"true", RIGHTS_CLEARED:"true", DELIVERY_PRIVATE_VERIFIED:"true", LIVE_SALES_APPROVED:"true", STRIPE_TAX_REGISTRATIONS_VERIFIED:"true", STRIPE_PAYMENT_LINK:"https://buy.stripe.com/Example123456789" };
test("hosted checkout only exposes approved, exact Stripe link when all launch gates hold", () => {
  assert.equal(hostedPaymentLink(base),base.STRIPE_PAYMENT_LINK);
  for(const key of Object.keys(base).filter(k=>k!=="STRIPE_PAYMENT_LINK")) assert.equal(hostedPaymentLink({...base,[key]:"false"}),null);
  for(const bad of ["https://buy.stripe.com.evil.example/Example123456789","http://buy.stripe.com/Example123456789","https://evil.example/Example123456789","https://buy.stripe.com/Example123456789?bad=1"]) assert.equal(hostedPaymentLink({...base,STRIPE_PAYMENT_LINK:bad}),null);
});
