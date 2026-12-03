-- Staged migration. Do not apply to production until the paid intermediate/business and free-quota gates pass.
CREATE TABLE IF NOT EXISTS text_class_trainers(
 account_id TEXT PRIMARY KEY REFERENCES accounts(id),
 approved_at INTEGER NOT NULL,
 revoked_at INTEGER,
 CHECK(revoked_at IS NULL OR revoked_at>=approved_at)
);
CREATE TABLE IF NOT EXISTS text_class_lessons(
 id TEXT PRIMARY KEY,
 trainer_id TEXT NOT NULL REFERENCES accounts(id),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
 lesson TEXT NOT NULL CHECK(length(lesson) BETWEEN 1 AND 4000),
 exercise TEXT NOT NULL CHECK(length(exercise) BETWEEN 1 AND 2000),
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS text_class_lessons_trainer ON text_class_lessons(trainer_id,created_at);
CREATE TABLE IF NOT EXISTS text_class_assignments(
 id TEXT PRIMARY KEY,
 lesson_id TEXT NOT NULL REFERENCES text_class_lessons(id),
 learner_id TEXT NOT NULL REFERENCES accounts(id),
 assigned_at INTEGER NOT NULL,
 answer TEXT CHECK(answer IS NULL OR length(answer) BETWEEN 1 AND 2000),
 feedback TEXT CHECK(feedback IS NULL OR length(feedback) BETWEEN 1 AND 2000),
 revoked_at INTEGER,
 UNIQUE(lesson_id,learner_id),
 CHECK(feedback IS NULL OR answer IS NOT NULL),
 CHECK(revoked_at IS NULL OR revoked_at>=assigned_at)
);
CREATE INDEX IF NOT EXISTS text_class_assignments_learner ON text_class_assignments(learner_id,assigned_at);
CREATE INDEX IF NOT EXISTS text_class_assignments_month ON text_class_assignments(assigned_at);
-- Only verified admission plus a supported, unrevoked paid plan can authorize lessons.
CREATE VIEW IF NOT EXISTS text_class_eligible_entitlements AS
 SELECT a.id AS account_id,s.verified_at,s.paid_until
 FROM accounts a JOIN paid_subscription_entitlements s ON s.account_id=a.id
 JOIN account_onboarding o ON o.account_id=a.id
 JOIN payhip_admission_payments p ON p.account_id=a.id
 WHERE a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL
 AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL AND p.revoked_at IS NULL
 AND s.plan='PRO_BUSINESS' AND s.verified_at>0 AND s.revoked_at IS NULL
 UNION ALL
 SELECT a.id AS account_id,e.verified_at,e.expires_at AS paid_until
 FROM accounts a JOIN professional_entitlements e ON e.account_id=a.id
 JOIN account_onboarding o ON o.account_id=a.id
 JOIN payhip_admission_payments p ON p.account_id=a.id
 WHERE a.verified=1 AND a.disabled=0 AND o.email_verified_at IS NOT NULL
 AND o.paid_at IS NOT NULL AND o.revoked_at IS NULL AND p.revoked_at IS NULL
 AND e.plan IN ('master_pro_monthly','master_pro_annual') AND e.verified_at>0
 AND length(trim(e.provider_reference))>0 AND e.revoked_at IS NULL;
CREATE VIEW IF NOT EXISTS text_class_active_trainers AS
 SELECT g.account_id,g.approved_at FROM text_class_trainers g JOIN accounts a ON a.id=g.account_id
 WHERE g.revoked_at IS NULL AND a.verified=1 AND a.disabled=0;
