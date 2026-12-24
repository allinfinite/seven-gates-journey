import test from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import {HOSTED_LINK_ID,readHostedFulfillmentConfig,eligibleHostedOrder,verifiedZipHead,privateZipUrl,orderHash,markerPath,validMarker,deliveryEmail} from "../lib/hosted-fulfillment-core";
const release="final-fixture-1",sha256="a".repeat(64);
const zip={release,sha256,pathname:`${release}/${sha256}/Seven-Gates-Complete-Collection.zip`,size:900_000_000,etag:'"fixture-etag"'};
const env={HOSTED_FULFILLMENT_ENABLED:"true",RIGHTS_CLEARED:"true",DELIVERY_PRIVATE_VERIFIED:"true",LIVE_SALES_APPROVED:"true",
  STRIPE_TAX_REGISTRATIONS_VERIFIED:"true",STRIPE_HOSTED_WEBHOOK_SECRET:"whsec_fixture",STRIPE_HOSTED_PAYMENT_LINK_ID:HOSTED_LINK_ID,
  BLOB_STORE_ID:"store_Fixture123",BLOB_READ_WRITE_TOKEN:"fixture-token",SEVEN_GATES_ZIP_MANIFEST_JSON:JSON.stringify(zip),
  SMTP_HOST:"smtp.mailgun.org",SMTP_PORT:"587",SMTP_USER:"postmaster@mg.dnalevity.com",SMTP_PASS:"fixture-password",SMTP_FROM:"sender@dnalevity.com"};
const cfg=readHostedFulfillmentConfig(env)!;assert.ok(cfg);
const session={object:"checkout.session",id:"cs_live_Fixture123456789",payment_intent:"pi_fixture",livemode:true,
  payment_link:HOSTED_LINK_ID,mode:"payment",status:"complete",payment_status:"paid",payment_method_types:["card"],
  amount_subtotal:7200,amount_total:7550,currency:"usd",automatic_tax:{enabled:true,status:"complete"},
  total_details:{amount_discount:0,amount_shipping:0,amount_tax:350},customer_details:{email:"buyer@example.test"}};
const event={id:"evt_fixture",type:"checkout.session.completed",livemode:true,data:{object:session}};
test("hosted ZIP fulfillment requires explicit gates, fixed live link, immutable ZIP and Mailgun credentials",()=>{
  for(const key of Object.keys(env))assert.equal(readHostedFulfillmentConfig({...env,[key]:undefined}),null,key);
  assert.equal(readHostedFulfillmentConfig({...env,STRIPE_HOSTED_PAYMENT_LINK_ID:"plink_other"}),null);
  for(const bad of [{sha256:"wrong"},{size:1},{pathname:"other.zip"},{etag:""}])
    assert.equal(readHostedFulfillmentConfig({...env,SEVEN_GATES_ZIP_MANIFEST_JSON:JSON.stringify({...zip,...bad})}),null);
});
test("signed Stripe event is exact live card link, paid and tax-reconciled",()=>{
  const body=JSON.stringify(event),header=Stripe.webhooks.generateTestHeaderString({payload:body,secret:cfg.secret});
  const verified=Stripe.webhooks.constructEvent(body,header,cfg.secret);
  assert.equal(eligibleHostedOrder(verified,cfg.linkId)?.email,"buyer@example.test");
  assert.throws(()=>Stripe.webhooks.constructEvent(body+" ",header,cfg.secret));
  assert.throws(()=>Stripe.webhooks.constructEvent(body,header,"whsec_other"));
  for(const bad of [{livemode:false},{type:"checkout.session.async_payment_succeeded"}])assert.equal(eligibleHostedOrder({...event,...bad},cfg.linkId),null);
  for(const bad of [{payment_link:"plink_other"},{payment_status:"unpaid"},{status:"open"},{mode:"subscription"},
    {payment_method_types:["sepa_debit"]},{currency:"eur"},{amount_subtotal:7000},{amount_total:7200},
    {automatic_tax:{enabled:true,status:"failed"}},{total_details:{amount_discount:50,amount_shipping:0,amount_tax:350}},
    {total_details:{amount_discount:0,amount_shipping:50,amount_tax:350}},{customer_details:{email:"a@example.test\r\nBCC:b@example.test"}}]){
    assert.equal(eligibleHostedOrder({...event,data:{object:{...session,...bad}}},cfg.linkId),null);
  }
  assert.equal(eligibleHostedOrder({...event,data:{object:{...session,amount_total:7200,total_details:{amount_discount:0,amount_shipping:null,amount_tax:0}}}},cfg.linkId)?.total,7200);
});
test("ZIP HEAD must match pinned content, path, private store and verified size",()=>{
  const url=`https://fixture123.private.blob.vercel-storage.com/${zip.pathname}`;
  const h={url,pathname:zip.pathname,size:zip.size,etag:zip.etag,contentType:"application/zip"};
  assert.equal(verifiedZipHead(h,cfg),true);
  for(const bad of [{size:100},{etag:"changed"},{pathname:"other.zip"},{contentType:"text/html"},{expiresAt:new Date()},{url:url.replace(".private.",".public.")},{url:url.replace("fixture123","other")}]){
    assert.equal(verifiedZipHead({...h,...bad},cfg),false);
  }
  assert.equal(privateZipUrl(url+"?signature=fixture",cfg),true);
});
test("order marker deterministic per session, no email or private links; approved reply copy",()=>{
  const hash=orderHash(session.id);
  assert.equal(markerPath(session.id),`orders/seven-gates/${hash}.json`);
  const marker={version:1,sessionHash:hash,eventId:event.id,status:"sending",createdAt:new Date().toISOString()};
  assert.equal(validMarker(marker,session.id),true);
  assert.equal(validMarker({...marker,status:"sent"},session.id),false);
  assert.equal(validMarker({...marker,status:"sent",sentAt:new Date().toISOString()},session.id),true);
  assert.equal(validMarker(marker,session.id+"different"),false);
  const email=deliveryEmail("https://example.test/private-fixture",hash.slice(0,16));
  assert.equal(email.subject,"Your Seven Gates journey is ready");
  assert.match(email.text,/expires in 7 days/);
  assert.match(email.text,/https:\/\/sevengateskabbalah.com\/contact/);
});
