import test from 'node:test';
import assert from 'node:assert/strict';
import {firstSandboxSubscriptionProof as proof} from '../cloudflare/sandbox-subscription-proof.mjs';
import {recurringEntitlement} from '../cloudflare/recurring-entitlement-policy.mjs';
const now=Date.UTC(2026,11,3);
function fixture(interval){
 const flow='b6l-subscription-sandbox',accountId='synthetic-testing-account', paid=interval==='year'?14990:1499;
 const price={id:'price_approved',currency:'eur',type:'recurring',unit_amount:paid,recurring:{interval,interval_count:1},active:true,livemode:false,billing_scheme:'per_unit'};
 const total=paid+200, paidUntil=now+86400000;
 const checkout={object:'checkout.session',id:'cs_test_fixture',livemode:false,mode:'subscription',status:'complete',payment_status:'paid',currency:'eur',client_reference_id:accountId,metadata:{flow},subscription:'sub_fixture',customer:'cus_fixture',invoice:'in_fixture',amount_subtotal:paid,amount_total:total};
 const subscription={object:'subscription',id:'sub_fixture',livemode:false,status:'active',metadata:{flow,account_id:accountId},items:{has_more:false,data:[{price,quantity:1,current_period_end:paidUntil/1000}]},customer:'cus_fixture',latest_invoice:'in_fixture'};
 const invoice={object:'invoice',id:'in_fixture',livemode:false,billing_reason:'subscription_create',parent:{type:'subscription_details',subscription_details:{subscription:'sub_fixture'}},status:'paid',currency:'eur',customer:'cus_fixture',amount_paid:total,amount_remaining:0};
 const invoicePayments={has_more:false,data:[{object:'invoice_payment',livemode:false,status:'paid',currency:'eur',invoice:'in_fixture',amount_paid:total,payment:{type:'payment_intent',payment_intent:'pi_fixture'}}]};
 const paymentIntent={id:'pi_fixture',livemode:false,status:'succeeded',currency:'eur',customer:'cus_fixture',amount_received:total,latest_charge:'ch_fixture'};
 const charge={id:'ch_fixture',livemode:false,status:'succeeded',currency:'eur',payment_intent:'pi_fixture',paid:true,captured:true,amount_captured:total,refunded:false,amount_refunded:0,disputed:false};
 return {checkout,subscription,invoice,invoicePayments,paymentIntent,charge,accountId,admissionVerified:true,paidUntil,priceMap:{price_approved:{plan:'PRO_BUSINESS',interval}}};
}
test('initial paid purchase for either approved interval produces a bounded sandbox entitlement',()=>{
 for(const interval of ['month','year']){
  const f=fixture(interval),snapshot=proof(f,now),entitlement=recurringEntitlement(snapshot,f.priceMap,null,now);
  assert.equal(entitlement?.accountId,f.accountId);
  assert.equal(entitlement?.plan,'PRO_BUSINESS');
  assert.equal(entitlement?.paidUntil,f.paidUntil);
 }
});
test('pending, unlinked, expired, wrong-price or real-mode payments do not produce proof',()=>{
 const f=fixture('month'),item=f.subscription.items.data[0];
 for(const invalid of [
  {...f,admissionVerified:false},{...f,accountId:'different'},
  {...f,checkout:{...f.checkout,status:'open',payment_status:'unpaid'}},
  {...f,checkout:{...f.checkout,livemode:true}},
  {...f,checkout:{...f.checkout,payment_status:'no_payment_required'}},
  {...f,subscription:{...f.subscription,customer:'cus_other'}},
  {...f,subscription:{...f.subscription,status:'canceled'}},
  {...f,subscription:{...f.subscription,items:{has_more:false,data:[{...item,current_period_end:now/1000}]}}},
  {...f,subscription:{...f.subscription,items:{has_more:false,data:[{...item,price:{...item.price,unit_amount:1498}}]}}},
  {...f,invoice:{...f.invoice,status:'open'}},{...f,invoice:{...f.invoice,billing_reason:'subscription_cycle'}},
  {...f,invoicePayments:{...f.invoicePayments,has_more:true}},
  {...f,paymentIntent:{...f.paymentIntent,latest_charge:'ch_other'}},
  {...f,charge:{...f.charge,amount_refunded:1}},{...f,charge:{...f.charge,disputed:true}},
  {...f,charge:{...f.charge,refunded:true}},{...f,charge:undefined}
 ])assert.equal(proof(invalid,now),null);
});
