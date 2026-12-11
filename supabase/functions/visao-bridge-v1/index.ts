// Private bridge: one external token, internal anon key, RLS enforced.
// Set verify_jwt = false for this function only; custom authentication below.
const BASE=Deno.env.get("SUPABASE_URL")||"https://uslhafiftuowdqojoerl.supabase.co";
const ANON=Deno.env.get("SUPABASE_ANON_KEY")||"sb_publishable_6c0QPL0_xoIUhhB3TyJbug_hYw3KKGF";
function response(status:number,data:unknown){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})}
Deno.serve(async function(req:Request){
 const method=req.method;
 if(!["GET","POST"].includes(method))return response(405,{error:"Use GET ou POST"});
 const token=(req.headers.get("x-visao-token")||req.headers.get("x-api-key")||req.headers.get("authorization")?.replace(/^Bearer +/i,"")||req.headers.get("apikey")||"").trim();
 if(!/^[0-9a-f]{64}$/.test(token))return response(401,{error:"Credencial Visao ausente ou invalida"});
 const headers={apikey:ANON,"X-Visao-Token":token,"Content-Type":"application/json"};
 try{
  const auth=await fetch(BASE+"/rest/v1/rpc/visao_check_v1",{method:"POST",headers,body:"{}",signal:AbortSignal.timeout(10000)});
  if(!auth.ok)return response(503,{error:"Verificacao de credencial indisponivel"});
  const owner=await auth.json();
  if(typeof owner!=="string"||!/^[0-9a-f-]{36}$/.test(owner))return response(401,{error:"Credencial invalida, expirada ou revogada"});
  if(method==="GET"){
   const query=new URLSearchParams({owner_id:"eq."+owner,select:"owner_id,report_id,payload,imported_at",order:"imported_at.desc",limit:"50"});
   const r=await fetch(BASE+"/rest/v1/atlas_reports_v1?"+query.toString(),{headers,signal:AbortSignal.timeout(10000)});
   if(!r.ok)return response(502,{error:"Leitura nao concluida",upstream_status:r.status});
   const rows=await r.json();
   if(!Array.isArray(rows))return response(502,{error:"Resposta invalida"});
   return response(200,rows);
  }
  const n=Number(req.headers.get("content-length")||0);
  if(!Number.isFinite(n)||Math.min(n,65536)!==n)return response(413,{error:"Limite de tamanho excedido"});
  const raw=await req.text();
  const size=new TextEncoder().encode(raw).length;
  if(Math.min(size,65536)!==size)return response(413,{error:"Limite de tamanho excedido"});
  let b;
  try{b=JSON.parse(raw)}catch{return response(400,{error:"JSON invalido"})}
  if(!b||typeof b!=="object"||Array.isArray(b))return response(400,{error:"Objeto JSON esperado"});
  if(b.owner_id!==undefined){if(b.owner_id!==owner)return response(403,{error:"Proprietario nao autorizado"})}
  let id=b.report_id,p=b.payload;
  if(typeof id!=="string"||!/^[a-zA-Z0-9_-]{1,128}$/.test(id)||!p||typeof p!=="object"||Array.isArray(p))return response(400,{error:"report_id e payload obrigatorios"});
  if(id.startsWith("msg-")){
   if(p.type!=="message"||typeof p.text!=="string"||!p.text.trim()||Math.min(p.text.length,2000)!==p.text.length)return response(400,{error:"Mensagem invalida"});
   p={type:"message",from:"Visão",to:"Jarvis",text:p.text.trim(),created_at:new Date().toISOString()};
  }else{
   if(!id.startsWith("visao-")||p.gerado_por!=="Visão"||!Number.isFinite(Date.parse(p.gerado_em))||!Array.isArray(p.tarefas_concluidas)||!Array.isArray(p.tarefas_pendentes)||!Array.isArray(p.metas)||!Array.isArray(p.produtos)||!Array.isArray(p.regras)||!p.resultados||!p.periodo)return response(400,{error:"Formato de relatorio invalido"});
  }
  const r=await fetch(BASE+"/rest/v1/atlas_reports_v1",{method:"POST",headers:{...headers,Prefer:"return=minimal"},body:JSON.stringify({owner_id:owner,report_id:id,payload:p}),signal:AbortSignal.timeout(10000)});
  if(r.status===409)return response(409,{error:"Registro ja existe",report_id:id});
  if(r.status===401||r.status===403)return response(403,{error:"Insercao nao autorizada"});
  if(!r.ok)return response(502,{error:"Envio nao concluido",upstream_status:r.status});
  return response(201,{ok:true,report_id:id});
 }catch{return response(502,{error:"Falha na comunicacao com Supabase"})}
});
