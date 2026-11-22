CREATE TABLE IF NOT EXISTS public.page_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    path TEXT NOT NULL,
    viewed_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable insert for all users" ON public.page_views;
DROP POLICY IF EXISTS "Enable select for all users" ON public.page_views;

CREATE OR REPLACE FUNCTION public.increment_page_view(p_path TEXT)
RETURNS void AS $$
BEGIN
    IF p_path IS NULL OR char_length(p_path) > 255 THEN
        RAISE EXCEPTION 'Invalid path';
    END IF;
    INSERT INTO public.page_views (path) VALUES (p_path);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.increment_page_view(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_page_view(TEXT) TO anon, authenticated;