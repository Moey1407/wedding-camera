-- Table numbers (from the table card's QR), the note on the back of a roll, the couple's shot list and look,
-- and photos the couple hides during their private hour (reversible, unlike delete).
ALTER TABLE guests ADD COLUMN table_no INTEGER;
ALTER TABLE guests ADD COLUMN note TEXT;
ALTER TABLE events ADD COLUMN shot_list TEXT;
ALTER TABLE events ADD COLUMN look TEXT;
ALTER TABLE photos ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;
