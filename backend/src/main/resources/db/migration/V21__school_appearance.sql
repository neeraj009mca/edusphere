-- Extend existing branding without changing the original API or existing values.
ALTER TABLE school_branding ADD COLUMN motto varchar(120) NOT NULL DEFAULT 'School workspace';
ALTER TABLE school_branding ADD COLUMN initials varchar(4) NOT NULL DEFAULT 'E' CHECK(initials ~ '^[A-Z0-9]{1,4}$');
ALTER TABLE school_branding ADD COLUMN default_theme varchar(8) NOT NULL DEFAULT 'LIGHT' CHECK(default_theme IN ('LIGHT','DARK'));
ALTER TABLE school_branding ADD COLUMN density varchar(12) NOT NULL DEFAULT 'COMFORTABLE' CHECK(density IN ('COMFORTABLE','COMPACT'));
