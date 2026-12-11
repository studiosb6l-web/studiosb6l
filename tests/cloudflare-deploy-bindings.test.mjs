import assert from 'node:assert/strict';
import test from 'node:test';
import {unstable_readConfig} from 'wrangler';
import {assertDeployBindings} from '../scripts/cloudflare-deploy-bindings.mjs';

const config = unstable_readConfig({config: 'wrangler.toml'});
const target = {worker: 'studiosb6l-artists-api', database: 'f53175d9-50a7-4b6a-a868-1b10c997efc8'};
const stripe = 'STRIPE_SUBSCRIPTION_WEBHOOK_RATE_LIMIT';
const live = [
  {name: 'DB', type: 'd1', id: target.database},
  {name: 'AUTH_RATE_LIMIT', type: 'ratelimit'},
  {name: stripe, type: 'ratelimit', namespace_id: 2026120503, simple: {limit: 60, period: 60}},
  {name: 'STUDIO_MEDIA_ASSETS', type: 'assets'},
  {name: 'OTHER_PRESERVED_SECRET', type: 'secret_text'},
];

test('accepts only recognised production bindings with the Stripe protection intact', () => {
  assert.doesNotThrow(() => assertDeployBindings(live, config, target));
  assert.doesNotThrow(() => assertDeployBindings(live.map(b => b.name === stripe ? {name: stripe, type: 'ratelimit'} : b), config, target));
});

test('rejects missing live protection, policy drift and a binding of the wrong type', () => {
  assert.throws(() => assertDeployBindings(live.filter(b => b.name !== stripe), config, target), /Required live/);
  assert.throws(() => assertDeployBindings(live.map(b => b.name === stripe ? {...b, simple: {limit: 120, period: 60}} : b), config, target), /Live rate limit differs/);
  assert.throws(() => assertDeployBindings(live.map(b => b.name === stripe ? {...b, type: 'plain_text'} : b), config, target), /Unmanaged binding/);
});

test('rejects incorrect local budget, namespace or settings preservation', () => {
  for (const mutation of [{namespace_id: '1'}, {simple: {limit: 61, period: 60}}, {simple: {limit: 60, period: 30}}]) {
    const changed = {...config, ratelimits: config.ratelimits.map(b => b.name === stripe ? {...b, ...mutation} : b)};
    assert.throws(() => assertDeployBindings(live, changed, target), /Configured rate limit changed/);
  }
  assert.throws(() => assertDeployBindings(live, {...config, keep_vars: false}, target), /Approved Worker configuration/);
});

test('retains the fail-closed safeguard for unknown resources and database changes', () => {
  assert.throws(() => assertDeployBindings([...live, {name: 'UNMANAGED_STORAGE', type: 'r2_bucket'}], config, target), /Unmanaged binding/);
  assert.throws(() => assertDeployBindings(live.map(b => b.name === 'DB' ? {...b, id: 'wrong'} : b), config, target), /Unmanaged binding/);
});
