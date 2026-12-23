-- Content admin (Prompt 4.2): projects, milestones, advocacy actions, updates with photos,
-- events, documents and site settings, edited from /admin.
--
-- Who may change content is checked here as well as in the app (lib/auth/roles.ts):
--   * projects, advocacy actions, events: admin or editor;
--   * milestones, updates and their photos: admin or editor, or the project's own lead;
--   * site settings: admin.
-- The actor is app.user_id (lib/db.ts withActor). Writes with no actor at all (migrations,
-- the SAMPLE seed) are allowed; every admin write names its actor.

-- ===========================================================================
-- A. Tables and columns
-- ===========================================================================

-- The WhatsApp channel link, edited in the admin (falls back to NEXT_PUBLIC_WHATSAPP_CHANNEL_URL).
ALTER TABLE "site_settings" ADD COLUMN "whatsapp_url" TEXT;

-- Photos that belong to a news post.
ALTER TABLE "documents" ADD COLUMN "update_id" UUID;
CREATE INDEX "documents_update_id_idx" ON "documents"("update_id");
ALTER TABLE "documents" ADD CONSTRAINT "documents_update_id_fkey" FOREIGN KEY ("update_id") REFERENCES "updates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "documents_project_id_idx" ON "documents"("project_id");
CREATE INDEX "audit_log_actor_id_at_idx" ON "audit_log"("actor_id", "at");

-- ===========================================================================
-- B. Rules (hand-written)
-- ===========================================================================

ALTER TABLE public.site_settings
  ADD CONSTRAINT site_settings_whatsapp_https
    CHECK (whatsapp_url IS NULL OR whatsapp_url ~ '^https://[^\s]+$');

ALTER TABLE public.documents
  ADD CONSTRAINT documents_update_photos_only CHECK (update_id IS NULL OR kind = 'photo');

ALTER TABLE public.updates
  ADD CONSTRAINT updates_title_present CHECK (btrim(title) <> ''),
  ADD CONSTRAINT updates_body_present CHECK (btrim(body) <> '');

ALTER TABLE public.milestones
  ADD CONSTRAINT milestones_title_present CHECK (btrim(title) <> '');

-- May the current actor change content? With p_project, a project lead may too, for their
-- own project only.
CREATE FUNCTION public.actor_may_edit_content(p_project uuid) RETURNS boolean
LANGUAGE sql STABLE
SET search_path = pg_catalog
AS $$
  SELECT public.app_actor_id() IS NULL
    OR public.user_has_any_role(public.app_actor_id(), '{admin,editor}'::public.user_role[])
    OR (
      p_project IS NOT NULL
      AND public.user_has_any_role(public.app_actor_id(), '{project_lead}'::public.user_role[])
      AND EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = p_project AND p.lead_id = public.app_actor_id()
      )
    );
$$;

-- Projects, advocacy actions and events: admin or editor.
CREATE FUNCTION public.content_editors_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT public.actor_may_edit_content(NULL) THEN
    RAISE EXCEPTION 'Only an admin or editor can change % here', replace(TG_TABLE_NAME, '_', ' ')
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER projects_editors_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.content_editors_only();
CREATE TRIGGER advocacy_actions_editors_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.advocacy_actions
  FOR EACH ROW EXECUTE FUNCTION public.content_editors_only();
CREATE TRIGGER events_editors_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.content_editors_only();

-- Milestones and updates: admin, editor, or the lead of the project (before and after).
CREATE FUNCTION public.content_project_scope() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF (TG_OP <> 'INSERT' AND NOT public.actor_may_edit_content(OLD.project_id))
     OR (TG_OP <> 'DELETE' AND NOT public.actor_may_edit_content(NEW.project_id)) THEN
    RAISE EXCEPTION 'Project leads can only change their own projects'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER milestones_project_scope
  BEFORE INSERT OR UPDATE OR DELETE ON public.milestones
  FOR EACH ROW EXECUTE FUNCTION public.content_project_scope();
CREATE TRIGGER updates_project_scope
  BEFORE INSERT OR UPDATE OR DELETE ON public.updates
  FOR EACH ROW EXECUTE FUNCTION public.content_project_scope();

-- Documents other than money files (receipts and statements have their own rules):
-- admin, editor, or the lead of the project the file (or its news post) belongs to.
CREATE FUNCTION public.documents_content_scope() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  r public.documents;
  v_project uuid;
BEGIN
  FOREACH r IN ARRAY CASE
    WHEN TG_OP = 'INSERT' THEN ARRAY[NEW]
    WHEN TG_OP = 'DELETE' THEN ARRAY[OLD]
    ELSE ARRAY[OLD, NEW]
  END LOOP
    CONTINUE WHEN r.kind IN ('receipt', 'bank_statement');
    v_project := coalesce(
      r.project_id,
      (SELECT u.project_id FROM public.updates u WHERE u.id = r.update_id)
    );
    IF NOT public.actor_may_edit_content(v_project) THEN
      RAISE EXCEPTION 'Project leads can only change their own projects'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END LOOP;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER documents_content_scope
  BEFORE INSERT OR UPDATE OR DELETE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.documents_content_scope();

-- A milestone's proof photo is a photo of the same project.
CREATE FUNCTION public.milestones_check_proof() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.proof_photo_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.documents d
    WHERE d.id = NEW.proof_photo_id AND d.kind = 'photo' AND d.project_id = NEW.project_id
  ) THEN
    RAISE EXCEPTION 'A milestone''s proof must be a photo of the same project'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER milestones_check_proof
  BEFORE INSERT OR UPDATE OF proof_photo_id, project_id ON public.milestones
  FOR EACH ROW EXECUTE FUNCTION public.milestones_check_proof();

-- Site settings (emergency mode, the WhatsApp link): admin only.
CREATE FUNCTION public.site_settings_admin_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF public.app_actor_id() IS NOT NULL
     AND NOT public.user_has_any_role(public.app_actor_id(), '{admin}'::public.user_role[]) THEN
    RAISE EXCEPTION 'Only an admin can change site settings'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER site_settings_admin_only
  BEFORE INSERT OR UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.site_settings_admin_only();

REVOKE ALL ON FUNCTION public.actor_may_edit_content(uuid) FROM PUBLIC, anon, authenticated;
