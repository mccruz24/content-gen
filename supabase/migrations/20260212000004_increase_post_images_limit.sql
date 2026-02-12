-- Increase max upload size for generated post images
UPDATE storage.buckets
SET file_size_limit = 26214400 -- 25MB
WHERE id = 'post-images';
