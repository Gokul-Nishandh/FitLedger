# FitLedger Phase 1

## Implemented

- Responsive Expo app with dark, light, and system appearance. The dashboard uses logged activity and displays honest empty states for Phase 2 features.
- Multi-step profile and fitness targets, an exercise catalog with 174 built-in exercises and bundled illustrated clips, muscle targets, starter picks, alternatives, custom exercises, favourites, reusable training templates and weekly scheduling.
- Resumable workout sessions with previous-set prefill, sets and effort, notes, supersets, rest and pause timers, workout editing, volume, estimated one-rep max and records.
- Manual cardio with templates and estimates, steps and water, body measurements with weight trends, and photo comparison.
- Supabase email and Google PKCE client flows, private photo storage policies, revision-checked synchronization, and a server-side account-deletion function.
- Expo configuration for Android and iOS, production web export, CI, EAS APK and AAB profiles and Vercel configuration.

## Project structure

```text
app/
  _layout.tsx
  index.tsx
  auth/callback.tsx
src/
  FitLedger.tsx
  account.tsx
  activity.tsx
  workouts.tsx
  exercises.ts
  exercise-guides.ts
  exercise-details.tsx
  exercise-motion.ts
  exercise-clips.generated.ts
  model.ts
  ui.tsx
  backend.ts
  store.ts
  session-storage.ts
  local.ts
  local.native.ts
  rest-alert.ts
  rest-alert.native.ts
supabase/
  config.toml
  migrations/20261207000100_fitledger_phase_one.sql
  functions/delete-account/index.ts
tests/
  model.test.ts
  database.test.ts
  browser.mjs
  auth-browser.mjs
.github/workflows/ci.yml
assets/exercise-clips/
scripts/render-exercise-clips.ts
AGENTS.md
DESIGN.md
README.md
PHASE_1_REPORT.md
SUPABASE_SETUP.md
app.json
eas.json
vercel.json
```

## Database

The local PostgreSQL test applied the migration and validated separate per-user tables for profiles, fitness goals, custom exercises, favourites, workout templates, template exercises, schedules, sessions, exercise rows, sets, cardio templates and sessions, body measurements, progress photos, daily activity, water logs, preferences and revisions. Table names use the `fitledger_` prefix. The migration adds a private `fitledger-progress` bucket. Common exercises ship in the app catalog.

Supabase MCP now confirms that hosted migration `20261207000100` is applied to project `srlojuidrtnatecpjtpv`. The hosted advisor reports that leaked password protection is disabled. The `delete-account` Edge Function is absent. Automatic review blocked deploying the function pending explicit approval for its permanent account and photo deletion capability.

The public Auth endpoint confirms email confirmation is required and Google is enabled. The deployed web origin still needs an exact redirect allowlist entry and an end-to-end sign-in check.

## Verification and deployment

| Check | Result |
| --- | --- |
| TypeScript and ESLint | Passed |
| Unit and local PostgreSQL integration tests | 9 passed, including bundled clip coverage, migration round trip, stale writes, anonymous denial and cross-user data and storage isolation |
| Local web smoke test | Passed at 375, 390 and 1280 px, including both themes, exercise search and video playback, onboarding, workout template, session restart, cardio, body measurements, steps and water |
| Authentication browser smoke test | Passed with intercepted responses for registration, password recovery request, login, restoration and the signed-out gate |
| Production Expo exports | Web and Android JavaScript bundles exported |
| Expo Hosting | Deploy command stopped because no Expo account was authenticated |
| EAS Android APK | Automatic approval review rejected the cloud-build command because it would upload workspace source. No Android SDK or emulator was available locally |
| iOS and Android device behavior | Device-level smoke tests pending |

## Design skills and services

Used the installed frontend-design, Impeccable, UI/UX Pro Max, and Web Interface Guidelines skills. UI/UX Pro Max supplied the Barlow typography and React Native touch guidance. Impeccable’s launcher could not write its engine cache, so the review used the skill references, rendered browser screenshots, and browser flows. Used Supabase MCP for project inspection and attempted migration. Expo and Context7 MCP were unavailable. Expo CLI and official documentation were used directly.

## Current limitations

- Simultaneous changes from multiple devices produce a revision conflict. Automatic record merging is unimplemented. Export unsynced entries before resolving a conflict.
- Workout calendar filtering supports a range of up to 366 days and shows up to 31 date shortcuts at a time.
- Hosted sign-in, email delivery, account persistence and private photo storage still need end-to-end checks. The local SQL test uses PostgreSQL with mocked Supabase auth and storage schemas.
- Android rest alerts require notification permission. Native alerts, screen readers, dynamic text and safe areas need device verification.

Local commands and backend setup are in [README.md](README.md).
