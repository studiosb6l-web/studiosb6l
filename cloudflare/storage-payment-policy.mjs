// Inputs must originate from server-side verified Stripe reconciliation, never request JSON.
// This pure policy does not charge, reserve storage or authorize uploads by itself.
export function storagePaymentEligible({payment,quote,accountId,now=Date.now()}={}){
 if(!payment||!quote||typeof accountId!=='string'||!accountId||!Number.isSafeInteger(now))return false;
 if(payment.verified!==true||payment.livemode!==true||payment.status!=='succeeded'||payment.revoked!==false)return false;
 if(payment.accountId!==accountId||quote.accountId!==accountId||typeof quote.id!=='string'||!quote.id||payment.quoteId!==quote.id)return false;
 if(typeof payment.id!=='string'||!payment.id||payment.currency!=='eur'||quote.currency!=='eur')return false;
 if(!Number.isSafeInteger(quote.totalCents)||quote.totalCents<199||payment.amountReceived!==quote.totalCents)return false;
 if(!Number.isSafeInteger(quote.expiresAt)||quote.expiresAt<=now||!Number.isSafeInteger(payment.paidThrough)||payment.paidThrough<=now)return false;
 if(!Number.isSafeInteger(quote.netRevenueCents)||quote.netRevenueCents<=0||quote.netRevenueCents>quote.totalCents||!Number.isSafeInteger(quote.costCents)||quote.costCents<0)return false;
 return BigInt(quote.costCents)*5n<=BigInt(quote.netRevenueCents)*3n;
}
