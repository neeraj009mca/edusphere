-- Local development only. Production credentials must come from a secret manager.
CREATE ROLE edu_owner LOGIN PASSWORD 'dev-owner-only' NOSUPERUSER NOBYPASSRLS NOCREATEROLE;
CREATE ROLE edu_app LOGIN PASSWORD 'dev-app-only' NOSUPERUSER NOBYPASSRLS NOCREATEROLE;
ALTER DATABASE edusphere OWNER TO edu_owner;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE,CREATE ON SCHEMA public TO edu_owner;
GRANT USAGE ON SCHEMA public TO edu_app;
