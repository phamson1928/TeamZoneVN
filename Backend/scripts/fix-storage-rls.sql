-- Fix Supabase Storage RLS policies for bucket 'game-assets'
-- Allows Backend uploads using SUPABASE_ANON_KEY (role: anon / public)
-- while keeping public read access on game icons, banners, and avatars.

DROP POLICY IF EXISTS "Public read access for game-assets" ON storage.objects;
DROP POLICY IF EXISTS "Allow uploads to game-assets" ON storage.objects;
DROP POLICY IF EXISTS "Allow updates to game-assets" ON storage.objects;
DROP POLICY IF EXISTS "Allow deletes in game-assets" ON storage.objects;
DROP POLICY IF EXISTS "Public read buckets" ON storage.buckets;

CREATE POLICY "Public read access for game-assets"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'game-assets');

CREATE POLICY "Allow uploads to game-assets"
  ON storage.objects
  FOR INSERT
  TO public
  WITH CHECK (bucket_id = 'game-assets');

CREATE POLICY "Allow updates to game-assets"
  ON storage.objects
  FOR UPDATE
  TO public
  USING (bucket_id = 'game-assets')
  WITH CHECK (bucket_id = 'game-assets');

CREATE POLICY "Allow deletes in game-assets"
  ON storage.objects
  FOR DELETE
  TO public
  USING (bucket_id = 'game-assets');

CREATE POLICY "Public read buckets"
  ON storage.buckets
  FOR SELECT
  TO public
  USING (true);
