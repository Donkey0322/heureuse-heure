-- The newest notification of a room is its revision. Replicas compare it with
-- what they last sent, to find updates that they were never told about.
CREATE INDEX outbox_room ON outbox (room_id, id);
