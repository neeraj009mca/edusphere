-- Run as a privileged database administrator on a PostgreSQL instance with pgvector installed.
-- Optional; the default local stack uses in-process cosine ranking.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS ai_guide_vectors(id varchar(64) PRIMARY KEY,embedding vector(128) NOT NULL);
REVOKE ALL ON ai_guide_vectors FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON ai_guide_vectors TO edu_app;
-- Contains only deterministic vectors of the bundled, non-tenant-specific guide corpus.
