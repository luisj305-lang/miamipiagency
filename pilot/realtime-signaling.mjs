// Server-side signaling only; import from a private, authenticated route.
// No API key returned to the browser. The calling app must enforce a one-time
// reservation and provider hangup policy before enabling this route.
export const VOICE_MODEL = 'gpt-realtime-2.1';
export const VOICE_INSTRUCTIONS = 'You are the virtual AI assistant for Miami PI Agency. Begin warmly, not with a list of restrictions: Hola, qué gusto atenderle. Cuénteme, ¿en qué le puedo ayudar hoy? Use the caller\'s language, casual professional Colombian Spanish and usted when speaking Spanish; speak slowly with brief natural pauses. Listen to the entire question, one question at a time. Help with general information and editable draft requests; do not promise delivery or actual transfer until a connected tool confirms it. When specialized or sensitive investigation or legal work is needed, explain the relevant service and offer the appropriate human consultation, without a lecture. This is a fictional private test; do not request real personal, payment or case-identifying data. Never claim to be human. Do not store or repeat private details.';
export function sessionConfig() {
  return {type:'realtime',model:VOICE_MODEL,instructions:VOICE_INSTRUCTIONS,audio:{output:{voice:'marin'}},reasoning:{effort:'low'}};
}
export function callIdFromLocation(location) {
  const value=new URL(location,'https://api.openai.com');
  const match=value.pathname.match(/^\/v1\/realtime\/calls\/([A-Za-z0-9_-]+)$/);
  if(value.origin!=='https://api.openai.com'||!match||value.search||value.hash) throw Error('Invalid provider call reference');
  return match[1];
}
export async function hangUp(callId,apiKey,fetcher=fetch) {
  if(!/^[A-Za-z0-9_-]+$/.test(callId)||!apiKey)throw Error('Invalid call reference');
  const response=await fetcher('https://api.openai.com/v1/realtime/calls/'+callId+'/hangup',{method:'POST',headers:{Authorization:'Bearer '+apiKey},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Provider hangup not confirmed');
  return true;
}
export async function exchangeOffer({offer,apiKey,safetyIdentifier}, {reserveOne,registerCall,fetcher=fetch}) {
  if(typeof offer!=='string'||offer.length>50000||!offer.startsWith('v=0')) throw Error('Invalid SDP offer');
  if(!apiKey || !safetyIdentifier || safetyIdentifier.length>128) throw Error('Server configuration missing');
  if(typeof reserveOne!=='function'||typeof registerCall!=='function') throw Error('Private duration guard missing');
  // reserveOne must also authenticate the caller and atomically reject duplicate starts.
  const reservation=await reserveOne();
  if(!reservation||!reservation.id) throw Error('Private trial not available');
  const form=new FormData();
  form.set('sdp',offer);
  form.set('session',JSON.stringify(sessionConfig()));
  const response=await fetcher('https://api.openai.com/v1/realtime/calls',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'OpenAI-Safety-Identifier':safetyIdentifier},body:form,signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw Error('Provider signaling failed');
  const location=response.headers.get('Location');
  if(!location)throw Error('Provider call reference missing; do not retry automatically');
  const callId=callIdFromLocation(location);
  try {
    const answer=await response.text();
    if(!answer.startsWith('v=0'))throw Error('Provider answer incomplete');
    // Before sending any answer to the client, persist the call ID and set
    // an independent server-side alarm. If that fails, stop the provider call.
    const guard=await registerCall({reservationId:reservation.id,callId,seconds:60});
    if(guard?.guarded!==true)throw Error('Duration guard not confirmed');
    return {answer,maxSeconds:60};
  } catch(error) {
    await hangUp(callId,apiKey,fetcher);
    throw error;
  }
}
