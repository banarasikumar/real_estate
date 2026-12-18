-- ==============================================================================
-- 00000000000020_property_filter_attributes.sql
-- Structured Rent & Sale filter attributes on public.properties + indexes
-- ==============================================================================

-- 1. Extend public.properties with additive filterable columns
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS amenities TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS pet_policy TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS space_type TEXT DEFAULT 'ENTIRE_HOME',
  ADD COLUMN IF NOT EXISTS available_from DATE DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS parking_spaces INT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS year_built INT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS zero_brokerage BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS short_term_lease BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS special_offer TEXT DEFAULT NULL;

ALTER TABLE public.properties
  DROP CONSTRAINT IF EXISTS properties_pet_policy_check;

ALTER TABLE public.properties
  ADD CONSTRAINT properties_pet_policy_check
    CHECK (pet_policy IS NULL OR pet_policy IN ('ALLOWED', 'NO_PETS'));

ALTER TABLE public.properties
  DROP CONSTRAINT IF EXISTS properties_space_type_check;

ALTER TABLE public.properties
  ADD CONSTRAINT properties_space_type_check
    CHECK (space_type IS NULL OR space_type IN ('ENTIRE_HOME', 'PRIVATE_ROOM'));

-- 2. Performance indexes for structured filters
CREATE INDEX IF NOT EXISTS idx_properties_amenities_gin ON public.properties USING GIN (amenities);
CREATE INDEX IF NOT EXISTS idx_properties_furnishing ON public.properties (furnishing);
CREATE INDEX IF NOT EXISTS idx_properties_possession_status ON public.properties (possession_status);
CREATE INDEX IF NOT EXISTS idx_properties_hoa_monthly ON public.properties (hoa_monthly);
CREATE INDEX IF NOT EXISTS idx_properties_area_sqft ON public.properties (area_sqft);
