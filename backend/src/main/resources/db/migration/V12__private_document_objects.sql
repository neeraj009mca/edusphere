-- Existing rows remain in database mode; new cloud rows contain only metadata.
ALTER TABLE student_documents ALTER COLUMN content DROP NOT NULL;
ALTER TABLE student_documents ADD COLUMN storage_mode text NOT NULL DEFAULT 'DATABASE';
ALTER TABLE student_documents ADD COLUMN object_version text;
ALTER TABLE student_documents ADD CHECK ((storage_mode='DATABASE' AND content IS NOT NULL AND object_version IS NULL) OR (storage_mode='S3' AND content IS NULL AND object_version IS NOT NULL AND length(object_version) BETWEEN 1 AND 1024));
