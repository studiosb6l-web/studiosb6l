// Pure quote policy. No payment or upload authorization is granted here.
// All money values are integer EUR cents; decimal GB (1e9 bytes).
export function quoteProfessionalCloud({bytes, freeBytes=0, vatBps, technicalCostCents, feeBps, fixedFeeCents, costsVerified=false}) {
  for (const n of [bytes,freeBytes,vatBps,technicalCostCents,feeBps,fixedFeeCents]) {
    if (!Number.isSafeInteger(n) || n<0) throw new RangeError('Invalid quote input');
  }
  if (bytes===0 || bytes>1e12 || freeBytes>1e8 || vatBps>10000 || feeBps>10000 || technicalCostCents>1e7 || fixedFeeCents>1e7) throw new RangeError('Outside quote limits');
  const billableBytes=Math.max(0,bytes-freeBytes);
  if (costsVerified!==true) return {status:'blocked',reason:'unverified-costs'};
  if (!billableBytes) return technicalCostCents===0 ? {status:'free-candidate',grossCents:0,requiresAtomicQuotaReservation:true} : {status:'blocked',reason:'free-cost'};
  const baseCents=Math.max(199,Math.ceil(billableBytes*20/1e9));
  const evaluate=gross=>{
    const net=Math.floor(gross*10000/(10000+vatBps));
    const fees=Math.ceil(gross*feeBps/10000)+fixedFeeCents;
    const margin=net-fees-technicalCostCents;
    return {grossCents:gross,netCents:net,feeCents:fees,technicalCostCents,marginCents:margin,eligible:net>0 && margin*100>=net*40};
  };
  const q=evaluate(baseCents);
  if (!q.eligible) return {status:'blocked',reason:'margin-below-minimum',...q};
  return {status:'quoted',...q,billableBytes,cycleDays:30,requiresPaymentAuthorization:true};
}
