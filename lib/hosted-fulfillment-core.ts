/** Fail-closed paid-session eligibility and approved immutable ZIP identity. */
import {createHash} from "node:crypto";
import {readSmtpConfig,validContactEmail,type SmtpConfig} from "./contact-core";
export const HOSTED_LINK_ID="plink_1Uq2ahIIO4zn2gLVkeEnlBvy";
export const ZIP_TTL_MS=7*24*60*60*1000;
export type ZipManifest=Readonly<{release:string;pathname:string;sha256:string;size:number;etag:string}>;
export type HostedConfig=Readonly<{secret:string;linkId:string;storeId:string;blobToken?:string;zip:ZipManifest;smtp:SmtpConfig}>;
type Env=Record<string,string|undefined>;
export function readHostedFulfillmentConfig(env:Env):HostedConfig|null {
  if (env.HOSTED_FULFILLMENT_ENABLED!=="true" || env.RIGHTS_CLEARED!=="true" ||
      env.DELIVERY_PRIVATE_VERIFIED!=="true" || env.LIVE_SALES_APPROVED!=="true" ||
      env.STRIPE_TAX_REGISTRATIONS_VERIFIED!=="true") return null;
  const secret=env.STRIPE_HOSTED_WEBHOOK_SECRET,linkId=env.STRIPE_HOSTED_PAYMENT_LINK_ID,storeId=env.BLOB_STORE_ID;
  if (!secret?.startsWith("whsec_") || linkId!==HOSTED_LINK_ID || !storeId || !/^store_[a-zA-Z0-9]+$/.test(storeId) ||
      (!env.BLOB_READ_WRITE_TOKEN && !env.VERCEL_OIDC_TOKEN && env.VERCEL!=="1")) return null;
  const smtp=readSmtpConfig(env);if(!smtp)return null;
  try{
    const z=JSON.parse(env.SEVEN_GATES_ZIP_MANIFEST_JSON||"null");
    if(!z || typeof z!=="object" || Array.isArray(z) || typeof z.release!=="string" ||
       !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(z.release) || typeof z.sha256!=="string" ||
       !/^[a-f0-9]{64}$/.test(z.sha256) || z.pathname!==`${z.release}/${z.sha256}/Seven-Gates-Complete-Collection.zip` ||
       !Number.isSafeInteger(z.size) || z.size<140_000_000 || typeof z.etag!=="string" || !z.etag ||
       z.etag.length>256 || /[\r\n]/.test(z.etag))return null;
    return {secret,linkId,storeId,blobToken:env.BLOB_READ_WRITE_TOKEN,zip:z,smtp};
  }catch{return null;}
}
type PaidOrder=Readonly<{sessionId:string;eventId:string;email:string;total:number}>;
function record(v:unknown):Record<string,unknown>|null {
  return v && typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
}
export function eligibleHostedOrder(raw:unknown,linkId:string):PaidOrder|null{
  const e=record(raw);if(!e || e.type!=="checkout.session.completed" || e.livemode!==true ||
    typeof e.id!=="string" || !/^evt_[a-zA-Z0-9]+$/.test(e.id))return null;
  const s=record(record(e.data)?.object);
  if(!s || s.object!=="checkout.session" || s.livemode!==true || s.payment_link!==linkId ||
    s.mode!=="payment" || s.status!=="complete" || s.payment_status!=="paid" ||
    typeof s.id!=="string" || !/^cs_live_[a-zA-Z0-9]{12,200}$/.test(s.id) ||
    typeof s.payment_intent!=="string" || !/^pi_[a-zA-Z0-9]+$/.test(s.payment_intent) ||
    !Array.isArray(s.payment_method_types) || s.payment_method_types.length!==1 || s.payment_method_types[0]!=="card" ||
    s.amount_subtotal!==7200 || s.currency!=="usd")return null;
  const tax=record(s.automatic_tax),totals=record(s.total_details),customer=record(s.customer_details);
  if(!tax || tax.enabled!==true || tax.status!=="complete" || !totals ||
    totals.amount_discount!==0 || (totals.amount_shipping!==0 && totals.amount_shipping!==null) ||
    typeof totals.amount_tax!=="number" || !Number.isSafeInteger(totals.amount_tax) || totals.amount_tax<0 ||
    typeof s.amount_total!=="number" || !Number.isSafeInteger(s.amount_total) ||
    s.amount_total!==7200+totals.amount_tax || !customer || !validContactEmail(customer.email))return null;
  return {sessionId:s.id,eventId:e.id,email:customer.email,total:s.amount_total};
}
export function privateZipUrl(url:string,cfg:HostedConfig):boolean{
  try{
    const u=new URL(url);
    return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&
      u.hostname===`${cfg.storeId.slice(6).toLowerCase()}.private.blob.vercel-storage.com` &&
      u.pathname==="/"+cfg.zip.pathname;
  }catch{return false;}
}
export function verifiedZipHead(head:{url:string;pathname:string;size:number;etag:string;contentType:string;expiresAt?:Date},cfg:HostedConfig):boolean{
  return privateZipUrl(head.url,cfg)&&!new URL(head.url).search&&!head.expiresAt&&
    head.pathname===cfg.zip.pathname&&head.size===cfg.zip.size&&head.etag===cfg.zip.etag&&
    head.contentType.split(";")[0].trim().toLowerCase()==="application/zip";
}
export function orderHash(sessionId:string):string{return createHash("sha256").update(sessionId).digest("hex");}
export type OrderMarker=Readonly<{version:1;sessionHash:string;eventId:string;status:"sending"|"sent";createdAt:string;sentAt?:string}>;
export function markerPath(sessionId:string):string{return `orders/seven-gates/${orderHash(sessionId)}.json`;}
export function validMarker(v:unknown,sessionId:string):v is OrderMarker{
  const m=record(v);
  return !!m&&m.version===1&&m.sessionHash===orderHash(sessionId)&&typeof m.eventId==="string"&&/^evt_[a-zA-Z0-9]+$/.test(m.eventId)&&
    typeof m.createdAt==="string"&&Number.isFinite(Date.parse(m.createdAt))&&
    (m.status==="sending"||(m.status==="sent"&&typeof m.sentAt==="string"&&Number.isFinite(Date.parse(m.sentAt))));
}
export function deliveryEmail(url:string,orderRef:string){
  return {subject:"Your Seven Gates journey is ready",
    text:`Aloha, and thank you for purchasing Seven Gates. Your complete collection of seven 90-minute journeys is ready to download:\n\n${url}\n\nThis private link expires in 7 days. Order reference: ${orderRef}.\n\nSave it to your device and enjoy the journey at your own pace. If you need help accessing it, please contact me through https://sevengateskabbalah.com/contact.\n\nMay the journey continue long after the music ends.\nDaniel`};
}
