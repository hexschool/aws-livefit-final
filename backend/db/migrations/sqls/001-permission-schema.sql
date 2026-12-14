-- PostgreSQL。支援課程原版、舊版單表目錄，以及全新 TypeORM 資料庫。
CREATE TABLE IF NOT EXISTS "SYSTEM_LIST" (
  id serial PRIMARY KEY,
  name varchar(50) UNIQUE NOT NULL,
  cht_name varchar(80) NOT NULL
);
CREATE TABLE IF NOT EXISTS "RBAC_RANGE" (
  id serial PRIMARY KEY,
  name varchar(50) UNIQUE NOT NULL,
  cht_name varchar(80) NOT NULL,
  hint varchar(200) NOT NULL DEFAULT ''
);

-- 舊版的 id 已被角色和個人設定引用，直接沿用原列，不重新編號。
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = current_schema() AND table_name = 'SYSTEM_RANGE' AND column_name = 'system') THEN
    INSERT INTO "SYSTEM_LIST" (name, cht_name)
      SELECT DISTINCT system, system FROM "SYSTEM_RANGE" ORDER BY system;
    INSERT INTO "RBAC_RANGE" (name, cht_name)
      SELECT name, cht_name FROM "SYSTEM_RANGE" ORDER BY id;
    ALTER TABLE "SYSTEM_RANGE"
      ADD COLUMN system_id integer REFERENCES "SYSTEM_LIST"(id),
      ADD COLUMN rbac_range_id integer REFERENCES "RBAC_RANGE"(id);
    UPDATE "SYSTEM_RANGE" sr SET system_id = s.id, rbac_range_id = r.id
      FROM "SYSTEM_LIST" s, "RBAC_RANGE" r WHERE s.name = sr.system AND r.name = sr.name;
    ALTER TABLE "SYSTEM_RANGE"
      ALTER COLUMN system_id SET NOT NULL, ALTER COLUMN rbac_range_id SET NOT NULL,
      ADD UNIQUE (system_id, rbac_range_id),
      DROP COLUMN system, DROP COLUMN name, DROP COLUMN cht_name;
    CREATE SEQUENCE "SYSTEM_RANGE_id_seq" OWNED BY "SYSTEM_RANGE".id;
    PERFORM setval('"SYSTEM_RANGE_id_seq"', COALESCE(MAX(id), 0) + 1, false) FROM "SYSTEM_RANGE";
    ALTER TABLE "SYSTEM_RANGE" ALTER COLUMN id SET DEFAULT nextval('"SYSTEM_RANGE_id_seq"');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "SYSTEM_RANGE" (
  id serial PRIMARY KEY,
  system_id integer NOT NULL REFERENCES "SYSTEM_LIST"(id),
  rbac_range_id integer NOT NULL REFERENCES "RBAC_RANGE"(id),
  UNIQUE (system_id, rbac_range_id)
);

CREATE TABLE IF NOT EXISTS "ROLE" (
  name varchar(50) PRIMARY KEY,
  cht_name varchar(50) UNIQUE NOT NULL,
  description varchar(200) NOT NULL
);

CREATE TABLE IF NOT EXISTS "ROLE_RANGE" (
  role_name varchar(50) NOT NULL REFERENCES "ROLE"(name) ON UPDATE CASCADE ON DELETE CASCADE,
  range_id integer NOT NULL REFERENCES "SYSTEM_RANGE"(id) ON UPDATE CASCADE ON DELETE CASCADE,
  PRIMARY KEY (role_name, range_id)
);

CREATE TABLE IF NOT EXISTS "USER_ROLE" (
  user_id uuid NOT NULL REFERENCES "USER"(id) ON UPDATE CASCADE ON DELETE CASCADE,
  role_name varchar(50) NOT NULL REFERENCES "ROLE"(name) ON UPDATE CASCADE ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_name)
);

CREATE TABLE IF NOT EXISTS "USER_RANGE" (
  user_id uuid NOT NULL REFERENCES "USER"(id) ON DELETE CASCADE,
  range_id integer NOT NULL REFERENCES "SYSTEM_RANGE"(id) ON DELETE CASCADE,
  allowed boolean NOT NULL,
  PRIMARY KEY (user_id, range_id)
);

CREATE INDEX IF NOT EXISTS user_role_by_role ON "USER_ROLE"(role_name);

ALTER TABLE "USER" ALTER COLUMN role SET DEFAULT 'USER';
ALTER TABLE "COACH" ADD COLUMN IF NOT EXISTS is_active boolean;

CREATE TABLE IF NOT EXISTS "PERMISSION_AUDIT" (
  id bigserial PRIMARY KEY,
  actor_id uuid NOT NULL,
  action varchar(40) NOT NULL,
  target_type varchar(12) NOT NULL,
  target_key varchar(50) NOT NULL,
  before_state jsonb,
  after_state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS permission_audit_target ON "PERMISSION_AUDIT" (target_type, target_key, id);
