-- Circles on other people's photos, drawn in the album once it opens. A guest's own three stay in `circles`.
-- Without these every photo could only ever have one circle (its photographer's), so "most circled" meant nothing.
CREATE TABLE IF NOT EXISTS picks (
  guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  photo_id TEXT NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (guest_id, photo_id)
);
CREATE INDEX IF NOT EXISTS picks_photo ON picks(photo_id);
