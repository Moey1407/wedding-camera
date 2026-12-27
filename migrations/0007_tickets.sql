-- A private link back to a guest's own roll, for the calendar reminder. Separate from the cookie's id,
-- so a link that gets passed on never gives away the id itself. Made only when a guest asks for the reminder.
ALTER TABLE guests ADD COLUMN ticket TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS guests_ticket ON guests(ticket) WHERE ticket IS NOT NULL;
