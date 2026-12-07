# FitLedger Phase 2

## What is included

- Food diary with six default meals, custom categories, date navigation, editable portions, moving entries, copying meals or days, favourite meals and food records, and nutrition-label correction.
- A local search catalog with generic ingredients and reference South Indian recipes. Search understands aliases in English, transliteration, and Tamil. Packaged nutrition can be looked up by an Open Food Facts barcode on supported cameras or by entering its digits. Branded search can use Open Food Facts or the optional USDA FoodData Central key.
- Recipe editor with ingredient snapshots, measured cooked yield, serving count, duplication, favourites, and recipe logging. Historical entries retain the nutrition values used when logged.
- Photo selection and camera capture, JPEG re-encoding, optional second angle, plate diameter and portion cues, matched foods, portion ranges, visible uncertainty, oil adjustment, and explicit confirmation. Typed meal descriptions work offline. Voice capture supports optional English and Tamil transcription through the same review flow.
- Daily calories, remaining calories and macros on Home, nutrition target controls, 7-, 30-, and 90-day intake views, calorie and fibre averages, meal and macro distributions, calorie-target adherence, estimated balance and weight comparison.
- +500 steps on Home, +500 and +1,000 on Daily Activity, and date-filtered progress charts for weight, selected body measurements, steps, cardio, training load, and water.

Regional dishes use declared reference ingredient mixtures with generic composition and household weights. They are estimates and do not claim to reproduce a specific home recipe. Missing values stay unknown. Packaged labels are editable and no bulk IFCT import was performed. [USDA FoodData Central licensing](https://fdc.nal.usda.gov/api-guide) · [Open Food Facts API](https://openfoodfacts.github.io/openfoodfacts-server/api/)

## Database and services

Applied `20261207121537_fitledger_nutrition.sql` to existing Supabase project `srlojuidrtnatecpjtpv`. The `fitledger_` tables cover meals, meal items, food records and favourites, meal categories, saved meals, recipes and ingredients, fibre targets, and scan reservations/results. RLS is enabled on every new table. The v2 read/write protocol uses the Phase 1 ledger revision, and older clients can still use the original RPCs. Shared built-in foods are bundled and user food records are private.

`food-lookup` and `nutrition-tools` are deployed with JWT verification. The AI backend uses an OpenAI provider interface and defaults to `gpt-4.1-mini` for vision and `gpt-4o-mini-transcribe` for speech. Requests reserve a per-account allowance in PostgreSQL and use request IDs, provider timeouts and schema validation. Raw photos and recordings are sent only when the user chooses to analyze or transcribe and are not persisted by FitLedger’s server. Cached result metadata defaults to seven days and old results are pruned when a new reservation is made for the account. [OpenAI vision models](https://developers.openai.com/api/docs/models/gpt-4.1-mini) · [OpenAI transcription model](https://developers.openai.com/api/docs/models/gpt-4o-mini-transcribe)

The production project has no configured `OPENAI_API_KEY`. Add it in **Supabase → Edge Functions → Secrets**. Optional settings are documented by name in [supabase/.env.example](supabase/.env.example). Use the Supabase project’s server secrets only. The dev-only sample scan is a synthetic fixture and can be tried without credentials.

## Verification

- Strict TypeScript, ESLint and 18 automated tests passed. Tests cover serving math, unknown nutrients, recipe yield, fuzzy and Tamil search, copy/snapshots, analytics, AI validation, provider errors, barcode validation, local database round trips, version compatibility, and row-level isolation.
- The browser flow passed at 375, 390, and 1280 pixels. It includes existing workout and GPS flows, the +500 control, typed review and confirmation, editing and moving diary entries, custom food creation, recipe logging, the sample scanner, and graphs.
- Web and Android JavaScript exported. The environment has no local Android SDK or emulator and no verified EAS build artifact.
- Running `npm run nutrition:evaluate` on the three **synthetic** Indian meal cases returned precision 0.75, recall 0.50, 16.67 g matched-portion mean absolute error, 10.5 kcal mean absolute error across completed cases, protein/carbs/fat errors of 1.25 / 8.40 / 2.65 g, a 2/3 completion rate, and a 2/2 correction rate on reviewed cases. This checks the evaluator, not model accuracy. There were no measured meal images or real provider latency results.

The browser review runs at [localhost:8084](http://localhost:8084). Production is [FitLedger on Vercel](https://fitledger-ebon.vercel.app).

## Workflow and remaining checks

Used the installed frontend-design, Impeccable, UI/UX Pro Max and Web Design Guidelines references for the nutrition flows and native-friendly chart presentation. Used official Expo, USDA, Open Food Facts and OpenAI documentation. Used Supabase MCP for schema inspection, migration and Edge Function deployment. Used the authenticated Vercel CLI because a Vercel MCP connector was unavailable.

Still verify live photo recognition and speech transcription with the production provider key and a signed-in test account. Camera, microphone, and barcode behavior on a physical phone require device verification. Search-only public data and local food logging remain available independently of the AI provider. Native builds must be rebuilt for the added camera and microphone permissions.
