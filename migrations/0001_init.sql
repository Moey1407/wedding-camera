-- One row per wedding. Settings the couple can change live here.
CREATE TABLE events (
  id TEXT PRIMARY KEY,                 -- url slug, e.g. naadira-muhammed
  name_a TEXT NOT NULL,
  name_b TEXT NOT NULL,
  monogram TEXT NOT NULL,
  develop_at TEXT NOT NULL,            -- ISO time with offset; photos open after this
  develop_mode TEXT NOT NULL DEFAULT 'later' CHECK (develop_mode IN ('later', 'instant')),
  film_look INTEGER NOT NULL DEFAULT 1,
  date_stamp INTEGER NOT NULL DEFAULT 0,
  album TEXT NOT NULL DEFAULT 'guests' CHECK (album IN ('couple', 'guests', 'link')),
  own_roll TEXT NOT NULL DEFAULT 'after' CHECK (own_roll IN ('during', 'after')),
  frames INTEGER NOT NULL DEFAULT 27 CHECK (frames BETWEEN 1 AND 99),
  admin_hash TEXT NOT NULL,            -- sha-256 of the couple's secret key
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- A guest is a phone that joined. The id is a random secret kept in an HttpOnly cookie.
CREATE TABLE guests (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX guests_event ON guests(event_id);

-- One row per frame. client_id makes uploads safe to retry from the offline queue.
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,
  frame INTEGER NOT NULL,
  r2_key TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  taken_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted INTEGER NOT NULL DEFAULT 0,
  UNIQUE (guest_id, frame),
  UNIQUE (guest_id, client_id)
);
CREATE INDEX photos_event ON photos(event_id, deleted);

-- A guest's circles on their own roll (at most three, enforced in the API).
CREATE TABLE circles (
  guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  photo_id TEXT NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (guest_id, photo_id)
);
CREATE INDEX circles_photo ON circles(photo_id);
