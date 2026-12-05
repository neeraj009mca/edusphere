# V29 accounting and question paper assembly

Source increment based on main f3874ee (V28). Five new forced-RLS append-only tables; no modifications to existing invoice, payment, exam, or question-bank records. Tenant-wide administrators operate accounting; class-assigned teachers and administrators operate question papers. No external credentials or providers required.

## Manual accounting foundation

Choose a school, create uniquely coded accounts (asset, liability, equity, income, expense), enter a reviewed journal with distinct debit/credit accounts, one positive INR amount, date, reference and memo. Each journal stores both legs in one row, ensuring equal debit and credit amounts; composite foreign keys constrain both accounts to the school. Balances are exact integer-minor-unit strings, including negative net balances. Trial balance is cumulative through the selected date, not a statutory financial statement. Reversal swaps the original accounts and amount on an open date; original history remains. Closing through a prior date is irreversible from the UI and rejects new postings or reversals dated in the closed interval; exact replays remain safe. No auto posting from student fees, no money movement, no bank feeds, no compound journal, no tax determination or accounting certification. Administrators must reconcile the separate ledger manually and avoid duplicate subledger entries.

## Question papers

Select class and subject, choose 1–50 approved immutable question versions (one version of each logical question), specify title, time and instructions, confirm. Server rechecks approval and marks; question order is preserved. Staff can download confidential paper and separate marking guide as PDFs, or view accessible text; no parent/student access or exam publication. Current class assignment is checked at read and write. The latest 200 approved versions per selected class/subject are shown; paper history uses bounded pagination. The existing question bank and marking flows are unchanged. PDFs use the existing raster renderer; long papers may exceed its rendering limit, in which case use accessible text.

## Verification and rollback

Additive V29; existing migration checksums preserved. Explicit logical export catalog now contains 96 datasets, including confidential question and financial data under tenant-admin scope. Retention/erasure review remains required. Test on disposable data, verify CI and backup/restore before upgrading; if application rollback is required, keep the additive schema and restore only from an authorized backup if necessary. Do not delete volumes. Source-level feature implementation is not commercial acceptance.
