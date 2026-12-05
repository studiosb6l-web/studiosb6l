import test from 'node:test';
import assert from 'node:assert/strict';
import {sandboxRevocationSnapshot} from '../cloudflare/sandbox-subscription-revocation.mjs';

const accountId = 'b6l-sandbox-fixture-01';
const subscriptionId = 'sub_fixture';
const observedAt = 20000;
const options = {observedAt,product:'b6l_business',priceMap:{price_month:{plan:'PRO_BUSINESS',interval:'month'}}};

function setup() {
  const metadata = {flow:'b6l-subscription-sandbox',account_id:accountId};
  const subscription = {
    id:subscriptionId,object:'subscription',livemode:false,metadata,status:'canceled',ended_at:20,customer:'cus_fixture',
    items:{has_more:false,data:[{price:{id:'price_month',product:'b6l_business',livemode:false}}]}
  };
  const charge = {id:'ch_fixture',livemode:false,paid:true,amount_refunded:1,disputed:true,payment_intent:'pi_fixture',customer:subscription.customer};
  const payment = {invoice:'in_fixture',livemode:false,status:'paid',payment:{type:'payment_intent',payment_intent:'pi_fixture'}};
  const invoice = {id:'in_fixture',livemode:false,customer:subscription.customer,parent:{type:'subscription_details',subscription_details:{subscription:subscriptionId}}};
  const stripe = {
    subscriptions:{retrieve:async id=>{assert.equal(id,subscriptionId);return subscription;}},
    charges:{retrieve:async id=>{assert.equal(id,charge.id);return charge;}},
    invoicePayments:{list:async ({payment:filter})=>{assert.equal(filter.payment_intent,charge.payment_intent);return {has_more:false,data:[payment]};}},
    invoices:{retrieve:async id=>{assert.equal(id,invoice.id);return invoice;}}
  };
  return {stripe,subscription,charge,payment,invoice,metadata};
}

test('cancellation must be independently confirmed and match the account on the signed event',async()=>{
  const {stripe,subscription,metadata} = setup();
  const event = {type:'customer.subscription.deleted',data:{object:{object:'subscription',id:subscriptionId,metadata}}};
  assert.deepEqual(await sandboxRevocationSnapshot(stripe,event,options),{accountId,subscriptionId,observedAt,status:'canceled'});
  event.data.object.metadata = {...metadata,account_id:'b6l-sandbox-fixture-02'};
  assert.equal(await sandboxRevocationSnapshot(stripe,event,options),null);
  event.data.object.metadata = metadata;
  subscription.status = 'active';
  assert.equal(await sandboxRevocationSnapshot(stripe,event,options),null);
});

test('verified refunds and disputes link from the Stripe charge to the owned subscription',async()=>{
  const {stripe,charge,invoice,payment} = setup();
  const refund = {type:'charge.refunded',data:{object:{object:'charge',id:charge.id}}};
  const dispute = {type:'charge.dispute.created',data:{object:{object:'dispute',charge:charge.id}}};
  for (const [event,status] of [[refund,'refunded'],[dispute,'disputed']]) {
    assert.deepEqual(await sandboxRevocationSnapshot(stripe,event,options),{accountId,subscriptionId,observedAt,status});
  }
  charge.amount_refunded = 0;
  assert.equal(await sandboxRevocationSnapshot(stripe,refund,options),null);
  charge.disputed = false;
  assert.equal(await sandboxRevocationSnapshot(stripe,dispute,options),null);
  charge.amount_refunded = 1;
  payment.livemode = true;
  assert.equal(await sandboxRevocationSnapshot(stripe,refund,options),null);
  payment.livemode = false;
  invoice.customer = 'cus_different';
  assert.equal(await sandboxRevocationSnapshot(stripe,refund,options),null);
});
