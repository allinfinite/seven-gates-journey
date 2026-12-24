/** Pure validation for the Seven Gates contact form. */
export const CONTACT_ORIGINS = new Set(["https://sevengateskabbalah.com", "https://www.sevengateskabbalah.com"]);
export const CONTACT_RECIPIENT = "me@dnalevity.com";
export const CONTACT_BODY_LIMIT = 24 * 1024;
export type Contact = Readonly<{name:string;email:string;subject:string;message:string;website:string;turnstileToken:string}>;
export type SmtpConfig = Readonly<{transport:"smtp";mailgunFrom:string;smtpHost:string;smtpPort:465|587;smtpUser:string;smtpPass:string}>;
type ContactConfig = Readonly<{turnstileSecret:string;mailgunFrom:string}> & (
  Readonly<{transport:"api";mailgunKey:string;mailgunDomain:string;mailgunEndpoint:string}> |
  SmtpConfig
);
const forbiddenHeader = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const forbiddenBody = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
const domainPattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
export function validContactEmail(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 254 || forbiddenHeader.test(v)) return false;
  const parts=v.split("@");
  return parts.length===2 && parts[0].length<=64 &&
    /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(parts[0]) &&
    domainPattern.test(parts[1]);
}
function cleanHeader(value: unknown, max: number): value is string {
  return typeof value==="string" && value.length<=max && !!value.trim() && !forbiddenHeader.test(value);
}
export function parseContact(v: unknown): Contact | null {
  if (!v || typeof v!=="object" || Array.isArray(v)) return null;
  const a=v as Record<string,unknown>;
  const keys=["name","email","subject","message","website","turnstileToken"];
  if (Object.keys(a).length!==keys.length || !keys.every(k=>Object.hasOwn(a,k))) return null;
  if (!cleanHeader(a.name,100) || !validContactEmail(a.email) || !cleanHeader(a.subject,150) ||
      typeof a.message!=="string" || a.message.length>4000 || !a.message.trim() || forbiddenBody.test(a.message) ||
      a.website!=="" || typeof a.turnstileToken!=="string" || a.turnstileToken.length<1 ||
      a.turnstileToken.length>2048 || !/^[\x21-\x7e]+$/.test(a.turnstileToken)) return null;
  return {name:a.name.trim(),email:a.email,subject:a.subject.trim(),message:a.message.trim(),website:"",turnstileToken:a.turnstileToken};
}
export function readSmtpConfig(env:Record<string,string|undefined>):SmtpConfig|null {
    const smtpHost=env.SMTP_HOST, smtpPort=env.SMTP_PORT, smtpUser=env.SMTP_USER, smtpPass=env.SMTP_PASS;
    const rawFrom=env.SMTP_FROM;
    if (!smtpHost || !["smtp.mailgun.org","smtp.eu.mailgun.org"].includes(smtpHost) ||
        (smtpPort!=="465" && smtpPort!=="587") || !validContactEmail(smtpUser) ||
        !smtpPass || forbiddenHeader.test(smtpPass) || !rawFrom || forbiddenHeader.test(rawFrom)) return null;
    // A trusted, fixed configured sender may be a bare address or name <address>.
    const mailgunFrom=rawFrom.match(/^[^<>]*<([^<>]+)>$/)?.[1] || rawFrom;
    if (!validContactEmail(mailgunFrom)) return null;
    const withinDNA=(email:string)=>{const domain=email.split("@")[1].toLowerCase();return domain==="dnalevity.com" || domain.endsWith(".dnalevity.com");};
    if (!withinDNA(mailgunFrom) || !withinDNA(smtpUser)) return null;
    return {transport:"smtp",mailgunFrom,smtpHost,smtpPort:smtpPort==="465"?465:587,smtpUser,smtpPass};
}
export function readContactConfig(env: Record<string,string|undefined>): ContactConfig|null {
  const turnstileSecret=env.TURNSTILE_SECRET_KEY;
  if (!turnstileSecret) return null;
  if (!env.MAILGUN_API_KEY && !env.MAILGUN_DOMAIN && !env.MAILGUN_FROM_EMAIL) {
    const smtp=readSmtpConfig(env);
    return smtp ? {...smtp,turnstileSecret} : null;
  }
  const mailgunKey=env.MAILGUN_API_KEY;
  const mailgunDomain=env.MAILGUN_DOMAIN;
  const mailgunFrom=env.MAILGUN_FROM_EMAIL;
  const region=env.MAILGUN_REGION||"us";
  if (!turnstileSecret || !mailgunKey || forbiddenHeader.test(mailgunKey) ||
      !mailgunDomain || !domainPattern.test(mailgunDomain) || !validContactEmail(mailgunFrom) ||
      !["us","eu"].includes(region)) return null;
  // Require an explicit sender on the configured Mailgun domain or its parent domain.
  const fromDomain=mailgunFrom.split("@")[1].toLowerCase();
  const configured=mailgunDomain.toLowerCase();
  if (!(fromDomain==="dnalevity.com" || fromDomain===configured) || !(configured==="dnalevity.com" || configured.endsWith(".dnalevity.com"))) return null;
  return {transport:"api",turnstileSecret,mailgunKey,mailgunDomain,mailgunFrom,
    mailgunEndpoint:`https://api${region==="eu"?".eu":""}.mailgun.net/v3/${encodeURIComponent(mailgunDomain)}/messages`};
}
export function verifyTurnstileResult(v:unknown, origin:string, now=Date.now()):boolean {
  if (!CONTACT_ORIGINS.has(origin) || !v || typeof v!=="object") return false;
  const a=v as Record<string,unknown>;
  if (a.success!==true || a.action!=="contact" || a.hostname!==new URL(origin).hostname ||
      typeof a.challenge_ts!=="string") return false;
  const ts=Date.parse(a.challenge_ts);
  return Number.isFinite(ts) && ts>=now-300_000 && ts<=now+30_000;
}
/** A bounded streaming read protects against missing/misleading Content-Length. */
export async function readBoundedJson(request:Request):Promise<unknown> {
  const advertised=request.headers.get("content-length");
  if (advertised!==null && (!/^\d+$/.test(advertised) || Number(advertised)>CONTACT_BODY_LIMIT)) throw Error("size");
  if (!request.body) throw Error("body");
  const reader=request.body.getReader(), chunks:Uint8Array[]=[];
  let size=0;
  const timer=setTimeout(()=>{void reader.cancel().catch(()=>{});},5000);
  try {
    const deadline=Date.now()+5000;
    for (;;) {
      const {value,done}=await reader.read();
      if (Date.now()>=deadline) throw Error("timeout");
      if (done) break;
      size+=value.byteLength;
      if (size>CONTACT_BODY_LIMIT) {void reader.cancel().catch(()=>{});throw Error("size");}
      chunks.push(value);
    }
    const all=new Uint8Array(size); let offset=0;
    for (const chunk of chunks) {all.set(chunk,offset);offset+=chunk.byteLength;}
    return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(all));
  } finally {clearTimeout(timer);reader.releaseLock();}
}
