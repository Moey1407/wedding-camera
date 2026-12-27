-- When the camera opens and closes for everyone (empty: open until the photos develop), and the couple's own words on the front page.
ALTER TABLE events ADD COLUMN opens_at TEXT;
ALTER TABLE events ADD COLUMN closes_at TEXT;
ALTER TABLE events ADD COLUMN paper_headline TEXT;
ALTER TABLE events ADD COLUMN paper_message TEXT;
