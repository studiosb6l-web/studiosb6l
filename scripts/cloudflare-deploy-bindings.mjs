// Fail closed for bindings a deployment would remove or change.
const limiters = new Map([
  ['AUTH_RATE_LIMIT', {namespace: '2026112301', limit: 10, period: 60}],
  ['STRIPE_SUBSCRIPTION_WEBHOOK_RATE_LIMIT', {namespace: '2026120503', limit: 60, period: 60}],
]);
const assetBinding = 'STUDIO_MEDIA_ASSETS';

function sameLimiter(binding, rule) {
  return String(binding.namespace_id) === rule.namespace &&
    binding.simple?.limit === rule.limit && binding.simple?.period === rule.period;
}

export function assertDeployBindings(bindings, config, target) {
  if (!Array.isArray(bindings) || !Array.isArray(config?.ratelimits) ||
      config.name !== target.worker || config.keep_vars !== true ||
      config.assets?.binding !== assetBinding ||
      !config.d1_databases?.some(b => b.binding === 'DB' && b.database_id === target.database)) {
    throw Error('Approved Worker configuration not found; publication stopped');
  }
  for (const [name, rule] of limiters) {
    const matches = config.ratelimits.filter(b => b.name === name);
    if (matches.length !== 1 || !sameLimiter(matches[0], rule)) {
      throw Error('Configured rate limit changed: ' + name);
    }
  }
  const seen = new Set();
  for (const binding of bindings) {
    if (!binding?.name || seen.has(binding.name)) throw Error('Invalid live Worker binding inventory');
    seen.add(binding.name);
    if (binding.name === 'DB' && binding.type === 'd1' && binding.id === target.database) continue;
    if (binding.name === assetBinding && binding.type === 'assets') continue;
    const rule = limiters.get(binding.name);
    if (rule && binding.type === 'ratelimit') {
      // Settings may return only the binding identity. Compare any advertised policy.
      if ((binding.namespace_id != null && String(binding.namespace_id) !== rule.namespace) ||
          (binding.simple != null &&
            (binding.simple.limit !== rule.limit || binding.simple.period !== rule.period))) {
        throw Error('Live rate limit differs from approved policy: ' + binding.name);
      }
      continue;
    }
    if (binding.name !== 'DB' && binding.name !== assetBinding && !rule &&
        ['plain_text', 'secret_text'].includes(binding.type)) continue;
    throw Error('Unmanaged binding would be lost; publication stopped: ' + binding.name);
  }
  for (const name of ['DB', ...limiters.keys()]) {
    if (!seen.has(name)) throw Error('Required live Worker binding missing: ' + name);
  }
}
