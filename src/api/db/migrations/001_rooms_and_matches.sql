CREATE TABLE room (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pin text NOT NULL CHECK (pin ~ '^[0-9]{6}$'),
  active_match_id uuid,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  ended_at timestamptz
);

-- A PIN identifies one open room. Ended rooms release theirs.
CREATE UNIQUE INDEX room_open_pin ON room (pin) WHERE ended_at IS NULL;

CREATE TABLE participant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position bigint GENERATED ALWAYS AS IDENTITY,
  room_id uuid NOT NULL REFERENCES room ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('host', 'player', 'display')),
  nickname text,
  -- SHA-256 of the session token. The token itself is never stored.
  token_hash bytea NOT NULL UNIQUE,
  joined_at timestamptz NOT NULL,
  CHECK (role <> 'player' OR nickname IS NOT NULL)
);

CREATE UNIQUE INDEX participant_one_host ON participant (room_id) WHERE role = 'host';
CREATE INDEX participant_room ON participant (room_id, position);

CREATE TABLE match (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES room ON DELETE CASCADE,
  -- The match this one replaced. Unique, so a repeated switch cannot fork.
  previous_match_id uuid UNIQUE REFERENCES match ON DELETE SET NULL,
  game_id text NOT NULL,
  rules_version integer NOT NULL,
  -- Settings the match was created with. Replays start from these.
  initial_settings jsonb NOT NULL,
  state jsonb NOT NULL,
  phase text NOT NULL,
  version integer NOT NULL,
  seq integer NOT NULL DEFAULT 0,
  deadline_at timestamptz,
  created_at timestamptz NOT NULL,
  finished_at timestamptz,
  UNIQUE (room_id, id)
);

CREATE UNIQUE INDEX match_one_unfinished ON match (room_id) WHERE finished_at IS NULL;
CREATE INDEX match_due ON match (deadline_at) WHERE deadline_at IS NOT NULL;

ALTER TABLE room ADD CONSTRAINT room_active_match
  FOREIGN KEY (id, active_match_id) REFERENCES match (room_id, id)
  DEFERRABLE INITIALLY DEFERRED;

-- Append-only log. Contains private prompts, so it is deleted with the match.
CREATE TABLE match_event (
  match_id uuid NOT NULL REFERENCES match ON DELETE CASCADE,
  seq integer NOT NULL,
  event jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (match_id, seq)
);

CREATE TABLE command_receipt (
  actor_id uuid NOT NULL REFERENCES participant ON DELETE CASCADE,
  match_id uuid NOT NULL REFERENCES match ON DELETE CASCADE,
  request_id text NOT NULL,
  fingerprint bytea NOT NULL,
  outcome jsonb NOT NULL,
  PRIMARY KEY (actor_id, match_id, request_id)
);

-- Notifications that a match changed. They carry no game data.
CREATE TABLE outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES room ON DELETE CASCADE,
  match_id uuid NOT NULL REFERENCES match ON DELETE CASCADE,
  seq integer NOT NULL,
  version integer NOT NULL,
  created_at timestamptz NOT NULL,
  dispatched_at timestamptz,
  UNIQUE (match_id, seq)
);

CREATE INDEX outbox_pending ON outbox (id) WHERE dispatched_at IS NULL;
