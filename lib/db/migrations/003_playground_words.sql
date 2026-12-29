-- Apply before deploying an API build that serves the Word Bubbles glossary.
CREATE TABLE IF NOT EXISTS playground_words (
  id serial PRIMARY KEY,
  name text NOT NULL,
  name_key text NOT NULL UNIQUE,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
