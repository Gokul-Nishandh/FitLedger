# Activate FitLedger’s Supabase backend and sign-in

Use the existing project **srlojuidrtnatecpjtpv**. FitLedger starts in local preview until its public Supabase URL and publishable key are both set. Preview entries stay in that device or browser; account sign-in creates a separate ledger.

## 1. Apply the versioned migration

Open PowerShell. You need Node.js 22, access to the existing project, and its database password if the CLI prompts for it.

```powershell
cd D:\FitLedger
npx.cmd --yes supabase login
npx.cmd --yes supabase projects list
npx.cmd --yes supabase link --project-ref srlojuidrtnatecpjtpv
npx.cmd --yes supabase migration list
npx.cmd --yes supabase db push --dry-run --remote
```

The dry run should list `20261207000100_fitledger_phase_one.sql` as the pending project migration. If the CLI shows an unexpected project, a conflicting remote migration history, or other pending migrations, review the mismatch before pushing. Apply the verified migration and deploy the account deletion function:

```powershell
npx.cmd --yes supabase db push --remote
npx.cmd --yes supabase migration list
npx.cmd --yes supabase functions deploy delete-account --project-ref srlojuidrtnatecpjtpv
```

This creates the `public.fitledger_*` tables, `fitledger_read` and `fitledger_write` RPCs, and private `fitledger-progress` storage. It does not require a seed. The bundled exercise catalog is loaded by the app. Use the CLI migration history for this workflow; running the same SQL separately in the dashboard can leave the migration history out of sync.

In the Supabase dashboard, confirm that the migration appears in the history, the tables have row-level security enabled, the bucket is private, and the function appears under Edge Functions. Keep JWT verification enabled for `delete-account`. Review Database → Advisors for new security findings.

Optional schema export for development:

```powershell
npx.cmd --yes supabase gen types typescript --project-id srlojuidrtnatecpjtpv --schema public |
  Set-Content -Encoding utf8 src/database.generated.ts
```

[Supabase CLI migration workflow](https://supabase.com/docs/guides/local-development/cli-workflows) · [Edge Function deployment](https://supabase.com/docs/guides/functions/deploy)

## 2. Configure Supabase Auth redirects

Open **Authentication → URL Configuration** in the existing project.

- Set **Site URL** to `http://localhost:8081` for local-only testing. When you have a public web deployment, use its canonical HTTPS origin as Site URL.
- Add each applicable entry under **Redirect URLs**.

| Purpose | Supabase allowlist entry |
| --- | --- |
| Local web sign-in and email verification | `http://localhost:8081/auth/callback` |
| Local web password recovery | `http://localhost:8081/auth/callback?recovery=1` |
| Installed Android or iOS build sign-in and email verification | `repfuel://auth/callback` |
| Installed Android or iOS build password recovery | `repfuel://auth/callback?recovery=1` |
| Hosted web sign-in and email verification | `https://YOUR_HOST/auth/callback` |
| Hosted web password recovery | `https://YOUR_HOST/auth/callback?recovery=1` |

Use the same hostname in your browser and allowlist. If you open `127.0.0.1` or a different port, add that exact callback or use the documented localhost URL. Replace `YOUR_HOST` only after deploying. Use a FitLedger development or release build for the native scheme. Expo Go does not register the project’s custom scheme. [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls)

## 3. Enable Google sign-in

1. Open **Google Cloud Console → Google Auth Platform** in a Google Cloud project you control. Configure **Branding** with FitLedger as the application name, the support email, and developer contact. Under **Audience**, choose the audience that matches your use. For an external app in testing, add the Google accounts you will use under **Test users**.
2. Go to **Clients → Create client**, then select **Web application**. Name it `FitLedger (Supabase)`.
3. Under **Authorized JavaScript origins**, add `http://localhost:8081` for local testing. Add the real HTTPS web origin when available, without a path or trailing slash.
4. Under **Authorized redirect URIs**, enter exactly:

   ```text
   https://srlojuidrtnatecpjtpv.supabase.co/auth/v1/callback
   ```

   Google redirects to this Supabase endpoint. Supabase then sends the browser or installed app to an allowlisted FitLedger callback from step 2. The same Google web client serves this hosted browser OAuth flow on web, Android, and iOS.

5. Copy the **Client ID** and **Client secret** from Google. Open **Supabase → Authentication → Sign In / Providers → Google**, enable the provider, paste both values, and save. Keep the secret in Supabase. Leave nonce skipping off.
6. Test with an allowed account. For public access, follow Google Auth Platform’s publishing requirements for the selected audience.

[Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Google’s OAuth redirect requirements](https://developers.google.com/identity/protocols/oauth2/web-server)

## 4. Enable and test email sign-in

In **Supabase → Authentication → Sign In / Providers**, enable **Email** and **Allow new users to sign up**. Keep **Confirm email** enabled. Use the standard link-based Confirm signup and Reset password templates with `{{ .ConfirmationURL }}`. If you replaced those templates, verify both links still preserve the app redirect.

The built-in mail service is suitable for testing with allowed project organization addresses and has a low send limit. For public registration and recovery, set **Authentication → SMTP Settings** to your SMTP provider with a verified sender domain and keep its credentials in Supabase. Initiate and open PKCE links in the same browser profile or installed app. [Supabase email testing and delivery limits](https://supabase.com/docs/guides/auth/testing-auth-flows)

## 5. Configure and restart the app

```powershell
cd D:\FitLedger
Copy-Item .env.example .env
notepad .env
```

Copy the **publishable key** from the project's **Connect** dialog or **Project Settings → API Keys**. Set these entries:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://srlojuidrtnatecpjtpv.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_WITH_YOUR_KEY
```

Stop the previous Expo process, then run:

```powershell
npm.cmd ci
npm.cmd run web -- --port 8081 --clear
```

Open [http://localhost:8081](http://localhost:8081). The sign-in screen should replace local preview. Verify:

1. **Continue with Google** opens Google and returns to FitLedger. Finish onboarding and save a workout. Reload, then sign out and back in to confirm the account ledger is restored.
2. **Register** sends a confirmation link, and **Forgot password** returns to the password reset screen. Test with the same browser profile that started the request.
3. Add a progress photo and reopen it. A different test account should start with its own empty ledger and no access to the first account's photos.
4. On a disposable test account only, confirm account deletion in Settings and verify the account, ledger, and its photo objects are removed.

If you see `redirect_uri_mismatch`, check the Google redirect URI in step 3. If Google returns somewhere other than FitLedger, check Supabase's URL allowlist and Site URL in step 2. If sign-in succeeds but data fails to load or save, check the project ref and migration history, then the browser's `fitledger_read` or `fitledger_write` response. If the login screen still shows local preview, verify the public key is present in `.env` and restart Metro.
