# Security review

Supabase owns email/password and Google OAuth. The app uses PKCE callback exchange. Native tokens use SecureStore. V3 RPCs run as the authenticated caller with RLS and per-owner receipts. Security-sensitive SQL functions use fixed search paths. The coach authenticates before loading data and uses the service role only for the per-user quota. Its operations accept declared arguments and have no SQL execution tool. Provider and integration errors return bounded messages.

Review release configuration for exact auth redirects, confirmed emails, SMTP, password protection, active service keys and private buckets. Supabase's advisor reported leaked password protection disabled on the linked project. Enable it when supported by the project plan. The advisor also reports RLS without a user policy for service-only usage tables by design. [Supabase password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

Run `npm audit --omit=dev` with each dependency update. SDK and CLI transitive findings are tracked in the phase report. Apply version changes only with refreshed browser and native checks. Verify denied anonymous access and isolated accounts using synthetic test records. Account deletion needs a disposable authorized test account for a live end-to-end check.
