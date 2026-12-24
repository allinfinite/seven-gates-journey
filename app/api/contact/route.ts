import { CONTACT_ORIGINS, CONTACT_RECIPIENT, parseContact, readBoundedJson, readContactConfig, verifyTurnstileResult } from "../../../lib/contact-core";
import { PRIVATE_HEADERS } from "../../../lib/store-core";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const revalidate=0;
const reply=(payload:unknown,status:number)=>Response.json(payload,{status,headers:PRIVATE_HEADERS});
export async function POST(request:Request) {
  const origin=request.headers.get("origin");
  if (!origin || !CONTACT_ORIGINS.has(origin)) return reply({error:"Invalid request."},403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")
    return reply({error:"Invalid request."},400);
  const cfg=readContactConfig(process.env);
  if (!cfg) return reply({error:"The contact form is temporarily unavailable."},503);
  let data;
  try {data=parseContact(await readBoundedJson(request));}
  catch {return reply({error:"Please check your entries and try again."},400);}
  if (!data) return reply({error:"Please check your entries and try again."},400);
  try {
    // Siteverify tokens expire after five minutes and are single-use on Cloudflare's side.
    const verification=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
      method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({secret:cfg.turnstileSecret,response:data.turnstileToken}),
      signal:AbortSignal.timeout(5000),redirect:"error",cache:"no-store",
    });
    if (!verification.ok) return reply({error:"Verification is temporarily unavailable."},503);
    if (!verifyTurnstileResult(await verification.json(),origin))
      return reply({error:"Please complete the verification and try again."},403);
    const form=new FormData();
    for (const [field,value] of Object.entries({
      from:`Seven Gates Website <${cfg.mailgunFrom}>`, to:CONTACT_RECIPIENT,
      "h:Reply-To":data.email, subject:`[Seven Gates] ${data.subject}`,
      text:`Name: ${data.name}\nEmail: ${data.email}\nSubject: ${data.subject}\n\n${data.message}`,
    })) form.set(field,value);
    const sent=await fetch(cfg.mailgunEndpoint,{
      method:"POST",headers:{"Authorization":`Basic ${Buffer.from(`api:${cfg.mailgunKey}`).toString("base64")}`},body:form,
      signal:AbortSignal.timeout(8000),redirect:"error",cache:"no-store",
    });
    if (!sent.ok) return reply({error:"Your message could not be sent. Please try again later."},503);
    return reply({ok:true},200);
  } catch {
    return reply({error:"Your message could not be sent. Please try again later."},503);
  }
}
