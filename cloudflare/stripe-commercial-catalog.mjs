// Public identifiers read from the existing live account on 2026-12-01.
// These identifiers are not credentials and do not authorize any entitlement.
export const STRIPE_ACCOUNT='acct_1UcPqrJ6rjBN2Wsr';
const entry=(product,month,year)=>Object.freeze({product,month,year});
export const STRIPE_SUBSCRIPTIONS=Object.freeze({
 PRO:entry('prod_VjLFvK32cjjnEq','price_1UhsZHJ6rjBN2WsrKQAx7UyB','price_1Uhu7RJ6rjBN2WsryvsYHCj0'),
 MASTER_PRO:entry('prod_studiosb6l_intermedio_v1','price_1UjVDfJ6rjBN2WsrQUWhO3oY','price_1UjVDlJ6rjBN2Wsr8feVLfxx'),
 PRO_BUSINESS:entry('prod_VjMrN3bcBfhPfC','price_1Uhu7XJ6rjBN2WsrRxz220El','price_1Uhu9HJ6rjBN2WsrcFA1uVSE'),
 INSTITUTIONAL_PREMIUM:entry('prod_VjMrkQxMBPXAN5','price_1Uhu7ZJ6rjBN2Wsri3BrblZb','price_1Uhu9JJ6rjBN2WsrwrSi25Tf')
});
export const STRIPE_MUSIC=Object.freeze({
 track:Object.freeze({product:'prod_VjN6hZd9VQVIc6',price:'price_1UhuMRJ6rjBN2WsrcouCN3al',amount:299}),
 six:Object.freeze({product:'prod_VjN7cpyEciY48m',price:'price_1UhuNjJ6rjBN2WsrXx4hEslE',amount:1499}),
 coupon:'B6L11'
});
