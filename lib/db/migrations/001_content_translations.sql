-- Apply before deploying an API build that reads content translations.
ALTER TABLE portfolio_content
  ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}'::jsonb;
