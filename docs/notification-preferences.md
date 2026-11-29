# External notification preferences (ES-007, partial)

All external channels default to disabled. The authenticated active school member may view or change only their own preference, within their current tenant. Administrators cannot override another member's preferences through these endpoints. No external message is sent by this feature.

- `GET /api/v1/t/{tenant}/notifications/preferences` returns an object with `EMAIL`, `SMS`, and `PUSH` boolean values.
- `PUT /api/v1/t/{tenant}/notifications/preferences/{channel}` accepts exactly `{ "enabled": true }` or `{ "enabled": false }`. Supported channels: `EMAIL`, `SMS`, `PUSH`. Responses return the channel and enabled state, with `Cache-Control: no-store`.
- Repeated identical updates are idempotent; actual changes are audited. Unknown channels, string booleans and extra fields are rejected. Tenant access is checked before SQL execution, and the table has forced RLS.

In-app notifications are unchanged. An enabled preference is not proof of a verified email address, phone number, device token, guardian authorization or legally sufficient consent. External delivery must remain disabled until contact verification, provider onboarding, jurisdiction-appropriate consent records, opt-out enforcement, durable delivery/retry processing and integration tests are implemented. Web/mobile preference screens and legal review are also outstanding.
