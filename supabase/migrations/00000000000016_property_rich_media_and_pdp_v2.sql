-- ==============================================================================
-- 00000000000016_property_rich_media_and_pdp_v2.sql
-- Wave M0: 3-Tier Property Rich Media (Video Walkthroughs, 360 Panoramas,
-- Floor Plans, 3D/VR Embeds) & India PDP v2 Structured Columns
-- ==============================================================================

-- 1. Extend public.property_media with rich media metadata
ALTER TABLE public.property_media
  ADD COLUMN IF NOT EXISTS media_kind TEXT DEFAULT 'PHOTO',
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS room_category TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS duration_sec INT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS caption TEXT DEFAULT NULL;

ALTER TABLE public.property_media
  DROP CONSTRAINT IF EXISTS property_media_media_kind_check;

ALTER TABLE public.property_media
  ADD CONSTRAINT property_media_media_kind_check
    CHECK (media_kind IN ('PHOTO', 'VIDEO', 'PANORAMA_360', 'FLOOR_PLAN'));

-- 2. Extend public.properties with India PDP v2 fields & tour URLs
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS virtual_tour_url TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS floor_plan_url TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rera_id TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS carpet_area_sqft NUMERIC DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS facing TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS possession_status TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS total_floors INT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS ownership_type TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS hoa_monthly NUMERIC DEFAULT NULL;

-- 3. Public storage bucket 'property_videos' (50 MB cap, MP4/MOV/WebM allowlist)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property_videos',
  'property_videos',
  true,
  52428800,
  ARRAY['video/mp4', 'video/quicktime', 'video/webm']
)
ON CONFLICT (id) DO UPDATE
SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['video/mp4', 'video/quicktime', 'video/webm'];

-- 4. Storage RLS policies for property_videos
DROP POLICY IF EXISTS "Public Access property_videos" ON storage.objects;
CREATE POLICY "Public Access property_videos"
ON storage.objects FOR SELECT
USING (bucket_id = 'property_videos');

DROP POLICY IF EXISTS "Authenticated users can upload property_videos" ON storage.objects;
CREATE POLICY "Authenticated users can upload property_videos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'property_videos');

DROP POLICY IF EXISTS "Owners can update property_videos" ON storage.objects;
CREATE POLICY "Owners can update property_videos"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'property_videos');

DROP POLICY IF EXISTS "Owners can delete property_videos" ON storage.objects;
CREATE POLICY "Owners can delete property_videos"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'property_videos');
