// Keep this browser script opaque to the Worker bundler.
export const subscriptionAccountBrowserSource = String.raw`function mountSubscriptionAccount(root) {
  const date = new Intl.DateTimeFormat('pt-PT',{dateStyle:'long',timeZone:'Europe/Madrid'});
  const euros = new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
  const plans = {PRO:'PRO',MASTER_PRO:'Intermédio',PRO_BUSINESS:'PRO Business'};
  const append = (message) => {
    const row = document.createElement('p');
    row.textContent = message;
    root.append(row);
    return row;
  };
  function appendOffers(offers,signal) {
    if (!offers) return;
    const buttons=[];
    const status=append('');
    for (const [plan,prices] of Object.entries(offers)) {
      if (!Object.hasOwn(plans,plan)) continue;
      for (const [interval,label] of [['month','mês'],['year','ano']]) {
        const amount=prices[interval];
        if (!Number.isSafeInteger(amount)||amount<=0) continue;
        const button=document.createElement('button');
        button.type='button';
        button.textContent=plans[plan]+' · '+euros.format(amount/100)+' / '+label;
        buttons.push(button);
        button.addEventListener('click',async ()=>{
          for (const choice of buttons) choice.disabled=true;
          status.textContent='A abrir o pagamento seguro…';
          try {
            const result=await fetch('/api/billing/stripe/subscription/checkout',{
              method:'POST',signal,credentials:'same-origin',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({plan,interval})
            });
            const data=await result.json();
            if (!result.ok||data.success!==true) {
              if (result.status===409) {
                status.textContent='Já existe um pagamento em curso ou uma subscrição anterior. Consulta a tua faturação.';
                return;
              }
              throw new Error('Checkout indisponível.');
            }
            const destination=new URL(data.checkoutUrl);
            if (destination.origin!=='https://checkout.stripe.com') throw new Error('Checkout inválido.');
            if (!signal.aborted) location.assign(destination.href);
          } catch {
            if (!signal.aborted) status.textContent='O pagamento está temporariamente indisponível.';
          } finally {
            if (!signal.aborted) for (const choice of buttons) choice.disabled=false;
          }
        });
        root.insertBefore(button,status);
      }
    }
  }
  return async function refresh(signal) {
    root.replaceChildren();
    append('A consultar a faturação…');
    try {
      const result = await fetch('/api/billing/stripe/subscription/account',{signal,credentials:'same-origin',cache:'no-store'});
      const data = await result.json();
      if (signal.aborted) return;
      if (!result.ok || data.success !== true) throw new Error('Faturação indisponível.');
      root.replaceChildren();
      const membership = data.membership;
      if (plans[membership?.plan]) append(plans[membership.plan]+' · acesso até '+date.format(membership.paidUntil));
      else append('A conta não tem uma subscrição ativa.');
      const invoice = data.invoice;
      if (invoice?.url && new URL(invoice.url).origin === 'https://invoice.stripe.com') {
        const row = append('Fatura '+invoice.number+' · '+euros.format(invoice.amountCents/100)+' · ');
        const link = document.createElement('a');
        link.href = invoice.url;
        link.rel = 'noreferrer';
        link.textContent = 'Abrir fatura na Stripe';
        row.append(link);
      } else if (data.invoiceUnavailable) append('A fatura está temporariamente indisponível.');
      if (!membership) appendOffers(data.offers??(data.offer?{PRO_BUSINESS:data.offer}:null),signal);
    } catch {
      if (signal.aborted) return;
      root.replaceChildren();
      append('A faturação está temporariamente indisponível.');
    }
  };
}
`;
