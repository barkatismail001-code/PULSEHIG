CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN (
    auth.uid() = '36ad5a92-9277-44b5-a068-b33d0c6bb6d9'::uuid
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read articles" ON public.articles;
DROP POLICY IF EXISTS "Admin can insert articles" ON public.articles;
DROP POLICY IF EXISTS "Admin can update articles" ON public.articles;
DROP POLICY IF EXISTS "Admin can delete articles" ON public.articles;

CREATE POLICY "Public can read articles" ON public.articles FOR SELECT USING (published = true OR public.is_admin());
CREATE POLICY "Admin can insert articles" ON public.articles FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "Admin can update articles" ON public.articles FOR UPDATE USING (public.is_admin());
CREATE POLICY "Admin can delete articles" ON public.articles FOR DELETE USING (public.is_admin());
