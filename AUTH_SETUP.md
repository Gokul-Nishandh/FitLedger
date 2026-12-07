# Authentication setup

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in your local `.env` or the matching deployment environment. Only the publishable key belongs in the app. Enable Email and email confirmation in Supabase Auth. Configure and test SMTP before rolling out production registration. Use a verified sender, separate projects or environment values for preview, and monitor confirmation and password-reset delivery.

In **Authentication → URL Configuration**, set the production Site URL to `https://fitledger-ebon.vercel.app`. Add the production and native redirect URLs below, plus exact localhost or preview URLs only where needed.

- `https://fitledger-ebon.vercel.app/auth/callback`
- `https://fitledger-ebon.vercel.app/auth/callback?recovery=1`
- `repfuel://auth/callback`
- `repfuel://auth/callback?recovery=1`

Use a new browser profile to test registration, confirmation, a password reset, sign-out and session restoration. On installed native builds, test the same operations through the deep link. [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls) · [Supabase production SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
