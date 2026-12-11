<img src="https://raw.githubusercontent.com/Gokul-Nishandh/FitLedger/5e764355681326f517e7312bc47fc54a615f0904/assets/fitledger-stride.png" alt="FitLedger yellow Stride icon" width="84" height="84">

# FitLedger

Log your workouts, meals, and outdoor activity in one place. FitLedger is built for Android, with a responsive web app and iOS development support.

**[Open the web app](https://fitledger-ebon.vercel.app/)** · **[Download the Android APK](https://drive.google.com/file/d/1S_TNMJecbMmqxbRtJy5gVmiNsjlv9Rst/view?usp=drive_link)** · **[Request a feature](mailto:gokulnishandhproject@gmail.com?subject=FitLedger%20feature%20request)**

## Features

| Area | What you can do |
| --- | --- |
| **Strength training** | Log weight, reps, duration, and effort per set. Add sets, repeat a workout, save templates, group supersets, and track completed exercises, training volume, and estimated personal records. |
| **Exercise library** | Filter by muscle or equipment, save favourites, and add custom movements. Bundled exercises have illustrated videos, target muscles, technique cues, and alternatives. |
| **Form camera** | Get live technique cues and estimated reps for squats, push-ups, and bicep curls. Record, save, replay, and share silent videos. Open the camera from a supported workout set to bring its rep count back to the log. The Android release bundles the pose model for offline use. |
| **Outdoor activity** | Track GPS distance, pace, and cycling speed for runs, rides, and walks. Supported phones can count steps during walks and runs. There are manual cardio and step entries, plus a quick **+500 steps** button. |
| **Nutrition** | Log meals by date and meal category, search foods, scan barcodes, and review typed, spoken, or photo-assisted entries. Save custom foods and recipes, adjust portions, and track calories, macros, and fibre. |
| **Progress and recovery** | View trends for training, steps, cardio, body measurements, and nutrition. Log water, weight, sleep, soreness, and private progress photos. Import selected categories from Health Connect on Android or Apple Health on iOS. |
| **Coaching and reminders** | Get progression suggestions, weekly summaries, and opt-in AI coaching. Set rest timers and local reminders for workouts, water, meals, and other goals. Check notification delivery in **Settings → Reminders → Send test notification**. |
| **Account and accessibility** | Sign in with email or Google, sync your ledger, review sync conflicts, and export your data. Use light or dark mode and reduce motion in Settings. |

## Start using FitLedger

- **Web** · Open the live app, sign in, and set up your profile. Use **Workout** to start a session, **Track outdoors** to record a run, ride, or walk, and **Scan** to review a meal. [Open FitLedger on Vercel](https://fitledger-ebon.vercel.app/)
- **Android** · Download the signed FitLedger **1.1.3** APK (85 MB) on an Android 8.0+ ARM phone. Open the file and follow the installation prompts. If you have version 1.1.2 signed with the previous local release key, you can install this APK as an update. [Download FitLedger from Google Drive](https://drive.google.com/file/d/1S_TNMJecbMmqxbRtJy5gVmiNsjlv9Rst/view?usp=drive_link)

### Device and data notes

- Outdoor tracking pauses when FitLedger leaves the foreground. The native app keeps the screen awake during a session. Saved GPS activities contain a summary, and coordinates stay in memory.
- Form cues and rep counts are estimates. Exercise clips stay on your device unless you choose to share them. Camera recording was verified with a simulated feed. Physical Android verification is still pending for the camera, GPS sensors, and notification delivery.
- Workouts and diary entries persist in SQLite on native devices and in browser storage on web. Account sync uses Supabase. AI photo, voice, and coaching requests use the configured server services when enabled.

<details>
<summary>How workout and nutrition estimates work</summary>

- Workout duration excludes pauses. Volume uses completed reps and external load. Dumbbell pairs use per-dumbbell input, and unilateral movements use per-side input. Timed sets count toward total sets.
- Estimated one-rep max uses the Epley formula for 2–12 reps and the recorded load for one rep.
- Onboarding estimates BMR and maintenance calories from the selected coefficient and activity factor. Nutrition targets can be changed separately. Cardio calorie estimates are calculated independently. Reference recipes are approximate, so use measured portions and cooked yield when you can.

</details>

## Run locally

The current app source is on `feature/phase-3`. Use Node.js 22 and npm.

```bash
git clone --branch feature/phase-3 https://github.com/Gokul-Nishandh/FitLedger.git
cd FitLedger
npm ci
npm run web -- --port 8081
```

Open [localhost:8081](http://localhost:8081). Without Supabase values, FitLedger opens in local preview mode. If you already have credentials configured, you can run a separate guest preview in PowerShell.

```powershell
$env:EXPO_PUBLIC_LOCAL_REVIEW = '1'
npm.cmd run web -- --localhost --port 8082
```

For native development, install Android Studio or use Xcode on macOS. Connect a device or start an emulator.

```bash
npx expo run:android
# On macOS with Xcode
npx expo run:ios
```

## Backend, checks, and deployment

Copy `.env.example` to `.env` and set the public Supabase URL and publishable key. Store provider keys and service-role credentials in the server environment. The setup guide covers migrations, email verification, and native and web OAuth redirects. [Supabase setup](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/SUPABASE_SETUP.md) · [Google OAuth](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/GOOGLE_OAUTH_SETUP.md) · [AI setup](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/AI_SETUP.md)

```bash
npm run typecheck
npm run lint
npm test
npm run build:web
```

Vercel builds the web app from `dist`. For a local Android release, generate the Android project with `npx expo prebuild --platform android`, run Gradle’s `:app:assembleRelease` task with the Android SDK configured, and sign the APK with your release key. The release build bundles the camera assets automatically. [Deployment guide](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/DEPLOYMENT.md) · [Testing guide](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/TESTING.md)

| More about FitLedger | Docs |
| --- | --- |
| **Code and data** | [Architecture](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/ARCHITECTURE.md) · [Database schema](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/DATABASE_SCHEMA.md) · [Auth setup](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/AUTH_SETUP.md) |
| **Privacy and security** | [Privacy](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/PRIVACY.md) · [Security](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/SECURITY.md) |
| **Release notes** | [Phase 1](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/PHASE_1_REPORT.md) · [Phase 2](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/PHASE_2_REPORT.md) · [Phase 3](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/PHASE_3_REPORT.md) |
| **Exercise and nutrition development** | [Design](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/DESIGN.md) · [ML research](https://github.com/Gokul-Nishandh/FitLedger/blob/feature/phase-3/ML_PIPELINE.md) |

## Feature requests

Email a short description of what you’d like FitLedger to do and where it would fit in your workflow. [Email gokulnishandhproject@gmail.com](mailto:gokulnishandhproject@gmail.com?subject=FitLedger%20feature%20request)
