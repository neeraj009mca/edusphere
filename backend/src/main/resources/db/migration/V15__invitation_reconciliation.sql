ALTER TABLE identity_invitations ADD COLUMN reconciliation_reference varchar(160);
ALTER TABLE identity_invitations ADD CHECK(reconciliation_reference IS NULL OR state='CANCELLED');
GRANT UPDATE(reconciliation_reference) ON identity_invitations TO edu_app;
