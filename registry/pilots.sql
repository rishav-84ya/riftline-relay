-- Encrypted pilot UUIDs only. No account credentials, sessions or display names.
CREATE TABLE IF NOT EXISTS pilot_registry (nonce TEXT PRIMARY KEY, ciphertext TEXT NOT NULL UNIQUE);
