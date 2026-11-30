// Pure authorization helpers; actor and records must come from trusted server storage.
export function canEditService(actor, service) {
 return Boolean(actor?.id && actor.verified === true && actor.id === service?.professional_id);
}
export function canRequestService(actor, service) {
 return Boolean(actor?.id && actor.id !== service?.professional_id && service?.status === 'published');
}
export function canSubmitQuote(actor, service, request) {
 return canEditService(actor, service) && request?.service_id === service.id && request.status === 'open' && request.client_id !== actor.id;
}
export function canAcceptQuote(actor, service, request, quote, now) {
 return Boolean(actor?.id && actor.id === request?.client_id && request.status === 'open' &&
 service?.id && request.service_id === service.id && quote?.request_id === request.id &&
 quote.professional_id === service.professional_id && actor.id !== quote.professional_id &&
 quote.status === 'submitted' && Number.isSafeInteger(quote.gross_cents) && quote.gross_cents > 0 &&
 Number.isFinite(now) && Date.parse(quote.expires_at) > now);
}
// Acceptance must additionally use an atomic conditional database write.
