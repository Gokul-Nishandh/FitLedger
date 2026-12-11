# Phase 3 release report

## Delivered

- The food diary has expandable meal rows, with item counts and calorie totals visible while folded. The scanner, recipe logger and meal editor use a meal dropdown. Existing diary, barcode, recipe and training flows remain available.
- Coach combines local training summaries and maintenance estimates with an authenticated conversational service. Its eleven read-only tools calculate figures from synced user data. Provider access is opt-in.
- Next-set suggestions use multiple comparable sessions, completed sets, effort, the selected rep range and available recovery. Users can apply, edit or dismiss them. Maintenance estimates require 21 complete intake days and sufficient weigh-ins in a 28-day window. Estimates leave targets unchanged.
- Added typed or transcribed workout review, regional food suggestions, manual recovery, advanced Progress views, JSON export, deletion confirmation, and an experimental browser pose camera.
- A persisted outbox uses revision checks, idempotent receipts, retry backoff and a per-record three-way merge. Native logs use SQLite. Web can open the cached app shell after its first successful load. AI uploads are initiated online.
- Added Android Health Connect and iOS HealthKit reader modules, read-only permission controls, source IDs and local reminders. Health sync is initiated in Settings and imports seven days. Imported activities retain sources. Step totals use the highest observed total and activity energy stays separate from manual cardio. Native entitlements are prepared.
- Added a standalone research pipeline with classification, segmentation, portion estimation, inference, and comparison with provider outputs. It needs consented labeled images and a training run.

## Backend and security

The coach uses the maximum daily step count across manual and connected-health values. Imported sleep is summarized separately from manual recovery. The Supabase migration is `20261207130312_fitledger_coaching.sql` on project `srlojuidrtnatecpjtpv`. The deployed coach and deletion functions require JWTs. V3 remains compatible with the v2 revision stream. Coaching uses `gpt-4.1-mini` by default, and existing photo and voice functions use their configured vision and transcription models. The provider key belongs in Supabase Secrets. A missing key leaves manual features available.

Supabase advisors reported leaked-password protection disabled, existing unused-index notices and intentionally service-only tables with RLS and no client policies. Dependency overrides address the six high-severity findings from the initial audit. The final advisory count is recorded in the verification section.

## Prerequisites and limitations

- A configured `OPENAI_API_KEY` is required to exercise live coaching, photo recognition and audio transcription.
- Live Google sign-in, email delivery and account deletion require a consenting test identity. The browser auth suite intercepts test responses.
- Native health or reminder behavior requires an installed and signed app plus supported hardware. Apple code signing and App Store publication are external.
- The pose camera is experimental. It estimates joint movement on the device in a browser. Android and iOS builds link to the browser prototype.
- The research module ships without trained weights or benchmark results. Workout parsing currently uses English exercise names and units, while the coach can answer in English or Tamil.

## Guides

[Architecture](ARCHITECTURE.md) · [Database schema](DATABASE_SCHEMA.md) · [Auth](AUTH_SETUP.md) · [Google OAuth](GOOGLE_OAUTH_SETUP.md) · [AI](AI_SETUP.md) · [Deployment and maintenance](DEPLOYMENT.md) · [Testing](TESTING.md) · [Security](SECURITY.md) · [Privacy](PRIVACY.md) · [ML research](ML_PIPELINE.md)

The frontend-design, Impeccable, UI/UX Pro Max and Web Design Guidelines skills informed the UI. Supabase MCP was used for schema, deployment and advisor checks. Expo and Context7 MCP connectors were unavailable. SDK configuration and builds use Expo CLI and official documentation.

## Verification

| Check | Result |
| --- | --- |
| TypeScript and ESLint | Passed |
| Node and PostgreSQL integration tests | 26 passed |
| Deno coach integration | Passed with synthetic data and a fixture provider, including caller identity, consent and deterministic tool calls |
| Existing responsive browser suite | Passed at 375, 390 and 1280 px, including existing workouts, GPS, +500 steps, typed scans, recipes and graphs |
| Phase 3 browser suite | Passed against local and deployed bundles with fixture authentication and sync, including keyboard meal dropdowns, offline reconnect, workout logging, recovery, coach consent and JSON export |
| Auth and deletion fixture tests | Email registration and reset, Google PKCE exchange, session restoration and account deletion flow passed with intercepted providers |
| Pose camera | The on-device browser model loaded, processed a synthetic camera feed, and released camera tracks on stop. Human movement tests remain outstanding |
| Model research | Python compilation, consented annotation preparation and comparison ran on synthetic fixtures. Training and model accuracy remain unmeasured |
| Platform exports | Web, Android and iOS JavaScript exports passed. Native exports use Hermes bytecode. The web vision code is a separate 138 KB bundle |
| Native configuration | Expo Doctor passed all 18 checks. Expo introspection found seven Android health read permissions and the iOS HealthKit entitlement |
| Mobile web startup sample | In one 375 px Chromium run, sign-in became visible in 1.17 seconds. The initial application script transferred 637 KiB and the vision chunk was not loaded into the page |
| Production auth | Supabase Site URL and the exact four web and native sign-in and recovery redirects matched. Google returned its real account selection redirect. OAuth completion was verified only with a fixture |
| Production backend | Four functions are active with JWT verification and reject anonymous requests. The OpenAI provider key is configured. A live signed-in AI run has not been verified |
| Production dependency audit | Zero high or critical findings. 18 moderate advisories remain |

The public web application is [FitLedger on Vercel](https://fitledger-ebon.vercel.app). The stable URL and production callback returned HTTP 200. The public site also reopened the signed-in app shell in a full offline reload using a fixture account. [Vercel release](https://vercel.com/gokulnishandh-gmailcoms-projects/fitledger/C2pJoRrsUHj8anL8LGto5yTftZjc)

Expo is linked to [the FitLedger EAS project](https://expo.dev/accounts/goku_2005/projects/fitledger) in the default personal account. The project uses public Supabase values in its three build environments and an Expo-managed Android signing key.

## Run locally

```powershell
npm.cmd ci
npm.cmd run web
```

For a guest preview, use `$env:EXPO_PUBLIC_LOCAL_REVIEW='1'` and `npx.cmd expo start --web --localhost --port 8086`. Start Expo with the configured public Supabase environment values for real sign-in. Use [Deployment and maintenance](DEPLOYMENT.md) for native build profiles and production operations.

Phase 3 version 1.1.0 completed on EAS. [Install the signed 1.1.0 APK](https://expo.dev/artifacts/eas/Zt-c3--hbmbVfqWELsGo7mA7sggqlqJU05lE1YzEMik.apk) and [download the signed 1.1.0 AAB](https://expo.dev/artifacts/eas/H-dfm1BHOxV-DAjqfESOCsH4kA1soiHj40pwrZ_psZc.aab).


## Workout dashboard update

Version 1.1.1 adds a live workout dashboard that shows logged exercise rows, completed versus planned sets, total reps, and training volume. Set rows keep their own weight and reps. Exercise options change the planned set count. Workout history shows the saved set-by-set entries. Repeat last workout creates a fresh session with the last completed sets prefilled. The workout dashboard shows completed-set trends for seven or thirty days.

The 1.1.1 web release is live on the production alias. The deployed browser test wrote and read back different per-set weights and reps with a fixture account. The full local browser suite passed at 375, 390 and 1280 px. TypeScript, ESLint, 26 tests, and web and Android exports passed. [Vercel production release](https://vercel.com/gokulnishandh-gmailcoms-projects/fitledger/DjQCRUFFtqGXuASMVS5BVMAPUenF)

The signed 1.1.1 Android builds were submitted to Expo. [Review the 1.1.1 APK build](https://expo.dev/accounts/goku_2005/projects/fitledger/builds/cbac11c9-0e09-4601-b9c8-b13c0323a541) and [production AAB build](https://expo.dev/accounts/goku_2005/projects/fitledger/builds/6aebc7a1-bf13-4cad-8db2-00e988fe15c6).

## Form Camera recordings

Version 1.1.2 adds silent exercise clips with estimated rep counts for squats, push-ups, and bicep curls. Choose the front or rear camera, start the preview, and tap **Record set**. The counter resets for the recording. Stop to review, then save or discard. Supported browsers burn the rep count into the video. Saved clips retain their count, date, exercise and duration and can be played, exported or deleted on the device where they were saved.

Android opens the production camera screen inside the app with camera permission. The browser and Android app keep separate on-device libraries. A connection is needed for the initial camera interface and model download. The camera uses pose estimation in the browser or Android System WebView. No exercise frames are sent to Supabase or the AI provider.

Browser checks verified recording, local save and reload, playback, export and deletion on a synthetic feed. Rep-count tests covered full squat, push-up and curl cycles. Physical-device camera behavior requires an Android test. [Production release](https://vercel.com/gokulnishandh-gmailcoms-projects/fitledger/DPonyKE4JF1RcWaJTS5iEus6gP2r)

[Expo build for the signed 1.1.2 camera APK](https://expo.dev/accounts/goku_2005/projects/fitledger/builds/33241949-71db-4763-aea0-23932869bf72)
