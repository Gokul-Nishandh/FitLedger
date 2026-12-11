# FitLedger

FitLedger is an Expo training and nutrition journal for Android, iOS, and web. It tracks workouts, cardio, steps, water, and body measurements alongside a food diary, recipes, barcode lookup, typed meals, and opt-in AI meal scanning.

## Run locally

Use Node.js 22 and npm. In PowerShell:

```powershell
cd D:\FitLedger
npm.cmd ci
npm.cmd run web -- --port 8081
```

Open [http://localhost:8081](http://localhost:8081). Without a Supabase key, the app opens a local preview immediately. Use **Set up profile** to try onboarding and the sun or moon button to change theme. The browser stores preview entries under the current origin. Preview entries and photos stay local and start fresh in a new browser profile.

To review the app without signing in or connecting to Supabase, start a separate development preview:

```powershell
$env:EXPO_PUBLIC_LOCAL_REVIEW='1'
npm.cmd run web -- --localhost --port 8082
```

Open [http://localhost:8082](http://localhost:8082). The review flag applies only to development builds.

For Android, start an emulator from Android Studio or connect a phone with USB debugging enabled. The development build supports FitLedger’s `repfuel` native callback.

```powershell
npx.cmd expo run:android
# Later sessions, after installing the development build
npm.cmd run android -- --dev-client
```

On a Mac with Xcode, use `npx expo run:ios`. Local Android builds require the Android SDK and a compatible JDK. See [Expo's local development build guide](https://docs.expo.dev/guides/local-app-development/).

## Connect the existing Supabase project

Follow the [full activation guide](SUPABASE_SETUP.md) for the migration dry run, Edge Function deployment, Google Cloud configuration, email delivery and end-to-end verification.

1. Inspect project `srlojuidrtnatecpjtpv` before applying `supabase/migrations/20261207000100_fitledger_phase_one.sql`. Apply through the authorized Supabase connection. Deploy the `delete-account` Edge Function with JWT verification.
2. Copy `.env.example` to `.env` and fill in the existing project’s **publishable key** from Supabase Project Settings or the Connect dialog. Restart Expo. Keep service-role keys and Google secrets out of Expo environment variables.
3. In Supabase Authentication → URL Configuration, set the Site URL to the canonical hosted origin when available. Add these redirect URLs using the exact origin and port you run:
   - `http://localhost:8081/auth/callback`
   - `http://localhost:8081/auth/callback?recovery=1`
   - `repfuel://auth/callback`
   - `repfuel://auth/callback?recovery=1`
   - `https://YOUR_WEB_HOST/auth/callback`
   - `https://YOUR_WEB_HOST/auth/callback?recovery=1`
4. In Google Cloud Console, create a **Web application** OAuth client. Add `http://localhost:8081` and any deployed web origin under Authorized JavaScript origins. Register **`https://srlojuidrtnatecpjtpv.supabase.co/auth/v1/callback`** as the authorized redirect URI. Enable Google in Supabase Authentication → Providers and enter the Google **client ID and secret** there. Add test users if the Google app is in testing mode.
5. Test a verification email and a recovery link on the same browser or native app that initiated the PKCE flow. Confirm SMTP delivery, the email template redirect placeholders, and the native callback in an installed dev build.

The hosted authentication settings support email verification and Google sign-in. See [Supabase Google authentication](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) and [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).

## Phase 2 nutrition

Open **Nutrition** for the food diary, recipes, targets, and trends. Open **Scan** to review a typed meal, look up a barcode, or analyze a photograph. You always choose the food match, quantity, meal category, and date before confirming. Reference recipes are approximate. Use a custom recipe and measured cooked yield for home cooking.

The Phase 2 migration, `supabase/migrations/20261207121537_fitledger_nutrition.sql`, is already applied to the existing project. The deployed `food-lookup` function uses Open Food Facts by default and supports an optional `FDC_API_KEY` for USDA branded search. Set `OPENAI_API_KEY` in **Supabase → Edge Functions → Secrets** to enable photo analysis and voice transcription through `nutrition-tools`. The optional models, daily request limit and result metadata retention are listed in [supabase/.env.example](supabase/.env.example). Keep every provider key out of Expo configuration and source control.

For a guest review that includes the synthetic scan fixture:

```powershell
$env:EXPO_PUBLIC_LOCAL_REVIEW='1'
npm.cmd run web -- --localhost --port 8084
```

See [Phase 2 verification and limitations](PHASE_2_REPORT.md). Run `npm.cmd run nutrition:evaluate` for the synthetic evaluation, or pass a labeled JSON fixture path to evaluate measured results.

### Data and calculations

- Native records persist in SQLite and browser records in browser storage. Account records sync to Supabase when configured. Cloud revisions reject stale writes from another device. In Settings, copy the JSON data export before choosing to restore the cloud ledger and replace local unsynced entries.
- Daily records retain the calendar date shown on the logging device, while session times use Unix timestamps. Workout duration excludes pauses. Cardio history and steps have distinct data sources.
- Workout volume is external load times completed reps. Dumbbell pairs use per-dumbbell input and double it. Unilateral movements use load and reps per side and double them. Bodyweight movements count only added external load. Time-only sets contribute to completed set counts. The Epley estimate uses load × (1 + reps ÷ 30) for 2–12 reps and recorded load for 1 rep.
- Onboarding uses Mifflin–St Jeor to estimate BMR when the user selects a coefficient. TDEE applies the selected activity factor. Nutrition targets are manual, and cardio calories are displayed independently of TDEE. [Original BMR study](https://pubmed.ncbi.nlm.nih.gov/2305711/)
- Treadmill walking uses the ACSM oxygen-cost walking equation from 3–6 km/h. Other activities use rounded MET coefficients scaled by self-reported intensity. These are gross estimates from body weight and duration.
- Progress photos are re-encoded as JPEG before storage. Cloud photos use a private bucket and short-lived signed URLs for display.

### Exercise library

Open **Workout → Exercise library → Details** for an original illustrated video, primary and assisting muscles, a form cue, and alternatives. **Starter picks** highlights commonly used entries across the main movement patterns. All bundled exercises include a video. Users can add custom exercises with their own muscles and instructions. The short clips are simplified movement diagrams and use the same effects-free playback in both themes. To regenerate them after editing the catalog or motion data, run `npm.cmd run exercises:render`.

### Workout timers and phone tracking

- Start a set timer for an exercise, enter reps or use **+1 rep**, and complete the set. Timed exercises use the stopwatch duration. The workout records elapsed working time for timed sets and starts a separate rest countdown on completion.
- Open **Track** to record outdoor running, cycling, or walking. GPS measures distance and average pace or cycling speed. FitLedger keeps the screen awake on native devices and pauses outdoor recording when it leaves the foreground. Resume to continue. Only the activity summary is saved to the ledger. GPS coordinates stay in memory.
- On Android or iOS, open **Daily step counter** and enable phone steps. FitLedger counts steps while the app is open where the phone exposes a step sensor. Runs and walks can include in-session steps. Cycling uses distance and speed. Use **Use device total** to fill your daily step entry, then save it. The app avoids adding the device count on top of a manual entry. No service backfills steps while the app is closed.
- Rebuild the native development app after adding location and motion permissions with `npx.cmd expo run:android` or `npx expo run:ios`. The browser can use location on localhost or HTTPS, while phone step sensing requires the installed native app.

## Checks and builds

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build:web
npx.cmd expo export --platform android --output-dir .expo/android-export
```

Run `node tests/browser.mjs` while the preview is running in another terminal. The test defaults to Edge. Set `FITLEDGER_BROWSER` to a Chromium browser executable if needed. The auth smoke test uses a separate Expo server on port 8082 with `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=browser-test-only`, then runs `node tests/auth-browser.mjs`. It intercepts the API and does not create Supabase users.

The production web bundle is in `dist`. For Expo Hosting, log in with EAS, link the intended project, set public build environment values, export web, then run `eas deploy`. Vercel can also build this directory using the included configuration. With authorized Expo access, the `preview` build profile produces an APK and `production` produces an AAB. See [Expo Hosting](https://docs.expo.dev/eas/hosting/introduction/) and [EAS APK builds](https://docs.expo.dev/build-reference/apk/).

See [PHASE_1_REPORT.md](PHASE_1_REPORT.md) for verified results and remaining release work.


## Phase 3

Open **Coach** from the top bar, or **Progress** for strength, nutrition, body, cardio, activity and recovery views. The diary puts each meal in a dropdown. Use **Quick workout log** for typed or spoken sets. **Form camera** is an experimental browser-only tool.

See [Phase 3 report](PHASE_3_REPORT.md), [Architecture](ARCHITECTURE.md), [Database schema](DATABASE_SCHEMA.md), [Auth setup](AUTH_SETUP.md), [Google OAuth](GOOGLE_OAUTH_SETUP.md), [AI setup](AI_SETUP.md), [Deployment](DEPLOYMENT.md), [Testing](TESTING.md), [Security](SECURITY.md), [Privacy](PRIVACY.md), and [ML research](ML_PIPELINE.md).
