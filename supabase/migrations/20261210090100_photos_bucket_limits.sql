-- Gallery photos are now uploaded to the public 'photos' Storage bucket
-- (src/lib/photoStorage.ts) instead of being stored as base64 text in public.photos.

-- Limit the bucket to web image types and cap the object size, so it cannot be filled
-- with arbitrary files even from an admin session. The uploader re-encodes every photo
-- to a JPEG of at most 1920 px (a few hundred KB), so 10 MB is a generous ceiling.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    update storage.buckets
       set file_size_limit = 10485760,
           allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
     where id = 'photos';
  end if;
end $$;

-- image_url must be a URL, never inline image data. NOT VALID: enforced for every new or
-- updated row without failing on rows that already exist.
alter table public.photos drop constraint if exists photos_image_url_is_url;
alter table public.photos
  add constraint photos_image_url_is_url
  check (image_url ~ '^https?://' and char_length(image_url) <= 2048) not valid;
