# Mobile teacher homework (ES-008 / ES-011)
The teacher's assigned-class portal now includes a bounded homework list. The mobile homework and homework-submissions tabs use the existing POST and PUT endpoints to publish homework and record one-time feedback, respectively. The same backend class/tenant authorization, closed-year controls, validation, audit and notification behavior remains authoritative. Student and guardian views are unchanged.

The app prevents simultaneous submissions and does not automatically replay an uncertain write. After a write error, refresh and inspect the current records before deciding whether to retry. The existing publish API is not idempotent and the portal list is bounded; exactly-once publication after transport interruption is not guaranteed. Feedback already recorded is immutable and cannot be overwritten. A tenant or session change discards the form.

Verification: added shared client request/validation tests and disposable smoke assertions for teacher/linked-student visibility, unauthorized publication and pending/completed feedback. Full CI and physical device acceptance remain required; no native signing or store submission is included.
