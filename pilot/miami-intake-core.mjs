// Miami PI Agency private pilot. Not connected to the public website.
// Explicit choice (not inferred from sensitive free text) controls the destination.
export const ROUTES = Object.freeze({ document: 'document', callback: 'callback' });
export const REQUEST_TYPES = Object.freeze(['general_letter','complaint_letter','document_summary','court_form_information']);
const SERVICES = new Set(['general','traffic','civil','corporate','cyber','other']);
export function route(choice) {
  if (!Object.values(ROUTES).includes(choice)) throw new Error('Choose a supported service.');
  return choice;
}
export function validateDocument(input) {
  if (!input || input.testOnly !== true || !REQUEST_TYPES.includes(input.kind))
    throw new Error('Private pilot: use a supported fictional example.');
  const details=String(input.details||'').trim();
  if (!details || details.length>800) throw new Error('Provide a brief fictional example.');
  return {kind:input.kind, details, language:input.language==='en'?'en':'es'};
}
export const DOCUMENT_INSTRUCTIONS = 'You are the bilingual Miami PI document assistant. Create only a draft for user review from the fictional details supplied. For a general letter or complaint letter, draft a neutral, accurate editable letter. For court form information, explain the general document structure and use placeholders; do not select a legal strategy, give personalized legal advice, promise results, or file anything. For a summary, retain uncertainty and do not invent facts. Never ask for sensitive data. Use the requested language. Return plain text. Mark any missing facts in brackets.';
export async function makeDraft(input, runModel) {
  const clean=validateDocument(input);
  if(typeof runModel!=='function') throw new Error('AI service not connected.');
  const draft=await runModel({instructions:DOCUMENT_INSTRUCTIONS, input:JSON.stringify(clean), max_output_tokens:750, store:false});
  if(typeof draft!=='string'||!draft.trim()) throw new Error('No draft generated.');
  return {status:'draft',body:draft.slice(0,10000),requiresReview:true,testOnly:true};
}
export function makeCallback(input, now=new Date()) {
  if (!input || input.testOnly!==true || input.consent!==true || !SERVICES.has(input.category))
    throw new Error('Private pilot: consent and category required.');
  const summary=String(input.summary||'').trim();
  if (!summary || summary.length>800) throw new Error('Enter a brief fictional description.');
  // Never collect an actual phone or email in this disconnected demo.
  const created=now.toISOString();
  return {created_at:created,callback_due_at:new Date(now.getTime()+86400000).toISOString(),language:input.language==='en'?'en':'es',category:input.category,summary,contact_method:'email',contact_value:'demo@example.invalid',consent_at:created,consent_version:'pilot-v1',status:'pending',test_only:true};
}
export async function submitCallback(input, storeRequest, now) {
  const row=makeCallback(input,now);
  if (typeof storeRequest!=='function') throw new Error('Private storage is not connected.');
  const receipt=await storeRequest(row);
  if (!receipt || !receipt.id) throw new Error('Request not saved.');
  return {id:receipt.id,status:'pending',callback_due_at:row.callback_due_at,testOnly:true};
}
