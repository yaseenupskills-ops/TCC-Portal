-- Fix for review finding #2: enforce SHA-256 file_hash on file uploads.
-- Run this AFTER docs/schema.sql.
--
-- Risk: uploads_no_duplicate_file only covers file_hash is not null, so an
-- upload without a hash bypasses duplicate detection. AGENTS.md requires a
-- SHA-256 hash (file_hash) for every file upload computed in the browser.
--
-- Fix: a file upload (file_path given) must also carry file_hash.
-- Work items submitted as link_url only (file_path null) are exempt.

alter table public.uploads
  add constraint uploads_file_hash_required_for_files
  check (file_path is null or file_hash is not null);
