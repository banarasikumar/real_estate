-- ==============================================================================
-- 00000000000017_saved_collections.sql
-- Saved Property Collections (Shortlist Folders for Buyers / Renters)
-- ==============================================================================

-- 1. Create saved_collections table
CREATE TABLE IF NOT EXISTS public.saved_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  accent_color TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create saved_collection_items table
-- Note: property_id is TEXT (rather than UUID FK) so users can organize both
-- published Supabase UUID listings and curated/demo residences seamlessly.
CREATE TABLE IF NOT EXISTS public.saved_collection_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID REFERENCES public.saved_collections(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  property_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(collection_id, property_id)
);

-- 3. Indexes
CREATE INDEX IF NOT EXISTS idx_saved_collections_user_created
  ON public.saved_collections(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_saved_collection_items_collection
  ON public.saved_collection_items(collection_id);

CREATE INDEX IF NOT EXISTS idx_saved_collection_items_user_prop
  ON public.saved_collection_items(user_id, property_id);

-- 4. Enable Row Level Security
ALTER TABLE public.saved_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_collection_items ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
DROP POLICY IF EXISTS "Users manage own saved collections" ON public.saved_collections;
CREATE POLICY "Users manage own saved collections"
ON public.saved_collections FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own saved collection items" ON public.saved_collection_items;
CREATE POLICY "Users manage own saved collection items"
ON public.saved_collection_items FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
