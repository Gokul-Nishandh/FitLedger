# FitLedger architecture

FitLedger uses Expo Router for the web and a shared React Native experience on Android and iOS. Zustand holds the active account’s ledger. Ledger changes update the UI immediately and persist to a durable client outbox. Native uses SQLite. Web uses origin-scoped browser storage. Supabase identifies the caller and enforces row-level ownership.

```mermaid
flowchart LR
    App[Expo app and Vercel web] --> Cache[Scoped ledger and outbox]
    Cache -->|Revision and operation ID| RPC[Supabase ledger RPC]
    RPC --> DB[(PostgreSQL with RLS)]
    App -->|Consent and question| Coach[Fitness coach Edge Function]
    Coach -->|Caller JWT| RPC
    Coach -->|Allowed computed summaries| Provider[OpenAI Responses API]
    App -->|Opt-in photo or recording| Scanner[Nutrition Edge Function]
    App -->|Read permission| Health[Health Connect or Apple Health]
    Camera[Browser camera] --> Pose[On-device pose model]
```

Local recommendations, nutrition totals, manual recovery and typed workout logging work without the AI provider. The production coaching function fetches the signed-in ledger using its caller JWT. It selects one of eleven fixed aggregations and gives the provider only the requested result and chat context. The model receives no SQL interface.

An outbox batch records the last known revision and a client-generated operation UUID. Successful replays return the earlier revision. Distinct edits and deletions merge with a three-way comparison. A conflict on the same field waits for the user to select a version. The app resumes after reconnect or when returning to the foreground. AI uploads require an active request and are not queued.
