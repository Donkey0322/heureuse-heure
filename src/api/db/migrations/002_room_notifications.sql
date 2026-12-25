-- A notification now says only which room changed. Guests joining are changes
-- too, and they belong to no match event.
DROP TABLE outbox;

CREATE TABLE outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES room ON DELETE CASCADE,
  created_at timestamptz NOT NULL,
  dispatched_at timestamptz
);

CREATE INDEX outbox_pending ON outbox (id) WHERE dispatched_at IS NULL;
