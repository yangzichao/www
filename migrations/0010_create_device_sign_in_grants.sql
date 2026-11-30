CREATE TABLE device_sign_in_grants (
  token_hash TEXT PRIMARY KEY,
  github_user_id INTEGER NOT NULL,
  github_login TEXT NOT NULL,
  github_avatar_url TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
) WITHOUT ROWID;

CREATE INDEX device_sign_in_grants_by_expiry ON device_sign_in_grants (expires_at);
