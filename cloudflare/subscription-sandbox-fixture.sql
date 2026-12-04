-- Synthetic account only. The password is deliberately unmatchable and no session is seeded.
INSERT OR IGNORE INTO accounts (id,email,role,password_hash,verified,disabled,created_at)
VALUES ('b6l-sandbox-fixture-01','subscription-fixture@b6l.invalid','artist','NOT_A_LOGIN_PASSWORD',1,0,unixepoch()*1000);
INSERT OR IGNORE INTO account_onboarding (account_id,checkout_reference_hash,email_verified_at,paid_at,activated_at)
VALUES ('b6l-sandbox-fixture-01','837d3c9f18168f6e2d7f49962553fd07233804d992986e4150c583b81bb2cc70',unixepoch()*1000,unixepoch()*1000,unixepoch()*1000);
INSERT OR IGNORE INTO payhip_admission_payments (transaction_id,account_id,paid_at)
VALUES ('sandbox-fake-admission-01','b6l-sandbox-fixture-01',unixepoch()*1000);
