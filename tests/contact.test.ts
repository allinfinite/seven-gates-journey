import test from "node:test";
import assert from "node:assert/strict";
import {CONTACT_BODY_LIMIT,CONTACT_RECIPIENT,parseContact,readBoundedJson,readContactConfig,validContactEmail,verifyTurnstileResult} from "../lib/contact-core";
const origin="https://sevengateskabbalah.com";
const fixture={name:"Test Name",email:"tester+contact@example.test",subject:"Question",message:"Line one\nLine two",website:"",turnstileToken:"fixture-token"};
const config={TURNSTILE_SECRET_KEY:"fixture-secret",MAILGUN_API_KEY:"fixture-key",MAILGUN_DOMAIN:"mg.dnalevity.com",MAILGUN_FROM_EMAIL:"no-reply@dnalevity.com"};
test("strict contact payload, honeypot and header injection rejected",()=>{
  assert.deepEqual(parseContact(fixture),fixture);
  for(const bad of [{name:"\r\nBCC: victim@evil.test"},{email:"x@example.test\nBCC:y@example.test"},{subject:"a\r\nb"},{website:"http://spam.test"},{message:"\u0000"},{message:"a".repeat(4001)},{turnstileToken:"a".repeat(2049)},{unknown:true},{name:""},{email:"a..b@example.test"}]){
    assert.equal(parseContact({...fixture,...bad}),null);
  }
  for(const mail of ["a@example","a@bad_domain.com","a@example.test, b@example.test","<a@example.test>","a@example.test\r"])assert.equal(validContactEmail(mail),false);
});
test("contact transport config fail closed; fixed DNA Levity sender/recipient and API host",()=>{
  assert.equal(readContactConfig({}),null);
  for (const key of Object.keys(config))assert.equal(readContactConfig({...config,[key]:undefined}),null);
  assert.equal(readContactConfig({...config,MAILGUN_DOMAIN:"evil.test"}),null);
  assert.equal(readContactConfig({...config,MAILGUN_FROM_EMAIL:"reply@evil.test"}),null);
  assert.equal(readContactConfig({...config,MAILGUN_REGION:"other"}),null);
  const api=readContactConfig(config); assert.ok(api?.transport==="api");
  assert.equal(api.mailgunEndpoint,"https://api.mailgun.net/v3/mg.dnalevity.com/messages");
  const eu=readContactConfig({...config,MAILGUN_REGION:"eu"}); assert.ok(eu?.transport==="api");
  assert.equal(eu.mailgunEndpoint,"https://api.eu.mailgun.net/v3/mg.dnalevity.com/messages");
  assert.equal(CONTACT_RECIPIENT,"me@dnalevity.com");
});
test("Turnstile exact origin, action, matching hostname, freshness and success",()=>{
  const now=Date.now();
  const result={success:true,action:"contact",hostname:"sevengateskabbalah.com",challenge_ts:new Date(now-1000).toISOString()};
  assert.equal(verifyTurnstileResult(result,origin,now),true);
  assert.equal(verifyTurnstileResult({...result,hostname:"www.sevengateskabbalah.com"},"https://www.sevengateskabbalah.com",now),true);
  for (const bad of [{success:false},{action:"different"},{hostname:"www.sevengateskabbalah.com"},{hostname:"sevengateskabbalah.com.evil.test"},{challenge_ts:new Date(now-301000).toISOString()},{challenge_ts:new Date(now+31000).toISOString()},{challenge_ts:"bad"}])
    assert.equal(verifyTurnstileResult({...result,...bad},origin,now),false);
  assert.equal(verifyTurnstileResult(result,"https://sevengateskabbalah.com.evil.test",now),false);
});
test("bounded JSON reading rejects oversized streamed and advertised bodies",async()=>{
  const req=(body:string,headers:Record<string,string>={})=>new Request(origin,{method:"POST",body,headers});
  assert.deepEqual(await readBoundedJson(req(JSON.stringify(fixture))),fixture);
  await assert.rejects(readBoundedJson(req(JSON.stringify(fixture),{"content-length":String(CONTACT_BODY_LIMIT+1)})));
  await assert.rejects(readBoundedJson(req(JSON.stringify({data:"a".repeat(CONTACT_BODY_LIMIT+1)}))));
  await assert.rejects(readBoundedJson(req("{")));
});

test("SMTP fallback only to verified Mailgun TLS endpoints and fixed DNA Levity addresses",()=>{
  const smtp={TURNSTILE_SECRET_KEY:"fixture-secret",SMTP_HOST:"smtp.mailgun.org",SMTP_PORT:"587",SMTP_USER:"postmaster@mg.dnalevity.com",SMTP_PASS:"fixture-pass",SMTP_FROM:"DNA Levity <no-reply@dnalevity.com>"};
  const cfg=readContactConfig(smtp); assert.ok(cfg?.transport==="smtp");
  assert.equal(cfg.smtpPort,587); assert.equal(cfg.mailgunFrom,"no-reply@dnalevity.com");
  const eu=readContactConfig({...smtp,SMTP_HOST:"smtp.eu.mailgun.org",SMTP_PORT:"465"});assert.ok(eu?.transport==="smtp");assert.equal(eu.smtpPort,465);
  for(const bad of [{SMTP_HOST:"evil.test"},{SMTP_HOST:"smtp.mailgun.org.evil.test"},{SMTP_PORT:"25"},{SMTP_PASS:undefined},{SMTP_FROM:"victim@evil.test"},{SMTP_USER:"victim@evil.test"},{SMTP_FROM:"x@dnalevity.com\nBCC:evil@test.example"},{MAILGUN_API_KEY:"partial-config"}])
    assert.equal(readContactConfig({...smtp,...bad}),null);
});
