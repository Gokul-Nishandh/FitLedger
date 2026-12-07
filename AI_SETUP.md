# AI setup

In **Supabase → Edge Functions → Secrets**, add `OPENAI_API_KEY` to enable the existing meal scanner and the fitness coach. Optional keys are in [supabase/.env.example](supabase/.env.example). Use separate keys per environment and restrict usage through provider account controls. Keep secrets out of Vercel client variables, Expo variables, logs and Git.

- `fitness-coach` uses the Responses API and defaults to `gpt-4.1-mini`. The model can request eleven fixed, read-only aggregations and never receives service-role credentials.
- `nutrition-tools` defaults to `gpt-4.1-mini` for photo analysis and `gpt-4o-mini-transcribe` for meal and workout audio.
- Coaching requires an authenticated, synced preference and per-request consent. Exercise form analysis does not use either Edge Function.

Use a signed-in test account. Enable AI coaching in Settings, wait for its sync, and ask for a known number from the diary. Verify empty-history replies too. Upload only consented test audio and images. Compare the scan before committing a meal. [OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling/) · [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data/)
