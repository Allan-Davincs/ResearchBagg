-- ResearchBag foundation schema.
-- Designed for lateral growth: lookup tables for statuses and roles, JSONB metadata,
-- nullable organization links, soft deletion, and an event outbox for future microservices.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE schema_migrations (
  name text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Future university or institution spaces.
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'university',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  password_hash text,
  email_verified_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
  organization_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX users_email_unique ON users (lower(email)) WHERE deleted_at IS NULL;

-- Login providers. New providers such as ORCID or university SSO can be added as rows.
CREATE TABLE user_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_subject text NOT NULL,
  email text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  UNIQUE (provider, provider_subject)
);

CREATE INDEX user_identities_user_idx ON user_identities (user_id);

CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  handle text NOT NULL,
  name text NOT NULL DEFAULT '',
  university text NOT NULL DEFAULT '',
  program text NOT NULL DEFAULT '',
  academic_year text NOT NULL DEFAULT '',
  level text NOT NULL DEFAULT '',
  role_title text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  interest_tags text[] NOT NULL DEFAULT '{}',
  photo_key text,
  profile_public boolean NOT NULL DEFAULT true,
  profile_complete boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX profiles_handle_unique ON profiles (lower(handle));

-- Staff roles for moderation, Labs publishing, and administration.
CREATE TABLE staff_roles (
  key text PRIMARY KEY,
  description text NOT NULL
);

INSERT INTO staff_roles (key, description) VALUES
  ('moderator', 'Reviews reports and hides content'),
  ('labs_editor', 'Publishes and manages Labs documents'),
  ('admin', 'Manages users, roles, and platform settings');

CREATE TABLE user_staff_roles (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_key text NOT NULL REFERENCES staff_roles(key) ON DELETE CASCADE,
  granted_by uuid REFERENCES users(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_key)
);

CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  replaced_by uuid,
  user_agent text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE email_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX email_verifications_user_idx ON email_verifications (user_id, created_at DESC);

CREATE TABLE password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Research lifecycle states. Add rows to introduce new states later.
CREATE TABLE research_statuses (
  key text PRIMARY KEY,
  description text NOT NULL
);

INSERT INTO research_statuses (key, description) VALUES
  ('draft', 'Work in progress in BagBox'),
  ('ready', 'Readiness checklist passed'),
  ('publishing', 'Files are being moved to the published bucket'),
  ('published', 'Visible in Discover'),
  ('archived', 'Unpublished by the owner'),
  ('hidden', 'Hidden by moderation');

CREATE TABLE fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);

INSERT INTO fields (name, slug, sort_order) VALUES
  ('Public Health', 'public-health', 1),
  ('Climate', 'climate', 2),
  ('Systems', 'systems', 3),
  ('Engineering', 'engineering', 4),
  ('Agriculture', 'agriculture', 5),
  ('Education', 'education', 6),
  ('Economics', 'economics', 7),
  ('Social Sciences', 'social-sciences', 8);

CREATE TABLE research (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'draft' REFERENCES research_statuses(key),
  title text NOT NULL DEFAULT '',
  abstract text NOT NULL DEFAULT '',
  field_id uuid REFERENCES fields(id) ON DELETE SET NULL,
  author_confirmed boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1,
  last_edited_by uuid REFERENCES users(id) ON DELETE SET NULL,
  views_count integer NOT NULL DEFAULT 0,
  organization_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_at timestamptz,
  archived_at timestamptz,
  hidden_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(abstract, '')), 'B')
  ) STORED
);

CREATE INDEX research_owner_idx ON research (owner_id);
CREATE INDEX research_status_published_idx ON research (status, published_at DESC);
CREATE INDEX research_search_idx ON research USING gin (search_vector);
CREATE INDEX research_field_idx ON research (field_id);

CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX tags_name_unique ON tags (lower(name));

CREATE TABLE research_tags (
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (research_id, tag_id)
);

CREATE INDEX research_tags_tag_idx ON research_tags (tag_id);

-- Published snapshots. Editing a published paper later creates another version.
CREATE TABLE research_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  version_number integer NOT NULL,
  title text NOT NULL,
  abstract text NOT NULL,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (research_id, version_number)
);

-- Storage buckets are recorded per file so new buckets can be added later.
CREATE TABLE storage_buckets (
  key text PRIMARY KEY,
  bucket_name text NOT NULL,
  visibility text NOT NULL CHECK (visibility IN ('private')),
  purpose text NOT NULL
);

INSERT INTO storage_buckets (key, bucket_name, visibility, purpose) VALUES
  ('drafts', 'bagbox-drafts', 'private', 'Private BagBox draft files'),
  ('published', 'published', 'private', 'Files of published ResearchBag research'),
  ('labs', 'labs-documents', 'private', 'Documents and datasets published into Labs');

CREATE TABLE research_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  bucket_key text NOT NULL REFERENCES storage_buckets(key),
  object_key text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('main_pdf', 'supporting', 'avatar')),
  file_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0,
  checksum_sha256 text,
  upload_status text NOT NULL DEFAULT 'pending' CHECK (upload_status IN ('pending', 'uploaded', 'rejected', 'moved')),
  scan_status text NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending', 'clean', 'infected', 'skipped', 'failed')),
  uploaded_by uuid REFERENCES users(id) ON DELETE SET NULL,
  published_object_key text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX research_files_research_idx ON research_files (research_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX research_files_object_unique ON research_files (bucket_key, object_key);

CREATE TABLE profile_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bucket_key text NOT NULL DEFAULT 'published' REFERENCES storage_buckets(key),
  object_key text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0,
  upload_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Contributor permission definitions. New permissions can be added as rows.
CREATE TABLE permission_definitions (
  key text PRIMARY KEY,
  label text NOT NULL
);

INSERT INTO permission_definitions (key, label) VALUES
  ('read', 'Read'),
  ('write', 'Write'),
  ('upload_files', 'Upload files'),
  ('comment', 'Comment'),
  ('publish', 'Publish'),
  ('manage_contributors', 'Manage contributors');

CREATE TABLE role_presets (
  key text PRIMARY KEY,
  permissions jsonb NOT NULL
);

INSERT INTO role_presets (key, permissions) VALUES
  ('viewer', '{"read": true, "write": false, "upload_files": false, "comment": true, "publish": false, "manage_contributors": false}'),
  ('editor', '{"read": true, "write": true, "upload_files": true, "comment": true, "publish": false, "manage_contributors": false}'),
  ('admin', '{"read": true, "write": true, "upload_files": true, "comment": true, "publish": true, "manage_contributors": true}');

CREATE TABLE research_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'viewer', 'editor', 'admin')),
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'accepted' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked')),
  invited_by uuid REFERENCES users(id) ON DELETE SET NULL,
  credit_listed boolean NOT NULL DEFAULT true,
  credit_status text NOT NULL DEFAULT 'pending' CHECK (credit_status IN ('pending', 'accepted', 'declined')),
  joined_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (research_id, user_id)
);

CREATE INDEX research_members_user_idx ON research_members (user_id, status);

CREATE TABLE invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  invited_user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  invited_email text,
  invited_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('viewer', 'editor', 'admin')),
  permissions jsonb NOT NULL,
  token_hash text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  expires_at timestamptz NOT NULL,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX invitations_invited_user_idx ON invitations (invited_user_id, status);
CREATE INDEX invitations_email_idx ON invitations (lower(invited_email), status);
CREATE INDEX invitations_research_idx ON invitations (research_id);

CREATE TABLE comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES comments(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  hidden_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX comments_research_idx ON comments (research_id, created_at);

CREATE TABLE comment_likes (
  comment_id uuid NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (comment_id, user_id)
);

CREATE TABLE labs_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  full_name text NOT NULL,
  homepage_url text NOT NULL,
  kind text NOT NULL DEFAULT 'external' CHECK (kind IN ('external', 'researchbag')),
  default_license text NOT NULL DEFAULT '',
  attribution_text text NOT NULL DEFAULT '',
  enabled boolean NOT NULL DEFAULT true,
  rate_limit_per_minute integer NOT NULL DEFAULT 60,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO labs_sources (key, name, full_name, homepage_url, kind, default_license, attribution_text) VALUES
  ('openalex', 'OpenAlex', 'OpenAlex open scholarly index', 'https://openalex.org', 'external', 'CC0', 'Metadata from OpenAlex. Credit OpenAlex and the original publisher.'),
  ('world_bank', 'World Bank', 'World Bank Open Data', 'https://data.worldbank.org', 'external', 'CC BY 4.0', 'World Bank open data is reusable with attribution.'),
  ('who_gho', 'WHO GHO', 'World Health Organization — Global Health Observatory', 'https://www.who.int/data/gho', 'external', 'CC BY-NC-SA 3.0 IGO', 'Credit the World Health Organization.'),
  ('nasa_power', 'NASA POWER', 'NASA Prediction Of Worldwide Energy Resources', 'https://power.larc.nasa.gov', 'external', 'Public Domain', 'Credit NASA POWER.'),
  ('researchbag', 'ResearchBag Labs', 'ResearchBag Labs documents', 'https://researchbag.app/labs', 'researchbag', '', 'Published in ResearchBag Labs.');

CREATE TABLE labs_item_statuses (
  key text PRIMARY KEY
);

INSERT INTO labs_item_statuses (key) VALUES ('draft'), ('in_review'), ('published'), ('archived'), ('hidden');

CREATE TABLE labs_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES labs_sources(id) ON DELETE RESTRICT,
  external_id text,
  kind text NOT NULL CHECK (kind IN ('dataset', 'research', 'document')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  authors text NOT NULL DEFAULT '',
  license text NOT NULL DEFAULT '',
  license_summary text NOT NULL DEFAULT '',
  original_url text NOT NULL DEFAULT '',
  topic text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  year text NOT NULL DEFAULT '',
  size_label text,
  format text,
  citation text NOT NULL DEFAULT '',
  featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'published' REFERENCES labs_item_statuses(key),
  origin text NOT NULL DEFAULT 'external' CHECK (origin IN ('external', 'researchbag')),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(authors, '')), 'C')
  ) STORED
);

CREATE UNIQUE INDEX labs_items_external_unique ON labs_items (source_id, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX labs_items_search_idx ON labs_items USING gin (search_vector);
CREATE INDEX labs_items_status_idx ON labs_items (status, kind);

-- Files uploaded by Labs editors live in the labs-documents bucket.
CREATE TABLE labs_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  labs_item_id uuid NOT NULL REFERENCES labs_items(id) ON DELETE CASCADE,
  bucket_key text NOT NULL DEFAULT 'labs' REFERENCES storage_buckets(key),
  object_key text NOT NULL,
  file_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0,
  checksum_sha256 text,
  upload_status text NOT NULL DEFAULT 'pending' CHECK (upload_status IN ('pending', 'uploaded', 'rejected')),
  scan_status text NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending', 'clean', 'infected', 'skipped', 'failed')),
  uploaded_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX labs_files_object_unique ON labs_files (bucket_key, object_key);

CREATE TABLE bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('research', 'labs')),
  target_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, target_type, target_id)
);

CREATE INDEX bookmarks_target_idx ON bookmarks (target_type, target_id);

CREATE TABLE draft_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  labs_item_id uuid NOT NULL REFERENCES labs_items(id) ON DELETE CASCADE,
  added_by uuid REFERENCES users(id) ON DELETE SET NULL,
  metadata_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (research_id, labs_item_id)
);

CREATE TABLE research_likes (
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (research_id, user_id)
);

CREATE TABLE downloads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  research_id uuid REFERENCES research(id) ON DELETE CASCADE,
  file_id uuid,
  purpose text NOT NULL DEFAULT 'download',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  invites boolean NOT NULL DEFAULT true,
  comments boolean NOT NULL DEFAULT true,
  saves boolean NOT NULL DEFAULT true,
  product boolean NOT NULL DEFAULT false,
  moderation boolean NOT NULL DEFAULT true,
  collaboration boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category text NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  href text NOT NULL DEFAULT '/notifications',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);

CREATE TABLE push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  platform text NOT NULL DEFAULT 'android',
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('research', 'comment', 'labs_item', 'profile')),
  target_id uuid NOT NULL,
  reason text NOT NULL,
  details text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  resolved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  resolution_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX reports_status_idx ON reports (status, created_at);

CREATE TABLE activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_id uuid REFERENCES research(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX activity_log_research_idx ON activity_log (research_id, created_at DESC);

-- Security audit log. Each entry includes a keyed hash chained to the previous entry.
CREATE TABLE audit_log (
  id bigserial PRIMARY KEY,
  actor_type text NOT NULL DEFAULT 'user',
  actor_id text,
  service text NOT NULL DEFAULT 'api',
  action text NOT NULL,
  target_type text,
  target_id text,
  ip_hash text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  previous_hash text,
  entry_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_log_action_idx ON audit_log (action, created_at DESC);
CREATE INDEX audit_log_actor_idx ON audit_log (actor_id, created_at DESC);

-- Domain events waiting to be delivered to future microservices.
CREATE TABLE outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL,
  aggregate_type text NOT NULL,
  aggregate_id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  attempts integer NOT NULL DEFAULT 0
);

CREATE INDEX outbox_events_pending_idx ON outbox_events (created_at) WHERE published_at IS NULL;

CREATE TABLE idempotency_keys (
  key text NOT NULL,
  user_id uuid NOT NULL,
  scope text NOT NULL,
  response_status integer,
  response_body jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, scope, key)
);

CREATE TABLE publish_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  research_id uuid NOT NULL REFERENCES research(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'succeeded', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  requested_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE feature_flags (
  key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  description text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO feature_flags (key, enabled, description) VALUES
  ('realtime_coediting', false, 'V2 real-time co-editing'),
  ('follows', false, 'V2 follows'),
  ('collections', false, 'V2 collections'),
  ('citation_export', false, 'V2 citation export'),
  ('user_published_datasets', false, 'V2 user-published datasets in Labs'),
  ('ai_assistant', false, 'Future AI assistant, disabled');

-- ---------------------------------------------------------------------------
-- Row Level Security
-- The API connects as researchbag_api and sets app.user_id for each request.
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'researchbag_api') THEN
    CREATE ROLE researchbag_api NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app_is_staff(required_roles text[]) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_staff_roles
    WHERE user_id = app_current_user_id()
      AND (role_key = ANY(required_roles) OR role_key = 'admin')
  )
$$;

CREATE OR REPLACE FUNCTION app_can_read_research(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM research r
    WHERE r.id = target
      AND r.deleted_at IS NULL
      AND (
        (r.status = 'published' AND r.hidden_at IS NULL)
        OR r.owner_id = app_current_user_id()
        OR EXISTS (
          SELECT 1 FROM research_members m
          WHERE m.research_id = r.id
            AND m.user_id = app_current_user_id()
            AND m.status = 'accepted'
            AND coalesce((m.permissions->>'read')::boolean, false)
        )
        OR app_is_staff(ARRAY['moderator'])
      )
  )
$$;

CREATE OR REPLACE FUNCTION app_has_research_permission(target uuid, permission text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM research r
    WHERE r.id = target
      AND r.deleted_at IS NULL
      AND (
        r.owner_id = app_current_user_id()
        OR EXISTS (
          SELECT 1 FROM research_members m
          WHERE m.research_id = r.id
            AND m.user_id = app_current_user_id()
            AND m.status = 'accepted'
            AND coalesce((m.permissions->>permission)::boolean, false)
        )
      )
  )
$$;

GRANT USAGE ON SCHEMA public TO researchbag_api, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO researchbag_api;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO researchbag_api;
GRANT researchbag_api TO CURRENT_USER;

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE research ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE draft_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE labs_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE labs_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_read ON profiles FOR SELECT
  USING (profile_public OR user_id = app_current_user_id() OR app_is_staff(ARRAY['moderator'])
    OR EXISTS (SELECT 1 FROM research_members m WHERE m.user_id = profiles.user_id AND app_can_read_research(m.research_id)));
CREATE POLICY profiles_write ON profiles FOR UPDATE
  USING (user_id = app_current_user_id()) WITH CHECK (user_id = app_current_user_id());

CREATE POLICY research_read ON research FOR SELECT
  USING (app_can_read_research(id));
CREATE POLICY research_insert ON research FOR INSERT
  WITH CHECK (owner_id = app_current_user_id());
CREATE POLICY research_update ON research FOR UPDATE
  USING (app_has_research_permission(id, 'write') OR owner_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']))
  WITH CHECK (app_has_research_permission(id, 'write') OR owner_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']));
CREATE POLICY research_delete ON research FOR DELETE
  USING (owner_id = app_current_user_id());

CREATE POLICY research_files_read ON research_files FOR SELECT
  USING (app_can_read_research(research_id));
CREATE POLICY research_files_write ON research_files FOR ALL
  USING (app_has_research_permission(research_id, 'upload_files') OR app_has_research_permission(research_id, 'publish'))
  WITH CHECK (app_has_research_permission(research_id, 'upload_files') OR app_has_research_permission(research_id, 'publish'));

CREATE POLICY research_members_read ON research_members FOR SELECT
  USING (app_can_read_research(research_id) OR user_id = app_current_user_id());
CREATE POLICY research_members_write ON research_members FOR ALL
  USING (app_has_research_permission(research_id, 'manage_contributors') OR user_id = app_current_user_id())
  WITH CHECK (app_has_research_permission(research_id, 'manage_contributors') OR user_id = app_current_user_id());

CREATE POLICY research_versions_read ON research_versions FOR SELECT
  USING (app_can_read_research(research_id));
CREATE POLICY research_versions_write ON research_versions FOR INSERT
  WITH CHECK (app_has_research_permission(research_id, 'publish'));

CREATE POLICY research_tags_read ON research_tags FOR SELECT
  USING (app_can_read_research(research_id));
CREATE POLICY research_tags_write ON research_tags FOR ALL
  USING (app_has_research_permission(research_id, 'write'))
  WITH CHECK (app_has_research_permission(research_id, 'write'));

CREATE POLICY invitations_read ON invitations FOR SELECT
  USING (
    invited_user_id = app_current_user_id()
    OR invited_by = app_current_user_id()
    OR app_has_research_permission(research_id, 'manage_contributors')
    OR lower(invited_email) = (SELECT lower(email) FROM users WHERE id = app_current_user_id())
  );
CREATE POLICY invitations_write ON invitations FOR ALL
  USING (app_has_research_permission(research_id, 'manage_contributors') OR invited_user_id = app_current_user_id()
    OR lower(invited_email) = (SELECT lower(email) FROM users WHERE id = app_current_user_id()))
  WITH CHECK (app_has_research_permission(research_id, 'manage_contributors') OR invited_user_id = app_current_user_id()
    OR lower(invited_email) = (SELECT lower(email) FROM users WHERE id = app_current_user_id()));

CREATE POLICY comments_read ON comments FOR SELECT
  USING (deleted_at IS NULL AND (hidden_at IS NULL OR author_id = app_current_user_id() OR app_is_staff(ARRAY['moderator'])) AND app_can_read_research(research_id));
CREATE POLICY comments_insert ON comments FOR INSERT
  WITH CHECK (author_id = app_current_user_id() AND app_can_read_research(research_id));
CREATE POLICY comments_update ON comments FOR UPDATE
  USING (author_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']))
  WITH CHECK (author_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']));

CREATE POLICY comment_likes_read ON comment_likes FOR SELECT USING (true);
CREATE POLICY comment_likes_write ON comment_likes FOR ALL
  USING (user_id = app_current_user_id()) WITH CHECK (user_id = app_current_user_id());

CREATE POLICY bookmarks_owner ON bookmarks FOR ALL
  USING (user_id = app_current_user_id()) WITH CHECK (user_id = app_current_user_id());

CREATE POLICY draft_sources_read ON draft_sources FOR SELECT USING (app_can_read_research(research_id));
CREATE POLICY draft_sources_write ON draft_sources FOR ALL
  USING (app_has_research_permission(research_id, 'write'))
  WITH CHECK (app_has_research_permission(research_id, 'write'));

CREATE POLICY notifications_owner ON notifications FOR ALL
  USING (user_id = app_current_user_id()) WITH CHECK (user_id = app_current_user_id());
CREATE POLICY notification_preferences_owner ON notification_preferences FOR ALL
  USING (user_id = app_current_user_id()) WITH CHECK (user_id = app_current_user_id());
CREATE POLICY push_tokens_owner ON push_tokens FOR ALL
  USING (user_id = app_current_user_id()) WITH CHECK (user_id = app_current_user_id());

CREATE POLICY reports_insert ON reports FOR INSERT WITH CHECK (reporter_id = app_current_user_id());
CREATE POLICY reports_read ON reports FOR SELECT
  USING (reporter_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']));
CREATE POLICY reports_update ON reports FOR UPDATE
  USING (app_is_staff(ARRAY['moderator'])) WITH CHECK (app_is_staff(ARRAY['moderator']));

CREATE POLICY activity_log_read ON activity_log FOR SELECT USING (app_can_read_research(research_id));

CREATE POLICY labs_items_read ON labs_items FOR SELECT
  USING (status = 'published' OR created_by = app_current_user_id() OR app_is_staff(ARRAY['labs_editor', 'moderator']));
CREATE POLICY labs_items_write ON labs_items FOR ALL
  USING (app_is_staff(ARRAY['labs_editor'])) WITH CHECK (app_is_staff(ARRAY['labs_editor']));

CREATE POLICY labs_files_read ON labs_files FOR SELECT
  USING (EXISTS (SELECT 1 FROM labs_items i WHERE i.id = labs_item_id AND (i.status = 'published' OR app_is_staff(ARRAY['labs_editor']))));
CREATE POLICY labs_files_write ON labs_files FOR ALL
  USING (app_is_staff(ARRAY['labs_editor'])) WITH CHECK (app_is_staff(ARRAY['labs_editor']));

CREATE POLICY sessions_owner ON sessions FOR ALL
  USING (user_id = app_current_user_id()) WITH CHECK (user_id = app_current_user_id());

-- Audit entries are appended by the API. Staff can read them; nobody updates them through RLS.
CREATE POLICY audit_log_insert ON audit_log FOR INSERT WITH CHECK (true);
CREATE POLICY audit_log_read ON audit_log FOR SELECT USING (app_is_staff(ARRAY['admin']));
