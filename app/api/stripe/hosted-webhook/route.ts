import Stripe from "stripe";
import {PRIVATE_HEADERS} from "../../../../lib/store-core";
import {readHostedFulfillmentConfig,eligibleHostedOrder,orderHash} from "../../../../lib/hosted-fulfillment-core";
import {fulfillHostedOrder} from "../../../../lib/hosted-fulfillment";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const revalidate=0;
const reply=(received:boolean,status:number)=>Response.json({received},{status,headers:PRIVATE_HEADERS});
export async function POST(request:Request){
  const cfg=readHostedFulfillmentConfig(process.env);if(!cfg)return reply(false,503);
  const sig=request.headers.get("stripe-signature");if(!sig)return reply(false,400);
  let event;
  try{
    const limit=1_000_000, contentLength=request.headers.get("content-length");
    if(contentLength!==null&&(!/^\d+$/.test(contentLength)||Number(contentLength)>limit))return reply(false,413);
    if(!request.body)return reply(false,400);
    const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
    const timer=setTimeout(()=>{void reader.cancel().catch(()=>{});},5000), deadline=Date.now()+5000;
    try{
      for(;;){
        const {value,done}=await reader.read();
        if(Date.now()>=deadline)return reply(false,400);
        if(done)break;
        size+=value.byteLength;
        if(size>limit){void reader.cancel().catch(()=>{});return reply(false,413);}
        chunks.push(value);
      }
    }finally{clearTimeout(timer);reader.releaseLock();}
    event=Stripe.webhooks.constructEvent(Buffer.concat(chunks),sig,cfg.secret);
  }catch{return reply(false,400);}
  if(event.livemode!==true)return reply(false,400);
  const order=eligibleHostedOrder(event,cfg.linkId);
  const result=await fulfillHostedOrder(event,cfg);
  if(order) console.info(JSON.stringify({type:"seven_gates_delivery",orderRef:orderHash(order.sessionId).slice(0,16),state:result}));
  return result==="retry"?reply(false,503):reply(true,200);
}
