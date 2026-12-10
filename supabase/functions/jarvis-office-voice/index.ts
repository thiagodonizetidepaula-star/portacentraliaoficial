// Deploy only to the authorized Prospecta Pro project. Do not expose the provider key.
const origin="https://jarvis-executive-office.onrender.com";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type,x-jarvis-code","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
const error=(status:number,message:string)=>new Response(JSON.stringify({error:message}),{status,headers:{...headers,"Content-Type":"application/json"}});
async function equal(a:string,b:string){const enc=new TextEncoder();const x=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(a))),y=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(b)));let d=0;for(let i=0;i<x.length;i++)d|=x[i]^y[i];return d===0}
Deno.serve(async(req)=>{
if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
if(req.method!=="POST")return error(405,"Method not allowed");
if(req.headers.get("origin")!==origin)return error(403,"Origin not allowed");
const key=Deno.env.get("FISH_AUDIO_API_KEY"),code=Deno.env.get("JARVIS_OFFICE_ACCESS_CODE"),model=Deno.env.get("FISH_AUDIO_MODEL");
if(!key||!code||code.length<24||!model)return error(503,"Voice not configured");
if(!await equal(req.headers.get("X-Jarvis-Code")||"",code))return error(401,"Access denied");
let text;try{const data=await req.json();text=typeof data.text==="string"?data.text.trim():""}catch{return error(400,"Invalid JSON")}
if(!text||text.length>700)return error(400,"Invalid text");
try{const r=await fetch("https://api.fish.audio/v1/tts",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json","model":model},body:JSON.stringify({text,reference_id:"fee533e18ed246f7bcbe4f2764fe900b",format:"mp3"}),signal:AbortSignal.timeout(45000)});
if(!r.ok)return error(r.status===429?429:502,"Fish Audio unavailable");
if(!r.body)return error(502,"No audio");
return new Response(r.body,{headers:{...headers,"Content-Type":"audio/mpeg"}})}catch{return error(502,"Voice provider unavailable")}
});