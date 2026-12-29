-- Deleting a match deletes its receipts. Without this, each deletion would read
-- the whole table.
CREATE INDEX command_receipt_match ON command_receipt (match_id);
