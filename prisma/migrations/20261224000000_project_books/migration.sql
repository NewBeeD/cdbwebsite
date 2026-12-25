-- ---------------------------------------------------------------------------
-- A project's money stays in that project's own books
-- ---------------------------------------------------------------------------
-- Each project names the books its money is kept in (projects.bucket: campaign, restricted
-- or fund). A money entry for a project must be in those same books, so a project page's
-- money box is always one set of books, and Fund money never sits inside a campaign total
-- (or the other way round). The Fund pays for its own projects; the campaign and project
-- gifts pay for theirs.
--
-- Once money is recorded for a project, its books can't change: the entries already in one
-- set of books would otherwise be shown under another's name.

-- Entries are append-only, so a mismatch already recorded can't be fixed by this migration.
-- Stop and say so instead of hiding it.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.transactions t
    JOIN public.projects p ON p.id = t.project_id
    WHERE t.bucket <> p.bucket
  ) THEN
    RAISE EXCEPTION 'Some money entries are in different books from their project. Review them before this rule can be added.';
  END IF;
END;
$$;

-- Named to run after transactions_relief_restricted (BEFORE triggers fire in name order),
-- so Relief entries keep their own message.
CREATE FUNCTION public.transactions_same_books_as_project() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  project_bucket public.bucket;
BEGIN
  IF NEW.project_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT p.bucket INTO project_bucket FROM public.projects p WHERE p.id = NEW.project_id;
  IF project_bucket IS NOT NULL AND NEW.bucket <> project_bucket THEN
    RAISE EXCEPTION 'Money for a project goes in that project''s own books (%)',
      CASE project_bucket
        WHEN 'campaign' THEN 'campaign'
        WHEN 'restricted' THEN 'project gifts'
        ELSE 'the Fund'
      END
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER transactions_same_books_as_project
  BEFORE INSERT ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.transactions_same_books_as_project();

CREATE FUNCTION public.projects_books_fixed_once_used() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.bucket IS DISTINCT FROM OLD.bucket
     AND EXISTS (SELECT 1 FROM public.transactions t WHERE t.project_id = OLD.id) THEN
    RAISE EXCEPTION 'A project''s books can''t change once money is recorded for it'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER projects_books_fixed_once_used
  BEFORE UPDATE OF bucket ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.projects_books_fixed_once_used();
