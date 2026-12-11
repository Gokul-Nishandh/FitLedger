# Database schema

The first two migrations normalize training, nutrition, cardio, body measurements and media metadata in user-owned tables. V3 uses the same revision stream and keeps the coaching and health extensions in a separate user-owned JSON document. Older v1 and v2 clients can still read or write their own supported fields.

```mermaid
erDiagram
    AUTH_USERS ||--o| FITLEDGER_COACHING_SETTINGS : owns
    AUTH_USERS ||--o{ FITLEDGER_SYNC_RECEIPTS : owns
    AUTH_USERS ||--o{ FITLEDGER_COACH_USAGE : limits
    AUTH_USERS ||--o{ FITLEDGER_WORKOUT_SESSIONS : owns
    FITLEDGER_WORKOUT_SESSIONS ||--o{ FITLEDGER_WORKOUT_EXERCISES : includes
    FITLEDGER_WORKOUT_EXERCISES ||--o{ FITLEDGER_EXERCISE_SETS : includes
    AUTH_USERS ||--o{ FITLEDGER_MEALS : owns
    FITLEDGER_MEALS ||--o{ FITLEDGER_MEAL_ITEMS : includes
```

| Relation | Purpose | Access |
| --- | --- | --- |
| `fitledger_coaching_settings` | Recovery, imported health summaries, reminders and preferences | Owner through RLS |
| `fitledger_sync_receipts` | Client operation UUIDs and committed revisions | Owner through RLS |
| `fitledger_coach_usage` | Per-account UTC daily coaching limit | Service role |
| `fitledger-progress` bucket | Private JPEG progress photos | Owner path and expiring signed reads |

V3 writes the existing training and nutrition data, coaching extension and sync receipt in a PostgreSQL transaction. Receipts older than 30 days are pruned during a successful write. Coaching usage expires during later reservations. Both new settings and usage data reference `auth.users` with cascading deletion.
