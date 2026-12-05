export function mountSubscriptionAccount(root) {
  const date = new Intl.DateTimeFormat('pt-PT',{dateStyle:'long',timeZone:'Europe/Madrid'});
  const euros = new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
  const plans = {PRO:'PRO',PRO_BUSINESS:'PRO Business'};
  const append = (message) => {
    const row = document.createElement('p');
    row.textContent = message;
    root.append(row);
    return row;
  };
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
    } catch {
      if (signal.aborted) return;
      root.replaceChildren();
      append('A faturação está temporariamente indisponível.');
    }
  };
}
