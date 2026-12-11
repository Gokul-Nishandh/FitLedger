# Deployment and maintenance

## Web

```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build:web
npx.cmd vercel --prod
```

The linked Vercel project exports the Expo single-page web build. Confirm the auth callback serves the SPA and the production project exposes only the publishable Supabase values. Test a preview before changing the production alias for future updates. Use Vercel deployment history to roll back the web app. Versioned backend migrations preserve v2 compatibility for rollback.

## Supabase

Inspect the linked project and run the local PostgreSQL tests before applying a new migration. Apply checked-in migrations in order. Deploy `fitness-coach`, `nutrition-tools`, `food-lookup` and `delete-account` with JWT verification, then check function status and anonymous rejection. Use the Dashboard for auth redirects, email and provider secrets. Service-role keys belong only in the Edge runtime.

## Native builds

```powershell
npx.cmd eas-cli login
npx.cmd eas-cli init
npx.cmd eas-cli build --profile development --platform android
npx.cmd eas-cli build --profile preview --platform android
npx.cmd eas-cli build --profile production --platform android
```

Link the intended Expo project before building. Configure the publishable Supabase environment values separately for development, preview and production. Use the Expo-managed Android keystore or the existing signing key for package `com.fitledger.app`. The preview profile creates an APK and the production profile creates an AAB. Windows can install a built APK with `adb install path-to-preview.apk` when SDK platform tools and a device are available.

iOS uses bundle identifier `com.fitledger.app`. To sign iOS builds, enable HealthKit for the Apple app identifier and provision with a capable Apple Developer account. Only selected Health Connect or HealthKit read permissions are requested in app. Rebuild the development client whenever entitlements or native modules change. Test notifications, health permission denial, reconnects and deep links on a device.

[Expo APK builds](https://docs.expo.dev/build-reference/apk/) · [EAS environments](https://docs.expo.dev/eas/environment-variables/)
