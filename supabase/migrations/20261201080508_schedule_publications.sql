CREATE TABLE public.schedule_publications (
 version_id uuid PRIMARY KEY REFERENCES public.schedule_versions(id),
 name text NOT NULL,
 effective_from date NOT NULL,
 data jsonb NOT NULL,
 events jsonb NOT NULL,
 published_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.schedule_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schedule_publications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.schedule_publications TO anon, authenticated;
GRANT INSERT ON public.schedule_publications TO authenticated;
CREATE POLICY public_read ON public.schedule_publications FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY admin_publish ON public.schedule_publications FOR INSERT TO authenticated WITH CHECK (
 EXISTS (SELECT 1 FROM public.schedule_admins WHERE user_id=(select auth.uid()))
 AND EXISTS (SELECT 1 FROM public.schedule_versions v WHERE v.id=version_id AND v.name=schedule_publications.name AND v.effective_from=schedule_publications.effective_from AND v.data=schedule_publications.data AND v.events=schedule_publications.events)
);
CREATE INDEX schedule_publications_date_idx ON public.schedule_publications(effective_from DESC,published_at DESC);
