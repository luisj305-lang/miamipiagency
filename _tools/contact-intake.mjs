// The receiving address is fixed in the Cloudflare binding; never accept a user-supplied destination.
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const categories=new Set(['Civil / legal','Corporate','Private individual','Digital / OSINT','Other']);
const areas=new Set(['Florida','Other US state','Outside US']);
const timing=new Set(['As soon as possible','This week','Not urgent']);
export async function handleIntake(request,env){
 const url=new URL(request.url);
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 if(env.CONTACT_ENABLED!=='true'||!env.LEADS||!env.CONTACT_RATE_LIMIT||!env.LEAD_DESTINATION||!env.LEAD_FROM)return json({error:'The online form is not available. Please call the agency.'},503);
 if(request.headers.get('origin')!==url.origin || !request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Invalid request'},403);
 const ip=request.headers.get('cf-connecting-ip');if(!ip)return json({error:'Unavailable'},503);
 const rate=await env.CONTACT_RATE_LIMIT.limit({key:ip});if(!rate.success)return json({error:'Please wait before trying again.'},429);
 let raw;try { const t=await request.text();if(t.length>1300)return json({error:'Request too long'},413);raw=JSON.parse(t); } catch {return json({error:'Invalid form'},400)}
 if(!raw||typeof raw!=='object'||raw.website||raw.consent!==true)return json({error:'Invalid form'},400);
 const trim=(s,n)=>typeof s==='string'&&s.trim().length<=n?s.trim():'';
 const name=trim(raw.name,80), email=trim(raw.email,120), phone=trim(raw.phone,35);
 if(!name||(!email&&!phone)||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||(phone&&!/^[+0-9() .-]{6,35}$/.test(phone))||!categories.has(raw.service)||!areas.has(raw.area)||!timing.has(raw.timing)||!['es','en'].includes(raw.lang))return json({error:'Please check the required fields.'},400);
 if(/[\r\n]/.test(name+email+phone))return json({error:'Invalid contact information'},400);
 if(env.CONTACT_TEST_MODE==='true' && (name!=='TEST DOTA'||email!=='test@example.com'||phone))return json({error:'This preview only accepts a fictitious test.'},403);
 const id=crypto.randomUUID();
 const message=(env.CONTACT_TEST_MODE==='true'?'PRUEBA AUTORIZADA DE TRANSPORTE; NO RESPONDER.\n':'')+'Reference: '+id+'\nService: '+raw.service+'\nArea: '+raw.area+'\nUrgency: '+raw.timing+'\nLanguage: '+raw.lang+'\nName: '+name+'\nEmail: '+(email||'not supplied')+'\nPhone: '+(phone||'not supplied')+'\nConsent: yes. No case details collected.';
 try {const sent=await env.LEADS.send({to:env.LEAD_DESTINATION,from:env.LEAD_FROM,subject:'Nueva consulta - Miami PI Agency',text:message});if(!sent?.messageId)return json({error:'We could not confirm delivery. Please call the agency.'},502);return json({ok:true,reference:id});}
 catch{return json({error:'We could not confirm delivery. Please call the agency.'},502);}
}
