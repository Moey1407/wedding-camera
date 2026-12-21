-- Live photos: a short clip kept with its still (hold the shutter). At most 5 per roll, enforced by the server.
ALTER TABLE photos ADD COLUMN live_key TEXT;
ALTER TABLE photos ADD COLUMN live_type TEXT;
