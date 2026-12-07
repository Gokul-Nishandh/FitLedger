# Google OAuth setup

1. Create a Google Cloud OAuth web client for FitLedger and configure Google’s consent screen. During Google’s testing mode, add the email addresses you use to verify sign-in.
2. In that OAuth client, add this exact Google authorized redirect URI: `https://srlojuidrtnatecpjtpv.supabase.co/auth/v1/callback`.
3. In Supabase **Authentication → Sign In / Providers → Google**, enable Google and enter that client’s ID and secret. Keep the secret in Supabase.
4. Add the exact app callback URLs from [Authentication setup](AUTH_SETUP.md) in Supabase. Google returns to Supabase first, then Supabase returns to the app’s PKCE callback.
5. Verify sign-in with a configured Google test account on production web and on each installed native build. Test cancellation and account switching in fresh sessions.

[Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google) · [Expo authentication](https://docs.expo.dev/guides/authentication/)
