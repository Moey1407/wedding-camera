-- Simple fixed-window rate limits (per IP for joining, per guest and IP for uploads).
CREATE TABLE IF NOT EXISTS rate (key TEXT NOT NULL, win INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (key, win));
