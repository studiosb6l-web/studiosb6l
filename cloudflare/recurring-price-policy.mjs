import {APPROVED_PLANS} from './approved-plan-catalog.mjs';
// Only plans supported by the existing entitlement ledger may be reconciled.
const amounts=Object.freeze(Object.fromEntries(['PRO','MASTER_PRO','PRO_BUSINESS','INSTITUTIONAL_PREMIUM'].map(plan=>[plan,Object.freeze({month:APPROVED_PLANS[plan].monthly,year:APPROVED_PLANS[plan].annual})])));
// Provider price must be retrieved through a trusted authenticated adapter.
export function verifiedRecurringPrice(price,mapping){
 if(!price||!mapping||typeof price.id!=='string'||!Object.hasOwn(mapping,price.id))return null;
 const target=mapping[price.id];
 if(!target||!Object.hasOwn(amounts,target.plan)||!Object.hasOwn(amounts[target.plan],target.interval))return null;
 if(price.active!==true||price.currency!=='eur'||price.type!=='recurring'||price.recurring?.interval!==target.interval||price.recurring?.interval_count!==1||price.unit_amount!==amounts[target.plan][target.interval])return null;
 return {plan:target.plan,interval:target.interval,amount:price.unit_amount};
}
