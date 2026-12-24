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
  assert.equal(readContactConfig(config)?.mailgunEndpoint,"https://api.mailgun.net/v3/mg.dnalevity.com/messages");
  assert.equal(readContactConfig({...config,MAILGUN_REGION:"eu"})?.mailgunEndpoint,"https://api.eu.mailgun.net/v3/mg.dnalevity.com/messages");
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
