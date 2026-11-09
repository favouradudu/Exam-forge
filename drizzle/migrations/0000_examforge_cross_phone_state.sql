CREATE TABLE public.examforge_user_state (
  user_id uuid PRIMARY KEY NOT NULL,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.examforge_user_state TO authenticated;
GRANT ALL ON public.examforge_user_state TO service_role;
ALTER TABLE public.examforge_user_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own ExamForge state"
  ON public.examforge_user_state FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own ExamForge state"
  ON public.examforge_user_state FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own ExamForge state"
  ON public.examforge_user_state FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own ExamForge state"
  ON public.examforge_user_state FOR DELETE TO authenticated
  USING (auth.uid() = user_id);