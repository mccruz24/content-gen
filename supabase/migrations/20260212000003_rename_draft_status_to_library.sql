-- Rename "Draft" status terminology to "Library" while preserving compatibility
UPDATE scheduled_posts
SET status = 'Library'
WHERE status = 'Draft';

ALTER TABLE scheduled_posts
  ALTER COLUMN status SET DEFAULT 'Library';

ALTER TABLE scheduled_posts
  DROP CONSTRAINT IF EXISTS scheduled_posts_status_check;

ALTER TABLE scheduled_posts
  ADD CONSTRAINT scheduled_posts_status_check
  CHECK (status IN ('Library', 'Draft', 'Generated', 'Approved', 'Scheduled', 'Posted', 'Failed'));
