CREATE SEQUENCE record_revision;

CREATE TABLE records (
  user_id text,
  kind text,
  key text,
  data jsonb NOT NULL,
  deleted boolean NOT NULL,
  schema_version int NOT NULL,
  revision bigint NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, key)
);
CREATE INDEX records_user_revision ON records (user_id, revision);

CREATE TABLE applied_changes (
  change_id uuid PRIMARY KEY,
  user_id text NOT NULL,
  revision bigint,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE photos (
  user_id text,
  id char(64),
  mime text NOT NULL,
  bytes bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_named_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);
