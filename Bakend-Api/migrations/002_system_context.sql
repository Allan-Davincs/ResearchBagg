-- Server-side jobs, authentication lookups, and notifications sent to other users
-- run with app.system = 'on'. Only the API process sets this value on its own connection.
-- Requests made on behalf of a user run with app.system off and app.user_id set.

CREATE OR REPLACE FUNCTION app_is_system() RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('app.system', true), '') = 'on'
$$;

DO $$
DECLARE
  policy record;
BEGIN
  FOR policy IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', policy.policyname, policy.schemaname, policy.tablename);
  END LOOP;
END
$$;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_resets ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_access ON users FOR ALL
  USING (app_is_system() OR id = app_current_user_id())
  WITH CHECK (app_is_system() OR id = app_current_user_id());

CREATE POLICY user_identities_access ON user_identities FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

CREATE POLICY email_verifications_system ON email_verifications FOR ALL
  USING (app_is_system()) WITH CHECK (app_is_system());

CREATE POLICY password_resets_system ON password_resets FOR ALL
  USING (app_is_system()) WITH CHECK (app_is_system());

CREATE POLICY sessions_access ON sessions FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

CREATE POLICY profiles_read ON profiles FOR SELECT
  USING (
    app_is_system()
    OR profile_public
    OR user_id = app_current_user_id()
    OR app_is_staff(ARRAY['moderator'])
    OR EXISTS (
      SELECT 1 FROM research_members m
      WHERE m.user_id = profiles.user_id AND app_can_read_research(m.research_id)
    )
  );
CREATE POLICY profiles_insert ON profiles FOR INSERT
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());
CREATE POLICY profiles_write ON profiles FOR UPDATE
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

CREATE POLICY profile_photos_access ON profile_photos FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id() OR upload_status = 'uploaded')
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

-- Policies on research check the row's own columns directly. A helper function that queries
-- research again cannot see a row that is being inserted, which would reject INSERT ... RETURNING.
CREATE OR REPLACE FUNCTION app_is_accepted_member(target uuid, permission text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM research_members m
    WHERE m.research_id = target
      AND m.user_id = app_current_user_id()
      AND m.status = 'accepted'
      AND coalesce((m.permissions->>permission)::boolean, false)
  )
$$;

CREATE POLICY research_read ON research FOR SELECT
  USING (
    app_is_system()
    OR owner_id = app_current_user_id()
    OR (deleted_at IS NULL AND status = 'published' AND hidden_at IS NULL)
    OR (deleted_at IS NULL AND app_is_accepted_member(id, 'read'))
    OR app_is_staff(ARRAY['moderator'])
  );
CREATE POLICY research_insert ON research FOR INSERT
  WITH CHECK (app_is_system() OR owner_id = app_current_user_id());
CREATE POLICY research_update ON research FOR UPDATE
  USING (app_is_system() OR owner_id = app_current_user_id() OR app_is_accepted_member(id, 'write') OR app_is_accepted_member(id, 'publish') OR app_is_staff(ARRAY['moderator']))
  WITH CHECK (app_is_system() OR owner_id = app_current_user_id() OR app_is_accepted_member(id, 'write') OR app_is_accepted_member(id, 'publish') OR app_is_staff(ARRAY['moderator']));
CREATE POLICY research_delete ON research FOR DELETE
  USING (app_is_system() OR owner_id = app_current_user_id());

CREATE POLICY research_files_read ON research_files FOR SELECT
  USING (app_is_system() OR app_can_read_research(research_id));
CREATE POLICY research_files_write ON research_files FOR ALL
  USING (app_is_system() OR app_has_research_permission(research_id, 'upload_files') OR app_has_research_permission(research_id, 'publish'))
  WITH CHECK (app_is_system() OR app_has_research_permission(research_id, 'upload_files') OR app_has_research_permission(research_id, 'publish'));

CREATE POLICY research_members_read ON research_members FOR SELECT
  USING (app_is_system() OR app_can_read_research(research_id) OR user_id = app_current_user_id());
CREATE POLICY research_members_write ON research_members FOR ALL
  USING (app_is_system() OR app_has_research_permission(research_id, 'manage_contributors') OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR app_has_research_permission(research_id, 'manage_contributors') OR user_id = app_current_user_id());

CREATE POLICY research_versions_read ON research_versions FOR SELECT
  USING (app_is_system() OR app_can_read_research(research_id));
CREATE POLICY research_versions_write ON research_versions FOR INSERT
  WITH CHECK (app_is_system() OR app_has_research_permission(research_id, 'publish'));

CREATE POLICY research_tags_read ON research_tags FOR SELECT
  USING (app_is_system() OR app_can_read_research(research_id));
CREATE POLICY research_tags_write ON research_tags FOR ALL
  USING (app_is_system() OR app_has_research_permission(research_id, 'write'))
  WITH CHECK (app_is_system() OR app_has_research_permission(research_id, 'write'));

CREATE POLICY invitations_access ON invitations FOR ALL
  USING (
    app_is_system()
    OR invited_user_id = app_current_user_id()
    OR invited_by = app_current_user_id()
    OR app_has_research_permission(research_id, 'manage_contributors')
    OR lower(invited_email) = (SELECT lower(email) FROM users WHERE id = app_current_user_id())
  )
  WITH CHECK (
    app_is_system()
    OR invited_user_id = app_current_user_id()
    OR invited_by = app_current_user_id()
    OR app_has_research_permission(research_id, 'manage_contributors')
    OR lower(invited_email) = (SELECT lower(email) FROM users WHERE id = app_current_user_id())
  );

CREATE POLICY comments_read ON comments FOR SELECT
  USING (
    app_is_system()
    OR (
      deleted_at IS NULL
      AND (hidden_at IS NULL OR author_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']))
      AND app_can_read_research(research_id)
    )
  );
CREATE POLICY comments_insert ON comments FOR INSERT
  WITH CHECK (app_is_system() OR (author_id = app_current_user_id() AND app_can_read_research(research_id)));
CREATE POLICY comments_update ON comments FOR UPDATE
  USING (app_is_system() OR author_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']))
  WITH CHECK (app_is_system() OR author_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']));

CREATE POLICY comment_likes_read ON comment_likes FOR SELECT USING (true);
CREATE POLICY comment_likes_write ON comment_likes FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

CREATE POLICY bookmarks_owner ON bookmarks FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

CREATE POLICY draft_sources_read ON draft_sources FOR SELECT
  USING (app_is_system() OR app_can_read_research(research_id));
CREATE POLICY draft_sources_write ON draft_sources FOR ALL
  USING (app_is_system() OR app_has_research_permission(research_id, 'write'))
  WITH CHECK (app_is_system() OR app_has_research_permission(research_id, 'write'));

CREATE POLICY notifications_owner ON notifications FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());
CREATE POLICY notification_preferences_owner ON notification_preferences FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());
CREATE POLICY push_tokens_owner ON push_tokens FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

CREATE POLICY reports_insert ON reports FOR INSERT
  WITH CHECK (app_is_system() OR reporter_id = app_current_user_id());
CREATE POLICY reports_read ON reports FOR SELECT
  USING (app_is_system() OR reporter_id = app_current_user_id() OR app_is_staff(ARRAY['moderator']));
CREATE POLICY reports_update ON reports FOR UPDATE
  USING (app_is_system() OR app_is_staff(ARRAY['moderator']))
  WITH CHECK (app_is_system() OR app_is_staff(ARRAY['moderator']));

CREATE POLICY activity_log_read ON activity_log FOR SELECT
  USING (app_is_system() OR app_can_read_research(research_id));
CREATE POLICY activity_log_insert ON activity_log FOR INSERT
  WITH CHECK (app_is_system() OR actor_id = app_current_user_id());

CREATE POLICY labs_items_read ON labs_items FOR SELECT
  USING (app_is_system() OR status = 'published' OR created_by = app_current_user_id() OR app_is_staff(ARRAY['labs_editor', 'moderator']));
CREATE POLICY labs_items_write ON labs_items FOR ALL
  USING (app_is_system() OR app_is_staff(ARRAY['labs_editor']))
  WITH CHECK (app_is_system() OR app_is_staff(ARRAY['labs_editor']));

CREATE POLICY labs_files_read ON labs_files FOR SELECT
  USING (
    app_is_system()
    OR EXISTS (
      SELECT 1 FROM labs_items i
      WHERE i.id = labs_item_id AND (i.status = 'published' OR app_is_staff(ARRAY['labs_editor']))
    )
  );
CREATE POLICY labs_files_write ON labs_files FOR ALL
  USING (app_is_system() OR app_is_staff(ARRAY['labs_editor']))
  WITH CHECK (app_is_system() OR app_is_staff(ARRAY['labs_editor']));

CREATE POLICY downloads_access ON downloads FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

CREATE POLICY research_likes_read ON research_likes FOR SELECT USING (true);
CREATE POLICY research_likes_write ON research_likes FOR ALL
  USING (app_is_system() OR user_id = app_current_user_id())
  WITH CHECK (app_is_system() OR user_id = app_current_user_id());

-- The API switches to the researchbag_api role for every request, so these policies apply to it.
-- Security definer helper functions run as the table owner and read membership without recursion.

CREATE POLICY audit_log_insert ON audit_log FOR INSERT WITH CHECK (true);
CREATE POLICY audit_log_read ON audit_log FOR SELECT
  USING (app_is_system() OR app_is_staff(ARRAY['admin']));
