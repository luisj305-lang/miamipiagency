import test from 'node:test';
import assert from 'node:assert/strict';
import {route,makeDraft,makeCallback,submitCallback} from './miami-intake-core.mjs';
test('routes are explicit',()=>{assert.equal(route('document'),'document');assert.equal(route('callback'),'callback');assert.throws(()=>route('surveil'));});
test('draft requires review and does not store',async()=>{const d=await makeDraft({testOnly:true,kind:'general_letter',details:'Fictional request for a refund.'},async r=>{assert.equal(r.store,false);return 'DRAFT: request for refund';});assert.equal(d.requiresReview,true);assert.equal(d.status,'draft');});
test('callback acknowledges only after storage',async()=>{let row;const result=await submitCallback({testOnly:true,consent:true,category:'traffic',summary:'Fictitious ticket'},async v=>{row=v;return {id:'demo-001'};},new Date('2026-12-23T12:00:00Z'));assert.equal(result.callback_due_at,'2026-12-24T12:00:00.000Z');assert.equal(row.contact_value,'demo@example.invalid');await assert.rejects(submitCallback({testOnly:true,consent:true,category:'traffic',summary:'Fictitious ticket'},async()=>null));});
test('real or nonconsenting requests are blocked',()=>{for(const data of [{testOnly:false,consent:true},{testOnly:true,consent:false}])assert.throws(()=>makeCallback({...data,category:'traffic',summary:'synthetic'}));});
