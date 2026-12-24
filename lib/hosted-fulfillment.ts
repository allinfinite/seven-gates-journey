import "server-only";
import {head,get,put,issueSignedToken,presignUrl,getDownloadUrl} from "@vercel/blob";
import nodemailer from "nodemailer";
import {type HostedConfig,type OrderMarker,ZIP_TTL_MS,eligibleHostedOrder,privateZipUrl,verifiedZipHead,orderHash,markerPath,validMarker,deliveryEmail} from "./hosted-fulfillment-core";
type Result="sent"|"ignored"|"retry";
export async function fulfillHostedOrder(raw:unknown,cfg:HostedConfig):Promise<Result>{
  const order=eligibleHostedOrder(raw,cfg.linkId);if(!order)return "ignored";
  const blobOptions={storeId:cfg.storeId,...(cfg.blobToken?{token:cfg.blobToken}:{})};
  const path=markerPath(order.sessionId);
  const existing=async():Promise<"missing"|"sent"|"uncertain">=>{
    try{
      const result=await get(path,{...blobOptions,access:"private",useCache:false});
      if(!result)return "missing";
      if(result.statusCode!==200 || result.blob.size>4096)return "uncertain";
      const value=JSON.parse(await new Response(result.stream).text());
      return validMarker(value,order.sessionId)&&value.status==="sent"?"sent":"uncertain";
    }catch{return "uncertain";}
  };
  const state=await existing();
  if(state==="sent")return "sent";
  if(state!=="missing")return "retry";
  try{
    if(!verifiedZipHead(await head(cfg.zip.pathname,blobOptions),cfg))return "retry";
    const validUntil=Date.now()+ZIP_TTL_MS;
    const delegation=await issueSignedToken({...blobOptions,pathname:cfg.zip.pathname,operations:["get"],validUntil});
    const {presignedUrl}=await presignUrl(delegation,{operation:"get",pathname:cfg.zip.pathname,access:"private",validUntil,useCache:false});
    if(!privateZipUrl(presignedUrl,cfg))return "retry";
    const privateUrl=getDownloadUrl(presignedUrl);
    const marker:OrderMarker={version:1,sessionHash:orderHash(order.sessionId),eventId:order.eventId,status:"sending",createdAt:new Date().toISOString()};
    // Atomic no-overwrite claim before SMTP. Never send again if claim may have been made.
    try{
      await put(path,JSON.stringify(marker),{...blobOptions,access:"private",contentType:"application/json",addRandomSuffix:false,allowOverwrite:false,cacheControlMaxAge:0});
    }catch{return await existing()==="sent"?"sent":"retry";}
    const smtp=cfg.smtp;
    const mail=nodemailer.createTransport({
      host:smtp.smtpHost,port:smtp.smtpPort,secure:smtp.smtpPort===465,requireTLS:smtp.smtpPort===587,
      auth:{user:smtp.smtpUser,pass:smtp.smtpPass},tls:{rejectUnauthorized:true,minVersion:"TLSv1.2"},
      connectionTimeout:5000,greetingTimeout:5000,socketTimeout:8000,debug:false,logger:false,disableFileAccess:true,disableUrlAccess:true,
    });
    try{
      const sent=await mail.sendMail({
        from:{name:"Seven Gates",address:smtp.mailgunFrom},to:order.email,
        envelope:{from:smtp.mailgunFrom,to:[order.email]},replyTo:"me@dnalevity.com",
        ...deliveryEmail(privateUrl,marker.sessionHash.slice(0,16)),
        messageId:`<seven-gates-${marker.sessionHash}@dnalevity.com>`,
      });
      if(sent.accepted.length!==1||sent.rejected.length!==0)return "retry";
    }finally{mail.close();}
    // Only the worker that claimed the session can mark it sent; verify its marker ETag before replacing.
    const claim=await get(path,{...blobOptions,access:"private",useCache:false});
    if(!claim||claim.statusCode!==200||claim.blob.size>4096)return "retry";
    const old=JSON.parse(await new Response(claim.stream).text());
    if(!validMarker(old,order.sessionId)||old.status!=="sending"||old.eventId!==marker.eventId||old.createdAt!==marker.createdAt)return "retry";
    await put(path,JSON.stringify({...marker,status:"sent",sentAt:new Date().toISOString()}),{...blobOptions,access:"private",contentType:"application/json",addRandomSuffix:false,allowOverwrite:true,ifMatch:claim.blob.etag,cacheControlMaxAge:0});
    return "sent";
  }catch{return "retry";}
}
