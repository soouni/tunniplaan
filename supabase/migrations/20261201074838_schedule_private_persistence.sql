CREATE TABLE public.schedule_admins (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE TABLE public.schedule_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
 data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object' AND data ?& ARRAY['teachers','classes','lessons'] AND jsonb_typeof(data->'teachers')='array' AND jsonb_typeof(data->'classes')='array' AND jsonb_typeof(data->'lessons')='array'),
 events jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(events)='array'),
 revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.schedule_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
 effective_from date NOT NULL,
 data jsonb NOT NULL CHECK (jsonb_typeof(data)='object' AND data ?& ARRAY['teachers','classes','lessons'] AND jsonb_typeof(data->'teachers')='array' AND jsonb_typeof(data->'classes')='array' AND jsonb_typeof(data->'lessons')='array'),
 events jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(events)='array'),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.schedule_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schedule_admins, public.schedule_drafts, public.schedule_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.schedule_admins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schedule_drafts TO authenticated;
GRANT SELECT, INSERT ON public.schedule_versions TO authenticated;
CREATE POLICY own_membership ON public.schedule_admins FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY admin_drafts ON public.schedule_drafts FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.schedule_admins WHERE user_id=(select auth.uid()))) WITH CHECK (EXISTS (SELECT 1 FROM public.schedule_admins WHERE user_id=(select auth.uid())));
CREATE POLICY admin_versions_read ON public.schedule_versions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.schedule_admins WHERE user_id=(select auth.uid())));
CREATE POLICY admin_versions_insert ON public.schedule_versions FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.schedule_admins WHERE user_id=(select auth.uid())));
CREATE INDEX schedule_versions_effective_idx ON public.schedule_versions(effective_from DESC, created_at DESC);
