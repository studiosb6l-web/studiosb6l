-- Draft marketplace migration; not applied to production.
CREATE TABLE IF NOT EXISTS marketplace_services (
 id TEXT PRIMARY KEY, professional_id TEXT NOT NULL, title TEXT NOT NULL,
 category TEXT NOT NULL, description TEXT NOT NULL, country TEXT,
 currency TEXT NOT NULL DEFAULT 'EUR' CHECK(currency='EUR'),
 price_from_cents INTEGER CHECK(price_from_cents >= 0),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','paused','archived')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS marketplace_requests (
 id TEXT PRIMARY KEY, service_id TEXT NOT NULL REFERENCES marketplace_services(id),
 client_id TEXT NOT NULL, brief TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed','cancelled')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS marketplace_quotes (
 id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES marketplace_requests(id),
 professional_id TEXT NOT NULL, gross_cents INTEGER NOT NULL CHECK(gross_cents > 0),
 deliverables TEXT NOT NULL, expires_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','accepted','rejected','withdrawn','expired')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS marketplace_services_search ON marketplace_services(status,category,country);
CREATE INDEX IF NOT EXISTS marketplace_requests_service ON marketplace_requests(service_id);
CREATE INDEX IF NOT EXISTS marketplace_quotes_request ON marketplace_quotes(request_id);
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_one_accepted_quote ON marketplace_quotes(request_id) WHERE status='accepted';
